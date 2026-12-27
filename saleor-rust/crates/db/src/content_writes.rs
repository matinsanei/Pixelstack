//! Content writes: menus (+MPTT), pages, page types (Django parity).
//!
//! Django references (`saleor/graphql/menu`, `saleor/graphql/page`,
//! `saleor/menu/models.py` MPTT):
//! - menu items are MPTT (`tree_id/lft/rght/level`); writes rebalance by
//!   rebuilding one menu's tree from `parent_id` adjacency (menus are tiny,
//!   always consistent — Django rebalances incrementally, same end state).
//! - exactly one of url/category/page/collection per item (Django
//!   `MenuItemInput` validation);
//! - page attribute values link value→page (`assignedpageattributevalue`);
//!   plain-text values resolve-or-create by slug (Django's
//!   `get_or_create` on the value);
//! - page-type attribute links carry `sort_order` (Django's reorder path).

use chrono::Utc;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter,
    QueryOrder, QuerySelect, Set, TransactionTrait,
    sea_query::LockType,
};
use serde_json::{json, Value};

use crate::{
    attribute_writes::{normalize_slug, slugify},
    entities::{
        attribute_assignedpageattributevalue, attribute_attribute, attribute_attributepage,
        attribute_attributevalue, menu_menu, menu_menuitem, page_page, page_pagetype,
    },
    DbError, Result,
};

fn fail(msg: impl Into<String>) -> DbError {
    DbError::App(format!("content error: {}", msg.into()))
}

// ------------------------------------------------------------------ menus --

/// Rebuild one menu's MPTT columns from parent adjacency (DFS by
/// sort_order ASC NULLS LAST, then id — deterministic, matches Django's ordering).
pub async fn rebuild_menu_mptt(txn: &impl ConnectionTrait, menu_id: i32) -> Result<()> {
    let rows: Vec<(i32, Option<i32>, Option<i32>)> = menu_menuitem::Entity::find()
        .select_only()
        .column(menu_menuitem::Column::Id)
        .column(menu_menuitem::Column::ParentId)
        .column(menu_menuitem::Column::SortOrder)
        .filter(menu_menuitem::Column::MenuId.eq(menu_id))
        .into_tuple()
        .all(txn)
        .await?;
    let mut kids: std::collections::HashMap<Option<i32>, Vec<(bool, i32, i32)>> =
        std::collections::HashMap::new();
    for (id, parent, sort) in rows {
        kids.entry(parent)
            .or_default()
            .push((sort.is_none(), sort.unwrap_or(0), id));
    }
    for v in kids.values_mut() {
        v.sort();
    }
    let mut counter = 1;
    let mut stack: Vec<(i32, i32, bool)> = kids
        .get(&None)
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .rev()
        .map(|(_, _, id)| (id, 0, false))
        .collect();
    // Iterative DFS assigning lft on entry, rght on exit.
    let mut pos: std::collections::HashMap<i32, (i32, i32, i32)> = std::collections::HashMap::new();
    while let Some((id, level, exit)) = stack.pop() {
        if exit {
            let e = pos.get_mut(&id).expect("entry recorded");
            e.1 = counter;
            counter += 1;
            continue;
        }
        pos.insert(id, (counter, 0, level));
        counter += 1;
        stack.push((id, level, true));
        if let Some(children) = kids.get(&Some(id)) {
            for (_, _, kid) in children.iter().rev() {
                stack.push((*kid, level + 1, false));
            }
        }
    }
    for (id, (lft, rght, level)) in pos {
        if let Some(m) = menu_menuitem::Entity::find_by_id(id).one(txn).await? {
            let mut am: menu_menuitem::ActiveModel = m.into();
            am.lft = Set(lft);
            am.rght = Set(rght);
            am.level = Set(level);
            am.tree_id = Set(menu_id);
            am.update(txn).await?;
        }
    }
    Ok(())
}

/// Apply Saleor's relative reordering semantics (`perform_reordering`):
/// shifts `item_id` within `ordered` by `delta`, clamped to bounds.
fn apply_relative_move(ordered: &mut Vec<i32>, item_id: i32, delta: i32) {
    if delta == 0 || ordered.len() <= 1 {
        return;
    }
    let Some(pos) = ordered.iter().position(|x| *x == item_id) else {
        return;
    };
    let max_idx = (ordered.len() - 1) as i64;
    let target = (pos as i64 + delta as i64).clamp(0, max_idx) as usize;
    if target == pos {
        return;
    }
    let pk = ordered.remove(pos);
    ordered.insert(target, pk);
}

async fn next_sort(txn: &impl ConnectionTrait, menu_id: i32, parent: Option<i32>) -> Result<i32> {
    let max: Option<i32> = menu_menuitem::Entity::find()
        .select_only()
        .column(menu_menuitem::Column::SortOrder)
        .filter(menu_menuitem::Column::MenuId.eq(menu_id))
        .filter(menu_menuitem::Column::SortOrder.is_not_null())
        .filter(
            match parent {
                Some(p) => menu_menuitem::Column::ParentId.eq(p),
                None => menu_menuitem::Column::ParentId.is_null(),
            },
        )
        .order_by_desc(menu_menuitem::Column::SortOrder)
        .into_tuple::<Option<i32>>()
        .one(txn)
        .await?
        .flatten();
    Ok(max.unwrap_or(-1) + 1)
}

pub struct MenuItemTarget {
    pub url: Option<String>,
    pub category_id: Option<i32>,
    pub collection_id: Option<i32>,
    pub page_id: Option<i32>,
}

fn check_target(t: &MenuItemTarget) -> Result<()> {
    let n = t.url.as_ref().map(|s| !s.trim().is_empty()).unwrap_or(false) as u8
        + t.category_id.is_some() as u8
        + t.collection_id.is_some() as u8
        + t.page_id.is_some() as u8;
    if n > 1 {
        return Err(fail("only one of url, category, page, collection is allowed per item"));
    }
    Ok(())
}

async fn check_target_exists(txn: &impl ConnectionTrait, t: &MenuItemTarget) -> Result<()> {
    if let Some(cid) = t.category_id {
        let ok = txn
            .query_one(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT id FROM product_category WHERE id = $1",
                [cid.into()],
            ))
            .await?
            .is_some();
        if !ok {
            return Err(fail(format!("category {cid} not found")));
        }
    }
    if let Some(cid) = t.collection_id {
        let ok = txn
            .query_one(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT id FROM product_collection WHERE id = $1",
                [cid.into()],
            ))
            .await?
            .is_some();
        if !ok {
            return Err(fail(format!("collection {cid} not found")));
        }
    }
    if let Some(pid) = t.page_id {
        let ok = page_page::Entity::find_by_id(pid)
            .select_only()
            .column(page_page::Column::Id)
            .into_tuple::<i32>()
            .one(txn)
            .await?
            .is_some();
        if !ok {
            return Err(fail(format!("page {pid} not found")));
        }
    }
    Ok(())
}

/// Create a menu (Django `menuCreate`); nested `items` (one level, like the
/// dashboard form) are created as roots.
pub async fn create_menu(db: &sea_orm::DatabaseConnection, name: &str, slug: Option<String>) -> Result<i32> {
    if name.trim().is_empty() {
        return Err(fail("name is required"));
    }
    let txn = db.begin().await?;
    let explicit_slug = slug.map(|s| normalize_slug(&s)).filter(|s| !s.is_empty());
    let slug = match explicit_slug {
        Some(s) => {
            if menu_menu::Entity::find()
                .filter(menu_menu::Column::Slug.eq(&s))
                .one(&txn)
                .await?
                .is_some()
            {
                return Err(fail("menu with this slug already exists"));
            }
            s
        }
        None => {
            let base = slugify(name);
            let mut candidate = base.clone();
            let mut n = 2i32;
            while menu_menu::Entity::find()
                .filter(menu_menu::Column::Slug.eq(&candidate))
                .one(&txn)
                .await?
                .is_some()
            {
                candidate = format!("{base}-{n}");
                n += 1;
            }
            candidate
        }
    };
    let row = menu_menu::ActiveModel {
        name: Set(name.trim().to_string()),
        slug: Set(slug),
        metadata: Set(json!({})),
        private_metadata: Set(json!({})),
        ..Default::default()
    }
    .insert(&txn)
    .await?;
    txn.commit().await?;
    Ok(row.id)
}

/// Update name/slug (Django `menuUpdate`).
pub async fn update_menu(
    db: &sea_orm::DatabaseConnection,
    id: i32,
    name: Option<String>,
    slug: Option<String>,
) -> Result<()> {
    let txn = db.begin().await?;
    let m = menu_menu::Entity::find_by_id(id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("menu {id} not found")))?;
    let mut am: menu_menu::ActiveModel = m.into();
    if let Some(n) = name {
        if n.trim().is_empty() {
            return Err(fail("name cannot be empty"));
        }
        am.name = Set(n.trim().to_string());
    }
    if let Some(s) = slug {
        let s = normalize_slug(&s);
        if s.is_empty() {
            return Err(fail("slug is required"));
        }
        let clash = menu_menu::Entity::find()
            .select_only()
            .column(menu_menu::Column::Id)
            .filter(menu_menu::Column::Slug.eq(&s))
            .filter(menu_menu::Column::Id.ne(id))
            .into_tuple::<i32>()
            .one(&txn)
            .await?
            .is_some();
        if clash {
            return Err(fail("menu with this slug already exists"));
        }
        am.slug = Set(s);
    }
    am.update(&txn).await?;
    txn.commit().await?;
    Ok(())
}

/// Delete a menu with its whole tree (Django `menuDelete`).
pub async fn delete_menu(db: &sea_orm::DatabaseConnection, id: i32) -> Result<()> {
    let txn = db.begin().await?;
    let Some(m) = menu_menu::Entity::find_by_id(id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
    else {
        return Err(fail(format!("menu {id} not found")));
    };
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE site_sitesettings SET top_menu_id = NULL WHERE top_menu_id = $1",
        [id.into()],
    ))
    .await?;
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE site_sitesettings SET bottom_menu_id = NULL WHERE bottom_menu_id = $1",
        [id.into()],
    ))
    .await?;
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "DELETE FROM menu_menuitemtranslation WHERE menu_item_id IN \
         (SELECT id FROM menu_menuitem WHERE menu_id = $1)",
        [id.into()],
    ))
    .await?;
    menu_menuitem::Entity::delete_many()
        .filter(menu_menuitem::Column::MenuId.eq(id))
        .exec(&txn)
        .await?;
    let am: menu_menu::ActiveModel = m.into();
    am.delete(&txn).await?;
    txn.commit().await?;
    Ok(())
}

/// Create one item (Django `menuItemCreate`).
pub async fn create_menu_item(
    db: &sea_orm::DatabaseConnection,
    menu_id: i32,
    name: &str,
    target: &MenuItemTarget,
    parent_id: Option<i32>,
) -> Result<i32> {
    if name.trim().is_empty() {
        return Err(fail("name is required"));
    }
    check_target(target)?;
    let txn = db.begin().await?;
    if menu_menu::Entity::find_by_id(menu_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .is_none()
    {
        return Err(fail(format!("menu {menu_id} not found")));
    }
    check_target_exists(&txn, target).await?;
    if let Some(pid) = parent_id {
        let p = menu_menuitem::Entity::find_by_id(pid)
            .one(&txn)
            .await?
            .ok_or_else(|| fail(format!("parent item {pid} not found")))?;
        if p.menu_id != menu_id {
            return Err(fail("parent belongs to a different menu"));
        }
    }
    let sort = next_sort(&txn, menu_id, parent_id).await?;
    let row = menu_menuitem::ActiveModel {
        name: Set(name.trim().to_string()),
        sort_order: Set(Some(sort)),
        url: Set(target.url.clone()),
        lft: Set(0),
        rght: Set(0),
        tree_id: Set(menu_id),
        level: Set(0),
        category_id: Set(target.category_id),
        collection_id: Set(target.collection_id),
        menu_id: Set(menu_id),
        page_id: Set(target.page_id),
        parent_id: Set(parent_id),
        metadata: Set(json!({})),
        private_metadata: Set(json!({})),
        ..Default::default()
    }
    .insert(&txn)
    .await?;
    rebuild_menu_mptt(&txn, menu_id).await?;
    txn.commit().await?;
    Ok(row.id)
}

/// Update one item (Django `menuItemUpdate`).
pub async fn update_menu_item(
    db: &sea_orm::DatabaseConnection,
    id: i32,
    name: Option<String>,
    target: &MenuItemTarget,
    clear_target: bool,
) -> Result<i32> {
    check_target(target)?;
    let txn = db.begin().await?;
    let m = menu_menuitem::Entity::find_by_id(id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("menu item {id} not found")))?;
    check_target_exists(&txn, target).await?;
    let mut am: menu_menuitem::ActiveModel = m.into();
    if let Some(n) = name {
        if n.trim().is_empty() {
            return Err(fail("name cannot be empty"));
        }
        am.name = Set(n.trim().to_string());
    }
    if target.url.is_some() || clear_target {
        am.url = Set(target.url.clone());
        am.category_id = Set(None);
        am.collection_id = Set(None);
        am.page_id = Set(None);
    }
    if target.category_id.is_some() {
        am.category_id = Set(target.category_id);
        am.url = Set(None);
        am.collection_id = Set(None);
        am.page_id = Set(None);
    }
    if target.collection_id.is_some() {
        am.collection_id = Set(target.collection_id);
        am.url = Set(None);
        am.category_id = Set(None);
        am.page_id = Set(None);
    }
    if target.page_id.is_some() {
        am.page_id = Set(target.page_id);
        am.url = Set(None);
        am.category_id = Set(None);
        am.collection_id = Set(None);
    }
    am.update(&txn).await?;
    txn.commit().await?;
    Ok(id)
}

/// Move items (Django `menuItemMove`): reparent + relative resort, then rebalance.
pub struct MenuMove {
    pub item_id: i32,
    pub parent_id: Option<i32>,
    pub sort_order: Option<i32>,
}

pub async fn move_menu_items(
    db: &sea_orm::DatabaseConnection,
    menu_id: i32,
    moves: Vec<MenuMove>,
) -> Result<()> {
    if moves.is_empty() {
        return Err(fail("no moves provided"));
    }
    let txn = db.begin().await?;
    if menu_menu::Entity::find_by_id(menu_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .is_none()
    {
        return Err(fail(format!("menu {menu_id} not found")));
    }
    // Load and lock all items in this menu for deterministic adjacency + cycle detection.
    let items: Vec<menu_menuitem::Model> = menu_menuitem::Entity::find()
        .filter(menu_menuitem::Column::MenuId.eq(menu_id))
        .order_by_asc(menu_menuitem::Column::Id)
        .lock(LockType::Update)
        .all(&txn)
        .await?;
    let mut parent_of: std::collections::HashMap<i32, Option<i32>> = items
        .iter()
        .map(|it| (it.id, it.parent_id))
        .collect();
    let mut raw_kids: std::collections::HashMap<Option<i32>, Vec<(bool, i32, i32)>> =
        std::collections::HashMap::new();
    for it in &items {
        raw_kids
            .entry(it.parent_id)
            .or_default()
            .push((it.sort_order.is_none(), it.sort_order.unwrap_or(0), it.id));
    }
    let mut kids: std::collections::HashMap<Option<i32>, Vec<i32>> =
        std::collections::HashMap::new();
    for (p, mut list) in raw_kids {
        list.sort();
        kids.insert(p, list.into_iter().map(|(_, _, id)| id).collect());
    }

    let mut dirty_groups: std::collections::HashSet<Option<i32>> =
        std::collections::HashSet::new();
    let mut reparented: std::collections::HashSet<i32> = std::collections::HashSet::new();

    for mv in &moves {
        if !parent_of.contains_key(&mv.item_id) {
            let exists_elsewhere = menu_menuitem::Entity::find_by_id(mv.item_id)
                .select_only()
                .column(menu_menuitem::Column::Id)
                .into_tuple::<i32>()
                .one(&txn)
                .await?
                .is_some();
            if exists_elsewhere {
                return Err(fail("item belongs to a different menu"));
            }
            return Err(fail(format!("menu item {} not found", mv.item_id)));
        }
        if let Some(pid) = mv.parent_id {
            if pid == mv.item_id {
                return Err(fail("Cannot assign a node to itself."));
            }
            if !parent_of.contains_key(&pid) {
                let exists_elsewhere = menu_menuitem::Entity::find_by_id(pid)
                    .select_only()
                    .column(menu_menuitem::Column::Id)
                    .into_tuple::<i32>()
                    .one(&txn)
                    .await?
                    .is_some();
                if exists_elsewhere {
                    return Err(fail("parent belongs to a different menu"));
                }
                return Err(fail(format!("parent item {pid} not found")));
            }
            // Reject cycles (making an ancestor a child of one of its descendants).
            let mut cursor = Some(pid);
            let mut seen = std::collections::HashSet::new();
            while let Some(cur) = cursor {
                if cur == mv.item_id {
                    return Err(fail(
                        "Cannot assign a node as child of one of its descendants.",
                    ));
                }
                if !seen.insert(cur) {
                    break;
                }
                cursor = parent_of.get(&cur).copied().flatten();
            }
        }
        let old_parent = parent_of[&mv.item_id];
        if mv.parent_id != old_parent {
            if let Some(old_list) = kids.get_mut(&old_parent) {
                old_list.retain(|x| *x != mv.item_id);
            }
            kids.entry(mv.parent_id).or_default().push(mv.item_id);
            parent_of.insert(mv.item_id, mv.parent_id);
            dirty_groups.insert(old_parent);
            dirty_groups.insert(mv.parent_id);
            reparented.insert(mv.item_id);
        }
        if let Some(delta) = mv.sort_order {
            if delta != 0 {
                let list = kids.entry(mv.parent_id).or_default();
                apply_relative_move(list, mv.item_id, delta);
                dirty_groups.insert(mv.parent_id);
            }
        }
    }

    let by_id: std::collections::HashMap<i32, menu_menuitem::Model> =
        items.into_iter().map(|it| (it.id, it)).collect();
    let mut updated_rows: std::collections::HashMap<i32, (Option<i32>, Option<i32>)> =
        std::collections::HashMap::new();
    for id in &reparented {
        let model = &by_id[id];
        updated_rows.insert(*id, (parent_of[id], model.sort_order));
    }
    for group in &dirty_groups {
        if let Some(list) = kids.get(group) {
            for (idx, id) in list.iter().enumerate() {
                updated_rows.insert(*id, (parent_of[id], Some(idx as i32)));
            }
        }
    }
    for (id, (new_parent, new_sort)) in updated_rows {
        let model = by_id[&id].clone();
        if model.parent_id != new_parent || model.sort_order != new_sort {
            let mut am: menu_menuitem::ActiveModel = model.into();
            am.parent_id = Set(new_parent);
            am.sort_order = Set(new_sort);
            am.update(&txn).await?;
        }
    }
    rebuild_menu_mptt(&txn, menu_id).await?;
    txn.commit().await?;
    Ok(())
}

// ------------------------------------------------------------------ pages --

/// Resolve-or-create a plain-text value for an attribute (Django's
/// value get_or_create on page assignment).
async fn value_for(
    txn: &impl ConnectionTrait,
    attribute_id: i32,
    text: &str,
) -> Result<i32> {
    let slug = slugify(text);
    if let Some(v) = attribute_attributevalue::Entity::find()
        .filter(attribute_attributevalue::Column::AttributeId.eq(attribute_id))
        .filter(attribute_attributevalue::Column::Slug.eq(&slug))
        .one(txn)
        .await?
    {
        return Ok(v.id);
    }
    let row = attribute_attributevalue::ActiveModel {
        name: Set(text.to_string()),
        attribute_id: Set(attribute_id),
        slug: Set(slug),
        value: Set(text.to_string()),
        ..Default::default()
    }
    .insert(txn)
    .await?;
    Ok(row.id)
}

pub struct PageAttrInput {
    pub attribute_id: i32,
    pub values: Vec<String>,
}

/// Replace a page's attribute values (Django `PageInput.attributes`).
pub async fn set_page_attributes(
    txn: &impl ConnectionTrait,
    page_id: i32,
    attrs: &[PageAttrInput],
) -> Result<()> {
    for a in attrs {
        if attribute_attribute::Entity::find_by_id(a.attribute_id).one(txn).await?.is_none() {
            return Err(fail(format!("attribute {} not found", a.attribute_id)));
        }
        // Clear this attribute's rows (values carry the attribute link).
        let old: Vec<i32> = attribute_assignedpageattributevalue::Entity::find()
            .select_only()
            .column(attribute_assignedpageattributevalue::Column::Id)
            .filter(attribute_assignedpageattributevalue::Column::PageId.eq(page_id))
            .into_tuple()
            .all(txn)
            .await?;
        for oid in old {
            if let Some(row) = attribute_assignedpageattributevalue::Entity::find_by_id(oid).one(txn).await? {
                if let Some(v) = attribute_attributevalue::Entity::find_by_id(row.value_id).one(txn).await? {
                    if v.attribute_id == a.attribute_id {
                        let dam: attribute_assignedpageattributevalue::ActiveModel = row.into();
                        dam.delete(txn).await?;
                    }
                }
            }
        }
        for (i, text) in a.values.iter().enumerate() {
            let vid = value_for(txn, a.attribute_id, text).await?;
            attribute_assignedpageattributevalue::ActiveModel {
                sort_order: Set(Some(i as i32)),
                value_id: Set(vid),
                page_id: Set(page_id),
                ..Default::default()
            }
            .insert(txn)
            .await?;
        }
    }
    Ok(())
}

/// Create a page (Django `pageCreate`).
#[allow(clippy::too_many_arguments)]
pub async fn create_page(
    db: &sea_orm::DatabaseConnection,
    page_type_id: i32,
    slug: Option<String>,
    title: Option<String>,
    content: Option<Value>,
    is_published: bool,
    published_at: Option<chrono::DateTime<Utc>>,
    seo_title: Option<String>,
    seo_description: Option<String>,
    attrs: Vec<PageAttrInput>,
) -> Result<i32> {
    let txn = db.begin().await?;
    if page_pagetype::Entity::find_by_id(page_type_id).one(&txn).await?.is_none() {
        return Err(fail(format!("page type {page_type_id} not found")));
    }
    let slug = slug
        .map(|s| normalize_slug(&s))
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| normalize_slug(&title.clone().unwrap_or_default()));
    if slug.is_empty() {
        return Err(fail("slug is required"));
    }
    if page_page::Entity::find()
        .filter(page_page::Column::Slug.eq(&slug))
        .one(&txn)
        .await?
        .is_some()
    {
        return Err(fail("page with this slug already exists"));
    }
    let t = Utc::now();
    let row = page_page::ActiveModel {
        slug: Set(slug),
        title: Set(title.unwrap_or_default()),
        content: Set(content),
        created_at: Set(t.into()),
        is_published: Set(is_published),
        published_at: Set(published_at.map(|d| d.into())),
        seo_description: Set(seo_description),
        seo_title: Set(seo_title),
        metadata: Set(json!({})),
        private_metadata: Set(json!({})),
        page_type_id: Set(page_type_id),
        search_index_dirty: Set(true),
        ..Default::default()
    }
    .insert(&txn)
    .await?;
    set_page_attributes(&txn, row.id, &attrs).await?;
    txn.commit().await?;
    Ok(row.id)
}

/// Update a page (Django `pageUpdate`).
#[allow(clippy::too_many_arguments)]
pub async fn update_page(
    db: &sea_orm::DatabaseConnection,
    id: i32,
    slug: Option<String>,
    title: Option<String>,
    content: Option<Value>,
    is_published: Option<bool>,
    published_at: Option<chrono::DateTime<Utc>>,
    seo_title: Option<String>,
    seo_description: Option<String>,
    attrs: Option<Vec<PageAttrInput>>,
) -> Result<()> {
    let txn = db.begin().await?;
    let p = page_page::Entity::find_by_id(id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("page {id} not found")))?;
    let mut dirty = false;
    let mut am: page_page::ActiveModel = p.into();
    if let Some(s) = slug {
        let s = normalize_slug(&s);
        if s.is_empty() {
            return Err(fail("slug is required"));
        }
        let clash = page_page::Entity::find()
            .select_only()
            .column(page_page::Column::Id)
            .filter(page_page::Column::Slug.eq(&s))
            .filter(page_page::Column::Id.ne(id))
            .into_tuple::<i32>()
            .one(&txn)
            .await?
            .is_some();
        if clash {
            return Err(fail("page with this slug already exists"));
        }
        am.slug = Set(s);
        dirty = true;
    }
    if let Some(t) = title {
        am.title = Set(t);
        dirty = true;
    }
    if let Some(c) = content {
        am.content = Set(Some(c));
        dirty = true;
    }
    if let Some(x) = is_published {
        am.is_published = Set(x);
    }
    if let Some(pa) = published_at {
        am.published_at = Set(Some(pa.into()));
    }
    if seo_title.is_some() {
        am.seo_title = Set(seo_title);
    }
    if seo_description.is_some() {
        am.seo_description = Set(seo_description);
    }
    let has_attr_updates = attrs.as_ref().map(|a| !a.is_empty()).unwrap_or(false);
    if dirty || has_attr_updates {
        am.search_index_dirty = Set(true);
    }
    am.update(&txn).await?;
    if let Some(a) = attrs {
        set_page_attributes(&txn, id, &a).await?;
    }
    txn.commit().await?;
    Ok(())
}

async fn delete_page_tx(txn: &impl sea_orm::ConnectionTrait, id: i32) -> Result<()> {
    let exists = txn
        .query_one(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT id FROM page_page WHERE id = $1 FOR UPDATE",
            [id.into()],
        ))
        .await?
        .is_some();
    if !exists {
        return Err(fail(format!("page {id} not found")));
    }
    // Collect file-type AttributeValue ids before removing assignments.
    let file_rows = txn
        .query_all(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT DISTINCT v.id FROM attribute_assignedpageattributevalue apav \
             JOIN attribute_attributevalue v ON v.id = apav.value_id \
             JOIN attribute_attribute a ON a.id = v.attribute_id \
             WHERE apav.page_id = $1 AND a.input_type = 'file'",
            [id.into()],
        ))
        .await?;
    let file_val_ids: Vec<i32> = file_rows
        .into_iter()
        .filter_map(|r| r.try_get::<i32>("", "id").ok())
        .collect();

    // Mark products and pages referencing this page as search_index_dirty.
    let ref_rows = txn
        .query_all(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT id FROM attribute_attributevalue WHERE reference_page_id = $1",
            [id.into()],
        ))
        .await?;
    let ref_val_ids: Vec<i32> = ref_rows
        .into_iter()
        .filter_map(|r| r.try_get::<i32>("", "id").ok())
        .collect();
    if !ref_val_ids.is_empty() {
        txn.execute(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "UPDATE product_product SET search_index_dirty = TRUE WHERE id IN (\
               SELECT ap.product_id FROM attribute_assignedproductattributevalue ap WHERE ap.value_id = ANY($1) \
               UNION \
               SELECT pv.product_id FROM attribute_assignedvariantattributevalue av \
               JOIN product_productvariant pv ON pv.id = av.variant_id WHERE av.value_id = ANY($1)\
             )",
            [ref_val_ids.clone().into()],
        ))
        .await?;
        txn.execute(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "UPDATE page_page SET search_index_dirty = TRUE WHERE id <> $2 AND id IN (\
               SELECT ap.page_id FROM attribute_assignedpageattributevalue ap WHERE ap.value_id = ANY($1)\
             )",
            [ref_val_ids.clone().into(), id.into()],
        ))
        .await?;
        for table in [
            "attribute_assignedproductattributevalue",
            "attribute_assignedvariantattributevalue",
            "attribute_assignedpageattributevalue",
            "attribute_assigneduserattributevalue",
        ] {
            txn.execute(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                format!("DELETE FROM {table} WHERE value_id = ANY($1)"),
                [ref_val_ids.clone().into()],
            ))
            .await?;
        }
        txn.execute(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "DELETE FROM attribute_attributevaluetranslation WHERE attribute_value_id = ANY($1)",
            [ref_val_ids.clone().into()],
        ))
        .await?;
        txn.execute(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "DELETE FROM attribute_attributevalue WHERE id = ANY($1)",
            [ref_val_ids.into()],
        ))
        .await?;
    }

    attribute_assignedpageattributevalue::Entity::delete_many()
        .filter(attribute_assignedpageattributevalue::Column::PageId.eq(id))
        .exec(txn)
        .await?;

    if !file_val_ids.is_empty() {
        let orphan_rows = txn
            .query_all(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT id FROM attribute_attributevalue v WHERE v.id = ANY($1) \
                 AND NOT EXISTS (SELECT 1 FROM attribute_assignedpageattributevalue ap WHERE ap.value_id = v.id) \
                 AND NOT EXISTS (SELECT 1 FROM attribute_assignedproductattributevalue ap WHERE ap.value_id = v.id) \
                 AND NOT EXISTS (SELECT 1 FROM attribute_assignedvariantattributevalue av WHERE av.value_id = v.id) \
                 AND NOT EXISTS (SELECT 1 FROM attribute_assigneduserattributevalue au WHERE au.value_id = v.id)",
                [file_val_ids.into()],
            ))
            .await?;
        let orphan_ids: Vec<i32> = orphan_rows
            .into_iter()
            .filter_map(|r| r.try_get::<i32>("", "id").ok())
            .collect();
        if !orphan_ids.is_empty() {
            txn.execute(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "DELETE FROM attribute_attributevaluetranslation WHERE attribute_value_id = ANY($1)",
                [orphan_ids.clone().into()],
            ))
            .await?;
            txn.execute(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "DELETE FROM attribute_attributevalue WHERE id = ANY($1)",
                [orphan_ids.into()],
            ))
            .await?;
        }
    }

    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE menu_menuitem SET page_id = NULL WHERE page_id = $1",
        [id.into()],
    ))
    .await?;
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "DELETE FROM page_pagetranslation WHERE page_id = $1",
        [id.into()],
    ))
    .await?;
    if let Some(p) = page_page::Entity::find_by_id(id).one(txn).await? {
        let am: page_page::ActiveModel = p.into();
        am.delete(txn).await?;
    }
    Ok(())
}

/// Delete a page with its attribute rows, file values, and reference cleanup (Django `pageDelete`).
pub async fn delete_page(db: &sea_orm::DatabaseConnection, id: i32) -> Result<()> {
    let txn = db.begin().await?;
    delete_page_tx(&txn, id).await?;
    txn.commit().await?;
    Ok(())
}

/// Bulk publish toggle (Django `pageBulkPublish`).
pub async fn bulk_publish_pages(db: &sea_orm::DatabaseConnection, ids: &[i32], published: bool) -> Result<i32> {
    let txn = db.begin().await?;
    let mut n = 0;
    for id in ids {
        if let Some(p) = page_page::Entity::find_by_id(*id)
            .lock(LockType::Update)
            .one(&txn)
            .await?
        {
            let mut am: page_page::ActiveModel = p.into();
            am.is_published = Set(published);
            if published {
                am.published_at = Set(Some(Utc::now().into()));
            }
            am.update(&txn).await?;
            n += 1;
        }
    }
    txn.commit().await?;
    Ok(n)
}

// ------------------------------------------------------------- page types --

/// Create a page type with attribute links (Django `pageTypeCreate`).
pub async fn create_page_type(
    db: &sea_orm::DatabaseConnection,
    name: Option<String>,
    slug: Option<String>,
    attributes: Vec<i32>,
) -> Result<i32> {
    let name = name.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).ok_or_else(|| fail("name is required"))?;
    let txn = db.begin().await?;
    let explicit_slug = slug.map(|s| normalize_slug(&s)).filter(|s| !s.is_empty());
    let slug = match explicit_slug {
        Some(s) => {
            if page_pagetype::Entity::find()
                .filter(page_pagetype::Column::Slug.eq(&s))
                .one(&txn)
                .await?
                .is_some()
            {
                return Err(fail("page type with this slug already exists"));
            }
            s
        }
        None => {
            let base = slugify(&name);
            let mut candidate = base.clone();
            let mut n = 2i32;
            while page_pagetype::Entity::find()
                .filter(page_pagetype::Column::Slug.eq(&candidate))
                .one(&txn)
                .await?
                .is_some()
            {
                candidate = format!("{base}-{n}");
                n += 1;
            }
            candidate
        }
    };
    let mut seen_attrs = std::collections::HashSet::new();
    for aid in &attributes {
        if !seen_attrs.insert(*aid) {
            return Err(fail(format!("duplicate attribute {aid}")));
        }
        let Some(attr) = attribute_attribute::Entity::find_by_id(*aid).one(&txn).await? else {
            return Err(fail(format!("attribute {aid} not found")));
        };
        if attr.r#type != "page-type" {
            return Err(fail("Only page attributes can be assigned to a page type."));
        }
    }
    let row = page_pagetype::ActiveModel {
        metadata: Set(json!({})),
        private_metadata: Set(json!({})),
        name: Set(name),
        slug: Set(slug),
        ..Default::default()
    }
    .insert(&txn)
    .await?;
    for (i, aid) in attributes.iter().enumerate() {
        attribute_attributepage::ActiveModel {
            sort_order: Set(Some(i as i32)),
            attribute_id: Set(*aid),
            page_type_id: Set(row.id),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
    }
    txn.commit().await?;
    Ok(row.id)
}

/// Update a page type (Django `pageTypeUpdate`).
pub async fn update_page_type(
    db: &sea_orm::DatabaseConnection,
    id: i32,
    name: Option<String>,
    slug: Option<String>,
    add_attributes: Vec<i32>,
    remove_attributes: Vec<i32>,
) -> Result<()> {
    let txn = db.begin().await?;
    let pt = page_pagetype::Entity::find_by_id(id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("page type {id} not found")))?;
    if !add_attributes.is_empty() && !remove_attributes.is_empty() {
        let remove_set: std::collections::HashSet<i32> =
            remove_attributes.iter().copied().collect();
        if add_attributes.iter().any(|a| remove_set.contains(a)) {
            return Err(fail("Cannot add and remove the same attribute (duplicate input item)."));
        }
    }
    let mut should_mark_dirty = !remove_attributes.is_empty();
    let mut am: page_pagetype::ActiveModel = pt.into();
    if let Some(n) = name {
        if n.trim().is_empty() {
            return Err(fail("name is required"));
        }
        am.name = Set(n.trim().to_string());
        should_mark_dirty = true;
    }
    if let Some(s) = slug {
        let s = normalize_slug(&s);
        if s.is_empty() {
            return Err(fail("slug is required"));
        }
        let clash = page_pagetype::Entity::find()
            .select_only()
            .column(page_pagetype::Column::Id)
            .filter(page_pagetype::Column::Slug.eq(&s))
            .filter(page_pagetype::Column::Id.ne(id))
            .into_tuple::<i32>()
            .one(&txn)
            .await?
            .is_some();
        if clash {
            return Err(fail("page type with this slug already exists"));
        }
        am.slug = Set(s);
        should_mark_dirty = true;
    }
    for aid in &add_attributes {
        let Some(attr) = attribute_attribute::Entity::find_by_id(*aid).one(&txn).await? else {
            return Err(fail(format!("attribute {aid} not found")));
        };
        if attr.r#type != "page-type" {
            return Err(fail("Only page attributes can be assigned to a page type."));
        }
    }
    for aid in &remove_attributes {
        let Some(attr) = attribute_attribute::Entity::find_by_id(*aid).one(&txn).await? else {
            return Err(fail(format!("attribute {aid} not found")));
        };
        if attr.r#type != "page-type" {
            return Err(fail("Only page attributes can be assigned to a page type."));
        }
    }
    am.update(&txn).await?;
    let mut max_sort: i32 = attribute_attributepage::Entity::find()
        .select_only()
        .column(attribute_attributepage::Column::SortOrder)
        .filter(attribute_attributepage::Column::PageTypeId.eq(id))
        .filter(attribute_attributepage::Column::SortOrder.is_not_null())
        .order_by_desc(attribute_attributepage::Column::SortOrder)
        .into_tuple::<Option<i32>>()
        .one(&txn)
        .await?
        .flatten()
        .unwrap_or(-1);
    let mut seen_add = std::collections::HashSet::new();
    for aid in &add_attributes {
        if !seen_add.insert(*aid) {
            continue;
        }
        let exists = attribute_attributepage::Entity::find()
            .filter(attribute_attributepage::Column::PageTypeId.eq(id))
            .filter(attribute_attributepage::Column::AttributeId.eq(*aid))
            .one(&txn)
            .await?
            .is_some();
        if !exists {
            max_sort += 1;
            attribute_attributepage::ActiveModel {
                sort_order: Set(Some(max_sort)),
                attribute_id: Set(*aid),
                page_type_id: Set(id),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
    }
    if !remove_attributes.is_empty() {
        attribute_attributepage::Entity::delete_many()
            .filter(attribute_attributepage::Column::PageTypeId.eq(id))
            .filter(attribute_attributepage::Column::AttributeId.is_in(remove_attributes))
            .exec(&txn)
            .await?;
    }
    if should_mark_dirty {
        let st = sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "UPDATE page_page SET search_index_dirty = TRUE WHERE page_type_id = $1",
            [id.into()],
        );
        txn.execute(st).await?;
    }
    txn.commit().await?;
    Ok(())
}

/// Delete a page type and cascade-delete its pages (Django `pageTypeDelete`).
pub async fn delete_page_type(db: &sea_orm::DatabaseConnection, id: i32) -> Result<()> {
    let txn = db.begin().await?;
    let Some(pt) = page_pagetype::Entity::find_by_id(id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
    else {
        return Err(fail(format!("page type {id} not found")));
    };
    let page_ids: Vec<i32> = page_page::Entity::find()
        .select_only()
        .column(page_page::Column::Id)
        .filter(page_page::Column::PageTypeId.eq(id))
        .into_tuple()
        .all(&txn)
        .await?;
    for pid in page_ids {
        delete_page_tx(&txn, pid).await?;
    }
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE site_sitesettings SET refund_reason_reference_type_id = NULL \
         WHERE refund_reason_reference_type_id = $1",
        [id.into()],
    ))
    .await?;
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE site_sitesettings SET return_reason_reference_type_id = NULL \
         WHERE return_reason_reference_type_id = $1",
        [id.into()],
    ))
    .await?;
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "DELETE FROM attribute_attribute_reference_page_types WHERE pagetype_id = $1",
        [id.into()],
    ))
    .await?;
    attribute_attributepage::Entity::delete_many()
        .filter(attribute_attributepage::Column::PageTypeId.eq(id))
        .exec(&txn)
        .await?;
    let am: page_pagetype::ActiveModel = pt.into();
    am.delete(&txn).await?;
    txn.commit().await?;
    Ok(())
}

/// Reorder a page type's attributes (Django `pageTypeReorderAttributes`, relative delta).
pub async fn reorder_page_type_attributes(
    db: &sea_orm::DatabaseConnection,
    page_type_id: i32,
    moves: Vec<(i32, i32)>,
) -> Result<()> {
    let txn = db.begin().await?;
    if page_pagetype::Entity::find_by_id(page_type_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .is_none()
    {
        return Err(fail(format!("page type {page_type_id} not found")));
    }
    let links: Vec<attribute_attributepage::Model> = attribute_attributepage::Entity::find()
        .filter(attribute_attributepage::Column::PageTypeId.eq(page_type_id))
        .order_by_asc(attribute_attributepage::Column::Id)
        .lock(LockType::Update)
        .all(&txn)
        .await?;
    let mut sortable: Vec<(bool, i32, i32)> = links
        .iter()
        .map(|l| (l.sort_order.is_none(), l.sort_order.unwrap_or(0), l.attribute_id))
        .collect();
    sortable.sort();
    let mut ordered: Vec<i32> = sortable.into_iter().map(|(_, _, aid)| aid).collect();
    let valid: std::collections::HashSet<i32> = ordered.iter().copied().collect();
    for (attr_id, _) in &moves {
        if !valid.contains(attr_id) {
            return Err(fail(format!(
                "attribute {attr_id} not found on page type {page_type_id}"
            )));
        }
    }
    for (attr_id, delta) in moves {
        apply_relative_move(&mut ordered, attr_id, delta);
    }
    let by_attr: std::collections::HashMap<i32, attribute_attributepage::Model> =
        links.into_iter().map(|l| (l.attribute_id, l)).collect();
    for (idx, aid) in ordered.into_iter().enumerate() {
        let model = by_attr[&aid].clone();
        let new_sort = Some(idx as i32);
        if model.sort_order != new_sort {
            let mut am: attribute_attributepage::ActiveModel = model.into();
            am.sort_order = Set(new_sort);
            am.update(&txn).await?;
        }
    }
    txn.commit().await?;
    Ok(())
}

/// Reorder one page's attribute values (Django `pageReorderAttributeValues`, relative delta).
pub async fn reorder_page_attribute_values(
    db: &sea_orm::DatabaseConnection,
    page_id: i32,
    attribute_id: i32,
    moves: Vec<(i32, i32)>,
) -> Result<()> {
    let txn = db.begin().await?;
    if page_page::Entity::find_by_id(page_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .is_none()
    {
        return Err(fail(format!("page {page_id} not found")));
    }
    if attribute_attribute::Entity::find_by_id(attribute_id)
        .select_only()
        .column(attribute_attribute::Column::Id)
        .into_tuple::<i32>()
        .one(&txn)
        .await?
        .is_none()
    {
        return Err(fail(format!("attribute {attribute_id} not found")));
    }
    let assigned_rows = txn
        .query_all(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT ap.id, ap.value_id, ap.sort_order \
             FROM attribute_assignedpageattributevalue ap \
             JOIN attribute_attributevalue v ON v.id = ap.value_id \
             WHERE ap.page_id = $1 AND v.attribute_id = $2 \
             ORDER BY ap.sort_order ASC NULLS LAST, ap.id ASC \
             FOR UPDATE OF ap",
            [page_id.into(), attribute_id.into()],
        ))
        .await?;
    let mut ordered: Vec<i32> = Vec::with_capacity(assigned_rows.len());
    let mut row_by_value: std::collections::HashMap<i32, (i32, Option<i32>)> =
        std::collections::HashMap::with_capacity(assigned_rows.len());
    for r in assigned_rows {
        let row_id: i32 = r.try_get("", "id")?;
        let value_id: i32 = r.try_get("", "value_id")?;
        let sort_order: Option<i32> = r.try_get("", "sort_order")?;
        ordered.push(value_id);
        row_by_value.insert(value_id, (row_id, sort_order));
    }
    for (value_id, _) in &moves {
        if !row_by_value.contains_key(value_id) {
            return Err(fail(format!(
                "attribute value {value_id} not found for attribute {attribute_id} on page {page_id}"
            )));
        }
    }
    for (value_id, delta) in moves {
        apply_relative_move(&mut ordered, value_id, delta);
    }
    for (idx, value_id) in ordered.into_iter().enumerate() {
        let (row_id, old_sort) = row_by_value[&value_id];
        let new_sort = Some(idx as i32);
        if old_sort != new_sort {
            txn.execute(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "UPDATE attribute_assignedpageattributevalue SET sort_order = $1 WHERE id = $2",
                [new_sort.into(), row_id.into()],
            ))
            .await?;
        }
    }
    txn.commit().await?;
    Ok(())
}
