//! GraphQL Output Object, SimpleObject, ComplexObject, Union, and Interface types.

use async_graphql::*;
use chrono::{DateTime, Utc};

use super::enums::*;
use super::inputs::*;
use super::scalars::*;

/// Emit a field-level error with its full GraphQL `path` while letting the
/// nullable field return `None` (emits explicit JSON `null` instead of omitting
/// the key).
fn add_error_with_path(ctx: &Context<'_>, err: Error) {
    let mut se = err.into_server_error(ctx.item.pos);
    let mut path = Vec::new();
    let mut cur = ctx.path_node.as_ref();
    while let Some(node) = cur {
        path.push(match node.segment {
            QueryPathSegment::Name(name) => PathSegment::Field(name.to_string()),
            QueryPathSegment::Index(idx) => PathSegment::Index(idx),
        });
        cur = node.parent;
    }
    path.reverse();
    se.path = path;
    ctx.add_error(se);
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "AccountUpdate")]
pub struct AccountUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

    #[graphql(name = "user")]
    pub user: Option<User>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AddressCreate")]
pub struct AddressCreate {

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

    #[graphql(name = "address")]
    pub address: Option<crate::order::GqlAddress>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AddressDelete")]
pub struct AddressDelete {

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AddressSetDefault")]
pub struct AddressSetDefault {

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AddressUpdate")]
pub struct AddressUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

    #[graphql(name = "address")]
    pub address: Option<crate::order::GqlAddress>,

    #[graphql(name = "user")]
    pub user: Option<User>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AddressValidationData")]
pub struct AddressValidationData {

    #[graphql(name = "allowedFields")]
    pub allowed_fields: Vec<String>,

    #[graphql(name = "countryAreaChoices")]
    pub country_area_choices: Vec<ChoiceValue>,

    #[graphql(name = "countryCode")]
    pub country_code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Allocation")]
pub struct Allocation {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "quantity")]
    pub quantity: Option<i32>,

    #[graphql(name = "warehouse")]
    pub warehouse: Option<Warehouse>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "App", complex)]
pub struct App {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "identifier")]
    pub identifier: Option<String>,

    #[graphql(name = "permissions")]
    pub permissions: Vec<crate::commerce::GqlPermission>,

    #[graphql(name = "created")]
    pub created: Option<DateTime<Utc>>,

    #[graphql(name = "isActive")]
    pub is_active: Option<bool>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

    #[graphql(name = "tokens")]
    pub tokens: Vec<AppToken>,

    #[graphql(name = "webhooks")]
    pub webhooks: Vec<Webhook>,

    #[graphql(name = "aboutApp")]
    pub about_app: Option<String>,

    #[graphql(name = "dataPrivacyUrl")]
    pub data_privacy_url: Option<String>,

    #[graphql(name = "homepageUrl")]
    pub homepage_url: Option<String>,

    #[graphql(name = "supportUrl")]
    pub support_url: Option<String>,

    #[graphql(name = "appUrl")]
    pub app_url: Option<String>,

    #[graphql(name = "manifestUrl")]
    pub manifest_url: Option<String>,

    #[graphql(name = "version")]
    pub version: Option<String>,

    #[graphql(name = "accessToken")]
    pub access_token: Option<String>,

    #[graphql(name = "author")]
    pub author: Option<String>,

    #[graphql(name = "brand")]
    pub brand: Option<crate::apps::GqlAppBrand>,

    #[graphql(name = "deprecationReason")]
    pub deprecation_reason: Option<String>,

}


#[ComplexObject]
impl App {

    #[graphql(name = "dataPrivacy")]
    async fn data_privacy(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let aid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::app_app::Entity::find_by_id(aid)
            .select_only()
            .column(saleor_rustify_db::entities::app_app::Column::DataPrivacy)
            .into_tuple::<Option<String>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()
    }

    #[graphql(name = "configurationUrl")]
    async fn configuration_url(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let aid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::app_app::Entity::find_by_id(aid)
            .select_only()
            .column(saleor_rustify_db::entities::app_app::Column::ConfigurationUrl)
            .into_tuple::<Option<String>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()
    }

    #[graphql(name = "problems")]
    async fn problems(&self, ctx: &Context<'_>, #[graphql(name = "limit")] limit: Option<GenPositiveInt>) -> Result<Vec<AppProblem>> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return Ok(vec![]);
        };
        let Some(aid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else {
            return Ok(vec![]);
        };
        let mut allowed = crate::account::require_any_perm(ctx, &["manage_apps"]).await.is_ok();
        if !allowed {
            if let Ok(token) = crate::account::bearer_token(ctx) {
                if let Ok(Some(app)) = saleor_rustify_db::apps::verify_app_token(db, &token).await {
                    if app.app_id == aid {
                        allowed = true;
                    }
                }
            }
        }
        if !allowed {
            return Err(crate::common::permission_denied(&["manage_apps"]));
        }
        if let Some(l) = limit.as_ref() {
            if l.0 > 100 {
                return Err(crate::common::graphql_error("Limit must be between 1 and 100."));
            }
        }
        let lim = limit.map(|l| l.0).unwrap_or(100) as i64;
        use sea_orm::{ConnectionTrait, Statement};
        let rows = db
            .query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT id, created_at, updated_at, count, is_critical, dismissed, dismissed_by_user_id, dismissed_by_user_email, message, key \
                 FROM app_appproblem \
                 WHERE app_id = $1::int \
                 ORDER BY created_at DESC, id DESC \
                 LIMIT $2::bigint",
                [aid.into(), lim.into()],
            ))
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        Ok(rows
            .into_iter()
            .filter_map(|r| {
                let pid = r.try_get::<i32>("", "id").ok()?;
                let dismissed_flag = r.try_get::<bool>("", "dismissed").unwrap_or(false);
                let dismissed_uid = r.try_get::<Option<i32>>("", "dismissed_by_user_id").ok().flatten();
                let dismissed_email = r.try_get::<Option<String>>("", "dismissed_by_user_email").ok().flatten();
                let dismissed = if dismissed_flag {
                    let by = if dismissed_uid.is_some() || dismissed_email.is_some() {
                        "USER"
                    } else {
                        "APP"
                    };
                    Some(AppProblemDismissed {
                        by: Some(by.to_string()),
                        user_email: dismissed_email,
                        user_id: dismissed_uid,
                    })
                } else {
                    None
                };
                Some(AppProblem {
                    id: Some(ID(crate::common::gid("AppProblem", pid))),
                    created_at: r
                        .try_get::<chrono::DateTime<chrono::FixedOffset>>("", "created_at")
                        .ok()
                        .map(|d| d.with_timezone(&Utc)),
                    updated_at: r
                        .try_get::<chrono::DateTime<chrono::FixedOffset>>("", "updated_at")
                        .ok()
                        .map(|d| d.with_timezone(&Utc)),
                    count: r.try_get::<i32>("", "count").ok(),
                    is_critical: r.try_get::<bool>("", "is_critical").ok(),
                    dismissed,
                    message: r.try_get::<String>("", "message").ok(),
                    key: r.try_get::<String>("", "key").ok(),
                })
            })
            .collect())
    }

    #[graphql(name = "requiredSaleorVersion")]
    async fn required_saleor_version(
        &self,
        _ctx: &Context<'_>,
    ) -> Option<crate::apps::GqlAppManifestRequiredSaleorVersion> {
        None
    }

    #[graphql(name = "extensions")]
    async fn extensions(&self, ctx: &Context<'_>) -> Vec<crate::apps::GqlAppExtension> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return vec![];
        };
        let Some(aid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else {
            return vec![];
        };
        crate::apps::load_extensions_for_app(db, aid).await.unwrap_or_default()
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppActivate")]
pub struct AppActivate {

    #[graphql(name = "app")]
    pub app: Option<App>,

    #[graphql(name = "errors")]
    pub errors: Vec<AppError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppCountableEdge")]
pub struct AppCountableEdge {

    #[graphql(name = "node")]
    pub node: Option<App>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppCreate")]
pub struct AppCreate {

    #[graphql(name = "authToken")]
    pub auth_token: Option<String>,

    #[graphql(name = "errors")]
    pub errors: Vec<AppError>,

    #[graphql(name = "app")]
    pub app: Option<App>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppDeactivate")]
pub struct AppDeactivate {

    #[graphql(name = "app")]
    pub app: Option<App>,

    #[graphql(name = "errors")]
    pub errors: Vec<AppError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppDelete")]
pub struct AppDelete {

    #[graphql(name = "errors")]
    pub errors: Vec<AppError>,

    #[graphql(name = "app")]
    pub app: Option<App>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppDeleteFailedInstallation")]
pub struct AppDeleteFailedInstallation {

    #[graphql(name = "errors")]
    pub errors: Vec<AppError>,

    #[graphql(name = "appInstallation")]
    pub app_installation: Option<AppInstallation>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppError")]
pub struct AppError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "permissions")]
    pub permissions: Vec<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppExtensionCountableEdge")]
pub struct AppExtensionCountableEdge {

    #[graphql(name = "node")]
    pub node: Option<crate::apps::GqlAppExtension>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppFetchManifest")]
pub struct AppFetchManifest {

    #[graphql(name = "manifest")]
    pub manifest: Option<Manifest>,

    #[graphql(name = "errors")]
    pub errors: Vec<AppError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppInstall")]
pub struct AppInstall {

    #[graphql(name = "errors")]
    pub errors: Vec<AppError>,

    #[graphql(name = "appInstallation")]
    pub app_installation: Option<AppInstallation>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppInstallation", complex)]
pub struct AppInstallation {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "status")]
    pub status: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "appName")]
    pub app_name: Option<String>,

    #[graphql(name = "manifestUrl")]
    pub manifest_url: Option<String>,

    #[graphql(name = "brand")]
    pub brand: Option<crate::apps::GqlAppBrand>,

}


#[ComplexObject]
impl AppInstallation {

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppManifestBrand")]
pub struct AppManifestBrand {

    #[graphql(name = "logo")]
    pub logo: Option<AppManifestBrandLogo>,

}


#[derive(Clone, Default)]
pub struct AppManifestBrandLogo;


#[Object(name = "AppManifestBrandLogo")]
impl AppManifestBrandLogo {

    async fn default(&self, #[graphql(name = "size")] _arg_size: Option<i32>, #[graphql(name = "format")] _arg_format: Option<crate::apps::IconThumbnailFormatEnum>) -> Option<String> {

        None

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppManifestExtension")]
pub struct AppManifestExtension {

    #[graphql(name = "permissions")]
    pub permissions: Vec<crate::commerce::GqlPermission>,

    #[graphql(name = "label")]
    pub label: Option<String>,

    #[graphql(name = "url")]
    pub url: Option<String>,

    #[graphql(name = "mountName")]
    pub mount_name: Option<String>,

    #[graphql(name = "targetName")]
    pub target_name: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppProblem")]
pub struct AppProblem {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "createdAt")]
    pub created_at: Option<DateTime<Utc>>,

    #[graphql(name = "updatedAt")]
    pub updated_at: Option<DateTime<Utc>>,

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "isCritical")]
    pub is_critical: Option<bool>,

    #[graphql(name = "dismissed")]
    pub dismissed: Option<AppProblemDismissed>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "key")]
    pub key: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppProblemDismiss")]
pub struct AppProblemDismiss {

    #[graphql(name = "errors")]
    pub errors: Vec<AppProblemDismissError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppProblemDismissError", complex)]
pub struct AppProblemDismissError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

}

#[ComplexObject]
impl AppProblemDismissError {
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppProblemDismissed", complex)]
pub struct AppProblemDismissed {

    #[graphql(name = "by")]
    pub by: Option<String>,

    #[graphql(skip)]
    pub user_email: Option<String>,

    #[graphql(skip)]
    pub user_id: Option<i32>,

}

#[ComplexObject]
impl AppProblemDismissed {
    #[graphql(name = "userEmail")]
    async fn user_email(&self, ctx: &Context<'_>) -> Result<Option<String>> {
        // Saleor AUTHENTICATED_STAFF_USER: an active authenticated user that is
        // staff or superuser. Apps and non-staff callers are rejected.
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return Err(crate::common::permission_denied(&[]));
        };
        let Ok((uid, _)) = crate::account::requester(ctx, db).await else {
            return Err(crate::common::permission_denied(&[]));
        };
        let user = {
            use sea_orm::EntityTrait;
            saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        };
        match user {
            Some(u) if u.is_staff || u.is_superuser => Ok(self.user_email.clone()),
            _ => Err(crate::common::permission_denied(&[])),
        }
    }

    #[graphql(name = "user")]
    async fn user(&self, ctx: &Context<'_>) -> Result<Option<User>> {
        crate::account::require_perm(ctx, "manage_staff").await?;
        let Some(uid) = self.user_id else {
            return Ok(None);
        };
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return Ok(None);
        };
        Ok(crate::account::assemble_user(db, uid, &uid.to_string()).await.ok())
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppRetryInstall")]
pub struct AppRetryInstall {

    #[graphql(name = "errors")]
    pub errors: Vec<AppError>,

    #[graphql(name = "appInstallation")]
    pub app_installation: Option<AppInstallation>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppToken")]
pub struct AppToken {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "authToken")]
    pub auth_token: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppTokenCreate")]
pub struct AppTokenCreate {

    #[graphql(name = "authToken")]
    pub auth_token: Option<String>,

    #[graphql(name = "errors")]
    pub errors: Vec<AppError>,

    #[graphql(name = "appToken")]
    pub app_token: Option<AppToken>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppTokenDelete")]
pub struct AppTokenDelete {

    #[graphql(name = "errors")]
    pub errors: Vec<AppError>,

    #[graphql(name = "appToken")]
    pub app_token: Option<AppToken>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AppUpdate")]
pub struct AppUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<AppError>,

    #[graphql(name = "app")]
    pub app: Option<App>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedBooleanAttribute", complex)]
pub struct AssignedBooleanAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<bool>,

}


#[ComplexObject]
impl AssignedBooleanAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedChoiceAttributeValue", complex)]
pub struct AssignedChoiceAttributeValue {

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

}

#[ComplexObject]
impl AssignedChoiceAttributeValue {
    #[graphql(name = "translation")]
    async fn translation(&self, #[graphql(name = "languageCode")] _lang: LanguageCodeEnum) -> Option<String> {
        self.name.clone()
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedDateAttribute", complex)]
pub struct AssignedDateAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<DateTime<Utc>>,

}


#[ComplexObject]
impl AssignedDateAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedDateTimeAttribute", complex)]
pub struct AssignedDateTimeAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<DateTime<Utc>>,

}


#[ComplexObject]
impl AssignedDateTimeAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedFileAttribute", complex)]
pub struct AssignedFileAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<File>,

}


#[ComplexObject]
impl AssignedFileAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedMultiCategoryReferenceAttribute", complex)]
pub struct AssignedMultiCategoryReferenceAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Vec<Category>,

}


#[ComplexObject]
impl AssignedMultiCategoryReferenceAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedMultiChoiceAttribute", complex)]
pub struct AssignedMultiChoiceAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Vec<AssignedChoiceAttributeValue>,

}


#[ComplexObject]
impl AssignedMultiChoiceAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedMultiCollectionReferenceAttribute", complex)]
pub struct AssignedMultiCollectionReferenceAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Vec<Collection>,

}


#[ComplexObject]
impl AssignedMultiCollectionReferenceAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedMultiPageReferenceAttribute", complex)]
pub struct AssignedMultiPageReferenceAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Vec<Page>,

}


#[ComplexObject]
impl AssignedMultiPageReferenceAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedMultiProductReferenceAttribute", complex)]
pub struct AssignedMultiProductReferenceAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Vec<Product>,

}


#[ComplexObject]
impl AssignedMultiProductReferenceAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedMultiProductVariantReferenceAttribute", complex)]
pub struct AssignedMultiProductVariantReferenceAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Vec<ProductVariant>,

}


#[ComplexObject]
impl AssignedMultiProductVariantReferenceAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedNumericAttribute", complex)]
pub struct AssignedNumericAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<f64>,

}


#[ComplexObject]
impl AssignedNumericAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedPlainTextAttribute", complex)]
pub struct AssignedPlainTextAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<String>,

}


#[ComplexObject]
impl AssignedPlainTextAttribute {

    #[graphql(name = "translation")]
    async fn translation(&self, #[graphql(name = "languageCode")] _lang: LanguageCodeEnum) -> Option<String> {
        self.value.clone()
    }

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedSingleCategoryReferenceAttribute", complex)]
pub struct AssignedSingleCategoryReferenceAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<Category>,

}


#[ComplexObject]
impl AssignedSingleCategoryReferenceAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedSingleChoiceAttribute", complex)]
pub struct AssignedSingleChoiceAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<AssignedChoiceAttributeValue>,

}


#[ComplexObject]
impl AssignedSingleChoiceAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedSingleCollectionReferenceAttribute", complex)]
pub struct AssignedSingleCollectionReferenceAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<Collection>,

}


#[ComplexObject]
impl AssignedSingleCollectionReferenceAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedSinglePageReferenceAttribute", complex)]
pub struct AssignedSinglePageReferenceAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<Page>,

}


#[ComplexObject]
impl AssignedSinglePageReferenceAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedSingleProductReferenceAttribute", complex)]
pub struct AssignedSingleProductReferenceAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<Product>,

}


#[ComplexObject]
impl AssignedSingleProductReferenceAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedSingleProductVariantReferenceAttribute", complex)]
pub struct AssignedSingleProductVariantReferenceAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<ProductVariant>,

}


#[ComplexObject]
impl AssignedSingleProductVariantReferenceAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedSwatchAttribute", complex)]
pub struct AssignedSwatchAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<AssignedSwatchAttributeValue>,

}


#[ComplexObject]
impl AssignedSwatchAttribute {

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedSwatchAttributeValue")]
pub struct AssignedSwatchAttributeValue {

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "hexColor")]
    pub hex_color: Option<String>,

    #[graphql(name = "file")]
    pub file: Option<File>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedTextAttribute", complex)]
pub struct AssignedTextAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "value")]
    pub value: Option<serde_json::Value>,

}


#[ComplexObject]
impl AssignedTextAttribute {

    #[graphql(name = "translation")]
    async fn translation(&self, #[graphql(name = "languageCode")] _lang: LanguageCodeEnum) -> Option<serde_json::Value> {
        self.value.clone()
    }

    pub async fn gen_iface_attribute(&self) -> Option<Attribute> {

        self.attribute.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AssignedVariantAttribute")]
pub struct AssignedVariantAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "variantSelection")]
    pub variant_selection: Option<bool>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Attribute", complex)]
pub struct Attribute {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "inputType")]
    pub input_type: Option<String>,

    #[graphql(name = "entityType")]
    pub entity_type: Option<String>,

    #[graphql(skip)]
    pub reference_types: Vec<ReferenceType>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

    #[graphql(name = "unit")]
    pub unit: Option<String>,

    #[graphql(name = "valueRequired")]
    pub value_required: Option<bool>,

    #[graphql(name = "visibleInStorefront")]
    pub visible_in_storefront: Option<bool>,

    #[graphql(name = "filterableInStorefront")]
    pub filterable_in_storefront: Option<bool>,

    #[graphql(name = "availableInGrid")]
    pub available_in_grid: Option<bool>,

    #[graphql(name = "storefrontSearchPosition")]
    pub storefront_search_position: Option<i32>,

    #[graphql(name = "withChoices")]
    pub with_choices: Option<bool>,

}


#[ComplexObject]
impl Attribute {

    #[graphql(name = "referenceTypes")]
    async fn reference_types(&self, limit: Option<i32>) -> Vec<ReferenceType> {
        match limit {
            Some(l) if l >= 0 => self.reference_types.iter().take(l as usize).cloned().collect(),
            _ => self.reference_types.clone(),
        }
    }

    #[graphql(name = "filterableInDashboard")]
    async fn filterable_in_dashboard(&self, ctx: &Context<'_>) -> Option<bool> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let aid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::attribute_attribute::Entity::find_by_id(aid)
            .select_only()
            .column(saleor_rustify_db::entities::attribute_attribute::Column::FilterableInDashboard)
            .into_tuple::<bool>()
            .one(db)
            .await
            .ok()
            .flatten()
    }

    #[graphql(name = "externalReference")]
    async fn external_reference(&self, ctx: &Context<'_>) -> Option<String> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return None };
        let Some(aid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else { return None };
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::attribute_attribute::Entity::find_by_id(aid)
            .select_only().column(saleor_rustify_db::entities::attribute_attribute::Column::ExternalReference)
            .into_tuple::<Option<String>>().one(db).await.ok().flatten().flatten()
    }

    #[graphql(name = "choices")]
    async fn choices(&self, ctx: &Context<'_>, #[graphql(name = "sortBy")] _arg_sort_by: Option<AttributeChoicesSortingInput>, #[graphql(name = "filter")] _arg_filter: Option<AttributeValueFilterInput>, #[graphql(name = "where")] _arg_where: Option<AttributeValueWhereInput>, #[graphql(name = "search")] _arg_search: Option<String>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<AttributeValueCountableConnection> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let gid = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        let search = _arg_search.clone();
        crate::catalog::attribute_choices(&db, &gid, search, _arg_first.clone(), _arg_after.clone()).await
    }

    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<AttributeTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::attribute_translation(&db, eid, lang).await
    }

    }

    #[graphql(name = "productTypes")]
    async fn product_types(&self, ctx: &Context<'_>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<ProductTypeCountableConnection> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let gid = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        crate::catalog::attribute_assigned_types(&db, &gid, false).await
    }

    }

    #[graphql(name = "productVariantTypes")]
    async fn product_variant_types(&self, ctx: &Context<'_>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<ProductTypeCountableConnection> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let gid = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        crate::catalog::attribute_assigned_types(&db, &gid, true).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeBulkDelete")]
pub struct AttributeBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<AttributeError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeCountableConnection")]
pub struct AttributeCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<AttributeCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeCountableEdge")]
pub struct AttributeCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<Attribute>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeCreate")]
pub struct AttributeCreate {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "errors")]
    pub errors: Vec<AttributeError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeDelete")]
pub struct AttributeDelete {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "errors")]
    pub errors: Vec<AttributeError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeError")]
pub struct AttributeError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeReorderValues")]
pub struct AttributeReorderValues {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "errors")]
    pub errors: Vec<AttributeError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeTranslatableContent", complex)]
pub struct AttributeTranslatableContent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

}


#[ComplexObject]
impl AttributeTranslatableContent {

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<AttributeTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.attribute.as_ref().and_then(|e| e.id.as_ref()).and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::attribute_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeTranslate")]
pub struct AttributeTranslate {

    #[graphql(name = "errors")]
    pub errors: Vec<TranslationError>,

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeTranslation", complex)]
pub struct AttributeTranslation {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "name")]
    pub name: Option<String>,

}

#[ComplexObject]
impl AttributeTranslation {
    #[graphql(name = "language")]
    async fn language(&self, ctx: &Context<'_>) -> Option<crate::commerce::GqlLanguageDisplay> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let tid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let lc: String = saleor_rustify_db::entities::attribute_attributetranslation::Entity::find_by_id(tid)
            .select_only()
            .column(saleor_rustify_db::entities::attribute_attributetranslation::Column::LanguageCode)
            .into_tuple::<String>()
            .one(db)
            .await
            .ok()
            .flatten()?;
        Some(crate::translations::language_display(&lc))
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeUpdate")]
pub struct AttributeUpdate {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "errors")]
    pub errors: Vec<AttributeError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeValue", complex)]
pub struct AttributeValue {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "value")]
    pub value: Option<String>,

    #[graphql(name = "inputType")]
    pub input_type: Option<String>,

    #[graphql(name = "reference")]
    pub reference: Option<ID>,

    #[graphql(name = "file")]
    pub file: Option<File>,

    #[graphql(name = "richText")]
    pub rich_text: Option<GenJSONString>,

    #[graphql(name = "plainText")]
    pub plain_text: Option<String>,

    #[graphql(name = "boolean")]
    pub boolean: Option<bool>,

    #[graphql(name = "date")]
    pub date: Option<DateTime<Utc>>,

    #[graphql(name = "dateTime")]
    pub date_time: Option<DateTime<Utc>>,

}


#[ComplexObject]
impl AttributeValue {

    #[graphql(name = "externalReference")]
    async fn external_reference(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let vid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::attribute_attributevalue::Entity::find_by_id(vid)
            .select_only()
            .column(saleor_rustify_db::entities::attribute_attributevalue::Column::ExternalReference)
            .into_tuple::<Option<String>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<AttributeValueTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::attribute_value_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeValueBulkDelete")]
pub struct AttributeValueBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<AttributeError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeValueCountableConnection")]
pub struct AttributeValueCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<AttributeValueCountableEdge>,


    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeValueCountableEdge")]
pub struct AttributeValueCountableEdge {

    #[graphql(name = "node")]
    pub node: Option<AttributeValue>,

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeValueCreate")]
pub struct AttributeValueCreate {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "attributeValue")]
    pub attribute_value: Option<AttributeValue>,

    #[graphql(name = "errors")]
    pub errors: Vec<AttributeError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeValueDelete")]
pub struct AttributeValueDelete {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "attributeValue")]
    pub attribute_value: Option<AttributeValue>,

    #[graphql(name = "errors")]
    pub errors: Vec<AttributeError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeValueTranslatableContent", complex)]
pub struct AttributeValueTranslatableContent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "richText")]
    pub rich_text: Option<GenJSONString>,

    #[graphql(name = "plainText")]
    pub plain_text: Option<String>,

    #[graphql(name = "attributeValue")]
    pub attribute_value: Option<AttributeValue>,

    #[graphql(name = "attribute")]
    pub attribute: Option<AttributeTranslatableContent>,

}


#[ComplexObject]
impl AttributeValueTranslatableContent {

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<AttributeValueTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.attribute_value.as_ref().and_then(|e| e.id.as_ref()).and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::attribute_value_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeValueTranslate")]
pub struct AttributeValueTranslate {

    #[graphql(name = "errors")]
    pub errors: Vec<TranslationError>,

    #[graphql(name = "attributeValue")]
    pub attribute_value: Option<AttributeValue>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeValueTranslation")]
pub struct AttributeValueTranslation {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "language")]
    pub language: Option<crate::commerce::GqlLanguageDisplay>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "richText")]
    pub rich_text: Option<GenJSONString>,

    #[graphql(name = "plainText")]
    pub plain_text: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "AttributeValueUpdate")]
pub struct AttributeValueUpdate {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "attributeValue")]
    pub attribute_value: Option<AttributeValue>,

    #[graphql(name = "errors")]
    pub errors: Vec<AttributeError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "BulkProductError", complex)]
pub struct BulkProductError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "index")]
    pub index: Option<i32>,

    #[graphql(name = "channels")]
    pub channels: Vec<ID>,

}

#[ComplexObject]
impl BulkProductError {
    #[graphql(name = "warehouses")]
    async fn warehouses(&self) -> Vec<ID> { vec![] }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "BulkStockError")]
pub struct BulkStockError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "index")]
    pub index: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CardPaymentMethodDetails", complex)]
pub struct CardPaymentMethodDetails {

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "brand")]
    pub brand: Option<String>,

    #[graphql(name = "firstDigits")]
    pub first_digits: Option<String>,

    #[graphql(name = "lastDigits")]
    pub last_digits: Option<String>,

    #[graphql(name = "expMonth")]
    pub exp_month: Option<i32>,

    #[graphql(name = "expYear")]
    pub exp_year: Option<i32>,

}


#[ComplexObject]
impl CardPaymentMethodDetails {

    pub async fn gen_iface_name(&self) -> Option<String> {

        self.name.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Category", complex)]
pub struct Category {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "seoTitle")]
    pub seo_title: Option<String>,

    #[graphql(name = "seoDescription")]
    pub seo_description: Option<String>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "description")]
    pub description: Option<GenJSONString>,

    #[graphql(name = "fullDescription")]
    pub full_description: Option<GenJSONString>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "parent")]
    pub parent: Option<Box<Category>>,

    #[graphql(name = "level")]
    pub level: Option<i32>,

    #[graphql(name = "updatedAt")]
    pub updated_at: Option<DateTime<Utc>>,

    #[graphql(name = "externalReference")]
    pub external_reference: Option<String>,

}


#[ComplexObject]
impl Category {

    #[graphql(name = "ancestors")]
    async fn ancestors(&self, ctx: &Context<'_>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<CategoryCountableConnection> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let gid = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        crate::catalog::category_ancestors(&db, &gid, _arg_first.clone()).await
    }

    }

    #[graphql(name = "products")]
    async fn products(&self, ctx: &Context<'_>, #[graphql(name = "filter")] _arg_filter: Option<ProductFilterInput>, #[graphql(name = "where")] _arg_where: Option<ProductWhereInput>, #[graphql(name = "sortBy")] _arg_sort_by: Option<ProductOrder>, #[graphql(name = "search")] _arg_search: Option<String>, #[graphql(name = "channel")] _arg_channel: Option<String>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<crate::catalog::GqlProductConnection> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let gid = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        crate::catalog::category_products(&db, &gid).await
    }

    }

    #[graphql(name = "children")]
    async fn children(&self, ctx: &Context<'_>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<CategoryCountableConnection> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let gid = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        crate::catalog::category_children(&db, &gid, _arg_first.clone(), _arg_after.clone()).await
    }

    }

    #[graphql(name = "backgroundImage")]
    async fn background_image(&self, ctx: &Context<'_>, #[graphql(name = "size")] _arg_size: Option<i32>, #[graphql(name = "format")] _arg_format: Option<ThumbnailFormatEnum>) -> Option<crate::account::GqlImage> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let gid = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        crate::catalog::category_bg_image(&db, &gid).await
    }

    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<CategoryTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::category_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CategoryBulkDelete")]
pub struct CategoryBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CategoryCountableConnection")]
pub struct CategoryCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<CategoryCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CategoryCountableEdge")]
pub struct CategoryCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<Box<Category>>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CategoryCreate")]
pub struct CategoryCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

    #[graphql(name = "category")]
    pub category: Option<Category>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CategoryDelete")]
pub struct CategoryDelete {

    #[graphql(name = "category")]
    pub category: Option<Category>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CategoryTranslatableContent", complex)]
pub struct CategoryTranslatableContent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "category")]
    pub category: Option<Category>,

}


#[ComplexObject]
impl CategoryTranslatableContent {

    #[graphql(name = "fullDescription")]
    async fn full_description(&self, ctx: &Context<'_>) -> Option<crate::gen::GenJSONString> {
        if let Some(v) = self.category.as_ref().and_then(|e| e.full_description.clone()) {
            return Some(v);
        }
        let db = ctx
            .data_opt::<crate::context::GqlContext>()
            .and_then(|g| g.db().ok())?;
        let cid = self
            .category
            .as_ref()
            .and_then(|e| e.id.as_ref())
            .or(self.id.as_ref())
            .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let v = saleor_rustify_db::entities::product_category::Entity::find_by_id(cid)
            .select_only()
            .column(saleor_rustify_db::entities::product_category::Column::FullDescription)
            .into_tuple::<Option<serde_json::Value>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()?;
        Some(crate::gen::GenJSONString(v.to_string()))
    }

    #[graphql(name = "name")]
    async fn name(&self, ctx: &Context<'_>) -> Option<String> {
        if let Some(n) = self.category.as_ref().and_then(|e| e.name.clone()) {
            return Some(n);
        }
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let cid = self
            .category
            .as_ref()
            .and_then(|e| e.id.as_ref())
            .or(self.id.as_ref())
            .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::product_category::Entity::find_by_id(cid)
            .select_only()
            .column(saleor_rustify_db::entities::product_category::Column::Name)
            .into_tuple::<String>()
            .one(db)
            .await
            .ok()
            .flatten()
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<CategoryTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.category.as_ref().and_then(|e| e.id.as_ref()).and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::category_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CategoryTranslate")]
pub struct CategoryTranslate {

    #[graphql(name = "errors")]
    pub errors: Vec<TranslationError>,

    #[graphql(name = "category")]
    pub category: Option<Category>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CategoryTranslation")]
pub struct CategoryTranslation {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "language")]
    pub language: Option<crate::commerce::GqlLanguageDisplay>,

    #[graphql(name = "seoTitle")]
    pub seo_title: Option<String>,

    #[graphql(name = "seoDescription")]
    pub seo_description: Option<String>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "description")]
    pub description: Option<GenJSONString>,

    #[graphql(name = "fullDescription")]
    pub full_description: Option<GenJSONString>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CategoryUpdate")]
pub struct CategoryUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

    #[graphql(name = "category")]
    pub category: Option<Category>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Channel", complex)]
pub struct Channel {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "isActive")]
    pub is_active: Option<bool>,

    #[graphql(name = "currencyCode")]
    pub currency_code: Option<String>,

    #[graphql(name = "hasOrders")]
    pub has_orders: Option<bool>,

    #[graphql(name = "defaultCountry")]
    pub default_country: Option<crate::common::GqlCountryDisplay>,

    #[graphql(name = "warehouses")]
    pub warehouses: Vec<Warehouse>,

    #[graphql(name = "stockSettings")]
    pub stock_settings: Option<crate::common::GqlStockSettings>,

    #[graphql(name = "orderSettings")]
    pub order_settings: Option<OrderSettings>,

    #[graphql(name = "checkoutSettings")]
    pub checkout_settings: Option<CheckoutSettings>,

    #[graphql(name = "paymentSettings")]
    pub payment_settings: Option<PaymentSettings>,

    #[graphql(name = "taxConfiguration")]
    pub tax_configuration: Option<TaxConfiguration>,

}


#[ComplexObject]
impl Channel {

    #[graphql(name = "countries")]
    async fn countries(&self, ctx: &Context<'_>) -> Vec<crate::common::GqlCountryDisplay> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return vec![];
        };
        let Some(cid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else {
            return vec![];
        };
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let zids: Vec<i32> = saleor_rustify_db::entities::shipping_shippingzone_channels::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ShippingzoneId)
            .filter(saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ChannelId.eq(cid))
            .into_tuple()
            .all(db)
            .await
            .unwrap_or_default();
        if zids.is_empty() {
            return vec![];
        }
        let rows: Vec<String> = saleor_rustify_db::entities::shipping_shippingzone::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::shipping_shippingzone::Column::Countries)
            .filter(saleor_rustify_db::entities::shipping_shippingzone::Column::Id.is_in(zids))
            .into_tuple()
            .all(db)
            .await
            .unwrap_or_default();
        let mut codes: std::collections::BTreeSet<String> = std::collections::BTreeSet::new();
        for raw in rows {
            for c in raw.trim_matches(|ch| ch == '{' || ch == '}').split(',') {
                let cc = c.trim().trim_matches('"').trim().to_string();
                if !cc.is_empty() {
                    codes.insert(cc);
                }
            }
        }
        codes
            .into_iter()
            .map(|c| crate::common::GqlCountryDisplay { country: c.clone(), code: c })
            .collect()
    }

    #[graphql(name = "availableShippingMethodsPerCountry")]
    async fn available_shipping_methods_per_country(
        &self,
        #[graphql(name = "countries")] _countries: Option<Vec<crate::gen::CountryCode>>,
    ) -> Vec<crate::commerce::GqlShippingMethodsPerCountry> {
        vec![]
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ChannelActivate")]
pub struct ChannelActivate {

    #[graphql(name = "channel")]
    pub channel: Option<Channel>,

    #[graphql(name = "errors")]
    pub errors: Vec<ChannelError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ChannelCreate")]
pub struct ChannelCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<ChannelError>,

    #[graphql(name = "channel")]
    pub channel: Option<Channel>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ChannelDeactivate")]
pub struct ChannelDeactivate {

    #[graphql(name = "channel")]
    pub channel: Option<Channel>,

    #[graphql(name = "errors")]
    pub errors: Vec<ChannelError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ChannelDelete")]
pub struct ChannelDelete {

    #[graphql(name = "channel")]
    pub channel: Option<Channel>,

    #[graphql(name = "errors")]
    pub errors: Vec<ChannelError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ChannelError")]
pub struct ChannelError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "shippingZones")]
    pub shipping_zones: Option<Vec<ID>>,

    #[graphql(name = "warehouses")]
    pub warehouses: Option<Vec<ID>>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ChannelReorderWarehouses")]
pub struct ChannelReorderWarehouses {

    #[graphql(name = "channel")]
    pub channel: Option<Channel>,

    #[graphql(name = "errors")]
    pub errors: Vec<ChannelError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ChannelUpdate")]
pub struct ChannelUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<ChannelError>,

    #[graphql(name = "channel")]
    pub channel: Option<Channel>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CheckoutLegacyStub", complex)]
pub struct Checkout {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "created")]
    pub created: Option<DateTime<Utc>>,

    #[graphql(name = "taxExemption")]
    pub tax_exemption: Option<bool>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

}

#[ComplexObject]
impl Checkout {
    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {
        self.id.clone()
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {
        self.metadata.clone()
    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CheckoutCountableConnection")]
pub struct CheckoutCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<CheckoutCountableEdge>,


    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CheckoutCountableEdge")]
pub struct CheckoutCountableEdge {

    #[graphql(name = "node")]
    pub node: Option<crate::checkout::GqlCheckout>,

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CheckoutSettings")]
pub struct CheckoutSettings {

    #[graphql(name = "automaticallyCompleteFullyPaidCheckouts")]
    pub automatically_complete_fully_paid_checkouts: Option<bool>,

    #[graphql(name = "automaticCompletionDelay")]
    pub automatic_completion_delay: Option<i32>,

    #[graphql(name = "automaticCompletionCutOffDate")]
    pub automatic_completion_cut_off_date: Option<DateTime<Utc>>,

    #[graphql(name = "allowLegacyGiftCardUse")]
    pub allow_legacy_gift_card_use: Option<bool>,

    #[graphql(name = "useLegacyErrorFlow")]
    pub use_legacy_error_flow: Option<bool>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ChoiceValue")]
pub struct ChoiceValue {

    #[graphql(name = "raw")]
    pub raw: Option<String>,

    #[graphql(name = "verbose")]
    pub verbose: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Collection", complex)]
pub struct Collection {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "seoTitle")]
    pub seo_title: Option<String>,

    #[graphql(name = "seoDescription")]
    pub seo_description: Option<String>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "description")]
    pub description: Option<GenJSONString>,

    #[graphql(name = "fullDescription")]
    pub full_description: Option<GenJSONString>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "channelListings")]
    pub channel_listings: Vec<CollectionChannelListing>,

    #[graphql(name = "externalReference")]
    pub external_reference: Option<String>,

}


#[ComplexObject]
impl Collection {

    #[graphql(name = "products")]
    async fn products(&self, ctx: &Context<'_>, #[graphql(name = "filter")] _arg_filter: Option<ProductFilterInput>, #[graphql(name = "where")] _arg_where: Option<ProductWhereInput>, #[graphql(name = "search")] _arg_search: Option<String>, #[graphql(name = "sortBy")] _arg_sort_by: Option<ProductOrder>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<crate::catalog::GqlProductConnection> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let gid = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        let include_cost = crate::account::require_perm(ctx, "manage_products").await.is_ok();
        crate::catalog::collection_products(&db, &gid, crate::catalog::request_channel(ctx).as_deref(), _arg_first.clone(), _arg_after.clone(), include_cost).await
    }

    }

    #[graphql(name = "backgroundImage")]
    async fn background_image(&self, ctx: &Context<'_>, #[graphql(name = "size")] _arg_size: Option<i32>, #[graphql(name = "format")] _arg_format: Option<ThumbnailFormatEnum>) -> Option<crate::account::GqlImage> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let gid = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        crate::catalog::collection_bg_image(&db, &gid).await
    }

    }

    #[graphql(name = "descriptionJson")]
    async fn description_json(&self) -> Option<GenJSONString> {
        self.description.clone()
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<CollectionTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::collection_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionAddProducts")]
pub struct CollectionAddProducts {

    #[graphql(name = "collection")]
    pub collection: Option<Collection>,

    #[graphql(name = "errors")]
    pub errors: Vec<CollectionError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionBulkDelete")]
pub struct CollectionBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<CollectionError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionChannelListing", complex)]
pub struct CollectionChannelListing {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "publishedAt")]
    pub published_at: Option<DateTime<Utc>>,

    #[graphql(name = "isPublished")]
    pub is_published: Option<bool>,

    #[graphql(name = "channel")]
    pub channel: Option<Channel>,

}

#[ComplexObject]
impl CollectionChannelListing {
    #[graphql(name = "publicationDate")]
    async fn publication_date(&self) -> Option<crate::common::GqlDate> {
        self.published_at.map(|d| crate::common::GqlDate(d.format("%Y-%m-%d").to_string()))
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionChannelListingError")]
pub struct CollectionChannelListingError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "channels")]
    pub channels: Vec<ID>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionChannelListingUpdate")]
pub struct CollectionChannelListingUpdate {

    #[graphql(name = "collection")]
    pub collection: Option<Collection>,

    #[graphql(name = "errors")]
    pub errors: Vec<CollectionChannelListingError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionCountableConnection")]
pub struct CollectionCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<CollectionCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionCountableEdge")]
pub struct CollectionCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<Collection>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionCreate")]
pub struct CollectionCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<CollectionError>,

    #[graphql(name = "collection")]
    pub collection: Option<Collection>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionDelete")]
pub struct CollectionDelete {

    #[graphql(name = "collection")]
    pub collection: Option<Collection>,

    #[graphql(name = "errors")]
    pub errors: Vec<CollectionError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionError")]
pub struct CollectionError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionRemoveProducts")]
pub struct CollectionRemoveProducts {

    #[graphql(name = "collection")]
    pub collection: Option<Collection>,

    #[graphql(name = "errors")]
    pub errors: Vec<CollectionError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionReorderProducts")]
pub struct CollectionReorderProducts {

    #[graphql(name = "collection")]
    pub collection: Option<Collection>,

    #[graphql(name = "errors")]
    pub errors: Vec<CollectionError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionTranslatableContent", complex)]
pub struct CollectionTranslatableContent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "collection")]
    pub collection: Option<Collection>,

}


#[ComplexObject]
impl CollectionTranslatableContent {

    #[graphql(name = "fullDescription")]
    async fn full_description(&self, ctx: &Context<'_>) -> Option<crate::gen::GenJSONString> {
        if let Some(v) = self.collection.as_ref().and_then(|e| e.full_description.clone()) {
            return Some(v);
        }
        let db = ctx
            .data_opt::<crate::context::GqlContext>()
            .and_then(|g| g.db().ok())?;
        let cid = self
            .collection
            .as_ref()
            .and_then(|e| e.id.as_ref())
            .or(self.id.as_ref())
            .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let v = saleor_rustify_db::entities::product_collection::Entity::find_by_id(cid)
            .select_only()
            .column(saleor_rustify_db::entities::product_collection::Column::FullDescription)
            .into_tuple::<Option<serde_json::Value>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()?;
        Some(crate::gen::GenJSONString(v.to_string()))
    }

    #[graphql(name = "name")]
    async fn name(&self, ctx: &Context<'_>) -> Option<String> {
        if let Some(n) = self.collection.as_ref().and_then(|e| e.name.clone()) {
            return Some(n);
        }
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let cid = self
            .collection
            .as_ref()
            .and_then(|e| e.id.as_ref())
            .or(self.id.as_ref())
            .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::product_collection::Entity::find_by_id(cid)
            .select_only()
            .column(saleor_rustify_db::entities::product_collection::Column::Name)
            .into_tuple::<String>()
            .one(db)
            .await
            .ok()
            .flatten()
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<CollectionTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.collection.as_ref().and_then(|e| e.id.as_ref()).and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::collection_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionTranslate")]
pub struct CollectionTranslate {

    #[graphql(name = "errors")]
    pub errors: Vec<TranslationError>,

    #[graphql(name = "collection")]
    pub collection: Option<Collection>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionTranslation")]
pub struct CollectionTranslation {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "language")]
    pub language: Option<crate::commerce::GqlLanguageDisplay>,

    #[graphql(name = "seoTitle")]
    pub seo_title: Option<String>,

    #[graphql(name = "seoDescription")]
    pub seo_description: Option<String>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "description")]
    pub description: Option<GenJSONString>,

    #[graphql(name = "fullDescription")]
    pub full_description: Option<GenJSONString>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionUpdate")]
pub struct CollectionUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<CollectionError>,

    #[graphql(name = "collection")]
    pub collection: Option<Collection>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ConfigurationItem")]
pub struct ConfigurationItem {

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "value")]
    pub value: Option<String>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

    #[graphql(name = "helpText")]
    pub help_text: Option<String>,

    #[graphql(name = "label")]
    pub label: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerBulkDelete")]
pub struct CustomerBulkDelete {

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerCreate")]
pub struct CustomerCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

    #[graphql(name = "user")]
    pub user: Option<User>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerDelete")]
pub struct CustomerDelete {

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

    #[graphql(name = "user")]
    pub user: Option<User>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerType", complex)]
pub struct CustomerType {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "isDefault")]
    pub is_default: Option<bool>,

    #[graphql(name = "attributes")]
    pub attributes: Vec<Attribute>,

}


#[ComplexObject]
impl CustomerType {

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(vec![])
    }

    #[graphql(name = "availableAttributes")]
    async fn available_attributes(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "where")] arg_where: Option<AttributeWhereInput>,
        #[graphql(name = "search")] search: Option<String>,
        #[graphql(name = "before")] _arg_before: Option<String>,
        #[graphql(name = "after")] after: Option<String>,
        #[graphql(name = "first")] first: Option<i32>,
        #[graphql(name = "last")] _arg_last: Option<i32>,
    ) -> Result<Option<AttributeCountableConnection>> {
        crate::account::require_any_perm(ctx, &["manage_users", "manage_customer_types_and_attributes"]).await?;
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return Ok(None);
        };
        let Some(ct_id) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else {
            return Ok(None);
        };
        use saleor_rustify_db::entities::{attribute_attribute, attribute_attributecustomertype};
        use sea_orm::sea_query::{Condition, Expr, Func};
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};

        let assigned: Vec<i32> = attribute_attributecustomertype::Entity::find()
            .select_only()
            .column(attribute_attributecustomertype::Column::AttributeId)
            .filter(attribute_attributecustomertype::Column::CustomerTypeId.eq(ct_id))
            .into_tuple::<i32>()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;

        let mut cond = Condition::all().add(attribute_attribute::Column::Type.eq("customer-type"));
        if !assigned.is_empty() {
            cond = cond.add(attribute_attribute::Column::Id.is_not_in(assigned));
        }
        if let Some(ref s) = search {
            let q = format!("%{}%", s.trim().to_lowercase());
            if !s.trim().is_empty() {
                cond = cond.add(
                    Condition::any()
                        .add(Expr::expr(Func::lower(Expr::col(attribute_attribute::Column::Name))).like(q.clone()))
                        .add(Expr::expr(Func::lower(Expr::col(attribute_attribute::Column::Slug))).like(q)),
                );
            }
        }
        if let Some(ref w) = arg_where {
            if let Some(ref ids) = w.ids {
                let parsed: Vec<i32> = ids
                    .iter()
                    .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
                    .collect();
                if parsed.is_empty() {
                    return Ok(Some(AttributeCountableConnection {
                        page_info: Some(crate::common::PageInfo {
                            has_next_page: false,
                            has_previous_page: false,
                            start_cursor: None,
                            end_cursor: None,
                        }),
                        edges: vec![],
                        total_count: Some(0),
                    }));
                }
                cond = cond.add(attribute_attribute::Column::Id.is_in(parsed));
            }
            if let Some(ref slug_f) = w.slug {
                if let Some(ref eq) = slug_f.eq {
                    cond = cond.add(attribute_attribute::Column::Slug.eq(eq.clone()));
                }
                if let Some(ref one_of) = slug_f.one_of {
                    if one_of.is_empty() {
                        return Ok(Some(AttributeCountableConnection {
                            page_info: Some(crate::common::PageInfo {
                                has_next_page: false,
                                has_previous_page: false,
                                start_cursor: None,
                                end_cursor: None,
                            }),
                            edges: vec![],
                            total_count: Some(0),
                        }));
                    }
                    cond = cond.add(attribute_attribute::Column::Slug.is_in(one_of.clone()));
                }
            }
            if let Some(ref name_f) = w.name {
                if let Some(ref eq) = name_f.eq {
                    cond = cond.add(attribute_attribute::Column::Name.eq(eq.clone()));
                }
                if let Some(ref one_of) = name_f.one_of {
                    if one_of.is_empty() {
                        return Ok(Some(AttributeCountableConnection {
                            page_info: Some(crate::common::PageInfo {
                                has_next_page: false,
                                has_previous_page: false,
                                start_cursor: None,
                                end_cursor: None,
                            }),
                            edges: vec![],
                            total_count: Some(0),
                        }));
                    }
                    cond = cond.add(attribute_attribute::Column::Name.is_in(one_of.clone()));
                }
            }
        }

        let rows = attribute_attribute::Entity::find()
            .filter(cond)
            .order_by_asc(attribute_attribute::Column::Slug)
            .order_by_asc(attribute_attribute::Column::Id)
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;

        let total = rows.len();
        let off = after.as_deref().and_then(crate::common::decode_cursor).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(0, 100) as usize;
        let slice: Vec<_> = rows.into_iter().skip(off).take(lim).collect();
        let has_next_page = off + slice.len() < total;
        let edges: Vec<AttributeCountableEdge> = slice
            .into_iter()
            .enumerate()
            .map(|(idx, a)| {
                let with_choices = matches!(a.input_type.as_str(), "dropdown" | "multiselect" | "swatch");
                AttributeCountableEdge {
                    cursor: Some(crate::common::encode_cursor(off + idx)),
                    node: Some(Attribute {
                        id: Some(ID(crate::common::gid("Attribute", a.id))),
                        private_metadata: crate::common::json_to_metadata_items(&a.private_metadata),
                        metadata: crate::common::json_to_metadata_items(&a.metadata),
                        input_type: Some(a.input_type.to_uppercase().replace('-', "_")),
                        entity_type: a.entity_type.map(|s| s.to_uppercase().replace('-', "_")),
                        reference_types: vec![],
                        name: Some(a.name),
                        slug: Some(a.slug),
                        r#type: Some(a.r#type.to_uppercase().replace('-', "_")),
                        unit: a.unit,
                        value_required: Some(a.value_required),
                        visible_in_storefront: Some(a.visible_in_storefront),
                        filterable_in_storefront: Some(a.filterable_in_storefront),
                        available_in_grid: Some(a.available_in_grid),
                        storefront_search_position: Some(a.storefront_search_position),
                        with_choices: Some(with_choices),
                    }),
                }
            })
            .collect();
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(Some(AttributeCountableConnection {
            page_info: Some(crate::common::PageInfo {
                has_next_page,
                has_previous_page: off > 0,
                start_cursor,
                end_cursor,
            }),
            edges,
            total_count: Some(total as i32),
        }))
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] _key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(None)
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] _keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(Some(crate::common::GqlMetadata::default()))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeAssignAttributes")]
pub struct CustomerTypeAssignAttributes {

    #[graphql(name = "customerType")]
    pub customer_type: Option<CustomerType>,

    #[graphql(name = "errors")]
    pub errors: Vec<CustomerTypeAssignAttributesError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeAssignAttributesError")]
pub struct CustomerTypeAssignAttributesError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "attributes")]
    pub attributes: Vec<ID>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeCountableConnection")]
pub struct CustomerTypeCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<CustomerTypeCountableEdge>,


    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeCountableEdge")]
pub struct CustomerTypeCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<CustomerType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeCreate")]
pub struct CustomerTypeCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<CustomerTypeCreateError>,

    #[graphql(name = "customerType")]
    pub customer_type: Option<CustomerType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeCreateError")]
pub struct CustomerTypeCreateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeDelete")]
pub struct CustomerTypeDelete {

    #[graphql(name = "errors")]
    pub errors: Vec<CustomerTypeDeleteError>,

    #[graphql(name = "customerType")]
    pub customer_type: Option<CustomerType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeDeleteError")]
pub struct CustomerTypeDeleteError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeReorderAttributes")]
pub struct CustomerTypeReorderAttributes {

    #[graphql(name = "customerType")]
    pub customer_type: Option<CustomerType>,

    #[graphql(name = "errors")]
    pub errors: Vec<CustomerTypeReorderAttributesError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeReorderAttributesError")]
pub struct CustomerTypeReorderAttributesError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "attributes")]
    pub attributes: Vec<ID>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeUnassignAttributes")]
pub struct CustomerTypeUnassignAttributes {

    #[graphql(name = "customerType")]
    pub customer_type: Option<CustomerType>,

    #[graphql(name = "errors")]
    pub errors: Vec<CustomerTypeUnassignAttributesError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeUnassignAttributesError")]
pub struct CustomerTypeUnassignAttributesError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeUpdate")]
pub struct CustomerTypeUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<CustomerTypeUpdateError>,

    #[graphql(name = "customerType")]
    pub customer_type: Option<CustomerType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerTypeUpdateError")]
pub struct CustomerTypeUpdateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerUpdate")]
pub struct CustomerUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

    #[graphql(name = "user")]
    pub user: Option<User>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "DeleteMetadata")]
pub struct DeleteMetadata {

    #[graphql(name = "errors")]
    pub errors: Vec<MetadataError>,

    #[graphql(name = "item")]
    pub item: Option<ObjectWithMetadata>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "DeletePrivateMetadata")]
pub struct DeletePrivateMetadata {

    #[graphql(name = "errors")]
    pub errors: Vec<MetadataError>,

    #[graphql(name = "item")]
    pub item: Option<ObjectWithMetadata>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "DiscountError")]
pub struct DiscountError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "channels")]
    pub channels: Vec<ID>,

    #[graphql(name = "voucherCodes")]
    pub voucher_codes: Vec<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Domain")]
pub struct Domain {

    #[graphql(name = "host")]
    pub host: Option<String>,

    #[graphql(name = "url")]
    pub url: Option<String>,

    #[graphql(name = "sslEnabled")]
    pub ssl_enabled: Option<bool>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromoCodeRejectionDetails")]
pub struct PromoCodeRejectionDetails {
    #[graphql(name = "reason")]
    pub reason: Option<String>,
    #[graphql(name = "minSpent")]
    pub min_spent: Option<crate::common::Money>,
    #[graphql(name = "minCheckoutItemsQuantity")]
    pub min_checkout_items_quantity: Option<i32>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "DraftOrderBulkDelete")]
pub struct DraftOrderBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "DraftOrderComplete")]
pub struct DraftOrderComplete {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "DraftOrderCreate")]
pub struct DraftOrderCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "DraftOrderDelete")]
pub struct DraftOrderDelete {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "DraftOrderUpdate")]
pub struct DraftOrderUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "EventDelivery", complex)]
pub struct EventDelivery {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "createdAt")]
    pub created_at: Option<DateTime<Utc>>,

    #[graphql(name = "status")]
    pub status: Option<String>,

    #[graphql(name = "eventType")]
    pub event_type: Option<String>,

}


#[ComplexObject]
impl EventDelivery {

    #[graphql(name = "payload")]
    async fn payload(&self, ctx: &Context<'_>) -> Result<Option<String>> {
        crate::account::require_perm(ctx, "manage_apps").await?;
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return Ok(None);
        };
        let Some(did) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else {
            return Ok(None);
        };
        use sea_orm::{EntityTrait, QuerySelect};
        let pid: Option<i32> = saleor_rustify_db::entities::core_eventdelivery::Entity::find_by_id(did)
            .select_only()
            .column(saleor_rustify_db::entities::core_eventdelivery::Column::PayloadId)
            .into_tuple::<Option<i32>>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .flatten();
        let Some(pid) = pid else { return Ok(None); };
        let payload = saleor_rustify_db::entities::core_eventpayload::Entity::find_by_id(pid)
            .select_only()
            .column(saleor_rustify_db::entities::core_eventpayload::Column::Payload)
            .into_tuple::<String>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        Ok(payload)
    }

    #[graphql(name = "attempts")]
    async fn attempts(&self, #[graphql(name = "sortBy")] _arg_sort_by: Option<EventDeliveryAttemptSortingInput>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<crate::apps::GqlEventDeliveryAttemptConnection> {

        None

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "EventDeliveryAttempt", complex)]
pub struct EventDeliveryAttempt {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "createdAt")]
    pub created_at: Option<DateTime<Utc>>,

    #[graphql(name = "response")]
    pub response: Option<String>,

    #[graphql(name = "responseStatusCode")]
    pub response_status_code: Option<i32>,

    #[graphql(name = "status")]
    pub status: Option<String>,

}


#[ComplexObject]
impl EventDeliveryAttempt {

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "EventDeliveryAttemptCountableEdge")]
pub struct EventDeliveryAttemptCountableEdge {

    #[graphql(name = "node")]
    pub node: Option<EventDeliveryAttempt>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "EventDeliveryCountableEdge")]
pub struct EventDeliveryCountableEdge {

    #[graphql(name = "node")]
    pub node: Option<EventDelivery>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ExportError")]
pub struct ExportError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ExportEvent")]
pub struct ExportEvent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "date")]
    pub date: Option<DateTime<Utc>>,

    #[graphql(name = "type")]
    pub r#type: Option<ExportEventsEnum>,

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "app")]
    pub app: Option<App>,

    #[graphql(name = "message")]
    pub message: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ExportFile", complex)]
pub struct ExportFile {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "status")]
    pub status: Option<String>,

    #[graphql(name = "url")]
    pub url: Option<String>,

    #[graphql(name = "createdAt")]
    pub created_at: Option<DateTime<Utc>>,

    #[graphql(name = "updatedAt")]
    pub updated_at: Option<DateTime<Utc>>,

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "app")]
    pub app: Option<App>,

    #[graphql(name = "events")]
    pub events: Vec<ExportEvent>,

}


#[ComplexObject]
impl ExportFile {

    #[graphql(name = "message")]
    async fn message(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let eid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::csv_exportfile::Entity::find_by_id(eid)
            .select_only()
            .column(saleor_rustify_db::entities::csv_exportfile::Column::Message)
            .into_tuple::<Option<String>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ExportProducts")]
pub struct ExportProducts {

    #[graphql(name = "exportFile")]
    pub export_file: Option<ExportFile>,

    #[graphql(name = "errors")]
    pub errors: Vec<ExportError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ExternalAuthentication")]
pub struct ExternalAuthentication {

    #[graphql(name = "id")]
    pub id: Option<String>,

    #[graphql(name = "name")]
    pub name: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ExternalAuthenticationUrl")]
pub struct ExternalAuthenticationUrl {

    #[graphql(name = "authenticationData")]
    pub authentication_data: Option<GenJSONString>,

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ExternalLogout")]
pub struct ExternalLogout {

    #[graphql(name = "logoutData")]
    pub logout_data: Option<GenJSONString>,

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ExternalObtainAccessTokens")]
pub struct ExternalObtainAccessTokens {

    #[graphql(name = "token")]
    pub token: Option<String>,

    #[graphql(name = "refreshToken")]
    pub refresh_token: Option<String>,

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ExternalRefresh")]
pub struct ExternalRefresh {

    #[graphql(name = "token")]
    pub token: Option<String>,

    #[graphql(name = "refreshToken")]
    pub refresh_token: Option<String>,

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "File")]
pub struct File {

    #[graphql(name = "url")]
    pub url: Option<String>,

    #[graphql(name = "contentType")]
    pub content_type: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "FileUpload")]
pub struct FileUpload {

    #[graphql(name = "uploadedFile")]
    pub uploaded_file: Option<File>,

    #[graphql(name = "errors")]
    pub errors: Vec<UploadError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Fulfillment", complex)]
pub struct Fulfillment {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "fulfillmentOrder")]
    pub fulfillment_order: Option<i32>,

    #[graphql(name = "status")]
    pub status: Option<String>,

    #[graphql(name = "trackingNumber")]
    pub tracking_number: Option<String>,

    #[graphql(name = "created")]
    pub created: Option<DateTime<Utc>>,

    #[graphql(name = "lines")]
    pub lines: Vec<FulfillmentLine>,

    #[graphql(name = "warehouse")]
    pub warehouse: Option<Warehouse>,

    #[graphql(name = "shippingRefundedAmount")]
    pub shipping_refunded_amount: Option<crate::common::Money>,

    #[graphql(name = "totalRefundedAmount")]
    pub total_refunded_amount: Option<crate::common::Money>,

    #[graphql(name = "reason")]
    pub reason: Option<String>,

    #[graphql(name = "reasonReference")]
    pub reason_reference: Option<Page>,

}


#[ComplexObject]
impl Fulfillment {

    #[graphql(name = "statusDisplay")]
    async fn status_display(&self) -> Option<String> {
        self.status.as_ref().map(|s| s.replace('_', " "))
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "FulfillmentApprove")]
pub struct FulfillmentApprove {

    #[graphql(name = "fulfillment")]
    pub fulfillment: Option<Fulfillment>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "FulfillmentCancel")]
pub struct FulfillmentCancel {

    #[graphql(name = "fulfillment")]
    pub fulfillment: Option<Fulfillment>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "FulfillmentLine")]
pub struct FulfillmentLine {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "quantity")]
    pub quantity: Option<i32>,

    #[graphql(name = "orderLine")]
    pub order_line: Option<OrderLine>,

    #[graphql(name = "reason")]
    pub reason: Option<String>,

    #[graphql(name = "reasonReference")]
    pub reason_reference: Option<Page>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "FulfillmentRefundProducts")]
pub struct FulfillmentRefundProducts {

    #[graphql(name = "fulfillment")]
    pub fulfillment: Option<Fulfillment>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "FulfillmentReturnProducts")]
pub struct FulfillmentReturnProducts {

    #[graphql(name = "returnFulfillment")]
    pub return_fulfillment: Option<Fulfillment>,

    #[graphql(name = "replaceFulfillment")]
    pub replace_fulfillment: Option<Fulfillment>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "replaceOrder")]
    pub replace_order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "FulfillmentUpdateTracking")]
pub struct FulfillmentUpdateTracking {

    #[graphql(name = "fulfillment")]
    pub fulfillment: Option<Fulfillment>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCard", complex)]
pub struct GiftCard {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "displayCode")]
    pub display_code: Option<String>,

    #[graphql(name = "last4CodeChars")]
    pub last4_code_chars: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "created")]
    pub created: Option<DateTime<Utc>>,

    #[graphql(name = "createdBy")]
    pub created_by: Option<Box<User>>,

    #[graphql(name = "createdByEmail")]
    pub created_by_email: Option<String>,

    #[graphql(skip)]
    pub assigned_to: Option<Box<User>>,

    #[graphql(name = "assignedToEmail")]
    pub assigned_to_email: Option<String>,

    #[graphql(name = "lastUsedOn")]
    pub last_used_on: Option<DateTime<Utc>>,

    #[graphql(name = "expiryDate")]
    pub expiry_date: Option<crate::common::GqlDate>,

    #[graphql(name = "app")]
    pub app: Option<App>,

    #[graphql(name = "product")]
    pub product: Option<Product>,

    #[graphql(skip)]
    pub events: Vec<GiftCardEvent>,

    #[graphql(name = "tags")]
    pub tags: Vec<GiftCardTag>,

    #[graphql(name = "boughtInChannel")]
    pub bought_in_channel: Option<String>,

    #[graphql(name = "isActive")]
    pub is_active: Option<bool>,

    #[graphql(name = "initialBalance")]
    pub initial_balance: Option<crate::common::Money>,

    #[graphql(name = "currentBalance")]
    pub current_balance: Option<crate::common::Money>,

}


#[ComplexObject]
impl GiftCard {

    #[graphql(name = "user")]
    async fn user(&self) -> Option<User> {
        self.assigned_to.as_deref().cloned()
    }

    #[graphql(name = "usedBy")]
    async fn used_by(&self, ctx: &Context<'_>) -> Option<User> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let gid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let used_by_id = saleor_rustify_db::entities::giftcard_giftcard::Entity::find_by_id(gid)
            .select_only()
            .column(saleor_rustify_db::entities::giftcard_giftcard::Column::UsedById)
            .into_tuple::<Option<i32>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()?;
        let is_owner = crate::account::requester(ctx, db)
            .await
            .map(|(uid, _)| uid == used_by_id)
            .unwrap_or(false);
        if !is_owner && crate::account::require_perm(ctx, "manage_users").await.is_err() {
            return None;
        }
        crate::account::assemble_user(db, used_by_id, &used_by_id.to_string()).await.ok()
    }

    #[graphql(name = "usedByEmail")]
    async fn used_by_email(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let gid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let (used_by_id, used_by_email) = saleor_rustify_db::entities::giftcard_giftcard::Entity::find_by_id(gid)
            .select_only()
            .column(saleor_rustify_db::entities::giftcard_giftcard::Column::UsedById)
            .column(saleor_rustify_db::entities::giftcard_giftcard::Column::UsedByEmail)
            .into_tuple::<(Option<i32>, Option<String>)>()
            .one(db)
            .await
            .ok()
            .flatten()?;
        let email = if let Some(uid) = used_by_id {
            saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
                .select_only()
                .column(saleor_rustify_db::entities::account_user::Column::Email)
                .into_tuple::<String>()
                .one(db)
                .await
                .ok()
                .flatten()
                .or(used_by_email)
        } else {
            used_by_email
        }?;
        let is_owner = used_by_id
            .map(|target| async move {
                crate::account::requester(ctx, db)
                    .await
                    .map(|(uid, _)| uid == target)
                    .unwrap_or(false)
            });
        let owner_match = match is_owner {
            Some(fut) => fut.await,
            None => false,
        };
        if owner_match || crate::account::require_perm(ctx, "manage_gift_card").await.is_ok() {
            Some(email)
        } else {
            Some(match email.split_once('@') {
                Some((local, domain)) => {
                    let first = local.chars().next().map(|c| c.to_string()).unwrap_or_default();
                    format!("{first}...@{domain}")
                }
                None => "...".to_string(),
            })
        }
    }

    #[graphql(name = "assignedTo")]
    async fn assigned_to(&self, ctx: &Context<'_>) -> Option<Box<User>> {
        let Some(target) = self.assigned_to.as_deref() else { return None };
        if let Some(tid) = target
            .id
            .as_ref()
            .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
        {
            if let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
                if let Ok((uid, _)) = crate::account::requester(ctx, db).await {
                    if uid == tid {
                        return self.assigned_to.clone();
                    }
                }
            }
        }
        let allowed = crate::account::require_any_perm(ctx, &["manage_users"]).await.is_ok();
        if allowed {
            return self.assigned_to.clone();
        }
        add_error_with_path(ctx, crate::common::permission_denied(&["manage_users", "owner"]));
        None
    }

    #[graphql(name = "events")]
    async fn events(
        &self,
        ctx: &Context<'_>,
        filter: Option<GiftCardEventFilterInput>,
    ) -> Vec<GiftCardEvent> {
        let mut out = self.events.clone();
        let Some(f) = filter else { return out };
        if let Some(t) = f.r#type {
            let want = match t.to_value() {
                Value::Enum(n) => n.to_string(),
                Value::String(s) => s,
                other => other.to_string(),
            };
            out.retain(|e| {
                e.r#type
                    .as_deref()
                    .map(|x| x.eq_ignore_ascii_case(&want))
                    .unwrap_or(false)
            });
        }
        let _ = ctx;
        if let Some(orders) = f.orders.as_ref().filter(|o| !o.is_empty()) {
            let w: std::collections::HashSet<String> =
                orders.iter().map(|o| o.0.clone()).collect();
            out.retain(|e| {
                e.order_id
                    .as_ref()
                    .map(|i| w.contains(&i.0))
                    .unwrap_or(false)
            });
        }
        out
    }

    #[graphql(name = "startDate")]
    async fn start_date(&self) -> Option<DateTime<Utc>> {
        None
    }

    #[graphql(name = "endDate")]
    async fn end_date(&self) -> Option<DateTime<Utc>> {
        None
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardActivate")]
pub struct GiftCardActivate {

    #[graphql(name = "giftCard")]
    pub gift_card: Option<GiftCard>,

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardAddNote")]
pub struct GiftCardAddNote {

    #[graphql(name = "giftCard")]
    pub gift_card: Option<GiftCard>,

    #[graphql(name = "event")]
    pub event: Option<GiftCardEvent>,

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardAssignUser")]
pub struct GiftCardAssignUser {

    #[graphql(name = "giftCard")]
    pub gift_card: Option<GiftCard>,

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardBulkActivate")]
pub struct GiftCardBulkActivate {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardBulkCreate")]
pub struct GiftCardBulkCreate {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "giftCards")]
    pub gift_cards: Vec<GiftCard>,

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardBulkDeactivate")]
pub struct GiftCardBulkDeactivate {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardBulkDelete")]
pub struct GiftCardBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardCountableConnection")]
pub struct GiftCardCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<GiftCardCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardCountableEdge")]
pub struct GiftCardCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<GiftCard>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardCreate")]
pub struct GiftCardCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardError>,

    #[graphql(name = "giftCard")]
    pub gift_card: Option<GiftCard>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardDeactivate")]
pub struct GiftCardDeactivate {

    #[graphql(name = "giftCard")]
    pub gift_card: Option<GiftCard>,

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardDelete")]
pub struct GiftCardDelete {

    #[graphql(name = "giftCard")]
    pub gift_card: Option<GiftCard>,

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardError")]
pub struct GiftCardError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardEvent", complex)]
pub struct GiftCardEvent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "date")]
    pub date: Option<DateTime<Utc>>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

    #[graphql(skip)]
    pub user: Option<Box<User>>,

    #[graphql(name = "app")]
    pub app: Option<App>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "email")]
    pub email: Option<String>,

    #[graphql(name = "orderId")]
    pub order_id: Option<ID>,

    #[graphql(name = "orderNumber")]
    pub order_number: Option<String>,

    #[graphql(name = "tags")]
    pub tags: Option<Vec<String>>,

    #[graphql(name = "oldTags")]
    pub old_tags: Option<Vec<String>>,

    #[graphql(name = "balance")]
    pub balance: Option<GiftCardEventBalance>,

    #[graphql(name = "assignedTo")]
    pub assigned_to: Option<GiftCardEventAssignment>,

    #[graphql(name = "expiryDate")]
    pub expiry_date: Option<crate::common::GqlDate>,

    #[graphql(name = "oldExpiryDate")]
    pub old_expiry_date: Option<crate::common::GqlDate>,

}


#[ComplexObject]
impl GiftCardEvent {

    #[graphql(name = "user")]
    async fn user(&self, ctx: &Context<'_>) -> Option<Box<User>> {
        let target = self.user.as_deref();
        if let Some(t) = target {
            if let Some(tid) = t
                .id
                .as_ref()
                .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
            {
                if let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
                    if let Ok((uid, _)) = crate::account::requester(ctx, db).await {
                        if uid == tid {
                            return self.user.clone();
                        }
                    }
                }
            }
        }
        if let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            if let Ok((uid, _)) = crate::account::requester(ctx, db).await {
                for perm in ["manage_users", "manage_staff"] {
                    if saleor_rustify_db::auth::has_permission(db, uid, perm)
                        .await
                        .unwrap_or(false)
                    {
                        return self.user.clone();
                    }
                }
            } else if let Ok(token) = crate::account::bearer_token(ctx) {
                if let Ok(Some(app)) = saleor_rustify_db::apps::verify_app_token(db, &token).await {
                    if let Ok(grants) = saleor_rustify_db::apps::app_permissions(db, app.app_id).await {
                        if grants.iter().any(|g| g == "manage_users") {
                            return self.user.clone();
                        }
                    }
                }
            }
        }
        add_error_with_path(ctx, crate::common::permission_denied(&["manage_users", "manage_staff", "owner"]));
        None
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardEventAssignment", complex)]
pub struct GiftCardEventAssignment {

    #[graphql(skip)]
    pub old_assigned_to: Option<Box<User>>,

    #[graphql(skip)]
    pub current_assigned_to: Option<Box<User>>,

    #[graphql(name = "oldAssignedToEmail")]
    pub old_assigned_to_email: Option<String>,

    #[graphql(name = "currentAssignedToEmail")]
    pub current_assigned_to_email: Option<String>,

}

#[ComplexObject]
impl GiftCardEventAssignment {
    #[graphql(name = "oldAssignedTo")]
    async fn old_assigned_to(&self, ctx: &Context<'_>) -> Option<Box<User>> {
        if let Err(e) = check_assigned_to_user_access(ctx, self.old_assigned_to.as_deref()).await {
            // Use `ctx.add_error` + `None` so async-graphql emits explicit JSON
            // `"oldAssignedTo": null` instead of omitting the key on error.
            let mut se = e.into_server_error(ctx.item.pos);
            se.path.push(async_graphql::PathSegment::Field("oldAssignedTo".to_string()));
            ctx.add_error(se);
            return None;
        }
        self.old_assigned_to.clone()
    }

    #[graphql(name = "currentAssignedTo")]
    async fn current_assigned_to(&self, ctx: &Context<'_>) -> Option<Box<User>> {
        if let Err(e) = check_assigned_to_user_access(ctx, self.current_assigned_to.as_deref()).await {
            let mut se = e.into_server_error(ctx.item.pos);
            se.path.push(async_graphql::PathSegment::Field("currentAssignedTo".to_string()));
            ctx.add_error(se);
            return None;
        }
        self.current_assigned_to.clone()
    }
}

async fn check_assigned_to_user_access(
    ctx: &Context<'_>,
    target: Option<&User>,
) -> Result<()> {
    if let Some(target_uid) = target
        .and_then(|u| u.id.as_ref())
        .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
    {
        if let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            if let Ok((uid, _)) = crate::account::requester(ctx, db).await {
                if uid == target_uid {
                    return Ok(());
                }
            }
        }
    }
    crate::account::require_any_perm(ctx, &["manage_users", "manage_staff"])
        .await
        .map(|_| ())
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardEventBalance")]
pub struct GiftCardEventBalance {

    #[graphql(name = "initialBalance")]
    pub initial_balance: Option<crate::common::Money>,

    #[graphql(name = "currentBalance")]
    pub current_balance: Option<crate::common::Money>,

    #[graphql(name = "oldInitialBalance")]
    pub old_initial_balance: Option<crate::common::Money>,

    #[graphql(name = "oldCurrentBalance")]
    pub old_current_balance: Option<crate::common::Money>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardPaymentMethodDetails", complex)]
pub struct GiftCardPaymentMethodDetails {

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "brand")]
    pub brand: Option<String>,

    #[graphql(name = "lastChars")]
    pub last_chars: Option<String>,

    #[graphql(name = "isSaleorGiftcard")]
    pub is_saleor_giftcard: Option<bool>,

}


#[ComplexObject]
impl GiftCardPaymentMethodDetails {

    pub async fn gen_iface_name(&self) -> Option<String> {

        self.name.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardResend")]
pub struct GiftCardResend {

    #[graphql(name = "giftCard")]
    pub gift_card: Option<GiftCard>,

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardSettings")]
pub struct GiftCardSettings {

    #[graphql(name = "expiryType")]
    pub expiry_type: Option<String>,

    #[graphql(name = "expiryPeriod")]
    pub expiry_period: Option<TimePeriod>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardSettingsError")]
pub struct GiftCardSettingsError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardSettingsUpdate")]
pub struct GiftCardSettingsUpdate {

    #[graphql(name = "giftCardSettings")]
    pub gift_card_settings: Option<GiftCardSettings>,

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardSettingsError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardTag")]
pub struct GiftCardTag {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "name")]
    pub name: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardTagCountableConnection")]
pub struct GiftCardTagCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<GiftCardTagCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardTagCountableEdge")]
pub struct GiftCardTagCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<GiftCardTag>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardUnassignUser")]
pub struct GiftCardUnassignUser {

    #[graphql(name = "giftCard")]
    pub gift_card: Option<GiftCard>,

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GiftCardUpdate")]
pub struct GiftCardUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<GiftCardError>,

    #[graphql(name = "giftCard")]
    pub gift_card: Option<GiftCard>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Group", complex)]
pub struct Group {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "users")]
    pub users: Vec<Box<User>>,

    #[graphql(name = "permissions")]
    pub permissions: Vec<crate::commerce::GqlPermission>,

    #[graphql(name = "userCanManage")]
    pub user_can_manage: Option<bool>,

    #[graphql(name = "accessibleChannels")]
    pub accessible_channels: Vec<Channel>,

    #[graphql(name = "restrictedAccessToChannels")]
    pub restricted_access_to_channels: Option<bool>,

}


#[ComplexObject]
impl Group {

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GroupCountableConnection")]
pub struct GroupCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<GroupCountableEdge>,


    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "GroupCountableEdge")]
pub struct GroupCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<Group>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Invoice", complex)]
pub struct Invoice {

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "status")]
    pub status: Option<String>,

    #[graphql(name = "createdAt")]
    pub created_at: Option<DateTime<Utc>>,

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "number")]
    pub number: Option<String>,

    #[graphql(name = "url")]
    pub url: Option<String>,

    #[graphql(name = "order")]
    pub order: Option<Box<Order>>,

}


#[ComplexObject]
impl Invoice {

    #[graphql(name = "externalUrl")]
    async fn external_url(&self) -> Option<String> {
        self.url.clone()
    }

    #[graphql(name = "message")]
    async fn message(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let iid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::invoice_invoice::Entity::find_by_id(iid)
            .select_only()
            .column(saleor_rustify_db::entities::invoice_invoice::Column::Message)
            .into_tuple::<Option<String>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()
    }

    #[graphql(name = "updatedAt")]
    async fn updated_at(&self, ctx: &Context<'_>) -> Option<DateTime<Utc>> {
        if let (Some(db), Some(iid)) = (
            ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()),
            self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)),
        ) {
            use sea_orm::{EntityTrait, QuerySelect};
            if let Ok(Some(dt)) = saleor_rustify_db::entities::invoice_invoice::Entity::find_by_id(iid)
                .select_only()
                .column(saleor_rustify_db::entities::invoice_invoice::Column::UpdatedAt)
                .into_tuple::<chrono::DateTime<chrono::FixedOffset>>()
                .one(db)
                .await
            {
                return Some(dt.with_timezone(&Utc));
            }
        }
        self.created_at
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "InvoiceError")]
pub struct InvoiceError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "InvoiceRequest")]
pub struct InvoiceRequest {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<InvoiceError>,

    #[graphql(name = "invoice")]
    pub invoice: Option<Invoice>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "InvoiceSendNotification")]
pub struct InvoiceSendNotification {

    #[graphql(name = "errors")]
    pub errors: Vec<InvoiceError>,

    #[graphql(name = "invoice")]
    pub invoice: Option<Invoice>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Manifest")]
pub struct Manifest {

    #[graphql(name = "identifier")]
    pub identifier: Option<String>,

    #[graphql(name = "version")]
    pub version: Option<String>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "about")]
    pub about: Option<String>,

    #[graphql(name = "permissions")]
    pub permissions: Vec<crate::commerce::GqlPermission>,

    #[graphql(name = "appUrl")]
    pub app_url: Option<String>,

    #[graphql(name = "tokenTargetUrl")]
    pub token_target_url: Option<String>,

    #[graphql(name = "dataPrivacy")]
    pub data_privacy: Option<String>,

    #[graphql(name = "dataPrivacyUrl")]
    pub data_privacy_url: Option<String>,

    #[graphql(name = "homepageUrl")]
    pub homepage_url: Option<String>,

    #[graphql(name = "supportUrl")]
    pub support_url: Option<String>,

    #[graphql(name = "extensions")]
    pub extensions: Vec<AppManifestExtension>,

    #[graphql(name = "brand")]
    pub brand: Option<AppManifestBrand>,

    #[graphql(name = "requiredSaleorVersion")]
    pub required_saleor_version: Option<crate::apps::GqlAppManifestRequiredSaleorVersion>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Menu", complex)]
pub struct Menu {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "items")]
    pub items: Vec<MenuItem>,

}


#[ComplexObject]
impl Menu {

    #[graphql(name = "slug")]
    pub async fn slug(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let mid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::menu_menu::Entity::find_by_id(mid)
            .select_only()
            .column(saleor_rustify_db::entities::menu_menu::Column::Slug)
            .into_tuple::<String>()
            .one(db)
            .await
            .ok()
            .flatten()
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuBulkDelete")]
pub struct MenuBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<MenuError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuCountableConnection")]
pub struct MenuCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<MenuCountableEdge>,


    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuCountableEdge")]
pub struct MenuCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<Menu>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuCreate")]
pub struct MenuCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<MenuError>,

    #[graphql(name = "menu")]
    pub menu: Option<Menu>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuDelete")]
pub struct MenuDelete {

    #[graphql(name = "menu")]
    pub menu: Option<Menu>,

    #[graphql(name = "errors")]
    pub errors: Vec<MenuError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuError")]
pub struct MenuError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuItem", complex)]
pub struct MenuItem {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "menu")]
    pub menu: Option<Box<Menu>>,

    #[graphql(name = "category")]
    pub category: Option<Category>,

    #[graphql(name = "collection")]
    pub collection: Option<Collection>,

    #[graphql(name = "page")]
    pub page: Option<Page>,

    #[graphql(name = "level")]
    pub level: Option<i32>,

    #[graphql(name = "children")]
    pub children: Vec<Box<MenuItem>>,

    #[graphql(name = "url")]
    pub url: Option<String>,

}


#[ComplexObject]
impl MenuItem {

    #[graphql(name = "parent")]
    async fn parent(&self, ctx: &Context<'_>) -> Option<Box<MenuItem>> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let iid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let pid: Option<i32> = saleor_rustify_db::entities::menu_menuitem::Entity::find_by_id(iid)
            .select_only()
            .column(saleor_rustify_db::entities::menu_menuitem::Column::ParentId)
            .into_tuple::<Option<i32>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten();
        let pid = pid?;
        let name: String = saleor_rustify_db::entities::menu_menuitem::Entity::find_by_id(pid)
            .select_only()
            .column(saleor_rustify_db::entities::menu_menuitem::Column::Name)
            .into_tuple::<String>()
            .one(db)
            .await
            .ok()
            .flatten()?;
        let mut mi = crate::metadata::lit_menu_item(crate::common::gid("MenuItem", pid), vec![], vec![]);
        mi.name = Some(name);
        Some(Box::new(mi))
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<MenuItemTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::menu_item_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuItemBulkDelete")]
pub struct MenuItemBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<MenuError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuItemCreate")]
pub struct MenuItemCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<MenuError>,

    #[graphql(name = "menuItem")]
    pub menu_item: Option<MenuItem>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuItemMove")]
pub struct MenuItemMove {

    #[graphql(name = "menu")]
    pub menu: Option<Menu>,

    #[graphql(name = "errors")]
    pub errors: Vec<MenuError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuItemTranslatableContent", complex)]
pub struct MenuItemTranslatableContent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "menuItem")]
    pub menu_item: Option<MenuItem>,

}


#[ComplexObject]
impl MenuItemTranslatableContent {

    #[graphql(name = "name")]
    async fn name(&self) -> Option<String> {
        self.menu_item.as_ref().and_then(|e| e.name.clone())
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<MenuItemTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.menu_item.as_ref().and_then(|e| e.id.as_ref()).and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::menu_item_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuItemTranslate")]
pub struct MenuItemTranslate {

    #[graphql(name = "errors")]
    pub errors: Vec<TranslationError>,

    #[graphql(name = "menuItem")]
    pub menu_item: Option<MenuItem>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuItemTranslation")]
pub struct MenuItemTranslation {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "language")]
    pub language: Option<crate::commerce::GqlLanguageDisplay>,

    #[graphql(name = "name")]
    pub name: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuItemUpdate")]
pub struct MenuItemUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<MenuError>,

    #[graphql(name = "menuItem")]
    pub menu_item: Option<MenuItem>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MenuUpdate")]
pub struct MenuUpdate {

    #[graphql(name = "menu")]
    pub menu: Option<Menu>,

    #[graphql(name = "errors")]
    pub errors: Vec<MenuError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MetadataError")]
pub struct MetadataError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "MoneyRange")]
pub struct MoneyRange {

    #[graphql(name = "start")]
    pub start: Option<crate::common::Money>,

    #[graphql(name = "stop")]
    pub stop: Option<crate::common::Money>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Order", complex)]
pub struct Order {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "created")]
    pub created: Option<DateTime<Utc>>,

    #[graphql(name = "updatedAt")]
    pub updated_at: Option<DateTime<Utc>>,

    #[graphql(name = "status")]
    pub status: Option<String>,

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "billingAddress")]
    pub billing_address: Option<crate::order::GqlAddress>,

    #[graphql(name = "shippingAddress")]
    pub shipping_address: Option<crate::order::GqlAddress>,

    #[graphql(name = "shippingMethodName")]
    pub shipping_method_name: Option<String>,

    #[graphql(name = "collectionPointName")]
    pub collection_point_name: Option<String>,

    #[graphql(name = "channel")]
    pub channel: Option<Channel>,

    #[graphql(name = "fulfillments")]
    pub fulfillments: Vec<Fulfillment>,

    #[graphql(name = "lines")]
    pub lines: Vec<OrderLine>,

    #[graphql(name = "actions")]
    pub actions: Vec<String>,

    #[graphql(name = "shippingMethods")]
    pub shipping_methods: Vec<ShippingMethod>,

    #[graphql(name = "invoices")]
    pub invoices: Vec<Invoice>,

    #[graphql(name = "number")]
    pub number: Option<String>,

    #[graphql(name = "isPaid")]
    pub is_paid: Option<bool>,

    #[graphql(name = "paymentStatus")]
    pub payment_status: Option<String>,

    #[graphql(name = "authorizeStatus")]
    pub authorize_status: Option<String>,

    #[graphql(name = "chargeStatus")]
    pub charge_status: Option<String>,

    #[graphql(name = "transactions")]
    pub transactions: Vec<TransactionItem>,

    #[graphql(name = "payments")]
    pub payments: Vec<Payment>,

    #[graphql(name = "total")]
    pub total: Option<crate::order::GqlTaxedMoney>,

    #[graphql(name = "undiscountedTotal")]
    pub undiscounted_total: Option<crate::order::GqlTaxedMoney>,

    #[graphql(name = "shippingMethod")]
    pub shipping_method: Option<ShippingMethod>,

    #[graphql(name = "shippingPrice")]
    pub shipping_price: Option<crate::order::GqlTaxedMoney>,

    #[graphql(name = "voucher")]
    pub voucher: Option<Voucher>,

    #[graphql(name = "voucherCode")]
    pub voucher_code: Option<String>,

    #[graphql(name = "giftCards")]
    pub gift_cards: Vec<GiftCard>,

    #[graphql(name = "customerNote")]
    pub customer_note: Option<String>,

    #[graphql(name = "subtotal")]
    pub subtotal: Option<crate::order::GqlTaxedMoney>,

    #[graphql(name = "totalAuthorized")]
    pub total_authorized: Option<crate::common::Money>,

    #[graphql(name = "totalCharged")]
    pub total_charged: Option<crate::common::Money>,

    #[graphql(name = "totalCanceled")]
    pub total_canceled: Option<crate::common::Money>,

    #[graphql(name = "events")]
    pub events: Vec<OrderEvent>,

    #[graphql(name = "externalReference")]
    pub external_reference: Option<String>,

    #[graphql(name = "origin")]
    pub origin: Option<String>,

    #[graphql(name = "redirectUrl")]
    pub redirect_url: Option<String>,

    #[graphql(name = "shippingTaxClass")]
    pub shipping_tax_class: Option<TaxClass>,

    #[graphql(name = "shippingTaxClassName")]
    pub shipping_tax_class_name: Option<String>,

    #[graphql(name = "shippingTaxClassMetadata")]
    pub shipping_tax_class_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "shippingTaxClassPrivateMetadata")]
    pub shipping_tax_class_private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "totalCaptured")]
    pub total_captured: Option<crate::common::Money>,

    #[graphql(name = "weight")]
    pub weight: Option<Weight>,

    #[graphql(name = "trackingClientId")]
    pub tracking_client_id: Option<String>,

    #[graphql(name = "languageCode")]
    pub language_code: Option<String>,

    #[graphql(name = "taxExemption")]
    pub tax_exemption: Option<bool>,

    #[graphql(name = "totalBalance")]
    pub total_balance: Option<crate::common::Money>,

    #[graphql(name = "userEmail")]
    pub user_email: Option<String>,

    #[graphql(name = "isShippingRequired")]
    pub is_shipping_required: Option<bool>,

    #[graphql(name = "deliveryMethod")]
    pub delivery_method: Option<DeliveryMethod>,

    #[graphql(name = "discounts")]
    pub discounts: Vec<OrderDiscount>,

    #[graphql(name = "displayGrossPrices")]
    pub display_gross_prices: Option<bool>,

    #[graphql(name = "grantedRefunds")]
    pub granted_refunds: Vec<OrderGrantedRefund>,

    #[graphql(skip)]
    pub total_granted_refund: Option<crate::common::Money>,

    #[graphql(name = "totalRefunded")]
    pub total_refunded: Option<crate::common::Money>,

    #[graphql(name = "totalRefundPending")]
    pub total_refund_pending: Option<crate::common::Money>,

    #[graphql(name = "totalAuthorizePending")]
    pub total_authorize_pending: Option<crate::common::Money>,

    #[graphql(name = "totalChargePending")]
    pub total_charge_pending: Option<crate::common::Money>,

    #[graphql(name = "totalCancelPending")]
    pub total_cancel_pending: Option<crate::common::Money>,

    #[graphql(name = "totalRemainingGrant")]
    pub total_remaining_grant: Option<crate::common::Money>,

    #[graphql(name = "availableShippingMethods")]
    pub available_shipping_methods: Vec<ShippingMethod>,

    #[graphql(name = "canFinalize")]
    pub can_finalize: Option<bool>,

    #[graphql(name = "original")]
    pub original: Option<ID>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

    #[graphql(name = "statusDisplay")]
    pub status_display: Option<String>,

    #[graphql(name = "paymentStatusDisplay")]
    pub payment_status_display: Option<String>,

}


#[ComplexObject]
impl Order {

    #[graphql(name = "totalGrantedRefund")]
    async fn total_granted_refund_gated(&self, ctx: &Context<'_>) -> Result<Option<crate::common::Money>> {
        crate::account::require_perm(ctx, "manage_orders").await?;
        Ok(self.total_granted_refund.clone())
    }

    #[graphql(name = "languageCodeEnum")]
    async fn language_code_enum(&self) -> Option<LanguageCodeEnum> {
        let raw = self.language_code.as_deref()?;
        let norm = raw.trim().to_ascii_uppercase().replace('-', "_");
        <LanguageCodeEnum as async_graphql::InputType>::parse(Some(
            async_graphql::Value::Enum(async_graphql::Name::new(norm)),
        ))
        .ok()
    }

    #[graphql(name = "undiscountedShippingPrice")]
    async fn undiscounted_shipping_price(&self, ctx: &Context<'_>) -> Option<crate::common::Money> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return None };
        let Some(oid) = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0)) else { return None };
        use sea_orm::{EntityTrait, QuerySelect};
        let (amount, cur): (rust_decimal::Decimal, String) =
            saleor_rustify_db::entities::order_order::Entity::find_by_id(oid)
                .select_only()
                .column(saleor_rustify_db::entities::order_order::Column::UndiscountedBaseShippingPriceAmount)
                .column(saleor_rustify_db::entities::order_order::Column::Currency)
                .into_tuple().one(db).await.ok().flatten()?;
        Some(crate::common::Money {
            amount: amount.to_string().parse().unwrap_or(0.0),
            currency: cur,
            fraction_digits: None,
        })
    }

    #[graphql(name = "token")]
    async fn token(&self) -> Option<String> {
        self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0)).map(|u| u.to_string())
    }

    #[graphql(name = "discount")]
    async fn discount(&self, ctx: &Context<'_>) -> Option<crate::common::Money> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let oid = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0))?;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let rows: Vec<rust_decimal::Decimal> =
            saleor_rustify_db::entities::discount_orderdiscount::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::discount_orderdiscount::Column::AmountValue)
                .filter(saleor_rustify_db::entities::discount_orderdiscount::Column::OrderId.eq(oid))
                .into_tuple()
                .all(db)
                .await
                .unwrap_or_default();
        let sum: rust_decimal::Decimal = rows.into_iter().sum();
        if sum <= rust_decimal::Decimal::ZERO {
            return None;
        }
        let cur = self.total.as_ref().and_then(|t| t.currency.clone()).unwrap_or_else(|| "USD".into());
        Some(crate::common::Money {
            amount: sum.to_string().parse().unwrap_or(0.0),
            currency: cur,
            fraction_digits: None,
        })
    }

    #[graphql(name = "discountName")]
    async fn discount_name(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let oid = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0))?;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        saleor_rustify_db::entities::discount_orderdiscount::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::discount_orderdiscount::Column::Name)
            .filter(saleor_rustify_db::entities::discount_orderdiscount::Column::OrderId.eq(oid))
            .into_tuple::<Option<String>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()
            .or_else(|| self.voucher_code.clone())
    }

    #[graphql(name = "shippingTaxRate")]
    async fn shipping_tax_rate(&self, ctx: &Context<'_>) -> Option<f64> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let oid = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let r: rust_decimal::Decimal =
            saleor_rustify_db::entities::order_order::Entity::find_by_id(oid)
                .select_only()
                .column(saleor_rustify_db::entities::order_order::Column::ShippingTaxRate)
                .into_tuple()
                .one(db)
                .await
                .ok()
                .flatten()?;
        Some(r.to_string().parse().unwrap_or(0.0))
    }

    #[graphql(name = "checkoutId")]
    async fn checkout_id(&self, ctx: &Context<'_>) -> Option<ID> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return None };
        let Some(oid) = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0)) else { return None };
        use sea_orm::{EntityTrait, QuerySelect};
        let tok: String = saleor_rustify_db::entities::order_order::Entity::find_by_id(oid)
            .select_only()
            .column(saleor_rustify_db::entities::order_order::Column::CheckoutToken)
            .into_tuple()
            .one(db)
            .await
            .ok()
            .flatten()?;
        if tok.is_empty() {
            None
        } else {
            Some(ID(crate::common::gid("Checkout", tok)))
        }
    }

    #[graphql(name = "translatedDiscountName")]
    async fn translated_discount_name(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let oid = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0))?;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        saleor_rustify_db::entities::discount_orderdiscount::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::discount_orderdiscount::Column::TranslatedName)
            .filter(saleor_rustify_db::entities::discount_orderdiscount::Column::OrderId.eq(oid))
            .into_tuple::<Option<String>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()
    }

    #[graphql(name = "availableCollectionPoints")]
    async fn available_collection_points(&self) -> Vec<Warehouse> {
        vec![]
    }

    /// Public payment history of the order (one entry per transaction that moved money).
    /// Card digits and expiry date are ALWAYS stripped (set to `None`).
    #[graphql(name = "transactionSummaries")]
    async fn transaction_summaries(&self, ctx: &Context<'_>) -> Result<Vec<TransactionSummary>> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok());
        let Some(db) = db else {
            return Ok(vec![]);
        };
        let Some(oid) = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0)) else {
            return Ok(vec![]);
        };
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
        let rows = saleor_rustify_db::entities::payment_transactionitem::Entity::find()
            .filter(saleor_rustify_db::entities::payment_transactionitem::Column::OrderId.eq(oid))
            .order_by_asc(saleor_rustify_db::entities::payment_transactionitem::Column::CreatedAt)
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let money = |amt: rust_decimal::Decimal, cur: &str| crate::common::Money {
            amount: amt.to_string().parse::<f64>().unwrap_or(0.0),
            currency: cur.to_string(),
            fraction_digits: None,
        };
        let zero = rust_decimal::Decimal::ZERO;
        let out = rows
            .into_iter()
            .filter(|t| {
                t.authorized_value != zero
                    || t.authorize_pending_value != zero
                    || t.charged_value != zero
                    || t.charge_pending_value != zero
                    || t.refunded_value != zero
                    || t.refund_pending_value != zero
                    || t.canceled_value != zero
                    || t.cancel_pending_value != zero
            })
            .map(|t| {
                let pmd = match t.payment_method_type.as_deref() {
                    Some("card") => Some(PaymentMethodDetails::CardPaymentMethodDetails(
                        CardPaymentMethodDetails {
                            name: t.payment_method_name.clone(),
                            brand: t.cc_brand.clone(),
                            first_digits: None,
                            last_digits: None,
                            exp_month: None,
                            exp_year: None,
                        },
                    )),
                    Some("gift_card") => Some(PaymentMethodDetails::GiftCardPaymentMethodDetails(
                        GiftCardPaymentMethodDetails {
                            name: t.payment_method_name.clone(),
                            brand: t.gift_card_brand.clone(),
                            last_chars: t.gift_card_last_chars.clone(),
                            is_saleor_giftcard: Some(t.gift_card_id.is_some()),
                        },
                    )),
                    Some(_) => Some(PaymentMethodDetails::OtherPaymentMethodDetails(
                        OtherPaymentMethodDetails {
                            name: t.payment_method_name.clone(),
                        },
                    )),
                    None => None,
                };
                TransactionSummary {
                    created_at: t.created_at.with_timezone(&Utc),
                    payment_method_details: pmd,
                    authorized_amount: money(t.authorized_value, &t.currency),
                    authorize_pending_amount: money(t.authorize_pending_value, &t.currency),
                    charged_amount: money(t.charged_value, &t.currency),
                    charge_pending_amount: money(t.charge_pending_value, &t.currency),
                    refunded_amount: money(t.refunded_value, &t.currency),
                    canceled_amount: money(t.canceled_value, &t.currency),
                }
            })
            .collect();
        Ok(out)
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderCancel")]
pub struct OrderCancel {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderCapture")]
pub struct OrderCapture {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderConfirm")]
pub struct OrderConfirm {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderCountableEdge")]
pub struct OrderCountableEdge {

    #[graphql(name = "node")]
    pub node: Option<Order>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderDiscount", complex)]
pub struct OrderDiscount {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "translatedName")]
    pub translated_name: Option<String>,

    #[graphql(name = "valueType")]
    pub value_type: Option<String>,

    #[graphql(name = "value")]
    pub value: Option<GenPositiveDecimal>,

    #[graphql(name = "reason")]
    pub reason: Option<String>,

    #[graphql(name = "amount")]
    pub amount: Option<crate::common::Money>,

    #[graphql(name = "total")]
    pub total: Option<crate::common::Money>,

}


#[ComplexObject]
impl OrderDiscount {

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderDiscountAdd")]
pub struct OrderDiscountAdd {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderDiscountDelete")]
pub struct OrderDiscountDelete {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderDiscountUpdate")]
pub struct OrderDiscountUpdate {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderError", complex)]
pub struct OrderError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "warehouse")]
    pub warehouse: Option<ID>,

    #[graphql(name = "orderLines")]
    pub order_lines: Vec<ID>,

    #[graphql(name = "addressType")]
    pub address_type: Option<String>,

    #[graphql(name = "promoCodeDetails")]
    pub promo_code_details: Option<PromoCodeRejectionDetails>,

    #[graphql(name = "variants")]
    pub variants: Vec<ID>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderEvent", complex)]
pub struct OrderEvent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "date")]
    pub date: Option<DateTime<Utc>>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "app")]
    pub app: Option<App>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "email")]
    pub email: Option<String>,

    #[graphql(name = "emailType")]
    pub email_type: Option<String>,

    #[graphql(name = "amount")]
    pub amount: Option<f64>,

    #[graphql(name = "quantity")]
    pub quantity: Option<i32>,

    #[graphql(name = "composedId")]
    pub composed_id: Option<String>,

    #[graphql(name = "orderNumber")]
    pub order_number: Option<String>,

    #[graphql(name = "invoiceNumber")]
    pub invoice_number: Option<String>,

    #[graphql(name = "lines")]
    pub lines: Vec<OrderEventOrderLineObject>,

    #[graphql(name = "warehouse")]
    pub warehouse: Option<Warehouse>,

    #[graphql(name = "transactionReference")]
    pub transaction_reference: Option<String>,

    #[graphql(name = "shippingCostsIncluded")]
    pub shipping_costs_included: Option<bool>,

    #[graphql(name = "relatedOrder")]
    pub related_order: Option<Box<Order>>,

    #[graphql(name = "related")]
    pub related: Option<Box<OrderEvent>>,

    #[graphql(name = "discount")]
    pub discount: Option<OrderEventDiscountObject>,

    #[graphql(name = "paymentId")]
    pub payment_id: Option<String>,

    #[graphql(name = "paymentGateway")]
    pub payment_gateway: Option<String>,

    #[graphql(name = "oversoldItems")]
    pub oversold_items: Vec<String>,

    #[graphql(name = "fulfilledItems")]
    pub fulfilled_items: Vec<FulfillmentLine>,

}


#[ComplexObject]
impl OrderEvent {

    #[graphql(name = "reference")]
    async fn reference(&self) -> Option<String> {
        self.transaction_reference.clone()
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderEventCountableConnection")]
pub struct OrderEventCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<OrderEventCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderEventCountableEdge")]
pub struct OrderEventCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<OrderEvent>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderEventDiscountObject")]
pub struct OrderEventDiscountObject {

    #[graphql(name = "valueType")]
    pub value_type: Option<String>,

    #[graphql(name = "value")]
    pub value: Option<GenPositiveDecimal>,

    #[graphql(name = "reason")]
    pub reason: Option<String>,

    #[graphql(name = "amount")]
    pub amount: Option<crate::common::Money>,

    #[graphql(name = "oldValueType")]
    pub old_value_type: Option<String>,

    #[graphql(name = "oldValue")]
    pub old_value: Option<GenPositiveDecimal>,

    #[graphql(name = "oldAmount")]
    pub old_amount: Option<crate::common::Money>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderEventOrderLineObject")]
pub struct OrderEventOrderLineObject {

    #[graphql(name = "quantity")]
    pub quantity: Option<i32>,

    #[graphql(name = "orderLine")]
    pub order_line: Option<OrderLine>,

    #[graphql(name = "itemName")]
    pub item_name: Option<String>,

    #[graphql(name = "discount")]
    pub discount: Option<OrderEventDiscountObject>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderFulfill")]
pub struct OrderFulfill {

    #[graphql(name = "fulfillments")]
    pub fulfillments: Vec<Fulfillment>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderGrantRefundCreate")]
pub struct OrderGrantRefundCreate {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "grantedRefund")]
    pub granted_refund: Option<OrderGrantedRefund>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderGrantRefundCreateError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderGrantRefundCreateError")]
pub struct OrderGrantRefundCreateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "lines")]
    pub lines: Vec<OrderGrantRefundCreateLineError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderGrantRefundCreateLineError")]
pub struct OrderGrantRefundCreateLineError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "lineId")]
    pub line_id: Option<ID>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderGrantRefundUpdate")]
pub struct OrderGrantRefundUpdate {

    #[graphql(name = "grantedRefund")]
    pub granted_refund: Option<OrderGrantedRefund>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderGrantRefundUpdateError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderGrantRefundUpdateError")]
pub struct OrderGrantRefundUpdateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "addLines")]
    pub add_lines: Vec<OrderGrantRefundUpdateLineError>,

    #[graphql(name = "removeLines")]
    pub remove_lines: Vec<OrderGrantRefundUpdateLineError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderGrantRefundUpdateLineError")]
pub struct OrderGrantRefundUpdateLineError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "lineId")]
    pub line_id: Option<ID>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderGrantedRefund")]
pub struct OrderGrantedRefund {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "createdAt")]
    pub created_at: Option<DateTime<Utc>>,

    #[graphql(name = "updatedAt")]
    pub updated_at: Option<DateTime<Utc>>,

    #[graphql(name = "amount")]
    pub amount: Option<crate::common::Money>,

    #[graphql(name = "reason")]
    pub reason: Option<String>,

    #[graphql(name = "reasonReference")]
    pub reason_reference: Option<Page>,

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "app")]
    pub app: Option<App>,

    #[graphql(name = "shippingCostsIncluded")]
    pub shipping_costs_included: Option<bool>,

    #[graphql(name = "lines")]
    pub lines: Vec<OrderGrantedRefundLine>,

    #[graphql(name = "status")]
    pub status: Option<String>,

    #[graphql(name = "transactionEvents")]
    pub transaction_events: Vec<TransactionEvent>,

    #[graphql(name = "transaction")]
    pub transaction: Option<TransactionItem>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderGrantedRefundLine")]
pub struct OrderGrantedRefundLine {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "quantity")]
    pub quantity: Option<i32>,

    #[graphql(name = "orderLine")]
    pub order_line: Option<OrderLine>,

    #[graphql(name = "reason")]
    pub reason: Option<String>,

    #[graphql(name = "reasonReference")]
    pub reason_reference: Option<Page>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderLine", complex)]
pub struct OrderLine {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "productName")]
    pub product_name: Option<String>,

    #[graphql(name = "variantName")]
    pub variant_name: Option<String>,

    #[graphql(name = "productSku")]
    pub product_sku: Option<String>,

    #[graphql(name = "isShippingRequired")]
    pub is_shipping_required: Option<bool>,

    #[graphql(name = "quantity")]
    pub quantity: Option<i32>,

    #[graphql(name = "quantityFulfilled")]
    pub quantity_fulfilled: Option<i32>,

    #[graphql(name = "taxRate")]
    pub tax_rate: Option<f64>,

    #[graphql(name = "unitPrice")]
    pub unit_price: Option<crate::order::GqlTaxedMoney>,

    #[graphql(name = "undiscountedUnitPrice")]
    pub undiscounted_unit_price: Option<crate::order::GqlTaxedMoney>,

    #[graphql(name = "unitDiscount")]
    pub unit_discount: Option<crate::common::Money>,

    #[graphql(name = "unitDiscountReason")]
    pub unit_discount_reason: Option<String>,

    #[graphql(name = "unitDiscountValue")]
    pub unit_discount_value: Option<GenPositiveDecimal>,

    #[graphql(name = "unitDiscountType")]
    pub unit_discount_type: Option<String>,

    #[graphql(name = "totalPrice")]
    pub total_price: Option<crate::order::GqlTaxedMoney>,

    #[graphql(name = "undiscountedTotalPrice")]
    pub undiscounted_total_price: Option<crate::order::GqlTaxedMoney>,

    #[graphql(name = "isPriceOverridden")]
    pub is_price_overridden: Option<bool>,

    #[graphql(skip)]
    pub price_override_reason: Option<String>,

    #[graphql(name = "variant")]
    pub variant: Option<ProductVariant>,

    #[graphql(name = "allocations")]
    pub allocations: Vec<Allocation>,

    #[graphql(name = "quantityToFulfill")]
    pub quantity_to_fulfill: Option<i32>,

    #[graphql(name = "taxClass")]
    pub tax_class: Option<TaxClass>,

    #[graphql(name = "voucherCode")]
    pub voucher_code: Option<String>,

    #[graphql(name = "isGift")]
    pub is_gift: Option<bool>,

    #[graphql(name = "discounts")]
    pub discounts: Vec<OrderLineDiscount>,

    #[graphql(name = "productVariantId")]
    pub product_variant_id: Option<String>,

    #[graphql(name = "taxClassName")]
    pub tax_class_name: Option<String>,

    #[graphql(name = "taxClassMetadata")]
    pub tax_class_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "taxClassPrivateMetadata")]
    pub tax_class_private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "translatedVariantName")]
    pub translated_variant_name: Option<String>,

    #[graphql(name = "translatedProductName")]
    pub translated_product_name: Option<String>,

}


#[ComplexObject]
impl OrderLine {

    #[graphql(name = "priceOverrideReason")]
    async fn price_override_reason(&self, ctx: &Context<'_>) -> Result<Option<String>> {
        crate::account::require_user_or_app_perm(ctx, "manage_orders").await?;
        Ok(self.price_override_reason.clone())
    }

    #[graphql(name = "saleId")]
    async fn sale_id(&self) -> Option<ID> {
        None
    }

    #[graphql(name = "thumbnail")]
    async fn thumbnail(&self, ctx: &Context<'_>, #[graphql(name = "size")] _arg_size: Option<i32>, #[graphql(name = "format")] _arg_format: Option<ThumbnailFormatEnum>) -> Option<crate::account::GqlImage> {

        {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let line_id = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        // OrderLine ids are Saleor globals ("OrderLine:<uuid>") or bare UUIDs.
        let variant_id: Option<i32> = match crate::common::parse_uuid_gid(&line_id) {
            Some(u) => saleor_rustify_db::entities::order_orderline::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::order_orderline::Column::VariantId)
                .filter(saleor_rustify_db::entities::order_orderline::Column::Id.eq(u))
                .into_tuple::<Option<i32>>()
                .one(&db)
                .await
                .unwrap_or(None)
                .flatten(),
            None => None,
        };
        let pid: i32 = match variant_id {
            Some(vid) => saleor_rustify_db::entities::product_productvariant::Entity::find_by_id(vid)
                .one(&db)
                .await
                .unwrap_or(None)
                .map(|v| v.product_id)
                .unwrap_or(-1),
            None => -1,
        };
        let img: Option<(String, String)> = saleor_rustify_db::entities::product_productmedia::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::product_productmedia::Column::Image)
            .column(saleor_rustify_db::entities::product_productmedia::Column::Alt)
            .filter(saleor_rustify_db::entities::product_productmedia::Column::ProductId.eq(pid))
            .order_by_asc(saleor_rustify_db::entities::product_productmedia::Column::SortOrder)
            .into_tuple()
            .all(&db)
            .await
            .unwrap_or_default()
            .into_iter()
            .filter_map(|(p, alt): (Option<String>, String)| p.map(|path| (path, alt)))
            .next();
        img.map(|(path, alt)| crate::account::GqlImage {
            url: crate::common::media_url(&path),
            alt: Some(alt),
        })
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderLineDelete")]
pub struct OrderLineDelete {

    #[graphql(name = "orderLine")]
    pub order_line: Option<OrderLine>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderLineDiscount")]
pub struct OrderLineDiscount {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "translatedName")]
    pub translated_name: Option<String>,

    #[graphql(name = "valueType")]
    pub value_type: Option<String>,

    #[graphql(name = "value")]
    pub value: Option<GenPositiveDecimal>,

    #[graphql(name = "reason")]
    pub reason: Option<String>,

    #[graphql(name = "total")]
    pub total: Option<crate::common::Money>,

    #[graphql(name = "unit")]
    pub unit: Option<crate::common::Money>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderLineDiscountRemove")]
pub struct OrderLineDiscountRemove {

    #[graphql(name = "orderLine")]
    pub order_line: Option<OrderLine>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderLineDiscountUpdate")]
pub struct OrderLineDiscountUpdate {

    #[graphql(name = "orderLine")]
    pub order_line: Option<OrderLine>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderLineUpdate")]
pub struct OrderLineUpdate {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

    #[graphql(name = "orderLine")]
    pub order_line: Option<OrderLine>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderLinesCreate")]
pub struct OrderLinesCreate {

    #[graphql(name = "orderLines")]
    pub order_lines: Vec<OrderLine>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderMarkAsPaid")]
pub struct OrderMarkAsPaid {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderNoteAdd")]
pub struct OrderNoteAdd {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "event")]
    pub event: Option<OrderEvent>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderNoteAddError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderNoteAddError")]
pub struct OrderNoteAddError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderNoteUpdate")]
pub struct OrderNoteUpdate {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "event")]
    pub event: Option<OrderEvent>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderNoteUpdateError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderNoteUpdateError")]
pub struct OrderNoteUpdateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderRefund")]
pub struct OrderRefund {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderSettings")]
pub struct OrderSettings {

    #[graphql(name = "automaticallyConfirmAllNewOrders")]
    pub automatically_confirm_all_new_orders: Option<bool>,

    #[graphql(name = "automaticallyFulfillNonShippableGiftCard")]
    pub automatically_fulfill_non_shippable_gift_card: Option<bool>,

    #[graphql(name = "expireOrdersAfter")]
    pub expire_orders_after: Option<i32>,

    #[graphql(name = "markAsPaidStrategy")]
    pub mark_as_paid_strategy: Option<String>,

    #[graphql(name = "deleteExpiredOrdersAfter")]
    pub delete_expired_orders_after: Option<i32>,

    #[graphql(name = "allowUnpaidOrders")]
    pub allow_unpaid_orders: Option<bool>,

    #[graphql(name = "includeDraftOrderInVoucherUsage")]
    pub include_draft_order_in_voucher_usage: Option<bool>,

    #[graphql(name = "draftOrderLinePriceFreezePeriod")]
    pub draft_order_line_price_freeze_period: Option<i32>,

    #[graphql(name = "useLegacyLineDiscountPropagation")]
    pub use_legacy_line_discount_propagation: Option<bool>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderUpdate")]
pub struct OrderUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

    #[graphql(name = "order")]
    pub order: Option<Order>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderUpdateShipping")]
pub struct OrderUpdateShipping {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderVoid")]
pub struct OrderVoid {

    #[graphql(name = "order")]
    pub order: Option<Order>,

    #[graphql(name = "errors")]
    pub errors: Vec<OrderError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "OtherPaymentMethodDetails", complex)]
pub struct OtherPaymentMethodDetails {

    #[graphql(name = "name")]
    pub name: Option<String>,

}


#[ComplexObject]
impl OtherPaymentMethodDetails {

    pub async fn gen_iface_name(&self) -> Option<String> {

        self.name.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Page", complex)]
pub struct Page {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "seoTitle")]
    pub seo_title: Option<String>,

    #[graphql(name = "seoDescription")]
    pub seo_description: Option<String>,

    #[graphql(name = "title")]
    pub title: Option<String>,

    #[graphql(name = "content")]
    pub content: Option<GenJSONString>,

    #[graphql(name = "publishedAt")]
    pub published_at: Option<DateTime<Utc>>,

    #[graphql(name = "isPublished")]
    pub is_published: Option<bool>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "pageType")]
    pub page_type: Option<PageType>,

    #[graphql(name = "attributes")]
    pub attributes: Vec<SelectedAttribute>,

}


#[ComplexObject]
impl Page {

    #[graphql(name = "contentJson")]
    async fn content_json(&self) -> Option<GenJSONString> {
        self.content.clone()
    }

    #[graphql(name = "publicationDate")]
    async fn publication_date(&self) -> Option<crate::common::GqlDate> {
        self.published_at.map(|d| crate::common::GqlDate(d.format("%Y-%m-%d").to_string()))
    }

    #[graphql(name = "created")]
    async fn created(&self, ctx: &Context<'_>) -> Option<DateTime<Utc>> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let pid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::page_page::Entity::find_by_id(pid)
            .select_only()
            .column(saleor_rustify_db::entities::page_page::Column::CreatedAt)
            .into_tuple::<chrono::DateTime<chrono::FixedOffset>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .map(|d| d.with_timezone(&Utc))
    }

    #[graphql(name = "assignedAttributes")]
    async fn assigned_attributes(&self, #[graphql(name = "limit")] _limit: Option<i32>) -> Vec<AssignedAttribute> {
        vec![]
    }

    #[graphql(name = "assignedAttribute")]
    async fn assigned_attribute(&self, #[graphql(name = "slug")] _slug: String) -> Option<AssignedAttribute> {
        None
    }

    #[graphql(name = "attribute")]
    async fn attribute(&self, #[graphql(name = "slug")] slug: String) -> Option<SelectedAttribute> {
        self.attributes
            .iter()
            .find(|a| a.attribute.as_ref().and_then(|at| at.slug.as_deref()) == Some(slug.as_str()))
            .cloned()
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<PageTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::page_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageAttributeAssign")]
pub struct PageAttributeAssign {

    #[graphql(name = "pageType")]
    pub page_type: Option<PageType>,

    #[graphql(name = "errors")]
    pub errors: Vec<PageError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageAttributeUnassign")]
pub struct PageAttributeUnassign {

    #[graphql(name = "pageType")]
    pub page_type: Option<PageType>,

    #[graphql(name = "errors")]
    pub errors: Vec<PageError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageBulkDelete")]
pub struct PageBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<PageError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageBulkPublish")]
pub struct PageBulkPublish {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<PageError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageCountableConnection")]
pub struct PageCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<PageCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageCountableEdge")]
pub struct PageCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<Page>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageCreate")]
pub struct PageCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<PageError>,

    #[graphql(name = "page")]
    pub page: Option<Page>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageDelete")]
pub struct PageDelete {

    #[graphql(name = "page")]
    pub page: Option<Page>,

    #[graphql(name = "errors")]
    pub errors: Vec<PageError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageError", complex)]
pub struct PageError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "attributes")]
    pub attributes: Vec<ID>,

}

#[ComplexObject]
impl PageError {
    #[graphql(name = "values")]
    async fn values(&self) -> Vec<String> {
        vec![]
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageTranslatableContent", complex)]
pub struct PageTranslatableContent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "page")]
    pub page: Option<Page>,

    #[graphql(name = "attributeValues")]
    pub attribute_values: Vec<AttributeValueTranslatableContent>,

}


#[ComplexObject]
impl PageTranslatableContent {

    #[graphql(name = "title")]
    async fn title(&self) -> Option<String> {
        self.page.as_ref().and_then(|e| e.title.clone())
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<PageTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.page.as_ref().and_then(|e| e.id.as_ref()).and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::page_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageTranslate")]
pub struct PageTranslate {

    #[graphql(name = "errors")]
    pub errors: Vec<TranslationError>,

    #[graphql(name = "page")]
    pub page: Option<PageTranslatableContent>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageTranslation")]
pub struct PageTranslation {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "language")]
    pub language: Option<crate::commerce::GqlLanguageDisplay>,

    #[graphql(name = "seoTitle")]
    pub seo_title: Option<String>,

    #[graphql(name = "seoDescription")]
    pub seo_description: Option<String>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "title")]
    pub title: Option<String>,

    #[graphql(name = "content")]
    pub content: Option<GenJSONString>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageType", complex)]
pub struct PageType {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "attributes")]
    pub attributes: Vec<Box<Attribute>>,

    #[graphql(name = "hasPages")]
    pub has_pages: Option<bool>,

}


#[ComplexObject]
impl PageType {

    #[graphql(name = "availableAttributes")]
    async fn available_attributes(&self, #[graphql(name = "filter")] _arg_filter: Option<AttributeFilterInput>, #[graphql(name = "where")] _arg_where: Option<AttributeWhereInput>, #[graphql(name = "search")] _arg_search: Option<String>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<Box<AttributeCountableConnection>> {

        None

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageTypeBulkDelete")]
pub struct PageTypeBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<PageError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageTypeCountableConnection")]
pub struct PageTypeCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<PageTypeCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageTypeCountableEdge")]
pub struct PageTypeCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<PageType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageTypeCreate")]
pub struct PageTypeCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<PageError>,

    #[graphql(name = "pageType")]
    pub page_type: Option<PageType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageTypeDelete")]
pub struct PageTypeDelete {

    #[graphql(name = "errors")]
    pub errors: Vec<PageError>,

    #[graphql(name = "pageType")]
    pub page_type: Option<PageType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageTypeReorderAttributes")]
pub struct PageTypeReorderAttributes {

    #[graphql(name = "pageType")]
    pub page_type: Option<PageType>,

    #[graphql(name = "errors")]
    pub errors: Vec<PageError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageTypeUpdate")]
pub struct PageTypeUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<PageError>,

    #[graphql(name = "pageType")]
    pub page_type: Option<PageType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PageUpdate")]
pub struct PageUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<PageError>,

    #[graphql(name = "page")]
    pub page: Option<Page>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PasswordChange")]
pub struct PasswordChange {

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Payment", complex)]
pub struct Payment {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "gateway")]
    pub gateway: Option<String>,

    #[graphql(name = "isActive")]
    pub is_active: Option<bool>,

    #[graphql(name = "modified")]
    pub modified: Option<DateTime<Utc>>,

    #[graphql(name = "paymentMethodType")]
    pub payment_method_type: Option<String>,

    #[graphql(name = "actions")]
    pub actions: Vec<String>,

    #[graphql(name = "total")]
    pub total: Option<crate::common::Money>,

    #[graphql(name = "capturedAmount")]
    pub captured_amount: Option<crate::common::Money>,

    #[graphql(name = "transactions")]
    pub transactions: Vec<Transaction>,

    #[graphql(name = "availableCaptureAmount")]
    pub available_capture_amount: Option<crate::common::Money>,

    #[graphql(name = "availableRefundAmount")]
    pub available_refund_amount: Option<crate::common::Money>,

}


#[ComplexObject]
impl Payment {

    #[graphql(name = "chargeStatus")]
    async fn charge_status(&self, ctx: &Context<'_>) -> Option<String> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return None };
        let Some(pid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else { return None };
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::payment_payment::Entity::find_by_id(pid)
            .select_only().column(saleor_rustify_db::entities::payment_payment::Column::ChargeStatus)
            .into_tuple::<String>().one(db).await.ok().flatten().map(|s| s.to_uppercase().replace('-', "_"))
    }

    #[graphql(name = "token")]
    async fn token(&self, ctx: &Context<'_>) -> Option<String> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return None };
        let Some(pid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else { return None };
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::payment_payment::Entity::find_by_id(pid)
            .select_only().column(saleor_rustify_db::entities::payment_payment::Column::Token)
            .into_tuple::<String>().one(db).await.ok().flatten()
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }

    #[graphql(name = "created")]
    async fn created(&self, ctx: &Context<'_>) -> Option<DateTime<Utc>> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let pid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::payment_payment::Entity::find_by_id(pid)
            .select_only()
            .column(saleor_rustify_db::entities::payment_payment::Column::CreatedAt)
            .into_tuple::<chrono::DateTime<chrono::FixedOffset>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .map(|d| d.with_timezone(&Utc))
    }

    #[graphql(name = "customerIpAddress")]
    async fn customer_ip_address(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let pid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::payment_payment::Entity::find_by_id(pid)
            .select_only()
            .column(saleor_rustify_db::entities::payment_payment::Column::CustomerIpAddress)
            .into_tuple::<Option<String>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()
    }

    #[graphql(name = "checkout")]
    async fn checkout(&self, ctx: &Context<'_>) -> Option<crate::checkout::GqlCheckout> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let pid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let cid: uuid::Uuid = saleor_rustify_db::entities::payment_payment::Entity::find_by_id(pid)
            .select_only()
            .column(saleor_rustify_db::entities::payment_payment::Column::CheckoutId)
            .into_tuple::<Option<uuid::Uuid>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()?;
        crate::checkout::load_gql_by_token(db, cid).await
    }

    #[graphql(name = "order")]
    async fn order(&self, ctx: &Context<'_>) -> Option<Order> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let pid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let oid: uuid::Uuid = saleor_rustify_db::entities::payment_payment::Entity::find_by_id(pid)
            .select_only()
            .column(saleor_rustify_db::entities::payment_payment::Column::OrderId)
            .into_tuple::<Option<uuid::Uuid>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()?;
        crate::order::order_view(db, oid).await.ok().flatten()
    }

    #[graphql(name = "creditCard")]
    async fn credit_card(&self, ctx: &Context<'_>) -> Option<CreditCard> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let pid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::EntityTrait;
        let p = saleor_rustify_db::entities::payment_payment::Entity::find_by_id(pid)
            .one(db)
            .await
            .ok()
            .flatten()?;
        if p.cc_last_digits.is_empty() && p.cc_brand.is_empty() {
            return None;
        }
        Some(CreditCard {
            brand: Some(p.cc_brand),
            first_digits: if p.cc_first_digits.is_empty() { None } else { Some(p.cc_first_digits) },
            last_digits: Some(p.cc_last_digits),
            exp_month: p.cc_exp_month,
            exp_year: p.cc_exp_year,
        })
    }

}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CreditCard")]
pub struct CreditCard {
    #[graphql(name = "brand")]
    pub brand: Option<String>,
    #[graphql(name = "firstDigits")]
    pub first_digits: Option<String>,
    #[graphql(name = "lastDigits")]
    pub last_digits: Option<String>,
    #[graphql(name = "expMonth")]
    pub exp_month: Option<i32>,
    #[graphql(name = "expYear")]
    pub exp_year: Option<i32>,
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PaymentGateway")]
pub struct PaymentGateway {

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "id")]
    pub id: Option<ID>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PaymentSettings")]
pub struct PaymentSettings {

    #[graphql(name = "defaultTransactionFlowStrategy")]
    pub default_transaction_flow_strategy: Option<String>,

    #[graphql(name = "releaseFundsForExpiredCheckouts")]
    pub release_funds_for_expired_checkouts: Option<bool>,

    #[graphql(name = "checkoutTtlBeforeReleasingFunds")]
    pub checkout_ttl_before_releasing_funds: Option<i32>,

    #[graphql(name = "checkoutReleaseFundsCutOffDate")]
    pub checkout_release_funds_cut_off_date: Option<DateTime<Utc>>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PermissionGroupCreate")]
pub struct PermissionGroupCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<PermissionGroupError>,

    #[graphql(name = "group")]
    pub group: Option<Group>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PermissionGroupDelete")]
pub struct PermissionGroupDelete {

    #[graphql(name = "group")]
    pub group: Option<Group>,

    #[graphql(name = "errors")]
    pub errors: Vec<PermissionGroupError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PermissionGroupError", complex)]
pub struct PermissionGroupError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}

#[ComplexObject]
impl PermissionGroupError {
    #[graphql(name = "permissions")]
    async fn permissions(&self) -> Vec<PermissionEnum> { vec![] }
    #[graphql(name = "users")]
    async fn users(&self) -> Vec<ID> { vec![] }
    #[graphql(name = "channels")]
    async fn channels(&self) -> Vec<ID> { vec![] }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PermissionGroupUpdate")]
pub struct PermissionGroupUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<PermissionGroupError>,

    #[graphql(name = "group")]
    pub group: Option<Group>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Plugin")]
pub struct Plugin {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "description")]
    pub description: Option<String>,

    #[graphql(name = "globalConfiguration")]
    pub global_configuration: Option<PluginConfiguration>,

    #[graphql(name = "channelConfigurations")]
    pub channel_configurations: Vec<PluginConfiguration>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PluginConfiguration")]
pub struct PluginConfiguration {

    #[graphql(name = "active")]
    pub active: Option<bool>,

    #[graphql(name = "channel")]
    pub channel: Option<Channel>,

    #[graphql(name = "configuration")]
    pub configuration: Vec<ConfigurationItem>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PluginCountableConnection")]
pub struct PluginCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<PluginCountableEdge>,


    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PluginCountableEdge")]
pub struct PluginCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<Plugin>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PluginError")]
pub struct PluginError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PluginUpdate", complex)]
pub struct PluginUpdate {

    #[graphql(name = "plugin")]
    pub plugin: Option<Plugin>,

    #[graphql(name = "errors")]
    pub errors: Vec<PluginError>,

}

#[ComplexObject]
impl PluginUpdate {
    /// Deprecated alias for `errors`.
    #[graphql(name = "pluginsErrors")]
    async fn plugins_errors(&self) -> Vec<PluginError> {
        self.errors.clone()
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Product", complex)]
pub struct Product {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "seoTitle")]
    pub seo_title: Option<String>,

    #[graphql(name = "seoDescription")]
    pub seo_description: Option<String>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "description")]
    pub description: Option<GenJSONString>,

    #[graphql(name = "productType")]
    pub product_type: Option<ProductType>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "category")]
    pub category: Option<Category>,

    #[graphql(name = "created")]
    pub created: Option<DateTime<Utc>>,

    #[graphql(name = "updatedAt")]
    pub updated_at: Option<DateTime<Utc>>,

    #[graphql(name = "weight")]
    pub weight: Option<Weight>,

    #[graphql(name = "defaultVariant")]
    pub default_variant: Option<ProductVariant>,

    #[graphql(name = "rating")]
    pub rating: Option<f64>,

    #[graphql(name = "isAvailable")]
    pub is_available: Option<bool>,

    #[graphql(name = "attributes")]
    pub attributes: Vec<SelectedAttribute>,

    #[graphql(name = "channelListings")]
    pub channel_listings: Vec<ProductChannelListing>,

    #[graphql(name = "media")]
    pub media: Vec<ProductMedia>,

    #[graphql(name = "collections")]
    pub collections: Vec<Collection>,

    #[graphql(name = "availableForPurchaseAt")]
    pub available_for_purchase_at: Option<DateTime<Utc>>,

    #[graphql(name = "isAvailableForPurchase")]
    pub is_available_for_purchase: Option<bool>,

    #[graphql(name = "taxClass")]
    pub tax_class: Option<TaxClass>,

    #[graphql(name = "variants")]
    pub variants: Option<Vec<ProductVariant>>,

    #[graphql(name = "externalReference")]
    pub external_reference: Option<String>,

}


#[ComplexObject]
impl Product {

    #[graphql(name = "descriptionJson")]
    async fn description_json(&self) -> Option<GenJSONString> {
        self.description.clone()
    }

    #[graphql(name = "attribute")]
    async fn attribute(&self, slug: String) -> Option<SelectedAttribute> {
        self.attributes
            .iter()
            .find(|sa| sa.attribute.as_ref().and_then(|a| a.slug.as_deref()) == Some(slug.as_str()))
            .cloned()
    }

    #[graphql(name = "variant")]
    async fn variant(&self, id: Option<ID>, sku: Option<String>) -> Option<ProductVariant> {
        let list = self.variants.as_ref()?;
        if let Some(ref raw_id) = id {
            return list
                .iter()
                .find(|v| v.id.as_ref().map(|i| i.0.as_str()) == Some(raw_id.0.as_str()))
                .cloned();
        }
        if let Some(ref s) = sku {
            return list.iter().find(|v| v.sku.as_deref() == Some(s.as_str())).cloned();
        }
        None
    }

    #[graphql(name = "channel")]
    async fn channel(&self) -> Option<String> {
        self.channel_listings
            .first()
            .and_then(|l| l.channel.as_ref())
            .and_then(|c| c.slug.clone())
    }

    /// Django `Product.charge_taxes`: any non-zero tax rate for the tax class
    /// (product tax class, else product type tax class).
    #[graphql(name = "chargeTaxes")]
    async fn charge_taxes(&self, ctx: &Context<'_>) -> Option<bool> {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let pid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        let db = ctx.data_opt::<crate::context::GqlContext>()?.db().ok()?;
        let row = saleor_rustify_db::entities::product_product::Entity::find_by_id(pid)
            .one(db).await.ok()??;
        let mut tax_class_id = row.tax_class_id;
        if tax_class_id.is_none() {
            tax_class_id = saleor_rustify_db::entities::product_producttype::Entity::find_by_id(row.product_type_id)
                .one(db).await.ok().flatten().and_then(|pt| pt.tax_class_id);
        }
        let Some(tc) = tax_class_id else { return Some(false) };
        let rates: Vec<Option<rust_decimal::Decimal>> = saleor_rustify_db::entities::tax_taxclasscountryrate::Entity::find()
            .select_only().column(saleor_rustify_db::entities::tax_taxclasscountryrate::Column::Rate)
            .filter(saleor_rustify_db::entities::tax_taxclasscountryrate::Column::TaxClassId.eq(tc))
            .into_tuple::<Option<rust_decimal::Decimal>>().all(db).await.unwrap_or_default();
        Some(rates.into_iter().flatten().any(|r| r != rust_decimal::Decimal::ZERO))
    }

    /// Django `Product.tax_type`: tax code from the tax class metadata, or None
    /// when no tax class is assigned.
    #[graphql(name = "taxType")]
    async fn tax_type(&self, ctx: &Context<'_>) -> Option<crate::commerce::GqlTaxType> {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
        let pid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        let db = ctx.data_opt::<crate::context::GqlContext>()?.db().ok()?;
        let row = saleor_rustify_db::entities::product_product::Entity::find_by_id(pid)
            .one(db).await.ok()??;
        let mut tax_class_id = row.tax_class_id;
        if tax_class_id.is_none() {
            tax_class_id = saleor_rustify_db::entities::product_producttype::Entity::find_by_id(row.product_type_id)
                .one(db).await.ok().flatten().and_then(|pt| pt.tax_class_id);
        }
        let tc = tax_class_id?;
        let class = saleor_rustify_db::entities::tax_taxclass::Entity::find()
            .filter(saleor_rustify_db::entities::tax_taxclass::Column::Id.eq(tc))
            .one(db).await.ok().flatten()?;
        let meta = serde_json::to_value(&class.metadata).unwrap_or(serde_json::Value::Null);
        let code = meta.get("tax_code").and_then(|v| v.as_str()).map(|s| s.to_string());
        Some(crate::commerce::GqlTaxType {
            description: Some(String::new()),
            tax_code: code,
        })
    }

    /// Django `Product.assignedAttributes(limit)`.
    #[graphql(name = "assignedAttributes")]
    async fn assigned_attributes(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "limit")] limit: Option<i32>,
    ) -> Vec<AssignedAttribute> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return vec![];
        };
        let pid: i32 = self
            .id
            .as_ref()
            .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
            .unwrap_or(-1);
        crate::catalog::product_assigned_attributes(db, pid, limit)
            .await
            .unwrap_or_default()
    }

    /// Django `Product.assigned_attribute(slug)`.
    #[graphql(name = "assignedAttribute")]
    async fn assigned_attribute(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "slug")] slug: String,
    ) -> Option<AssignedAttribute> {
        let db = ctx.data_opt::<crate::context::GqlContext>()?.db().ok()?;
        let pid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        crate::catalog::product_assigned_attribute(db, pid, &slug).await.unwrap_or(None)
    }

    #[graphql(name = "thumbnail")]
    async fn thumbnail(&self, ctx: &Context<'_>, #[graphql(name = "size")] _arg_size: Option<i32>, #[graphql(name = "format")] _arg_format: Option<ThumbnailFormatEnum>) -> Option<crate::account::GqlImage> {

        {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let pid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let img: Option<(String, String)> = saleor_rustify_db::entities::product_productmedia::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::product_productmedia::Column::Image)
            .column(saleor_rustify_db::entities::product_productmedia::Column::Alt)
            .filter(saleor_rustify_db::entities::product_productmedia::Column::ProductId.eq(pid))
            .order_by_asc(saleor_rustify_db::entities::product_productmedia::Column::SortOrder)
            .into_tuple()
            .all(&db)
            .await
            .unwrap_or_default()
            .into_iter()
            .filter_map(|(p, alt): (Option<String>, String)| p.map(|path| (path, alt)))
            .next();
        img.map(|(path, alt)| crate::account::GqlImage {
            url: crate::common::media_url(&path),
            alt: Some(alt),
        })
    }

    }

    #[graphql(name = "mediaById")]
    async fn media_by_id(&self, ctx: &Context<'_>, #[graphql(name = "id")] _arg_id: ID) -> Option<ProductMedia> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        crate::catalog::media_by_id(&db, &_arg_id.0).await.unwrap_or(None)
    }

    }

    #[graphql(name = "productVariants")]
    async fn product_variants(&self, ctx: &Context<'_>, #[graphql(name = "filter")] _arg_filter: Option<ProductVariantFilterInput>, #[graphql(name = "where")] _arg_where: Option<ProductVariantWhereInput>, #[graphql(name = "sortBy")] _arg_sort_by: Option<ProductVariantSortingInput>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<ProductVariantCountableConnection> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let pid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let search = _arg_filter.as_ref().and_then(|f| f.search.clone());
        let include_cost = crate::account::require_perm(ctx, "manage_products").await.is_ok();
        crate::catalog::product_variants_page(&db, pid, search, _arg_first.clone(), _arg_after.clone(), include_cost).await.unwrap_or(None)
    }

    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<ProductTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::product_translation(&db, eid, lang).await
    }

    }

    #[graphql(name = "images")]
    async fn images(&self) -> Vec<ProductMedia> {
        self.media.clone()
    }

    #[graphql(name = "availableForPurchase")]
    async fn available_for_purchase(&self) -> Option<String> {
        self.available_for_purchase_at.as_ref().map(|d| d.date_naive().to_string())
    }

    #[graphql(name = "pricing")]
    async fn pricing(&self, ctx: &Context<'_>, #[graphql(name = "address")] _arg_address: Option<AddressInput>) -> Option<ProductPricingInfo> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let gid = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        crate::catalog::product_pricing_info(&db, &gid, crate::catalog::request_channel(ctx).as_deref()).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductAttributeAssign")]
pub struct ProductAttributeAssign {

    #[graphql(name = "productType")]
    pub product_type: Option<ProductType>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductAttributeAssignmentUpdate")]
pub struct ProductAttributeAssignmentUpdate {

    #[graphql(name = "productType")]
    pub product_type: Option<ProductType>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductAttributeUnassign")]
pub struct ProductAttributeUnassign {

    #[graphql(name = "productType")]
    pub product_type: Option<ProductType>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductBulkDelete")]
pub struct ProductBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductChannelListing", complex)]
pub struct ProductChannelListing {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "publishedAt")]
    pub published_at: Option<DateTime<Utc>>,

    #[graphql(name = "isPublished")]
    pub is_published: Option<bool>,

    #[graphql(name = "channel")]
    pub channel: Option<Channel>,

    #[graphql(name = "visibleInListings")]
    pub visible_in_listings: Option<bool>,

    #[graphql(name = "availableForPurchaseAt")]
    pub available_for_purchase_at: Option<DateTime<Utc>>,

    #[graphql(name = "isAvailableForPurchase")]
    pub is_available_for_purchase: Option<bool>,

    #[graphql(skip)]
    pub pricing: Option<ProductPricingInfo>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Margin")]
pub struct Margin {
    #[graphql(name = "start")]
    pub start: Option<i32>,
    #[graphql(name = "stop")]
    pub stop: Option<i32>,
}

#[ComplexObject]
impl ProductChannelListing {

    #[graphql(name = "purchaseCost")]
    async fn purchase_cost(&self, ctx: &Context<'_>) -> Result<Option<MoneyRange>> {
        crate::account::require_perm(ctx, "manage_products").await?;
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return Ok(None) };
        let Some(lid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else { return Ok(None) };
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let Some(pcl) = saleor_rustify_db::entities::product_productchannellisting::Entity::find_by_id(lid)
            .one(db).await.map_err(|e| Error::new(e.to_string()))? else { return Ok(None) };
        let vids: Vec<i32> = saleor_rustify_db::entities::product_productvariant::Entity::find()
            .select_only().column(saleor_rustify_db::entities::product_productvariant::Column::Id)
            .filter(saleor_rustify_db::entities::product_productvariant::Column::ProductId.eq(pcl.product_id))
            .into_tuple::<i32>().all(db).await.map_err(|e| Error::new(e.to_string()))?;
        if vids.is_empty() { return Ok(None); }
        let vcls = saleor_rustify_db::entities::product_productvariantchannellisting::Entity::find()
            .filter(saleor_rustify_db::entities::product_productvariantchannellisting::Column::ChannelId.eq(pcl.channel_id))
            .filter(saleor_rustify_db::entities::product_productvariantchannellisting::Column::VariantId.is_in(vids))
            .all(db).await.map_err(|e| Error::new(e.to_string()))?;
        if vcls.is_empty() { return Ok(None); }
        let mut min_c = rust_decimal::Decimal::MAX;
        let mut max_c = rust_decimal::Decimal::MIN;
        for v in &vcls {
            let c = v.cost_price_amount.unwrap_or(rust_decimal::Decimal::ZERO);
            if c < min_c { min_c = c; }
            if c > max_c { max_c = c; }
        }
        Ok(Some(MoneyRange {
            start: Some(crate::common::Money { amount: min_c.to_string().parse().unwrap_or(0.0), currency: pcl.currency.clone(), fraction_digits: None }),
            stop: Some(crate::common::Money { amount: max_c.to_string().parse().unwrap_or(0.0), currency: pcl.currency, fraction_digits: None }),
        }))
    }

    #[graphql(name = "margin")]
    async fn margin(&self, ctx: &Context<'_>) -> Result<Option<Margin>> {
        crate::account::require_perm(ctx, "manage_products").await?;
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return Ok(None) };
        let Some(lid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else { return Ok(None) };
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let Some(pcl) = saleor_rustify_db::entities::product_productchannellisting::Entity::find_by_id(lid)
            .one(db).await.map_err(|e| Error::new(e.to_string()))? else { return Ok(None) };
        let vids: Vec<i32> = saleor_rustify_db::entities::product_productvariant::Entity::find()
            .select_only().column(saleor_rustify_db::entities::product_productvariant::Column::Id)
            .filter(saleor_rustify_db::entities::product_productvariant::Column::ProductId.eq(pcl.product_id))
            .into_tuple::<i32>().all(db).await.map_err(|e| Error::new(e.to_string()))?;
        if vids.is_empty() { return Ok(None); }
        let vcls = saleor_rustify_db::entities::product_productvariantchannellisting::Entity::find()
            .filter(saleor_rustify_db::entities::product_productvariantchannellisting::Column::ChannelId.eq(pcl.channel_id))
            .filter(saleor_rustify_db::entities::product_productvariantchannellisting::Column::VariantId.is_in(vids))
            .all(db).await.map_err(|e| Error::new(e.to_string()))?;
        if vcls.is_empty() { return Ok(None); }
        let mut margins: Vec<i32> = Vec::new();
        for v in &vcls {
            if let (Some(cost), Some(price)) = (v.cost_price_amount, v.price_amount) {
                if price != rust_decimal::Decimal::ZERO {
                    let pct = ((price - cost) / price) * rust_decimal::Decimal::from(100);
                    let rounded = pct.round().to_string().parse::<i32>().unwrap_or(0);
                    if rounded != 0 {
                        margins.push(rounded);
                    }
                }
            }
        }
        if margins.is_empty() {
            return Ok(Some(Margin { start: Some(0), stop: Some(0) }));
        }
        Ok(Some(Margin { start: margins.first().copied(), stop: margins.last().copied() }))
    }

    #[graphql(name = "pricing")]
    async fn pricing(&self, #[graphql(name = "address")] _arg_address: Option<AddressInput>) -> Option<ProductPricingInfo> {
        self.pricing.clone()
    }

    #[graphql(name = "publicationDate")]
    async fn publication_date(&self) -> Option<String> {
        self.published_at.as_ref().map(|d| d.date_naive().to_string())
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductChannelListingError")]
pub struct ProductChannelListingError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "channels")]
    pub channels: Vec<ID>,

    #[graphql(name = "variants")]
    pub variants: Vec<ID>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductChannelListingUpdate")]
pub struct ProductChannelListingUpdate {

    #[graphql(name = "product")]
    pub product: Option<Product>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductChannelListingError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductCountableEdge")]
pub struct ProductCountableEdge {

    #[graphql(name = "node")]
    pub node: Option<Product>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductCreate")]
pub struct ProductCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

    #[graphql(name = "product")]
    pub product: Option<Product>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductDelete")]
pub struct ProductDelete {

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

    #[graphql(name = "product")]
    pub product: Option<Product>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductError", complex)]
pub struct ProductError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<ProductErrorCode>,

        #[graphql(name = "attributes")]
    pub attributes: Option<Vec<ID>>,

    #[graphql(name = "values")]
    pub values: Option<Vec<ID>>,
}

#[ComplexObject]
impl ProductError {
    #[graphql(name = "channels")]
    async fn channels(&self) -> Vec<ID> { vec![] }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductMedia", complex)]
pub struct ProductMedia {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "sortOrder")]
    pub sort_order: Option<i32>,

    #[graphql(name = "alt")]
    pub alt: Option<String>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

    #[graphql(name = "oembedData")]
    pub oembed_data: Option<GenJSONString>,

}


#[ComplexObject]
impl ProductMedia {

    #[graphql(name = "externalReference")]
    async fn external_reference(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let mid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{ConnectionTrait, Statement};
        db.query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT external_reference FROM product_productmedia WHERE id = $1::int LIMIT 1",
            [mid.into()],
        ))
        .await
        .ok()
        .flatten()
        .and_then(|r| r.try_get::<Option<String>>("", "external_reference").ok())
        .flatten()
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] language_code: LanguageCodeEnum) -> Option<crate::translations::GqlProductMediaTranslation> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let mid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        let lang = crate::gen::language_code_value(&language_code);
        use sea_orm::{ConnectionTrait, Statement};
        let row = db
            .query_one(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT id, language_code, alt FROM product_productmediatranslation WHERE product_media_id = $1::int AND language_code = $2 LIMIT 1",
                [mid.into(), lang.into()],
            ))
            .await
            .ok()
            .flatten()?;
        let tid = row.try_get::<i32>("", "id").ok()?;
        let lc = row.try_get::<String>("", "language_code").ok()?;
        let alt = row.try_get::<Option<String>>("", "alt").ok().flatten().unwrap_or_default();
        Some(crate::translations::GqlProductMediaTranslation {
            id: ID(crate::common::gid("ProductMediaTranslation", tid)),
            language: crate::translations::language_display(&lc),
            alt,
        })
    }

    #[graphql(name = "url")]
    async fn url(&self, ctx: &Context<'_>, #[graphql(name = "size")] _arg_size: Option<i32>, #[graphql(name = "format")] _arg_format: Option<ThumbnailFormatEnum>) -> Option<String> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let mid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        use sea_orm::{EntityTrait, QuerySelect};
        let path: Option<String> = saleor_rustify_db::entities::product_productmedia::Entity::find_by_id(mid)
            .select_only().column(saleor_rustify_db::entities::product_productmedia::Column::Image)
            .into_tuple::<Option<String>>().one(&db).await.unwrap_or(None).flatten();
        path.map(|pp| crate::common::media_url(&pp))
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_perm(ctx, "manage_products").await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_perm(ctx, "manage_products").await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_perm(ctx, "manage_products").await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductMediaBulkDelete")]
pub struct ProductMediaBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductMediaCreate")]
pub struct ProductMediaCreate {

    #[graphql(name = "product")]
    pub product: Option<Product>,

    #[graphql(name = "media")]
    pub media: Option<ProductMedia>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductMediaDelete")]
pub struct ProductMediaDelete {

    #[graphql(name = "product")]
    pub product: Option<Product>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductMediaReorder")]
pub struct ProductMediaReorder {

    #[graphql(name = "product")]
    pub product: Option<Product>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductMediaUpdate")]
pub struct ProductMediaUpdate {

    #[graphql(name = "product")]
    pub product: Option<Product>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductPricingInfo", complex)]
pub struct ProductPricingInfo {

    #[graphql(name = "priceRange")]
    pub price_range: Option<TaxedMoneyRange>,

    #[graphql(skip)]
    pub on_sale_val: Option<bool>,

    #[graphql(skip)]
    pub price_range_undiscounted_val: Option<TaxedMoneyRange>,

}

#[ComplexObject]
impl ProductPricingInfo {
    #[graphql(name = "onSale")]
    async fn on_sale(&self) -> Option<bool> {
        self.on_sale_val.or(Some(false))
    }

    #[graphql(name = "priceRangeUndiscounted")]
    async fn price_range_undiscounted(&self) -> Option<TaxedMoneyRange> {
        self.price_range_undiscounted_val
            .clone()
            .or_else(|| self.price_range.clone())
    }

    #[graphql(name = "priceRangePrior")]
    async fn price_range_prior(&self) -> Option<TaxedMoneyRange> {
        None
    }

    #[graphql(name = "discount")]
    async fn discount(&self) -> Option<crate::order::GqlTaxedMoney> {
        let p = self.price_range.as_ref()?.start.as_ref()?;
        let u = self.price_range_undiscounted_val.as_ref()?.start.as_ref()?;
        let diff_g = ((u.gross.amount - p.gross.amount) * 100.0).round() / 100.0;
        let diff_n = ((u.net.amount - p.net.amount) * 100.0).round() / 100.0;
        if diff_g <= 0.0 && diff_n <= 0.0 {
            return None;
        }
        let cur = p.currency.clone().unwrap_or_else(|| p.gross.currency.clone());
        let diff_t = ((diff_g - diff_n) * 100.0).round() / 100.0;
        Some(crate::order::GqlTaxedMoney {
            currency: Some(cur.clone()),
            gross: crate::common::Money {
                amount: diff_g.max(0.0),
                currency: cur.clone(),
                fraction_digits: None,
            },
            net: crate::common::Money {
                amount: diff_n.max(0.0),
                currency: cur.clone(),
                fraction_digits: None,
            },
            tax: Some(crate::common::Money {
                amount: diff_t.max(0.0),
                currency: cur,
                fraction_digits: None,
            }),
        })
    }

    #[graphql(name = "displayGrossPrices")]
    async fn display_gross_prices(&self, ctx: &Context<'_>) -> bool {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return false;
        };
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::site_sitesettings::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::site_sitesettings::Column::DisplayGrossPrices)
            .into_tuple::<bool>()
            .one(db)
            .await
            .ok()
            .flatten()
            .unwrap_or(false)
    }

    #[graphql(name = "priceRangeLocalCurrency")]
    async fn price_range_local_currency(&self) -> Option<TaxedMoneyRange> {
        None
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductTranslatableContent", complex)]
pub struct ProductTranslatableContent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "product")]
    pub product: Option<Product>,

    #[graphql(name = "attributeValues")]
    pub attribute_values: Vec<AttributeValueTranslatableContent>,

}


#[ComplexObject]
impl ProductTranslatableContent {

    #[graphql(name = "name")]
    async fn name(&self) -> Option<String> {
        self.product.as_ref().and_then(|e| e.name.clone())
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<ProductTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.product.as_ref().and_then(|e| e.id.as_ref()).and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::product_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductTranslate")]
pub struct ProductTranslate {

    #[graphql(name = "errors")]
    pub errors: Vec<TranslationError>,

    #[graphql(name = "product")]
    pub product: Option<Product>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductTranslation", complex)]
pub struct ProductTranslation {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "language")]
    pub language: Option<crate::commerce::GqlLanguageDisplay>,

    #[graphql(name = "seoTitle")]
    pub seo_title: Option<String>,

    #[graphql(name = "seoDescription")]
    pub seo_description: Option<String>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "description")]
    pub description: Option<GenJSONString>,

}

#[ComplexObject]
impl ProductTranslation {
    #[graphql(name = "descriptionJson")]
    async fn description_json(&self) -> Option<GenJSONString> {
        self.description.clone()
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductType", complex)]
pub struct ProductType {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "hasVariants")]
    pub has_variants: Option<bool>,

    #[graphql(name = "isShippingRequired")]
    pub is_shipping_required: Option<bool>,

    #[graphql(name = "weight")]
    pub weight: Option<Weight>,

    #[graphql(name = "kind")]
    pub kind: Option<String>,

    #[graphql(name = "taxClass")]
    pub tax_class: Option<TaxClass>,

    #[graphql(name = "assignedVariantAttributes")]
    pub assigned_variant_attributes: Vec<AssignedVariantAttribute>,

    #[graphql(name = "productAttributes")]
    pub product_attributes: Vec<Attribute>,

}


#[ComplexObject]
impl ProductType {

    #[graphql(name = "taxType")]
    async fn tax_type(&self, ctx: &Context<'_>) -> Option<crate::commerce::GqlTaxType> {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
        let ptid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        let db = ctx.data_opt::<crate::context::GqlContext>()?.db().ok()?;
        let pt = saleor_rustify_db::entities::product_producttype::Entity::find_by_id(ptid)
            .one(db).await.ok()??;
        let tc = pt.tax_class_id?;
        let class = saleor_rustify_db::entities::tax_taxclass::Entity::find()
            .filter(saleor_rustify_db::entities::tax_taxclass::Column::Id.eq(tc))
            .one(db).await.ok().flatten()?;
        let meta = serde_json::to_value(&class.metadata).unwrap_or(serde_json::Value::Null);
        let code = meta.get("tax_code").and_then(|v| v.as_str()).map(|s| s.to_string());
        Some(crate::commerce::GqlTaxType {
            description: Some(String::new()),
            tax_code: code,
        })
    }

    #[graphql(name = "isDigital")]
    async fn is_digital(&self, ctx: &Context<'_>) -> bool {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return false };
        let Some(ptid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else { return false };
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::product_producttype::Entity::find_by_id(ptid)
            .select_only().column(saleor_rustify_db::entities::product_producttype::Column::IsDigital)
            .into_tuple::<bool>().one(db).await.ok().flatten().unwrap_or(false)
    }

    #[graphql(name = "variantAttributes")]
    async fn variant_attributes(&self, #[graphql(name = "variantSelection")] _arg_variant_selection: Option<VariantAttributeScope>) -> Vec<Attribute> {
        self.assigned_variant_attributes
            .iter()
            .filter_map(|ava| ava.attribute.clone())
            .collect()
    }

    #[graphql(name = "availableAttributes")]
    async fn available_attributes(&self, #[graphql(name = "filter")] _arg_filter: Option<AttributeFilterInput>, #[graphql(name = "where")] _arg_where: Option<AttributeWhereInput>, #[graphql(name = "search")] _arg_search: Option<String>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<Box<AttributeCountableConnection>> {

        None

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductTypeBulkDelete")]
pub struct ProductTypeBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductTypeCountableConnection")]
pub struct ProductTypeCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<ProductTypeCountableEdge>,


    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductTypeCountableEdge")]
pub struct ProductTypeCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<Box<ProductType>>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductTypeCreate")]
pub struct ProductTypeCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

    #[graphql(name = "productType")]
    pub product_type: Option<ProductType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductTypeDelete")]
pub struct ProductTypeDelete {

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

    #[graphql(name = "productType")]
    pub product_type: Option<ProductType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductTypeReorderAttributes")]
pub struct ProductTypeReorderAttributes {

    #[graphql(name = "productType")]
    pub product_type: Option<ProductType>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductTypeUpdate")]
pub struct ProductTypeUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

    #[graphql(name = "productType")]
    pub product_type: Option<ProductType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductUpdate", complex)]
pub struct ProductUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

    #[graphql(name = "product")]
    pub product: Option<Product>,

}

#[ComplexObject]
impl ProductUpdate {
    /// Deprecated alias of `errors` (Django keeps both in sync).
    #[graphql(name = "productErrors")]
    async fn product_errors(&self) -> Vec<ProductError> {
        self.errors.clone()
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PreorderData")]
pub struct PreorderData {
    #[graphql(name = "globalThreshold")]
    pub global_threshold: Option<i32>,
    #[graphql(name = "endDate")]
    pub end_date: Option<DateTime<Utc>>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariant", complex)]
pub struct ProductVariant {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "sku")]
    pub sku: Option<String>,

    #[graphql(name = "product")]
    pub product: Option<Box<Product>>,

    #[graphql(name = "trackInventory")]
    pub track_inventory: Option<bool>,

    #[graphql(name = "quantityLimitPerCustomer")]
    pub quantity_limit_per_customer: Option<i32>,

    #[graphql(name = "weight")]
    pub weight: Option<Weight>,

    #[graphql(skip)]
    pub channel_listings: Vec<ProductVariantChannelListing>,

    #[graphql(name = "media")]
    pub media: Vec<ProductMedia>,

    #[graphql(name = "stocks")]
    pub stocks: Vec<Stock>,

    #[graphql(skip)]
    pub quantity_available: Option<i32>,

    #[graphql(name = "updatedAt")]
    pub updated_at: Option<DateTime<Utc>>,

}


#[ComplexObject]
impl ProductVariant {

    #[graphql(name = "channelListings")]
    async fn channel_listings(&self, ctx: &Context<'_>) -> Result<Vec<ProductVariantChannelListing>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.channel_listings.clone())
    }

    #[graphql(name = "quantityAvailable")]
    async fn quantity_available(
        &self,
        #[graphql(name = "address")] _arg_address: Option<AddressInput>,
        #[graphql(name = "countryCode")] _arg_country_code: Option<CountryCode>,
    ) -> Option<i32> {
        self.quantity_available
    }

    #[graphql(name = "images")]
    async fn images(&self) -> Vec<ProductMedia> {
        self.media.clone()
    }

    #[graphql(name = "externalReference")]
    async fn external_reference(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let vid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::product_productvariant::Entity::find_by_id(vid)
            .select_only()
            .column(saleor_rustify_db::entities::product_productvariant::Column::ExternalReference)
            .into_tuple::<Option<String>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()
    }

    #[graphql(name = "pricing")]
    async fn pricing(&self, ctx: &Context<'_>, #[graphql(name = "address")] _arg_address: Option<AddressInput>) -> Option<VariantPricingInfo> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let gid = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        crate::catalog::variant_pricing_info(&db, &gid, crate::catalog::request_channel(ctx).as_deref()).await
    }

    }

    #[graphql(name = "attributes")]
    async fn attributes(&self, ctx: &Context<'_>, #[graphql(name = "variantSelection")] _arg_variant_selection: Option<VariantAttributeScope>) -> Vec<SelectedAttribute> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return vec![],
        };
        let gid = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        crate::catalog::variant_attributes(&db, &gid).await
    }

    }

    #[graphql(name = "assignedAttributes")]
    async fn assigned_attributes(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "limit")] limit: Option<i32>,
        #[graphql(name = "variantSelection")] variant_selection: Option<VariantAttributeScope>,
    ) -> Vec<AssignedAttribute> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return vec![];
        };
        let vid: i32 = self
            .id
            .as_ref()
            .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
            .unwrap_or(-1);
        crate::product_crud::variant_assigned_attributes(db, vid, limit, variant_selection)
            .await
            .unwrap_or_default()
    }

    #[graphql(name = "preorder")]
    async fn preorder(&self, ctx: &Context<'_>) -> Option<PreorderData> {
        let db = ctx
            .data_opt::<crate::context::GqlContext>()
            .and_then(|g| g.db().ok())?;
        let vid = self
            .id
            .as_ref()
            .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        use saleor_rustify_db::entities::product_productvariant::{Column, Entity};
        let (is_pre, th, end) = Entity::find_by_id(vid)
            .select_only()
            .column(Column::IsPreorder)
            .column(Column::PreorderGlobalThreshold)
            .column(Column::PreorderEndDate)
            .into_tuple::<(bool, Option<i32>, Option<chrono::DateTime<chrono::FixedOffset>>)>()
            .one(db)
            .await
            .ok()
            .flatten()?;
        if !is_pre {
            return None;
        }
        Some(PreorderData {
            global_threshold: th,
            end_date: end.map(|d| d.with_timezone(&Utc)),
        })
    }

    #[graphql(name = "isAvailableForPurchase")]
    async fn is_available_for_purchase(&self, ctx: &Context<'_>) -> Option<bool> {
        let ch = crate::catalog::request_channel(ctx);
        if let Some(ref slug) = ch {
            if let Some(l) = self.channel_listings.iter().find(|l| {
                l.channel.as_ref().and_then(|c| c.slug.as_deref()) == Some(slug.as_str())
            }) {
                return Some(l.is_available_for_purchase.unwrap_or(true));
            }
            if let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
                if let Some(vid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) {
                    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
                    if let Ok(Some(ch_row)) = saleor_rustify_db::entities::channel_channel::Entity::find()
                        .filter(saleor_rustify_db::entities::channel_channel::Column::Slug.eq(slug.as_str()))
                        .one(db)
                        .await
                    {
                        if let Ok(Some(l)) = saleor_rustify_db::entities::product_productvariantchannellisting::Entity::find()
                            .filter(saleor_rustify_db::entities::product_productvariantchannellisting::Column::VariantId.eq(vid))
                            .filter(saleor_rustify_db::entities::product_productvariantchannellisting::Column::ChannelId.eq(ch_row.id))
                            .one(db)
                            .await
                        {
                            return Some(l.is_available_for_purchase);
                        }
                        return Some(false);
                    }
                }
            }
            return Some(false);
        }
        Some(true)
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<ProductVariantTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::product_variant_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantBulkCreate", complex)]
pub struct ProductVariantBulkCreate {

    #[graphql(name = "productVariants")]
    pub product_variants: Vec<ProductVariant>,

    #[graphql(name = "results")]
    pub results: Vec<ProductVariantBulkResult>,

    #[graphql(name = "errors")]
    pub errors: Vec<BulkProductError>,

}

#[ComplexObject]
impl ProductVariantBulkCreate {
    #[graphql(name = "count")]
    async fn count(&self) -> i32 {
        if !self.product_variants.is_empty() {
            self.product_variants.len() as i32
        } else {
            self.results.iter().filter(|r| r.product_variant.is_some()).count() as i32
        }
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantBulkDelete")]
pub struct ProductVariantBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantBulkError")]
pub struct ProductVariantBulkError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "path")]
    pub path: Option<String>,

    #[graphql(name = "attributes")]
    pub attributes: Vec<ID>,

    #[graphql(name = "values")]
    pub values: Vec<ID>,

    #[graphql(name = "warehouses")]
    pub warehouses: Vec<ID>,

    #[graphql(name = "channels")]
    pub channels: Vec<ID>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantBulkResult")]
pub struct ProductVariantBulkResult {

    #[graphql(name = "productVariant")]
    pub product_variant: Option<ProductVariant>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductVariantBulkError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantBulkUpdate", complex)]
pub struct ProductVariantBulkUpdate {

    #[graphql(name = "results")]
    pub results: Vec<ProductVariantBulkResult>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductVariantBulkError>,

}

#[ComplexObject]
impl ProductVariantBulkUpdate {
    #[graphql(name = "count")]
    async fn count(&self) -> i32 {
        self.results.iter().filter(|r| r.product_variant.is_some()).count() as i32
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantChannelListing", complex)]
pub struct ProductVariantChannelListing {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "channel")]
    pub channel: Option<Channel>,

    #[graphql(name = "price")]
    pub price: Option<crate::common::Money>,

    #[graphql(name = "costPrice")]
    pub cost_price: Option<crate::common::Money>,

    #[graphql(name = "priorPrice")]
    pub prior_price: Option<crate::common::Money>,

    #[graphql(name = "margin")]
    pub margin: Option<i32>,

    #[graphql(name = "isAvailableForPurchase")]
    pub is_available_for_purchase: Option<bool>,

    #[graphql(name = "preorderThreshold")]
    pub preorder_threshold: Option<PreorderThreshold>,

}


#[ComplexObject]
impl ProductVariantChannelListing {

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantChannelListingUpdate")]
pub struct ProductVariantChannelListingUpdate {

    #[graphql(name = "variant")]
    pub variant: Option<ProductVariant>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductChannelListingError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantCountableConnection")]
pub struct ProductVariantCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<ProductVariantCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantCountableEdge")]
pub struct ProductVariantCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<ProductVariant>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantCreate")]
pub struct ProductVariantCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

    #[graphql(name = "productVariant")]
    pub product_variant: Option<ProductVariant>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantDelete")]
pub struct ProductVariantDelete {

    #[graphql(name = "productVariant")]
    pub product_variant: Option<ProductVariant>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantReorder")]
pub struct ProductVariantReorder {

    #[graphql(name = "product")]
    pub product: Option<Product>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantSetDefault")]
pub struct ProductVariantSetDefault {

    #[graphql(name = "product")]
    pub product: Option<Product>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantStocksCreate")]
pub struct ProductVariantStocksCreate {

    #[graphql(name = "productVariant")]
    pub product_variant: Option<ProductVariant>,

    #[graphql(name = "errors")]
    pub errors: Vec<BulkStockError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantStocksDelete")]
pub struct ProductVariantStocksDelete {

    #[graphql(name = "productVariant")]
    pub product_variant: Option<ProductVariant>,

    #[graphql(name = "errors")]
    pub errors: Vec<StockError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantStocksUpdate")]
pub struct ProductVariantStocksUpdate {

    #[graphql(name = "productVariant")]
    pub product_variant: Option<ProductVariant>,

    #[graphql(name = "errors")]
    pub errors: Vec<BulkStockError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantTranslatableContent", complex)]
pub struct ProductVariantTranslatableContent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "productVariant")]
    pub product_variant: Option<ProductVariant>,

    #[graphql(name = "attributeValues")]
    pub attribute_values: Vec<AttributeValueTranslatableContent>,

}


#[ComplexObject]
impl ProductVariantTranslatableContent {

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<ProductVariantTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.product_variant.as_ref().and_then(|e| e.id.as_ref()).and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::product_variant_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantTranslate")]
pub struct ProductVariantTranslate {

    #[graphql(name = "errors")]
    pub errors: Vec<TranslationError>,

    #[graphql(name = "productVariant")]
    pub product_variant: Option<ProductVariant>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantTranslation")]
pub struct ProductVariantTranslation {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "language")]
    pub language: Option<crate::commerce::GqlLanguageDisplay>,

    #[graphql(name = "name")]
    pub name: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantUpdate")]
pub struct ProductVariantUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

    #[graphql(name = "productVariant")]
    pub product_variant: Option<ProductVariant>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Promotion", complex)]
pub struct Promotion {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "externalReference")]
    pub external_reference: Option<String>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

    #[graphql(name = "description")]
    pub description: Option<serde_json::Value>,

    #[graphql(name = "startDate")]
    pub start_date: Option<DateTime<Utc>>,

    #[graphql(name = "endDate")]
    pub end_date: Option<DateTime<Utc>>,

    #[graphql(name = "rules")]
    pub rules: Vec<PromotionRule>,

}


#[ComplexObject]
impl Promotion {

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] language_code: LanguageCodeEnum) -> Option<PromotionTranslation> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let pid = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0))?;
        let lang = crate::gen::language_code_value(&language_code);
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
        let row = saleor_rustify_db::entities::discount_promotiontranslation::Entity::find()
            .filter(saleor_rustify_db::entities::discount_promotiontranslation::Column::PromotionId.eq(pid))
            .filter(saleor_rustify_db::entities::discount_promotiontranslation::Column::LanguageCode.eq(lang))
            .one(db)
            .await
            .ok()
            .flatten()?;
        Some(PromotionTranslation {
            id: ID(crate::common::gid("PromotionTranslation", row.id)),
            language: crate::translations::language_display(&row.language_code),
            name: row.name,
            description: row.description.map(|v| GenJSONString(v.to_string())),
        })
    }

    #[graphql(name = "updatedAt")]
    async fn updated_at(&self, ctx: &Context<'_>) -> Option<DateTime<Utc>> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let pid = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::discount_promotion::Entity::find_by_id(pid)
            .select_only().column(saleor_rustify_db::entities::discount_promotion::Column::UpdatedAt)
            .into_tuple::<chrono::DateTime<chrono::FixedOffset>>().one(db).await.ok().flatten()
            .map(|d| d.with_timezone(&Utc))
    }

    #[graphql(name = "createdAt")]
    async fn created_at(&self, ctx: &Context<'_>) -> Option<DateTime<Utc>> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return None };
        let Some(pid) = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0)) else { return None };
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::discount_promotion::Entity::find_by_id(pid)
            .select_only().column(saleor_rustify_db::entities::discount_promotion::Column::CreatedAt)
            .into_tuple::<chrono::DateTime<chrono::FixedOffset>>().one(db).await.ok().flatten()
            .map(|d| d.with_timezone(&Utc))
    }

    #[graphql(name = "events")]
    async fn events(&self, ctx: &Context<'_>) -> Vec<PromotionEvent> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return vec![];
        };
        let Some(pid) = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0)) else {
            return vec![];
        };
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
        let rows = match saleor_rustify_db::entities::discount_promotionevent::Entity::find()
            .filter(saleor_rustify_db::entities::discount_promotionevent::Column::PromotionId.eq(pid))
            .order_by_asc(saleor_rustify_db::entities::discount_promotionevent::Column::Date)
            .all(db)
            .await
        {
            Ok(r) => r,
            Err(_) => return vec![],
        };
        let can_see_creator = if crate::account::requester(ctx, db).await.is_ok() {
            crate::account::require_any_perm(ctx, &["manage_staff", "manage_apps"]).await.is_ok()
        } else {
            crate::account::require_perm(ctx, "manage_apps").await.is_ok()
        };
        let mut out = Vec::with_capacity(rows.len());
        for r in rows {
            let id = Some(ID(crate::common::gid("PromotionEvent", r.id)));
            let date = r.date.with_timezone(&Utc);
            let created_by = if !can_see_creator {
                None
            } else if let Some(uid) = r.user_id {
                crate::account::assemble_user(db, uid, &uid.to_string()).await.ok().map(UserOrApp::User)
            } else if let Some(aid) = r.app_id {
                crate::apps::mini_app(db, aid).await.ok().flatten().map(UserOrApp::App)
            } else {
                None
            };
            let rule_id = r.parameters.get("rule_id").and_then(|v| v.as_str()).map(|s| s.to_string());
            let ev = match r.r#type.to_uppercase().as_str() {
                "PROMOTION_UPDATED" => PromotionEvent::Updated(PromotionUpdatedEvent {
                    id, date, r#type: PromotionEventsEnum::PROMOTIONUPDATED, created_by,
                }),
                "PROMOTION_STARTED" => PromotionEvent::Started(PromotionStartedEvent {
                    id, date, r#type: PromotionEventsEnum::PROMOTIONSTARTED, created_by,
                }),
                "PROMOTION_ENDED" => PromotionEvent::Ended(PromotionEndedEvent {
                    id, date, r#type: PromotionEventsEnum::PROMOTIONENDED, created_by,
                }),
                "RULE_CREATED" => PromotionEvent::RuleCreated(PromotionRuleCreatedEvent {
                    id, date, r#type: PromotionEventsEnum::RULECREATED, created_by, rule_id,
                }),
                "RULE_UPDATED" => PromotionEvent::RuleUpdated(PromotionRuleUpdatedEvent {
                    id, date, r#type: PromotionEventsEnum::RULEUPDATED, created_by, rule_id,
                }),
                "RULE_DELETED" => PromotionEvent::RuleDeleted(PromotionRuleDeletedEvent {
                    id, date, r#type: PromotionEventsEnum::RULEDELETED, created_by, rule_id,
                }),
                _ => PromotionEvent::Created(PromotionCreatedEvent {
                    id, date, r#type: PromotionEventsEnum::PROMOTIONCREATED, created_by,
                }),
            };
            out.push(ev);
        }
        out
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionCountableConnection", complex)]
pub struct PromotionCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<PromotionCountableEdge>,

}

#[ComplexObject]
impl PromotionCountableConnection {
    #[graphql(name = "totalCount")]
    async fn total_count(&self) -> Option<i32> {
        Some(self.edges.len() as i32)
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionCountableEdge")]
pub struct PromotionCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<Promotion>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionCreate")]
pub struct PromotionCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<PromotionCreateError>,

    #[graphql(name = "promotion")]
    pub promotion: Option<Promotion>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionCreateError", complex)]
pub struct PromotionCreateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "index")]
    pub index: Option<i32>,

}

#[ComplexObject]
impl PromotionCreateError {
    #[graphql(name = "rulesLimit")]
    async fn rules_limit(&self) -> Option<i32> { None }
    #[graphql(name = "rulesLimitExceedBy")]
    async fn rules_limit_exceed_by(&self) -> Option<i32> { None }
    #[graphql(name = "giftsLimit")]
    async fn gifts_limit(&self) -> Option<i32> { None }
    #[graphql(name = "giftsLimitExceedBy")]
    async fn gifts_limit_exceed_by(&self) -> Option<i32> { None }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionDelete")]
pub struct PromotionDelete {

    #[graphql(name = "errors")]
    pub errors: Vec<PromotionDeleteError>,

    #[graphql(name = "promotion")]
    pub promotion: Option<Promotion>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionDeleteError")]
pub struct PromotionDeleteError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionRule", complex)]
pub struct PromotionRule {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "description")]
    pub description: Option<serde_json::Value>,

    #[graphql(name = "channels")]
    pub channels: Vec<Channel>,

    #[graphql(name = "rewardValue")]
    pub reward_value: Option<GenPositiveDecimal>,

    #[graphql(name = "rewardValueType")]
    pub reward_value_type: Option<String>,

    #[graphql(name = "cataloguePredicate")]
    pub catalogue_predicate: Option<serde_json::Value>,

    #[graphql(name = "orderPredicate")]
    pub order_predicate: Option<serde_json::Value>,

    #[graphql(skip)]
    pub reward_type: Option<String>,

    #[graphql(name = "giftIds")]
    pub gift_ids: Vec<ID>,

}


#[ComplexObject]
impl PromotionRule {

    #[graphql(name = "rewardType")]
    async fn reward_type(&self) -> Option<String> {
        self.reward_type.as_ref().map(|s| s.to_uppercase())
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] language_code: LanguageCodeEnum) -> Option<PromotionRuleTranslation> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let rid = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0))?;
        let lang = crate::gen::language_code_value(&language_code);
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
        let row = saleor_rustify_db::entities::discount_promotionruletranslation::Entity::find()
            .filter(saleor_rustify_db::entities::discount_promotionruletranslation::Column::PromotionRuleId.eq(rid))
            .filter(saleor_rustify_db::entities::discount_promotionruletranslation::Column::LanguageCode.eq(lang))
            .one(db)
            .await
            .ok()
            .flatten()?;
        Some(PromotionRuleTranslation {
            id: ID(crate::common::gid("PromotionRuleTranslation", row.id)),
            language: crate::translations::language_display(&row.language_code),
            name: row.name,
            description: row.description.map(|v| GenJSONString(v.to_string())),
        })
    }

    #[graphql(name = "promotion")]
    async fn promotion(&self, ctx: &Context<'_>) -> Option<Promotion> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let rid = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0))?;
        use sea_orm::EntityTrait;
        let r = saleor_rustify_db::entities::discount_promotionrule::Entity::find_by_id(rid)
            .one(db).await.ok().flatten()?;
        let p = saleor_rustify_db::entities::discount_promotion::Entity::find_by_id(r.promotion_id)
            .one(db).await.ok().flatten()?;
        let mut g = crate::metadata::lit_promotion(
            crate::common::gid("Promotion", p.id),
            crate::common::json_to_metadata_items(&p.metadata),
            crate::common::json_to_metadata_items(&p.private_metadata),
        );
        g.name = Some(p.name);
        g.r#type = Some(p.r#type.to_uppercase());
        g.start_date = Some(p.start_date.into());
        g.end_date = p.end_date.map(|d| d.into());
        Some(g)
    }

    #[graphql(name = "predicateType")]
    async fn predicate_type(&self) -> Option<String> {
        if self.order_predicate.is_some() {
            Some("ORDER".into())
        } else {
            Some("CATALOGUE".into())
        }
    }

    #[graphql(name = "giftsLimit")]
    async fn gifts_limit(&self) -> Option<i32> {
        // Upstream Saleor 3.23 defines `gifts_limit = graphene.Int(default_value=1)`
        // with no DB column on `discount_promotionrule`.
        Some(1)
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionRuleCreate")]
pub struct PromotionRuleCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<PromotionRuleCreateError>,

    #[graphql(name = "promotionRule")]
    pub promotion_rule: Option<PromotionRule>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionRuleCreateError", complex)]
pub struct PromotionRuleCreateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}

#[ComplexObject]
impl PromotionRuleCreateError {
    #[graphql(name = "rulesLimit")]
    async fn rules_limit(&self) -> Option<i32> { None }
    #[graphql(name = "rulesLimitExceedBy")]
    async fn rules_limit_exceed_by(&self) -> Option<i32> { None }
    #[graphql(name = "giftsLimit")]
    async fn gifts_limit(&self) -> Option<i32> { None }
    #[graphql(name = "giftsLimitExceedBy")]
    async fn gifts_limit_exceed_by(&self) -> Option<i32> { None }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionRuleDelete")]
pub struct PromotionRuleDelete {

    #[graphql(name = "errors")]
    pub errors: Vec<PromotionRuleDeleteError>,

    #[graphql(name = "promotionRule")]
    pub promotion_rule: Option<PromotionRule>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionRuleDeleteError")]
pub struct PromotionRuleDeleteError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionRuleUpdate")]
pub struct PromotionRuleUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<PromotionRuleUpdateError>,

    #[graphql(name = "promotionRule")]
    pub promotion_rule: Option<PromotionRule>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionRuleUpdateError", complex)]
pub struct PromotionRuleUpdateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "channels")]
    pub channels: Vec<ID>,

}

#[ComplexObject]
impl PromotionRuleUpdateError {
    #[graphql(name = "giftsLimit")]
    async fn gifts_limit(&self) -> Option<i32> { None }
    #[graphql(name = "giftsLimitExceedBy")]
    async fn gifts_limit_exceed_by(&self) -> Option<i32> { None }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionUpdate")]
pub struct PromotionUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<PromotionUpdateError>,

    #[graphql(name = "promotion")]
    pub promotion: Option<Promotion>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionUpdateError")]
pub struct PromotionUpdateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "RefreshToken")]
pub struct RefreshToken {

    #[graphql(name = "token")]
    pub token: Option<String>,

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "RefundReasonReferenceTypeClear")]
pub struct RefundReasonReferenceTypeClear {

    #[graphql(name = "refundSettings")]
    pub refund_settings: Option<RefundSettings>,

    #[graphql(name = "errors")]
    pub errors: Vec<RefundReasonReferenceTypeClearError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "RefundReasonReferenceTypeClearError")]
pub struct RefundReasonReferenceTypeClearError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "RefundSettings")]
pub struct RefundSettings {

    #[graphql(name = "reasonReferenceType")]
    pub reason_reference_type: Option<PageType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "RefundSettingsUpdate")]
pub struct RefundSettingsUpdate {

    #[graphql(name = "refundSettings")]
    pub refund_settings: Option<RefundSettings>,

    #[graphql(name = "errors")]
    pub errors: Vec<RefundSettingsUpdateError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "RefundSettingsUpdateError")]
pub struct RefundSettingsUpdateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "RequestPasswordReset")]
pub struct RequestPasswordReset {

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ReturnReasonReferenceTypeClear")]
pub struct ReturnReasonReferenceTypeClear {

    #[graphql(name = "returnSettings")]
    pub return_settings: Option<ReturnSettings>,

    #[graphql(name = "errors")]
    pub errors: Vec<ReturnReasonReferenceTypeClearError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ReturnReasonReferenceTypeClearError")]
pub struct ReturnReasonReferenceTypeClearError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ReturnSettings")]
pub struct ReturnSettings {

    #[graphql(name = "reasonReferenceType")]
    pub reason_reference_type: Option<PageType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ReturnSettingsUpdate")]
pub struct ReturnSettingsUpdate {

    #[graphql(name = "returnSettings")]
    pub return_settings: Option<ReturnSettings>,

    #[graphql(name = "errors")]
    pub errors: Vec<ReturnSettingsUpdateError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ReturnSettingsUpdateError")]
pub struct ReturnSettingsUpdateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Sale", complex)]
pub struct Sale {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

    #[graphql(name = "startDate")]
    pub start_date: Option<DateTime<Utc>>,

    #[graphql(name = "endDate")]
    pub end_date: Option<DateTime<Utc>>,

    #[graphql(name = "channelListings")]
    pub channel_listings: Vec<SaleChannelListing>,

}


#[ComplexObject]
impl Sale {

    #[graphql(name = "discountValue")]
    async fn discount_value(&self) -> Option<f64> {
        self.channel_listings.first().and_then(|l| l.discount_value)
    }

    #[graphql(name = "currency")]
    async fn currency(&self) -> Option<String> {
        self.channel_listings.first().and_then(|l| l.currency.clone())
    }

    #[graphql(name = "categories")]
    async fn categories(&self, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<CategoryCountableConnection> {

        None

    }

    #[graphql(name = "collections")]
    async fn collections(&self, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<CollectionCountableConnection> {

        None

    }

    #[graphql(name = "products")]
    async fn products(&self, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<crate::catalog::GqlProductConnection> {

        None

    }

    #[graphql(name = "variants")]
    async fn variants(&self, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<ProductVariantCountableConnection> {

        None

    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] language_code: LanguageCodeEnum) -> Option<SaleTranslation> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let old_sale_id = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        let lang = crate::gen::language_code_value(&language_code);
        lookup_sale_translation(db, old_sale_id, lang).await
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "SaleChannelListing")]
pub struct SaleChannelListing {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "channel")]
    pub channel: Option<Channel>,

    #[graphql(name = "discountValue")]
    pub discount_value: Option<f64>,

    #[graphql(name = "currency")]
    pub currency: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "SaleCountableConnection")]
pub struct SaleCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<SaleCountableEdge>,


    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "SaleCountableEdge")]
pub struct SaleCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<Sale>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "SaleTranslatableContent", complex)]
pub struct SaleTranslatableContent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "sale")]
    pub sale: Option<Sale>,

}


#[ComplexObject]
impl SaleTranslatableContent {

    #[graphql(name = "name")]
    async fn name(&self) -> Option<String> {
        self.sale.as_ref().and_then(|e| e.name.clone())
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] language_code: LanguageCodeEnum) -> Option<SaleTranslation> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let old_sale_id = self
            .sale
            .as_ref()
            .and_then(|s| s.id.as_ref())
            .or(self.id.as_ref())
            .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        let lang = crate::gen::language_code_value(&language_code);
        lookup_sale_translation(db, old_sale_id, lang).await
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}

async fn lookup_sale_translation(
    db: &sea_orm::DatabaseConnection,
    old_sale_id: i32,
    lang: &str,
) -> Option<SaleTranslation> {
    use sea_orm::{ConnectionTrait, Statement};
    let row = db
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT t.id, t.language_code, t.name \
             FROM discount_promotiontranslation t \
             JOIN discount_promotion p ON p.id = t.promotion_id \
             WHERE p.old_sale_id = $1::int AND t.language_code = $2 \
             LIMIT 1",
            [old_sale_id.into(), lang.into()],
        ))
        .await
        .ok()
        .flatten()?;
    let tid = row.try_get::<i32>("", "id").ok()?;
    let lc = row.try_get::<String>("", "language_code").ok()?;
    let name = row.try_get::<Option<String>>("", "name").ok().flatten();
    Some(SaleTranslation {
        id: Some(ID(crate::common::gid("SaleTranslation", tid))),
        language: Some(crate::translations::language_display(&lc)),
        name,
    })
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "SaleTranslate")]
pub struct SaleTranslate {

    #[graphql(name = "errors")]
    pub errors: Vec<TranslationError>,

    #[graphql(name = "sale")]
    pub sale: Option<Sale>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "SaleTranslation")]
pub struct SaleTranslation {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "language")]
    pub language: Option<crate::commerce::GqlLanguageDisplay>,

    #[graphql(name = "name")]
    pub name: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "SelectedAttribute")]
pub struct SelectedAttribute {

    #[graphql(name = "attribute")]
    pub attribute: Option<Attribute>,

    #[graphql(name = "values")]
    pub values: Vec<AttributeValue>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "SetPassword")]
pub struct SetPassword {

    #[graphql(name = "token")]
    pub token: Option<String>,

    #[graphql(name = "refreshToken")]
    pub refresh_token: Option<String>,

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingError")]
pub struct ShippingError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "channels")]
    pub channels: Vec<ID>,

    #[graphql(name = "warehouses")]
    pub warehouses: Vec<ID>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingMethod", complex)]
pub struct ShippingMethod {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "price")]
    pub price: Option<crate::common::Money>,

    #[graphql(name = "active")]
    pub active: Option<bool>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "minimumOrderPrice")]
    pub minimum_order_price: Option<crate::common::Money>,

    #[graphql(name = "minimumDeliveryDays")]
    pub minimum_delivery_days: Option<i32>,

}


#[ComplexObject]
impl ShippingMethod {

    #[graphql(name = "description")]
    async fn description(&self, ctx: &Context<'_>) -> Option<GenJSONString> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let mid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let v = saleor_rustify_db::entities::shipping_shippingmethod::Entity::find_by_id(mid)
            .select_only().column(saleor_rustify_db::entities::shipping_shippingmethod::Column::Description)
            .into_tuple::<Option<serde_json::Value>>().one(db).await.ok().flatten().flatten()?;
        if v.is_null() {
            return None;
        }
        let s = v.as_str().map(str::to_string).unwrap_or_else(|| crate::gen::scalars::py_json_dumps(&v));
        Some(GenJSONString(s))
    }

    #[graphql(name = "minimumOrderWeight")]
    async fn minimum_order_weight(&self, ctx: &Context<'_>) -> Option<Weight> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let mid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let v = saleor_rustify_db::entities::shipping_shippingmethod::Entity::find_by_id(mid)
            .select_only().column(saleor_rustify_db::entities::shipping_shippingmethod::Column::MinimumOrderWeight)
            .into_tuple::<Option<f64>>().one(db).await.ok().flatten().flatten()?;
        Some(Weight { unit: Some("KG".to_string()), value: Some(v) })
    }

    #[graphql(name = "maximumOrderWeight")]
    async fn maximum_order_weight(&self, ctx: &Context<'_>) -> Option<Weight> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let mid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let v = saleor_rustify_db::entities::shipping_shippingmethod::Entity::find_by_id(mid)
            .select_only().column(saleor_rustify_db::entities::shipping_shippingmethod::Column::MaximumOrderWeight)
            .into_tuple::<Option<f64>>().one(db).await.ok().flatten().flatten()?;
        Some(Weight { unit: Some("KG".to_string()), value: Some(v) })
    }

    #[graphql(name = "type")]
    async fn r#type(&self, ctx: &Context<'_>) -> Option<ShippingMethodTypeEnum> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let mid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let t = saleor_rustify_db::entities::shipping_shippingmethod::Entity::find_by_id(mid)
            .select_only().column(saleor_rustify_db::entities::shipping_shippingmethod::Column::Type)
            .into_tuple::<String>().one(db).await.ok().flatten()?;
        match t.to_ascii_lowercase().as_str() {
            "weight" => Some(ShippingMethodTypeEnum::WEIGHT),
            "price" => Some(ShippingMethodTypeEnum::PRICE),
            _ => None,
        }
    }

    #[graphql(name = "maximumDeliveryDays")]
    async fn maximum_delivery_days(&self, ctx: &Context<'_>) -> Option<i32> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return None };
        let Some(mid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else { return None };
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::shipping_shippingmethod::Entity::find_by_id(mid)
            .select_only().column(saleor_rustify_db::entities::shipping_shippingmethod::Column::MaximumDeliveryDays)
            .into_tuple::<Option<i32>>().one(db).await.ok().flatten().flatten()
    }

    #[graphql(name = "maximumOrderPrice")]
    async fn maximum_order_price(&self, ctx: &Context<'_>) -> Option<crate::common::Money> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return None };
        let Some(mid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else { return None };
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
        let mut q = saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Entity::find()
            .filter(saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Column::ShippingMethodId.eq(mid));
        if let Some(cur) = self.price.as_ref().map(|p| p.currency.clone()).filter(|c| !c.is_empty()) {
            q = q.filter(saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Column::Currency.eq(cur));
        }
        let row = q.one(db).await.ok().flatten()?;
        let amt = row.maximum_order_price_amount?;
        Some(crate::common::Money {
            amount: amt.to_string().parse::<f64>().unwrap_or(0.0),
            currency: row.currency,
            fraction_digits: None,
        })
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<ShippingMethodTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::shipping_method_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingMethodChannelListing")]
pub struct ShippingMethodChannelListing {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "channel")]
    pub channel: Option<Box<Channel>>,

    #[graphql(name = "maximumOrderPrice")]
    pub maximum_order_price: Option<crate::common::Money>,

    #[graphql(name = "minimumOrderPrice")]
    pub minimum_order_price: Option<crate::common::Money>,

    #[graphql(name = "price")]
    pub price: Option<crate::common::Money>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingMethodChannelListingUpdate")]
pub struct ShippingMethodChannelListingUpdate {

    #[graphql(name = "shippingMethod")]
    pub shipping_method: Option<ShippingMethodType>,

    #[graphql(name = "errors")]
    pub errors: Vec<ShippingError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingMethodPostalCodeRule")]
pub struct ShippingMethodPostalCodeRule {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "start")]
    pub start: Option<String>,

    #[graphql(name = "end")]
    pub end: Option<String>,

    #[graphql(name = "inclusionType")]
    pub inclusion_type: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingMethodTranslatableContent", complex)]
pub struct ShippingMethodTranslatableContent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "shippingMethodId")]
    pub shipping_method_id: Option<ID>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "description")]
    pub description: Option<GenJSONString>,

    #[graphql(name = "shippingMethod")]
    pub shipping_method: Option<ShippingMethodType>,

}


#[ComplexObject]
impl ShippingMethodTranslatableContent {

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<ShippingMethodTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.shipping_method.as_ref().and_then(|e| e.id.as_ref()).and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::shipping_method_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingMethodTranslation")]
pub struct ShippingMethodTranslation {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "language")]
    pub language: Option<crate::commerce::GqlLanguageDisplay>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "description")]
    pub description: Option<GenJSONString>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingMethodType", complex)]
pub struct ShippingMethodType {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "description")]
    pub description: Option<GenJSONString>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

    #[graphql(name = "channelListings")]
    pub channel_listings: Vec<ShippingMethodChannelListing>,

    #[graphql(name = "postalCodeRules")]
    pub postal_code_rules: Vec<ShippingMethodPostalCodeRule>,

    #[graphql(name = "minimumOrderWeight")]
    pub minimum_order_weight: Option<Weight>,

    #[graphql(name = "maximumOrderWeight")]
    pub maximum_order_weight: Option<Weight>,

    #[graphql(name = "maximumDeliveryDays")]
    pub maximum_delivery_days: Option<i32>,

    #[graphql(name = "minimumDeliveryDays")]
    pub minimum_delivery_days: Option<i32>,

    #[graphql(name = "taxClass")]
    pub tax_class: Option<TaxClass>,

}


#[ComplexObject]
impl ShippingMethodType {

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<ShippingMethodTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::shipping_method_translation(&db, eid, lang).await
    }

    }

    #[graphql(name = "excludedProducts")]
    async fn excluded_products(&self, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<crate::catalog::GqlProductConnection> {

        None

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingPriceCreate")]
pub struct ShippingPriceCreate {

    #[graphql(name = "shippingZone")]
    pub shipping_zone: Option<ShippingZone>,

    #[graphql(name = "shippingMethod")]
    pub shipping_method: Option<ShippingMethodType>,

    #[graphql(name = "errors")]
    pub errors: Vec<ShippingError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingPriceDelete")]
pub struct ShippingPriceDelete {

    #[graphql(name = "shippingZone")]
    pub shipping_zone: Option<ShippingZone>,

    #[graphql(name = "shippingMethod")]
    pub shipping_method: Option<ShippingMethodType>,

    #[graphql(name = "errors")]
    pub errors: Vec<ShippingError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingPriceExcludeProducts")]
pub struct ShippingPriceExcludeProducts {

    #[graphql(name = "shippingMethod")]
    pub shipping_method: Option<ShippingMethodType>,

    #[graphql(name = "errors")]
    pub errors: Vec<ShippingError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingPriceRemoveProductFromExclude")]
pub struct ShippingPriceRemoveProductFromExclude {

    #[graphql(name = "shippingMethod")]
    pub shipping_method: Option<ShippingMethodType>,

    #[graphql(name = "errors")]
    pub errors: Vec<ShippingError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingPriceTranslate")]
pub struct ShippingPriceTranslate {

    #[graphql(name = "errors")]
    pub errors: Vec<TranslationError>,

    #[graphql(name = "shippingMethod")]
    pub shipping_method: Option<ShippingMethodType>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingPriceUpdate")]
pub struct ShippingPriceUpdate {

    #[graphql(name = "shippingZone")]
    pub shipping_zone: Option<ShippingZone>,

    #[graphql(name = "shippingMethod")]
    pub shipping_method: Option<ShippingMethodType>,

    #[graphql(name = "errors")]
    pub errors: Vec<ShippingError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingZone", complex)]
pub struct ShippingZone {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "default")]
    pub default: Option<bool>,

    #[graphql(name = "priceRange")]
    pub price_range: Option<MoneyRange>,

    #[graphql(name = "countries")]
    pub countries: Vec<crate::common::GqlCountryDisplay>,

    #[graphql(name = "shippingMethods")]
    pub shipping_methods: Vec<ShippingMethodType>,

    #[graphql(name = "warehouses")]
    pub warehouses: Vec<Box<Warehouse>>,

    #[graphql(name = "channels")]
    pub channels: Vec<Box<Channel>>,

    #[graphql(name = "description")]
    pub description: Option<String>,

}


#[ComplexObject]
impl ShippingZone {

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingZoneBulkDelete")]
pub struct ShippingZoneBulkDelete {

    #[graphql(name = "count")]
    pub count: i32,

    #[graphql(name = "errors")]
    pub errors: Vec<ShippingError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingZoneCountableConnection")]
pub struct ShippingZoneCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<ShippingZoneCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingZoneCountableEdge")]
pub struct ShippingZoneCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<ShippingZone>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingZoneCreate")]
pub struct ShippingZoneCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<ShippingError>,

    #[graphql(name = "shippingZone")]
    pub shipping_zone: Option<ShippingZone>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingZoneDelete")]
pub struct ShippingZoneDelete {

    #[graphql(name = "shippingZone")]
    pub shipping_zone: Option<ShippingZone>,

    #[graphql(name = "errors")]
    pub errors: Vec<ShippingError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingZoneUpdate")]
pub struct ShippingZoneUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<ShippingError>,

    #[graphql(name = "shippingZone")]
    pub shipping_zone: Option<ShippingZone>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Shop", complex)]
pub struct Shop {

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "availablePaymentGateways")]
    #[graphql(skip)]
    pub available_payment_gateways: Vec<PaymentGateway>,

    #[graphql(name = "availableExternalAuthentications")]
    pub available_external_authentications: Vec<ExternalAuthentication>,

    #[graphql(name = "channelCurrencies")]
    pub channel_currencies: Vec<String>,

    #[graphql(name = "defaultCountry")]
    pub default_country: Option<crate::common::GqlCountryDisplay>,

    #[graphql(name = "defaultMailSenderName")]
    pub default_mail_sender_name: Option<String>,

    #[graphql(name = "defaultMailSenderAddress")]
    pub default_mail_sender_address: Option<String>,

    #[graphql(name = "description")]
    pub description: Option<String>,

    #[graphql(name = "domain")]
    pub domain: Option<Domain>,

    #[graphql(name = "languages")]
    pub languages: Vec<crate::commerce::GqlLanguageDisplay>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "permissions")]
    pub permissions: Vec<crate::commerce::GqlPermission>,

    #[graphql(name = "fulfillmentAutoApprove")]
    pub fulfillment_auto_approve: Option<bool>,

    #[graphql(name = "fulfillmentAllowUnpaid")]
    pub fulfillment_allow_unpaid: Option<bool>,

    #[graphql(name = "allowStorefrontTraffic")]
    pub allow_storefront_traffic: Option<bool>,

    #[graphql(name = "defaultWeightUnit")]
    pub default_weight_unit: Option<String>,

    #[graphql(name = "reserveStockDurationAnonymousUser")]
    pub reserve_stock_duration_anonymous_user: Option<i32>,

    #[graphql(name = "reserveStockDurationAuthenticatedUser")]
    pub reserve_stock_duration_authenticated_user: Option<i32>,

    #[graphql(name = "limitQuantityPerCheckout")]
    pub limit_quantity_per_checkout: Option<i32>,

    #[graphql(name = "companyAddress")]
    pub company_address: Option<crate::order::GqlAddress>,

    #[graphql(name = "customerSetPasswordUrl")]
    pub customer_set_password_url: Option<String>,

    #[graphql(name = "staffNotificationRecipients")]
    pub staff_notification_recipients: Vec<StaffNotificationRecipient>,

    #[graphql(name = "enableAccountConfirmationByEmail")]
    pub enable_account_confirmation_by_email: Option<bool>,

    #[graphql(name = "limits")]
    pub limits: Option<crate::commerce::GqlLimitInfo>,

    #[graphql(name = "announcements")]
    pub announcements: Vec<crate::commerce::GqlAnnouncement>,

    #[graphql(name = "version")]
    pub version: Option<String>,

    #[graphql(name = "availableTaxApps")]
    pub available_tax_apps: Vec<App>,

    #[graphql(name = "preserveAllAddressFields")]
    pub preserve_all_address_fields: Option<bool>,

    #[graphql(name = "passwordLoginMode")]
    pub password_login_mode: Option<String>,

    #[graphql(name = "useLegacyShippingZoneStockAvailability")]
    pub use_legacy_shipping_zone_stock_availability: Option<bool>,

    #[graphql(name = "useLegacyUpdateWebhookEmission")]
    pub use_legacy_update_webhook_emission: Option<bool>,

}


#[ComplexObject]
impl Shop {

    #[graphql(name = "availablePaymentGateways")]
    async fn available_payment_gateways(
        &self,
        #[graphql(name = "currency")] _currency: Option<String>,
    ) -> Vec<PaymentGateway> {
        self.available_payment_gateways.clone()
    }

    #[graphql(name = "availableShippingMethods")]
    async fn available_shipping_methods(
        &self,
        #[graphql(name = "channel")] _channel: Option<String>,
        #[graphql(name = "address")] _address: Option<AddressInput>,
    ) -> Vec<ShippingMethod> {
        vec![]
    }

    #[graphql(name = "chargeTaxesOnShipping")]
    async fn charge_taxes_on_shipping(&self, ctx: &Context<'_>) -> bool {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return false };
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::site_sitesettings::Entity::find()
            .select_only().column(saleor_rustify_db::entities::site_sitesettings::Column::ChargeTaxesOnShipping)
            .into_tuple::<bool>().one(db).await.ok().flatten().unwrap_or(false)
    }

    #[graphql(name = "includeTaxesInPrices")]
    async fn include_taxes_in_prices(&self, ctx: &Context<'_>) -> bool {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return true };
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::site_sitesettings::Entity::find()
            .select_only().column(saleor_rustify_db::entities::site_sitesettings::Column::IncludeTaxesInPrices)
            .into_tuple::<bool>().one(db).await.ok().flatten().unwrap_or(true)
    }

    #[graphql(name = "allowLoginWithoutConfirmation")]
    async fn allow_login_without_confirmation(&self, ctx: &Context<'_>) -> bool {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return false };
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::site_sitesettings::Entity::find()
            .select_only().column(saleor_rustify_db::entities::site_sitesettings::Column::AllowLoginWithoutConfirmation)
            .into_tuple::<bool>().one(db).await.ok().flatten().unwrap_or(false)
    }

    #[graphql(name = "headerText")]
    async fn header_text(&self, ctx: &Context<'_>) -> Option<String> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return None };
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::site_sitesettings::Entity::find()
            .select_only().column(saleor_rustify_db::entities::site_sitesettings::Column::HeaderText)
            .into_tuple::<String>().one(db).await.ok().flatten()
    }

    #[graphql(name = "accountConfirmMergeMode")]
    async fn account_confirm_merge_mode(&self, ctx: &Context<'_>) -> String {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return "MERGE_DISABLED".into() };
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::site_sitesettings::Entity::find()
            .select_only().column(saleor_rustify_db::entities::site_sitesettings::Column::AccountConfirmMergeMode)
            .into_tuple::<String>().one(db).await.ok().flatten()
            .map(|s| s.to_ascii_uppercase())
            .unwrap_or_else(|| "MERGE_DISABLED".into())
    }

    #[graphql(name = "schemaVersion")]
    async fn schema_version(&self) -> String {
        "3.23".into()
    }

    #[graphql(name = "countries")]
    async fn countries(&self, #[graphql(name = "languageCode")] _arg_language_code: Option<LanguageCodeEnum>, #[graphql(name = "filter")] _arg_filter: Option<CountryFilterInput>) -> Vec<crate::common::GqlCountryDisplay> {
        let mut out: Vec<crate::common::GqlCountryDisplay> =
            <CountryCode as async_graphql::EnumType>::items()
                .iter()
                .map(|it| {
                    let code = it.name.to_string();
                    crate::common::GqlCountryDisplay {
                        code: code.clone(),
                        country: code,
                    }
                })
                .collect();
        out.sort_by(|a, b| a.code.cmp(&b.code));
        out
    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_perm(ctx, "manage_settings").await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_perm(ctx, "manage_settings").await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_perm(ctx, "manage_settings").await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShopAddressUpdate")]
pub struct ShopAddressUpdate {

    #[graphql(name = "shop")]
    pub shop: Option<Shop>,

    #[graphql(name = "errors")]
    pub errors: Vec<ShopError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "ShopError")]
pub struct ShopError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "StaffCreate")]
pub struct StaffCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<StaffError>,

    #[graphql(name = "user")]
    pub user: Option<User>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "StaffDelete")]
pub struct StaffDelete {

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "errors")]
    pub errors: Vec<StaffError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "StaffError", complex)]
pub struct StaffError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}

#[ComplexObject]
impl StaffError {
    #[graphql(name = "permissions")]
    async fn permissions(&self) -> Vec<PermissionEnum> { vec![] }
    #[graphql(name = "groups")]
    async fn groups(&self) -> Vec<ID> { vec![] }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "StaffNotificationRecipient")]
pub struct StaffNotificationRecipient {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "email")]
    pub email: Option<String>,

    #[graphql(name = "active")]
    pub active: Option<bool>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "StaffNotificationRecipientCreate")]
pub struct StaffNotificationRecipientCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<ShopError>,

    #[graphql(name = "staffNotificationRecipient")]
    pub staff_notification_recipient: Option<StaffNotificationRecipient>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "StaffNotificationRecipientDelete")]
pub struct StaffNotificationRecipientDelete {

    #[graphql(name = "errors")]
    pub errors: Vec<ShopError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "StaffUpdate")]
pub struct StaffUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<StaffError>,

    #[graphql(name = "user")]
    pub user: Option<User>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Stock", complex)]
pub struct Stock {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "warehouse")]
    pub warehouse: Option<Warehouse>,

    #[graphql(name = "quantity")]
    pub quantity: Option<i32>,

    #[graphql(name = "quantityAllocated")]
    pub quantity_allocated: Option<i32>,

    #[graphql(name = "quantityReserved")]
    pub quantity_reserved: Option<i32>,

    #[graphql(name = "productVariant")]
    pub product_variant: Option<Box<ProductVariant>>,

}


#[ComplexObject]
impl Stock {

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "StockError")]
pub struct StockError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxClass", complex)]
pub struct TaxClass {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "countries")]
    pub countries: Vec<TaxClassCountryRate>,

}


#[ComplexObject]
impl TaxClass {

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxClassCountableConnection")]
pub struct TaxClassCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<TaxClassCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxClassCountableEdge")]
pub struct TaxClassCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<TaxClass>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxClassCountryRate")]
pub struct TaxClassCountryRate {

    #[graphql(name = "country")]
    pub country: Option<crate::common::GqlCountryDisplay>,

    #[graphql(name = "rate")]
    pub rate: Option<f64>,

    #[graphql(name = "taxClass")]
    pub tax_class: Option<Box<TaxClass>>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxClassCreate")]
pub struct TaxClassCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<TaxClassCreateError>,

    #[graphql(name = "taxClass")]
    pub tax_class: Option<TaxClass>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxClassCreateError")]
pub struct TaxClassCreateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "countryCodes")]
    pub country_codes: Vec<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxClassDelete")]
pub struct TaxClassDelete {

    #[graphql(name = "taxClass")]
    pub tax_class: Option<TaxClass>,

    #[graphql(name = "errors")]
    pub errors: Vec<TaxClassDeleteError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxClassDeleteError")]
pub struct TaxClassDeleteError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxClassUpdate")]
pub struct TaxClassUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<TaxClassUpdateError>,

    #[graphql(name = "taxClass")]
    pub tax_class: Option<TaxClass>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxClassUpdateError")]
pub struct TaxClassUpdateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "countryCodes")]
    pub country_codes: Vec<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxConfiguration", complex)]
pub struct TaxConfiguration {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "channel")]
    pub channel: Option<Box<Channel>>,

    #[graphql(name = "chargeTaxes")]
    pub charge_taxes: Option<bool>,

    #[graphql(name = "taxCalculationStrategy")]
    pub tax_calculation_strategy: Option<String>,

    #[graphql(name = "displayGrossPrices")]
    pub display_gross_prices: Option<bool>,

    #[graphql(name = "pricesEnteredWithTax")]
    pub prices_entered_with_tax: Option<bool>,

    #[graphql(name = "countries")]
    pub countries: Vec<TaxConfigurationPerCountry>,

    #[graphql(name = "taxAppId")]
    pub tax_app_id: Option<String>,

    #[graphql(name = "useWeightedTaxForShipping")]
    pub use_weighted_tax_for_shipping: Option<bool>,

}


#[ComplexObject]
impl TaxConfiguration {

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_any_perm(ctx, &["manage_taxes", "manage_channels"]).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_any_perm(ctx, &["manage_taxes", "manage_channels"]).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_any_perm(ctx, &["manage_taxes", "manage_channels"]).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxConfigurationCountableConnection")]
pub struct TaxConfigurationCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<TaxConfigurationCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxConfigurationCountableEdge")]
pub struct TaxConfigurationCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<TaxConfiguration>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxConfigurationPerCountry")]
pub struct TaxConfigurationPerCountry {

    #[graphql(name = "country")]
    pub country: Option<crate::common::GqlCountryDisplay>,

    #[graphql(name = "chargeTaxes")]
    pub charge_taxes: Option<bool>,

    #[graphql(name = "taxCalculationStrategy")]
    pub tax_calculation_strategy: Option<String>,

    #[graphql(name = "displayGrossPrices")]
    pub display_gross_prices: Option<bool>,

    #[graphql(name = "taxAppId")]
    pub tax_app_id: Option<String>,

    #[graphql(name = "useWeightedTaxForShipping")]
    pub use_weighted_tax_for_shipping: Option<bool>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxConfigurationUpdate")]
pub struct TaxConfigurationUpdate {

    #[graphql(name = "taxConfiguration")]
    pub tax_configuration: Option<TaxConfiguration>,

    #[graphql(name = "errors")]
    pub errors: Vec<TaxConfigurationUpdateError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxConfigurationUpdateError")]
pub struct TaxConfigurationUpdateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "countryCodes")]
    pub country_codes: Vec<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxCountryConfiguration")]
pub struct TaxCountryConfiguration {

    #[graphql(name = "country")]
    pub country: Option<crate::common::GqlCountryDisplay>,

    #[graphql(name = "taxClassCountryRates")]
    pub tax_class_country_rates: Vec<TaxClassCountryRate>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxCountryConfigurationDelete")]
pub struct TaxCountryConfigurationDelete {

    #[graphql(name = "taxCountryConfiguration")]
    pub tax_country_configuration: Option<TaxCountryConfiguration>,

    #[graphql(name = "errors")]
    pub errors: Vec<TaxCountryConfigurationDeleteError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxCountryConfigurationDeleteError")]
pub struct TaxCountryConfigurationDeleteError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxCountryConfigurationUpdate")]
pub struct TaxCountryConfigurationUpdate {

    #[graphql(name = "taxCountryConfiguration")]
    pub tax_country_configuration: Option<TaxCountryConfiguration>,

    #[graphql(name = "errors")]
    pub errors: Vec<TaxCountryConfigurationUpdateError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxCountryConfigurationUpdateError")]
pub struct TaxCountryConfigurationUpdateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "taxClassIds")]
    pub tax_class_ids: Vec<ID>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxedMoneyRange")]
pub struct TaxedMoneyRange {

    #[graphql(name = "start")]
    pub start: Option<crate::order::GqlTaxedMoney>,

    #[graphql(name = "stop")]
    pub stop: Option<crate::order::GqlTaxedMoney>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TimePeriod")]
pub struct TimePeriod {

    #[graphql(name = "amount")]
    pub amount: Option<i32>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Transaction", complex)]
pub struct Transaction {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "created")]
    pub created: Option<DateTime<Utc>>,

    #[graphql(name = "token")]
    pub token: Option<String>,

    #[graphql(name = "kind")]
    pub kind: Option<String>,

    #[graphql(name = "isSuccess")]
    pub is_success: Option<bool>,

}

#[ComplexObject]
impl Transaction {
    #[graphql(name = "error")]
    async fn error(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let tid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::payment_transaction::Entity::find_by_id(tid)
            .select_only()
            .column(saleor_rustify_db::entities::payment_transaction::Column::Error)
            .into_tuple::<Option<String>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()
    }

    #[graphql(name = "gatewayResponse")]
    async fn gateway_response(&self, ctx: &Context<'_>) -> Option<crate::gen::GenJSONString> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let tid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let v: serde_json::Value = saleor_rustify_db::entities::payment_transaction::Entity::find_by_id(tid)
            .select_only()
            .column(saleor_rustify_db::entities::payment_transaction::Column::GatewayResponse)
            .into_tuple::<serde_json::Value>()
            .one(db)
            .await
            .ok()
            .flatten()?;
        Some(crate::gen::GenJSONString(v.to_string()))
    }

    #[graphql(name = "amount")]
    async fn amount(&self, ctx: &Context<'_>) -> Option<crate::common::Money> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let tid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let (amt, cur): (rust_decimal::Decimal, String) =
            saleor_rustify_db::entities::payment_transaction::Entity::find_by_id(tid)
                .select_only()
                .column(saleor_rustify_db::entities::payment_transaction::Column::Amount)
                .column(saleor_rustify_db::entities::payment_transaction::Column::Currency)
                .into_tuple()
                .one(db)
                .await
                .ok()
                .flatten()?;
        Some(crate::common::Money {
            amount: amt.to_string().parse::<f64>().unwrap_or(0.0),
            currency: cur,
            fraction_digits: None,
        })
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TransactionCreate")]
pub struct TransactionCreate {

    #[graphql(name = "transaction")]
    pub transaction: Option<TransactionItem>,

    #[graphql(name = "errors")]
    pub errors: Vec<TransactionCreateError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TransactionCreateError")]
pub struct TransactionCreateError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TransactionEvent", complex)]
pub struct TransactionEvent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "createdAt")]
    pub created_at: Option<DateTime<Utc>>,

    #[graphql(name = "pspReference")]
    pub psp_reference: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "reasonReference")]
    pub reason_reference: Option<Page>,

    #[graphql(name = "externalUrl")]
    pub external_url: Option<String>,

    #[graphql(name = "amount")]
    pub amount: Option<crate::common::Money>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

    #[graphql(name = "createdBy")]
    pub created_by: Option<UserOrApp>,

    #[graphql(name = "idempotencyKey")]
    pub idempotency_key: Option<String>,

}


#[ComplexObject]
impl TransactionEvent {

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TransactionItem", complex)]
pub struct TransactionItem {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(skip)]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "createdAt")]
    pub created_at: Option<DateTime<Utc>>,

    #[graphql(name = "actions")]
    pub actions: Vec<String>,

    #[graphql(name = "authorizedAmount")]
    pub authorized_amount: Option<crate::common::Money>,

    #[graphql(name = "authorizePendingAmount")]
    pub authorize_pending_amount: Option<crate::common::Money>,

    #[graphql(name = "refundedAmount")]
    pub refunded_amount: Option<crate::common::Money>,

    #[graphql(name = "refundPendingAmount")]
    pub refund_pending_amount: Option<crate::common::Money>,

    #[graphql(name = "canceledAmount")]
    pub canceled_amount: Option<crate::common::Money>,

    #[graphql(name = "cancelPendingAmount")]
    pub cancel_pending_amount: Option<crate::common::Money>,

    #[graphql(name = "chargedAmount")]
    pub charged_amount: Option<crate::common::Money>,

    #[graphql(name = "chargePendingAmount")]
    pub charge_pending_amount: Option<crate::common::Money>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "pspReference")]
    pub psp_reference: Option<String>,

    #[graphql(name = "events")]
    pub events: Vec<TransactionEvent>,

    #[graphql(name = "createdBy")]
    pub created_by: Option<UserOrApp>,

    #[graphql(name = "externalUrl")]
    pub external_url: Option<String>,

    #[graphql(name = "paymentMethodDetails")]
    pub payment_method_details: Option<PaymentMethodDetails>,

}


#[ComplexObject]
impl TransactionItem {

    #[graphql(name = "modifiedAt")]
    async fn modified_at(&self, ctx: &Context<'_>) -> Option<DateTime<Utc>> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let raw = &self.id.as_ref()?.0;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let row = if let Some(tid) = saleor_rustify_db::catalog::parse_gid(raw) {
            saleor_rustify_db::entities::payment_transactionitem::Entity::find_by_id(tid)
                .select_only()
                .column(saleor_rustify_db::entities::payment_transactionitem::Column::ModifiedAt)
                .into_tuple::<chrono::DateTime<chrono::FixedOffset>>()
                .one(db)
                .await
                .ok()
                .flatten()
        } else if let Some(tok) = crate::common::parse_uuid_gid(raw) {
            saleor_rustify_db::entities::payment_transactionitem::Entity::find()
                .filter(saleor_rustify_db::entities::payment_transactionitem::Column::Token.eq(tok))
                .select_only()
                .column(saleor_rustify_db::entities::payment_transactionitem::Column::ModifiedAt)
                .into_tuple::<chrono::DateTime<chrono::FixedOffset>>()
                .one(db)
                .await
                .ok()
                .flatten()
        } else {
            None
        };
        row.map(|d| d.with_timezone(&Utc))
    }

    #[graphql(name = "order")]
    async fn order(&self, ctx: &Context<'_>) -> Option<Order> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let raw = &self.id.as_ref()?.0;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let oid: uuid::Uuid = if let Some(tid) = saleor_rustify_db::catalog::parse_gid(raw) {
            saleor_rustify_db::entities::payment_transactionitem::Entity::find_by_id(tid)
                .select_only()
                .column(saleor_rustify_db::entities::payment_transactionitem::Column::OrderId)
                .into_tuple::<Option<uuid::Uuid>>()
                .one(db)
                .await
                .ok()
                .flatten()
                .flatten()?
        } else if let Some(tok) = crate::common::parse_uuid_gid(raw) {
            saleor_rustify_db::entities::payment_transactionitem::Entity::find()
                .filter(saleor_rustify_db::entities::payment_transactionitem::Column::Token.eq(tok))
                .select_only()
                .column(saleor_rustify_db::entities::payment_transactionitem::Column::OrderId)
                .into_tuple::<Option<uuid::Uuid>>()
                .one(db)
                .await
                .ok()
                .flatten()
                .flatten()?
        } else {
            return None;
        };
        crate::order::order_view(db, oid).await.ok().flatten()
    }

    #[graphql(name = "checkout")]
    async fn checkout(&self, ctx: &Context<'_>) -> Option<crate::checkout::GqlCheckout> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let raw = &self.id.as_ref()?.0;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let cid: uuid::Uuid = if let Some(tid) = saleor_rustify_db::catalog::parse_gid(raw) {
            saleor_rustify_db::entities::payment_transactionitem::Entity::find_by_id(tid)
                .select_only()
                .column(saleor_rustify_db::entities::payment_transactionitem::Column::CheckoutId)
                .into_tuple::<Option<uuid::Uuid>>()
                .one(db)
                .await
                .ok()
                .flatten()
                .flatten()?
        } else if let Some(tok) = crate::common::parse_uuid_gid(raw) {
            saleor_rustify_db::entities::payment_transactionitem::Entity::find()
                .filter(saleor_rustify_db::entities::payment_transactionitem::Column::Token.eq(tok))
                .select_only()
                .column(saleor_rustify_db::entities::payment_transactionitem::Column::CheckoutId)
                .into_tuple::<Option<uuid::Uuid>>()
                .one(db)
                .await
                .ok()
                .flatten()
                .flatten()?
        } else {
            return None;
        };
        crate::checkout::load_gql_by_token(db, cid).await
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_any_perm(ctx, &["manage_orders", "handle_payments"]).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_any_perm(ctx, &["manage_orders", "handle_payments"]).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    #[graphql(name = "metadata")]
    pub async fn metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_any_perm(ctx, &["manage_orders", "handle_payments"]).await?;
        Ok(self.metadata.clone())
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_any_perm(ctx, &["manage_orders", "handle_payments"]).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TransactionRequestAction")]
pub struct TransactionRequestAction {

    #[graphql(name = "transaction")]
    pub transaction: Option<TransactionItem>,

    #[graphql(name = "errors")]
    pub errors: Vec<TransactionRequestActionError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TransactionRequestActionError")]
pub struct TransactionRequestActionError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TransactionRequestRefundForGrantedRefund")]
pub struct TransactionRequestRefundForGrantedRefund {

    #[graphql(name = "transaction")]
    pub transaction: Option<TransactionItem>,

    #[graphql(name = "errors")]
    pub errors: Vec<TransactionRequestRefundForGrantedRefundError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TransactionRequestRefundForGrantedRefundError")]
pub struct TransactionRequestRefundForGrantedRefundError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TranslatableItemConnection")]
pub struct TranslatableItemConnection {

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<TranslatableItemEdge>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TranslatableItemEdge")]
pub struct TranslatableItemEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<TranslatableItem>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "TranslationError", complex)]
pub struct TranslationError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}

#[ComplexObject]
impl TranslationError {
    #[graphql(name = "path")]
    async fn path(&self) -> Option<String> {
        self.field.clone()
    }
}

#[ComplexObject]
impl OrderError {
    #[graphql(name = "path")]
    async fn path(&self) -> Option<String> {
        self.field.clone()
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "UpdateMetadata")]
pub struct UpdateMetadata {

    #[graphql(name = "errors")]
    pub errors: Vec<MetadataError>,

    #[graphql(name = "item")]
    pub item: Option<ObjectWithMetadata>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "UpdatePrivateMetadata")]
pub struct UpdatePrivateMetadata {

    #[graphql(name = "errors")]
    pub errors: Vec<MetadataError>,

    #[graphql(name = "item")]
    pub item: Option<ObjectWithMetadata>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "UploadError")]
pub struct UploadError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "User", complex)]
pub struct User {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "email")]
    pub email: Option<String>,

    #[graphql(name = "firstName")]
    pub first_name: Option<String>,

    #[graphql(name = "lastName")]
    pub last_name: Option<String>,

    #[graphql(name = "isStaff")]
    pub is_staff: Option<bool>,

    #[graphql(name = "isActive")]
    pub is_active: Option<bool>,

    #[graphql(name = "isConfirmed")]
    pub is_confirmed: Option<bool>,

    #[graphql(name = "addresses")]
    pub addresses: Vec<crate::order::GqlAddress>,

    #[graphql(name = "note")]
    pub note: Option<String>,

    #[graphql(name = "userPermissions")]
    pub user_permissions: Vec<crate::account::GqlUserPermission>,

    #[graphql(name = "permissionGroups")]
    pub permission_groups: Vec<Group>,

    #[graphql(name = "editableGroups")]
    pub editable_groups: Vec<Group>,

    #[graphql(name = "accessibleChannels")]
    pub accessible_channels: Vec<Channel>,

    #[graphql(name = "restrictedAccessToChannels")]
    pub restricted_access_to_channels: Option<bool>,

    #[graphql(name = "defaultShippingAddress")]
    pub default_shipping_address: Option<crate::order::GqlAddress>,

    #[graphql(name = "defaultBillingAddress")]
    pub default_billing_address: Option<crate::order::GqlAddress>,

    #[graphql(name = "externalReference")]
    pub external_reference: Option<String>,

    #[graphql(name = "customerType")]
    pub customer_type: Option<CustomerType>,

    #[graphql(name = "lastLogin")]
    pub last_login: Option<DateTime<Utc>>,

    #[graphql(name = "dateJoined")]
    pub date_joined: Option<DateTime<Utc>>,

}


#[ComplexObject]
impl User {

    #[graphql(name = "languageCode")]
    async fn language_code(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let uid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
            .select_only()
            .column(saleor_rustify_db::entities::account_user::Column::LanguageCode)
            .into_tuple::<String>()
            .one(db)
            .await
            .ok()
            .flatten()
            .map(|s| s.replace('-', "_").to_uppercase())
    }

    #[graphql(name = "events")]
    async fn events(&self, ctx: &Context<'_>) -> Vec<CustomerEvent> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return vec![];
        };
        let Some(uid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else {
            return vec![];
        };
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
        let rows = match saleor_rustify_db::entities::account_customerevent::Entity::find()
            .filter(saleor_rustify_db::entities::account_customerevent::Column::UserId.eq(uid))
            .order_by_asc(saleor_rustify_db::entities::account_customerevent::Column::Date)
            .all(db)
            .await
        {
            Ok(r) => r,
            Err(_) => return vec![],
        };
        let mut out = Vec::with_capacity(rows.len());
        for r in rows {
            let ev_type = match r.r#type.to_uppercase().as_str() {
                "ACCOUNT_CREATED" => Some(CustomerEventsEnum::ACCOUNTCREATED),
                "ACCOUNT_ACTIVATED" => Some(CustomerEventsEnum::ACCOUNTACTIVATED),
                "ACCOUNT_DEACTIVATED" => Some(CustomerEventsEnum::ACCOUNTDEACTIVATED),
                "PASSWORD_RESET_LINK_SENT" => Some(CustomerEventsEnum::PASSWORDRESETLINKSENT),
                "PASSWORD_RESET" => Some(CustomerEventsEnum::PASSWORDRESET),
                "EMAIL_CHANGED_REQUEST" => Some(CustomerEventsEnum::EMAILCHANGEDREQUEST),
                "PASSWORD_CHANGED" => Some(CustomerEventsEnum::PASSWORDCHANGED),
                "EMAIL_CHANGED" => Some(CustomerEventsEnum::EMAILCHANGED),
                "PLACED_ORDER" => Some(CustomerEventsEnum::PLACEDORDER),
                "NOTE_ADDED_TO_ORDER" => Some(CustomerEventsEnum::NOTEADDEDTOORDER),
                "DIGITAL_LINK_DOWNLOADED" => Some(CustomerEventsEnum::DIGITALLINKDOWNLOADED),
                "CUSTOMER_DELETED" => Some(CustomerEventsEnum::CUSTOMERDELETED),
                "NAME_ASSIGNED" => Some(CustomerEventsEnum::NAMEASSIGNED),
                "EMAIL_ASSIGNED" => Some(CustomerEventsEnum::EMAILASSIGNED),
                "NOTE_ADDED" => Some(CustomerEventsEnum::NOTEADDED),
                _ => None,
            };
            let message = r.parameters.get("message").and_then(|v| v.as_str()).map(|s| s.to_string());
            let count = r.parameters.get("count").and_then(|v| v.as_i64()).map(|n| n as i32);
            let app = if let Some(aid) = r.app_id {
                crate::apps::mini_app(db, aid).await.ok().flatten()
            } else {
                None
            };
            let order = r.order_id.map(|oid| {
                crate::metadata::lit_order(crate::common::gid("Order", oid), vec![], vec![])
            });
            out.push(CustomerEvent {
                id: Some(ID(crate::common::gid("CustomerEvent", r.id))),
                date: Some(r.date.with_timezone(&Utc)),
                r#type: ev_type,
                user: Some(self.clone()),
                app,
                message,
                count,
                order,
            });
        }
        out
    }

    #[graphql(name = "assignedAttributes")]
    async fn assigned_attributes(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "limit")] limit: Option<i32>,
    ) -> Result<Vec<AssignedAttribute>> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return Ok(vec![]);
        };
        let Some(uid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else {
            return Ok(vec![]);
        };
        let is_owner = crate::account::requester(ctx, db)
            .await
            .map(|(cid, _)| cid > 0 && cid == uid)
            .unwrap_or(false);
        let has_manage_users = crate::account::require_perm(ctx, "manage_users").await.is_ok();
        if !is_owner && !has_manage_users {
            return Err(crate::common::permission_denied(&["manage_users"]));
        }
        user_assigned_attributes(db, uid, limit, has_manage_users, None).await
    }

    #[graphql(name = "assignedAttribute")]
    async fn assigned_attribute(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "slug")] slug: String,
    ) -> Result<Option<AssignedAttribute>> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return Ok(None);
        };
        let Some(uid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else {
            return Ok(None);
        };
        let is_owner = crate::account::requester(ctx, db)
            .await
            .map(|(cid, _)| cid > 0 && cid == uid)
            .unwrap_or(false);
        let has_manage_users = crate::account::require_perm(ctx, "manage_users").await.is_ok();
        if !is_owner && !has_manage_users {
            return Err(crate::common::permission_denied(&["manage_users"]));
        }
        Ok(user_assigned_attributes(db, uid, Some(1), has_manage_users, Some(slug.as_str())).await?.pop())
    }

    #[graphql(name = "giftCards")]
    async fn gift_cards(&self, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<GiftCardCountableConnection> {

        None

    }

    #[graphql(name = "checkout")]
    async fn checkout(&self, ctx: &Context<'_>) -> Result<Option<crate::checkout::GqlCheckout>> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return Ok(None);
        };
        let Some(uid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else {
            return Ok(None);
        };
        let is_owner = crate::account::requester(ctx, db)
            .await
            .map(|(cid, _)| cid > 0 && cid == uid)
            .unwrap_or(false);
        if !is_owner {
            crate::account::require_perm(ctx, "manage_checkouts").await?;
        }
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
        let row = saleor_rustify_db::entities::checkout_checkout::Entity::find()
            .filter(saleor_rustify_db::entities::checkout_checkout::Column::UserId.eq(uid))
            .order_by_desc(saleor_rustify_db::entities::checkout_checkout::Column::LastChange)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        match row {
            Some(c) => Ok(crate::checkout::load_gql_by_token(db, c.token).await),
            None => Ok(None),
        }
    }

    #[graphql(name = "checkoutTokens")]
    async fn checkout_tokens(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "channel")] channel: Option<String>,
    ) -> Result<Vec<String>> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return Ok(vec![]);
        };
        let Some(uid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else {
            return Ok(vec![]);
        };
        let is_owner = crate::account::requester(ctx, db)
            .await
            .map(|(cid, _)| cid > 0 && cid == uid)
            .unwrap_or(false);
        if !is_owner {
            crate::account::require_perm(ctx, "manage_checkouts").await?;
        }
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let mut q = saleor_rustify_db::entities::checkout_checkout::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::checkout_checkout::Column::Token)
            .filter(saleor_rustify_db::entities::checkout_checkout::Column::UserId.eq(uid));
        if let Some(slug) = channel.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            let cid: Option<i32> = saleor_rustify_db::entities::channel_channel::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::channel_channel::Column::Id)
                .filter(saleor_rustify_db::entities::channel_channel::Column::Slug.eq(slug))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let Some(cid) = cid else { return Ok(vec![]); };
            q = q.filter(saleor_rustify_db::entities::checkout_checkout::Column::ChannelId.eq(cid));
        }
        let toks: Vec<uuid::Uuid> = q
            .order_by_desc(saleor_rustify_db::entities::checkout_checkout::Column::LastChange)
            .into_tuple::<uuid::Uuid>()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        Ok(toks.into_iter().map(|t| t.to_string()).collect())
    }

    #[graphql(name = "checkoutIds")]
    async fn checkout_ids(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "channel")] channel: Option<String>,
    ) -> Result<Vec<ID>> {
        let toks = self.checkout_tokens(ctx, channel).await?;
        Ok(toks.into_iter().map(|t| ID(crate::common::gid("Checkout", t))).collect())
    }

    #[graphql(name = "checkouts")]
    async fn checkouts(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "channel")] channel: Option<String>,
        #[graphql(name = "before")] _arg_before: Option<String>,
        #[graphql(name = "after")] after: Option<String>,
        #[graphql(name = "first")] first: Option<i32>,
        #[graphql(name = "last")] _arg_last: Option<i32>,
    ) -> Result<Option<CheckoutCountableConnection>> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return Ok(None);
        };
        let Some(uid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else {
            return Ok(None);
        };
        let is_owner = crate::account::requester(ctx, db)
            .await
            .map(|(cid, _)| cid > 0 && cid == uid)
            .unwrap_or(false);
        if !is_owner {
            crate::account::require_perm(ctx, "manage_checkouts").await?;
        }
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let mut q = saleor_rustify_db::entities::checkout_checkout::Entity::find()
            .filter(saleor_rustify_db::entities::checkout_checkout::Column::UserId.eq(uid));
        if let Some(slug) = channel.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            let cid: Option<i32> = saleor_rustify_db::entities::channel_channel::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::channel_channel::Column::Id)
                .filter(saleor_rustify_db::entities::channel_channel::Column::Slug.eq(slug))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let Some(cid) = cid else {
                return Ok(Some(CheckoutCountableConnection {
                    page_info: Some(crate::common::PageInfo {
                        has_next_page: false,
                        has_previous_page: false,
                        start_cursor: None,
                        end_cursor: None,
                    }),
                    edges: vec![],
                    total_count: Some(0),
                }));
            };
            q = q.filter(saleor_rustify_db::entities::checkout_checkout::Column::ChannelId.eq(cid));
        }
        let rows = q
            .order_by_desc(saleor_rustify_db::entities::checkout_checkout::Column::LastChange)
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let total = rows.len();
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(0, 100) as usize;
        let slice: Vec<_> = rows.into_iter().skip(off).take(lim).collect();
        let has_next_page = off + slice.len() < total;
        let mut edges: Vec<CheckoutCountableEdge> = Vec::with_capacity(slice.len());
        for (i, c) in slice.into_iter().enumerate() {
            let node = crate::checkout::load_gql_by_token(db, c.token)
                .await
                .unwrap_or_else(|| crate::checkout::stub_gql_checkout(c.token));
            edges.push(CheckoutCountableEdge {
                cursor: Some(crate::common::encode_cursor(off + i + 1)),
                node: Some(node),
            });
        }
        Ok(Some(CheckoutCountableConnection {
            total_count: Some(total as i32),
            page_info: Some(crate::common::PageInfo {
                has_next_page,
                has_previous_page: off > 0,
                start_cursor: edges.first().and_then(|e| e.cursor.clone()),
                end_cursor: edges.last().and_then(|e| e.cursor.clone()),
            }),
            edges,
        }))
    }

    #[graphql(name = "orders")]
    async fn orders(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "where")] where_input: Option<CustomerOrderWhereInput>,
        #[graphql(name = "before")] _arg_before: Option<String>,
        #[graphql(name = "after")] after: Option<String>,
        #[graphql(name = "first")] first: Option<i32>,
        #[graphql(name = "last")] _arg_last: Option<i32>,
    ) -> Result<Option<crate::order::GqlOrderConnection>> {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return Ok(None);
        };
        let Some(uid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else {
            return Ok(None);
        };
        let is_owner = crate::account::requester(ctx, db)
            .await
            .map(|(cid, _)| cid > 0 && cid == uid)
            .unwrap_or(false);
        let can_manage_orders = crate::account::require_perm(ctx, "manage_orders").await.is_ok();
        if !is_owner && !can_manage_orders {
            return Err(crate::common::permission_denied(&["manage_orders"]));
        }
        let status_db = |s: &OrderStatus| -> &'static str {
            match s {
                OrderStatus::DRAFT => "draft",
                OrderStatus::UNCONFIRMED => "unconfirmed",
                OrderStatus::UNFULFILLED => "unfulfilled",
                OrderStatus::PARTIALLYFULFILLED => "partially_fulfilled",
                OrderStatus::PARTIALLYRETURNED => "partially_returned",
                OrderStatus::RETURNED => "returned",
                OrderStatus::FULFILLED => "fulfilled",
                OrderStatus::CANCELED => "canceled",
                OrderStatus::EXPIRED => "expired",
            }
        };
        let mut q = saleor_rustify_db::entities::order_order::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::order_order::Column::Id)
            .filter(saleor_rustify_db::entities::order_order::Column::UserId.eq(uid));
        if !can_manage_orders {
            q = q.filter(saleor_rustify_db::entities::order_order::Column::Status.ne("draft"));
        }
        if let Some(w) = where_input.as_ref() {
            if let Some(ids) = w.ids.as_ref() {
                let parsed: Vec<uuid::Uuid> = ids.iter().filter_map(|i| crate::common::parse_uuid_gid(&i.0)).collect();
                if parsed.is_empty() {
                    return Ok(Some(crate::order::GqlOrderConnection {
                        total_count: Some(0),
                        edges: vec![],
                        page_info: crate::common::PageInfo { has_next_page: false, has_previous_page: false, start_cursor: None, end_cursor: None },
                    }));
                }
                q = q.filter(saleor_rustify_db::entities::order_order::Column::Id.is_in(parsed));
            }
            if let Some(st) = w.status.as_ref() {
                if let Some(eq) = st.eq.as_ref() {
                    q = q.filter(saleor_rustify_db::entities::order_order::Column::Status.eq(status_db(eq)));
                }
                if let Some(one_of) = st.one_of.as_ref() {
                    if one_of.is_empty() {
                        return Ok(Some(crate::order::GqlOrderConnection {
                            total_count: Some(0),
                            edges: vec![],
                            page_info: crate::common::PageInfo { has_next_page: false, has_previous_page: false, start_cursor: None, end_cursor: None },
                        }));
                    }
                    let vals: Vec<&'static str> = one_of.iter().map(status_db).collect();
                    q = q.filter(saleor_rustify_db::entities::order_order::Column::Status.is_in(vals));
                }
            }
            if let Some(num) = w.number.as_ref() {
                if let Some(eq) = num.eq {
                    q = q.filter(saleor_rustify_db::entities::order_order::Column::Number.eq(eq));
                }
                if let Some(one_of) = num.one_of.as_ref() {
                    if one_of.is_empty() {
                        return Ok(Some(crate::order::GqlOrderConnection {
                            total_count: Some(0),
                            edges: vec![],
                            page_info: crate::common::PageInfo { has_next_page: false, has_previous_page: false, start_cursor: None, end_cursor: None },
                        }));
                    }
                    q = q.filter(saleor_rustify_db::entities::order_order::Column::Number.is_in(one_of.clone()));
                }
                if let Some(r) = num.range.as_ref() {
                    if let Some(gte) = r.gte {
                        q = q.filter(saleor_rustify_db::entities::order_order::Column::Number.gte(gte));
                    }
                    if let Some(lte) = r.lte {
                        q = q.filter(saleor_rustify_db::entities::order_order::Column::Number.lte(lte));
                    }
                }
            }
            if let Some(ca) = w.created_at.as_ref() {
                if let Some(gte) = ca.gte {
                    q = q.filter(saleor_rustify_db::entities::order_order::Column::CreatedAt.gte(gte));
                }
                if let Some(lte) = ca.lte {
                    q = q.filter(saleor_rustify_db::entities::order_order::Column::CreatedAt.lte(lte));
                }
            }
            if let Some(ua) = w.updated_at.as_ref() {
                if let Some(gte) = ua.gte {
                    q = q.filter(saleor_rustify_db::entities::order_order::Column::UpdatedAt.gte(gte));
                }
                if let Some(lte) = ua.lte {
                    q = q.filter(saleor_rustify_db::entities::order_order::Column::UpdatedAt.lte(lte));
                }
            }
            if let Some(ch) = w.channel_id.as_ref() {
                if let Some(raw_eq) = ch.eq.as_ref() {
                    let Some(eq) = saleor_rustify_db::catalog::parse_gid(&raw_eq.0) else {
                        return Ok(Some(crate::order::GqlOrderConnection {
                            total_count: Some(0),
                            edges: vec![],
                            page_info: crate::common::PageInfo { has_next_page: false, has_previous_page: false, start_cursor: None, end_cursor: None },
                        }));
                    };
                    q = q.filter(saleor_rustify_db::entities::order_order::Column::ChannelId.eq(eq));
                }
                if let Some(one_of) = ch.one_of.as_ref() {
                    let cids: Vec<i32> = one_of.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
                    if cids.is_empty() {
                        return Ok(Some(crate::order::GqlOrderConnection {
                            total_count: Some(0),
                            edges: vec![],
                            page_info: crate::common::PageInfo { has_next_page: false, has_previous_page: false, start_cursor: None, end_cursor: None },
                        }));
                    }
                    q = q.filter(saleor_rustify_db::entities::order_order::Column::ChannelId.is_in(cids));
                }
            }
        }
        let ids: Vec<uuid::Uuid> = q
            .order_by_desc(saleor_rustify_db::entities::order_order::Column::Number)
            .into_tuple::<uuid::Uuid>()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let total = ids.len();
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(0, 100) as usize;
        let page: Vec<uuid::Uuid> = ids.into_iter().skip(off).take(lim).collect();
        let has_next_page = off + page.len() < total;
        let mut edges = Vec::with_capacity(page.len());
        for (i, oid) in page.into_iter().enumerate() {
            if let Some(mut ord) = crate::order::order_view(db, oid).await? {
                if !can_manage_orders {
                    ord.events = vec![];
                }
                edges.push(crate::order::GqlOrderEdge {
                    cursor: crate::common::encode_cursor(off + i + 1),
                    node: ord,
                });
            }
        }
        Ok(Some(crate::order::GqlOrderConnection {
            total_count: Some(total as i32),
            page_info: crate::common::PageInfo {
                has_next_page,
                has_previous_page: off > 0,
                start_cursor: edges.first().map(|e| e.cursor.clone()),
                end_cursor: edges.last().map(|e| e.cursor.clone()),
            },
            edges,
        }))
    }

    #[graphql(name = "avatar")]
    async fn avatar(&self, ctx: &Context<'_>, #[graphql(name = "size")] _arg_size: Option<i32>, #[graphql(name = "format")] _arg_format: Option<ThumbnailFormatEnum>) -> Option<crate::account::GqlImage> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let gid = self.id.as_ref().map(|i| i.0.clone()).unwrap_or_default();
        crate::uploads::user_avatar(&db, &gid).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_user_private_meta_perm(ctx, self.is_staff, self.id.as_ref()).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_user_private_meta_perm(ctx, self.is_staff, self.id.as_ref()).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_user_private_meta_perm(ctx, self.is_staff, self.id.as_ref()).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "UserAvatarDelete")]
pub struct UserAvatarDelete {

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "UserAvatarUpdate", complex)]
pub struct UserAvatarUpdate {

    #[graphql(name = "user")]
    pub user: Option<User>,

    #[graphql(name = "errors")]
    pub errors: Vec<crate::account::GqlAccountError>,

}

#[ComplexObject]
impl UserAvatarUpdate {
    #[graphql(name = "accountErrors")]
    async fn account_errors(&self) -> Vec<crate::account::GqlAccountError> {
        self.errors.clone()
    }
}

async fn user_assigned_attributes(
    db: &sea_orm::DatabaseConnection,
    uid: i32,
    limit: Option<i32>,
    include_hidden: bool,
    slug_filter: Option<&str>,
) -> Result<Vec<AssignedAttribute>> {
    use sea_orm::{ConnectionTrait, Statement};
    let ct_row = db
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT customer_type_id FROM account_user WHERE id = $1::int LIMIT 1",
            [uid.into()],
        ))
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let Some(ct_id) = ct_row
        .and_then(|r| r.try_get::<Option<i32>>("", "customer_type_id").ok().flatten())
    else {
        return Ok(vec![]);
    };
    let vis_sql = if include_hidden {
        ""
    } else {
        " AND a.visible_in_storefront = TRUE"
    };
    let attr_rows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!(
                "SELECT a.id, a.name, a.slug, a.input_type, a.entity_type \
                 FROM attribute_attributecustomertype act \
                 JOIN attribute_attribute a ON a.id = act.attribute_id \
                 WHERE act.customer_type_id = $1::int{vis_sql} \
                 ORDER BY act.sort_order NULLS LAST, act.id"
            ),
            [ct_id.into()],
        ))
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    if attr_rows.is_empty() {
        return Ok(vec![]);
    }
    let val_rows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT v.id AS vid, v.name AS vname, v.slug AS vslug, v.value AS vvalue, \
                    v.rich_text::text AS vrich, v.plain_text AS vplain, v.boolean AS vbool, \
                    v.date_time AS vdatetime, v.numeric AS vnumeric, v.file_url AS vfile, \
                    v.content_type AS vctype, v.reference_product_id AS vprod, \
                    v.reference_variant_id AS vvar, v.reference_page_id AS vpage, \
                    v.reference_category_id AS vcat, v.reference_collection_id AS vcoll, \
                    pp.slug AS vpage_slug, pr.slug AS vprod_slug, pv.sku AS vvar_sku, \
                    pc.slug AS vcat_slug, pcol.slug AS vcoll_slug, a.id AS aid \
             FROM attribute_assigneduserattributevalue au \
             JOIN attribute_attributevalue v ON v.id = au.value_id \
             JOIN attribute_attribute a ON a.id = v.attribute_id \
             LEFT JOIN page_page pp ON pp.id = v.reference_page_id \
             LEFT JOIN product_product pr ON pr.id = v.reference_product_id \
             LEFT JOIN product_productvariant pv ON pv.id = v.reference_variant_id \
             LEFT JOIN product_category pc ON pc.id = v.reference_category_id \
             LEFT JOIN product_collection pcol ON pcol.id = v.reference_collection_id \
             WHERE au.user_id = $1::int \
             ORDER BY au.sort_order NULLS LAST, au.id",
            [uid.into()],
        ))
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let mut groups: std::collections::HashMap<i32, Vec<sea_orm::QueryResult>> =
        std::collections::HashMap::new();
    for r in val_rows {
        if let Ok(aid) = r.try_get::<i32>("", "aid") {
            groups.entry(aid).or_default().push(r);
        }
    }
    let lim = limit.unwrap_or(100).max(0) as usize;
    let mut out = vec![];
    for ar in attr_rows {
        if out.len() >= lim {
            break;
        }
        let Ok(aid) = ar.try_get::<i32>("", "id") else {
            continue;
        };
        let aslug: Option<String> = ar.try_get("", "slug").ok();
        if let Some(target_slug) = slug_filter {
            if aslug.as_deref() != Some(target_slug) {
                continue;
            }
        }
        let aname: Option<String> = ar.try_get("", "name").ok();
        let ainput: Option<String> = ar.try_get("", "input_type").ok();
        let aentity: Option<String> = ar.try_get("", "entity_type").ok();
        let input_type = ainput.clone().unwrap_or_default();

        let mut attr = crate::metadata::lit_attribute(
            crate::common::gid("Attribute", aid),
            vec![],
            vec![],
        );
        attr.name = aname;
        attr.slug = aslug;
        attr.input_type = ainput;

        let grp = groups.get(&aid);
        let first = grp.and_then(|g| g.first());
        let node = match input_type.as_str() {
            "swatch" => {
                let hex: Option<String> = first
                    .and_then(|x| x.try_get::<Option<String>>("", "vvalue").ok().flatten())
                    .filter(|s| !s.is_empty());
                let file_url: Option<String> = first.and_then(|x| x.try_get("", "vfile").ok().flatten());
                let file = file_url.map(|f| File {
                    url: Some(crate::common::media_url(&f)),
                    content_type: first.and_then(|x| x.try_get("", "vctype").ok().flatten()),
                });
                AssignedAttribute::AssignedSwatchAttribute(AssignedSwatchAttribute {
                    attribute: Some(attr),
                    value: first.map(|x| AssignedSwatchAttributeValue {
                        name: x.try_get("", "vname").ok().flatten(),
                        slug: x.try_get("", "vslug").ok().flatten(),
                        hex_color: hex,
                        file,
                    }),
                })
            }
            "dropdown" => AssignedAttribute::AssignedSingleChoiceAttribute(AssignedSingleChoiceAttribute {
                attribute: Some(attr),
                value: first.map(|x| AssignedChoiceAttributeValue {
                    name: x.try_get("", "vname").ok().flatten(),
                    slug: x.try_get("", "vslug").ok().flatten(),
                }),
            }),
            "multiselect" => {
                let vals: Vec<AssignedChoiceAttributeValue> = grp
                    .map(|g| {
                        g.iter()
                            .map(|x| AssignedChoiceAttributeValue {
                                name: x.try_get("", "vname").ok().flatten(),
                                slug: x.try_get("", "vslug").ok().flatten(),
                            })
                            .collect()
                    })
                    .unwrap_or_default();
                AssignedAttribute::AssignedMultiChoiceAttribute(AssignedMultiChoiceAttribute {
                    attribute: Some(attr),
                    value: vals,
                })
            }
            "numeric" => AssignedAttribute::AssignedNumericAttribute(AssignedNumericAttribute {
                attribute: Some(attr),
                value: first.and_then(|x| x.try_get::<Option<f64>>("", "vnumeric").ok().flatten()),
            }),
            "boolean" => AssignedAttribute::AssignedBooleanAttribute(AssignedBooleanAttribute {
                attribute: Some(attr),
                value: first.and_then(|x| x.try_get::<Option<bool>>("", "vbool").ok().flatten()),
            }),
            "date" => {
                let dt = first
                    .and_then(|x| {
                        x.try_get::<Option<chrono::DateTime<chrono::FixedOffset>>>("", "vdatetime")
                            .ok()
                            .flatten()
                    })
                    .map(|d| d.with_timezone(&Utc));
                AssignedAttribute::AssignedDateAttribute(AssignedDateAttribute {
                    attribute: Some(attr),
                    value: dt,
                })
            }
            "date-time" => {
                let dt = first
                    .and_then(|x| {
                        x.try_get::<Option<chrono::DateTime<chrono::FixedOffset>>>("", "vdatetime")
                            .ok()
                            .flatten()
                    })
                    .map(|d| d.with_timezone(&Utc));
                AssignedAttribute::AssignedDateTimeAttribute(AssignedDateTimeAttribute {
                    attribute: Some(attr),
                    value: dt,
                })
            }
            "file" => {
                let file = first
                    .and_then(|x| x.try_get::<Option<String>>("", "vfile").ok().flatten())
                    .filter(|s| !s.is_empty())
                    .map(|f| File {
                        url: Some(crate::common::media_url(&f)),
                        content_type: first.and_then(|x| x.try_get("", "vctype").ok().flatten()),
                    });
                AssignedAttribute::AssignedFileAttribute(AssignedFileAttribute {
                    attribute: Some(attr),
                    value: file,
                })
            }
            "plain-text" => AssignedAttribute::AssignedPlainTextAttribute(AssignedPlainTextAttribute {
                attribute: Some(attr),
                value: first.and_then(|x| {
                    x.try_get("", "vplain")
                        .ok()
                        .flatten()
                        .or_else(|| x.try_get("", "vname").ok().flatten())
                }),
            }),
            "rich-text" => {
                let rich = first.and_then(|x| x.try_get::<Option<String>>("", "vrich").ok().flatten());
                let val = rich
                    .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok())
                    .unwrap_or(serde_json::Value::Null);
                AssignedAttribute::AssignedTextAttribute(AssignedTextAttribute {
                    attribute: Some(attr),
                    value: Some(val),
                })
            }
            "reference" => {
                let et = aentity.unwrap_or_default();
                match et.as_str() {
                    "Category" => {
                        let vals: Vec<_> = grp
                            .map(|g| {
                                g.iter()
                                    .filter_map(|x| {
                                        x.try_get::<Option<i32>>("", "vcat").ok().flatten().map(|id| {
                                            let mut c = crate::metadata::lit_category(crate::common::gid("Category", id), vec![], vec![]);
                                            c.slug = x.try_get::<Option<String>>("", "vcat_slug").ok().flatten();
                                            c
                                        })
                                    })
                                    .collect()
                            })
                            .unwrap_or_default();
                        AssignedAttribute::AssignedMultiCategoryReferenceAttribute(AssignedMultiCategoryReferenceAttribute { attribute: Some(attr), value: vals })
                    }
                    "Collection" => {
                        let vals: Vec<_> = grp
                            .map(|g| {
                                g.iter()
                                    .filter_map(|x| {
                                        x.try_get::<Option<i32>>("", "vcoll").ok().flatten().map(|id| {
                                            let mut c = crate::metadata::lit_collection(crate::common::gid("Collection", id), vec![], vec![]);
                                            c.slug = x.try_get::<Option<String>>("", "vcoll_slug").ok().flatten();
                                            c
                                        })
                                    })
                                    .collect()
                            })
                            .unwrap_or_default();
                        AssignedAttribute::AssignedMultiCollectionReferenceAttribute(AssignedMultiCollectionReferenceAttribute { attribute: Some(attr), value: vals })
                    }
                    "Page" => {
                        let vals: Vec<_> = grp
                            .map(|g| {
                                g.iter()
                                    .filter_map(|x| {
                                        x.try_get::<Option<i32>>("", "vpage").ok().flatten().map(|id| {
                                            let mut p = crate::metadata::lit_page(crate::common::gid("Page", id), vec![], vec![]);
                                            p.slug = x.try_get::<Option<String>>("", "vpage_slug").ok().flatten();
                                            p
                                        })
                                    })
                                    .collect()
                            })
                            .unwrap_or_default();
                        AssignedAttribute::AssignedMultiPageReferenceAttribute(AssignedMultiPageReferenceAttribute { attribute: Some(attr), value: vals })
                    }
                    "ProductVariant" => {
                        let vals: Vec<_> = grp
                            .map(|g| {
                                g.iter()
                                    .filter_map(|x| {
                                        x.try_get::<Option<i32>>("", "vvar").ok().flatten().map(|id| {
                                            let mut v = crate::metadata::lit_product_variant(crate::common::gid("ProductVariant", id), vec![], vec![]);
                                            v.sku = x.try_get::<Option<String>>("", "vvar_sku").ok().flatten();
                                            v
                                        })
                                    })
                                    .collect()
                            })
                            .unwrap_or_default();
                        AssignedAttribute::AssignedMultiProductVariantReferenceAttribute(AssignedMultiProductVariantReferenceAttribute { attribute: Some(attr), value: vals })
                    }
                    _ => {
                        let vals: Vec<_> = grp
                            .map(|g| {
                                g.iter()
                                    .filter_map(|x| {
                                        x.try_get::<Option<i32>>("", "vprod").ok().flatten().map(|id| {
                                            let mut p = crate::metadata::lit_product(crate::common::gid("Product", id), vec![], vec![]);
                                            p.slug = x.try_get::<Option<String>>("", "vprod_slug").ok().flatten();
                                            p
                                        })
                                    })
                                    .collect()
                            })
                            .unwrap_or_default();
                        AssignedAttribute::AssignedMultiProductReferenceAttribute(AssignedMultiProductReferenceAttribute { attribute: Some(attr), value: vals })
                    }
                }
            }
            "single-reference" => {
                let et = aentity.unwrap_or_default();
                match et.as_str() {
                    "Category" => {
                        let v = first.and_then(|x| {
                            x.try_get::<Option<i32>>("", "vcat").ok().flatten().map(|id| {
                                let mut c = crate::metadata::lit_category(crate::common::gid("Category", id), vec![], vec![]);
                                c.slug = x.try_get::<Option<String>>("", "vcat_slug").ok().flatten();
                                c
                            })
                        });
                        AssignedAttribute::AssignedSingleCategoryReferenceAttribute(AssignedSingleCategoryReferenceAttribute { attribute: Some(attr), value: v })
                    }
                    "Collection" => {
                        let v = first.and_then(|x| {
                            x.try_get::<Option<i32>>("", "vcoll").ok().flatten().map(|id| {
                                let mut c = crate::metadata::lit_collection(crate::common::gid("Collection", id), vec![], vec![]);
                                c.slug = x.try_get::<Option<String>>("", "vcoll_slug").ok().flatten();
                                c
                            })
                        });
                        AssignedAttribute::AssignedSingleCollectionReferenceAttribute(AssignedSingleCollectionReferenceAttribute { attribute: Some(attr), value: v })
                    }
                    "Page" => {
                        let v = first.and_then(|x| {
                            x.try_get::<Option<i32>>("", "vpage").ok().flatten().map(|id| {
                                let mut p = crate::metadata::lit_page(crate::common::gid("Page", id), vec![], vec![]);
                                p.slug = x.try_get::<Option<String>>("", "vpage_slug").ok().flatten();
                                p
                            })
                        });
                        AssignedAttribute::AssignedSinglePageReferenceAttribute(AssignedSinglePageReferenceAttribute { attribute: Some(attr), value: v })
                    }
                    "ProductVariant" => {
                        let v = first.and_then(|x| {
                            x.try_get::<Option<i32>>("", "vvar").ok().flatten().map(|id| {
                                let mut v = crate::metadata::lit_product_variant(crate::common::gid("ProductVariant", id), vec![], vec![]);
                                v.sku = x.try_get::<Option<String>>("", "vvar_sku").ok().flatten();
                                v
                            })
                        });
                        AssignedAttribute::AssignedSingleProductVariantReferenceAttribute(AssignedSingleProductVariantReferenceAttribute { attribute: Some(attr), value: v })
                    }
                    _ => {
                        let v = first.and_then(|x| {
                            x.try_get::<Option<i32>>("", "vprod").ok().flatten().map(|id| {
                                let mut p = crate::metadata::lit_product(crate::common::gid("Product", id), vec![], vec![]);
                                p.slug = x.try_get::<Option<String>>("", "vprod_slug").ok().flatten();
                                p
                            })
                        });
                        AssignedAttribute::AssignedSingleProductReferenceAttribute(AssignedSingleProductReferenceAttribute { attribute: Some(attr), value: v })
                    }
                }
            }
            _ => AssignedAttribute::AssignedPlainTextAttribute(AssignedPlainTextAttribute {
                attribute: Some(attr),
                value: first.and_then(|x| {
                    x.try_get("", "vplain")
                        .ok()
                        .flatten()
                        .or_else(|| x.try_get("", "vname").ok().flatten())
                }),
            }),
        };
        out.push(node);
    }
    Ok(out)
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "UserCountableConnection")]
pub struct UserCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<UserCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "UserCountableEdge")]
pub struct UserCountableEdge {

    #[graphql(name = "node")]
    pub node: Option<User>,

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VariantMediaAssign")]
pub struct VariantMediaAssign {

    #[graphql(name = "productVariant")]
    pub product_variant: Option<ProductVariant>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VariantMediaUnassign")]
pub struct VariantMediaUnassign {

    #[graphql(name = "productVariant")]
    pub product_variant: Option<ProductVariant>,

    #[graphql(name = "errors")]
    pub errors: Vec<ProductError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VariantPricingInfo", complex)]
pub struct VariantPricingInfo {

    #[graphql(name = "onSale")]
    pub on_sale: Option<bool>,

    #[graphql(name = "price")]
    pub price: Option<crate::order::GqlTaxedMoney>,

    #[graphql(name = "priceUndiscounted")]
    pub price_undiscounted: Option<crate::order::GqlTaxedMoney>,

}

#[ComplexObject]
impl VariantPricingInfo {
    #[graphql(name = "discount")]
    async fn discount(&self) -> Option<crate::order::GqlTaxedMoney> {
        let p = self.price.as_ref()?;
        let u = self.price_undiscounted.as_ref()?;
        let diff_g = ((u.gross.amount - p.gross.amount) * 100.0).round() / 100.0;
        let diff_n = ((u.net.amount - p.net.amount) * 100.0).round() / 100.0;
        if diff_g <= 0.0 && diff_n <= 0.0 {
            return None;
        }
        let cur = p.currency.clone().unwrap_or_else(|| p.gross.currency.clone());
        let diff_t = ((diff_g - diff_n) * 100.0).round() / 100.0;
        Some(crate::order::GqlTaxedMoney {
            currency: Some(cur.clone()),
            gross: crate::common::Money {
                amount: diff_g.max(0.0),
                currency: cur.clone(),
                fraction_digits: None,
            },
            net: crate::common::Money {
                amount: diff_n.max(0.0),
                currency: cur.clone(),
                fraction_digits: None,
            },
            tax: Some(crate::common::Money {
                amount: diff_t.max(0.0),
                currency: cur,
                fraction_digits: None,
            }),
        })
    }

    #[graphql(name = "priceLocalCurrency")]
    async fn price_local_currency(&self) -> Option<crate::order::GqlTaxedMoney> {
        None
    }

    #[graphql(name = "discountLocalCurrency")]
    async fn discount_local_currency(&self) -> Option<crate::order::GqlTaxedMoney> {
        None
    }
}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Voucher", complex)]
pub struct Voucher {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "externalReference")]
    pub external_reference: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "usageLimit")]
    pub usage_limit: Option<i32>,

    #[graphql(name = "used")]
    pub used: Option<i32>,

    #[graphql(name = "startDate")]
    pub start_date: Option<DateTime<Utc>>,

    #[graphql(name = "endDate")]
    pub end_date: Option<DateTime<Utc>>,

    #[graphql(name = "applyOncePerOrder")]
    pub apply_once_per_order: Option<bool>,

    #[graphql(name = "applyOncePerCustomer")]
    pub apply_once_per_customer: Option<bool>,

    #[graphql(name = "singleUse")]
    pub single_use: Option<bool>,

    #[graphql(name = "onlyForStaff")]
    pub only_for_staff: Option<bool>,

    #[graphql(name = "minCheckoutItemsQuantity")]
    pub min_checkout_items_quantity: Option<i32>,

    #[graphql(name = "countries")]
    pub countries: Vec<crate::common::GqlCountryDisplay>,

    #[graphql(name = "discountValueType")]
    pub discount_value_type: Option<String>,

    #[graphql(name = "type")]
    pub r#type: Option<String>,

    #[graphql(name = "channelListings")]
    pub channel_listings: Vec<VoucherChannelListing>,

}


#[ComplexObject]
impl Voucher {

    #[graphql(name = "minSpent")]
    async fn min_spent(&self) -> Option<crate::common::Money> {
        self.channel_listings.first().and_then(|l| l.min_spent.clone())
    }

    #[graphql(name = "discountValue")]
    async fn discount_value(&self) -> Option<f64> {
        self.channel_listings.first().and_then(|l| l.discount_value)
    }

    #[graphql(name = "currency")]
    async fn currency(&self) -> Option<String> {
        self.channel_listings.first().and_then(|l| l.currency.clone())
    }

    #[graphql(name = "codes")]
    async fn codes(&self, ctx: &Context<'_>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] after: Option<String>, #[graphql(name = "first")] first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Result<Option<VoucherCodeCountableConnection>> {
        crate::account::require_perm(ctx, "manage_discounts").await?;
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else { return Ok(None); };
        let Some(vid) = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) else { return Ok(None); };
        use sea_orm::{ConnectionTrait, Statement};
        let Ok(rows) = db
            .query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT id::text AS id, code, used, is_active FROM discount_vouchercode WHERE voucher_id = $1::int ORDER BY created_at DESC, id ASC",
                [vid.into()],
            ))
            .await
        else {
            return Ok(None);
        };
        let total = rows.len();
        let off = after.as_deref().and_then(crate::common::decode_cursor).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(0, 100) as usize;
        let slice: Vec<_> = rows.into_iter().skip(off).take(lim).collect();
        let has_next_page = off + slice.len() < total;
        let edges: Vec<VoucherCodeCountableEdge> = slice
            .into_iter()
            .enumerate()
            .filter_map(|(idx, r)| {
                let cid = r.try_get::<String>("", "id").ok()?;
                Some(VoucherCodeCountableEdge {
                    cursor: Some(crate::common::encode_cursor(off + idx)),
                    node: Some(VoucherCode {
                        id: Some(ID(crate::common::gid("VoucherCode", cid))),
                        code: r.try_get::<String>("", "code").ok(),
                        used: r.try_get::<i32>("", "used").ok(),
                        is_active: r.try_get::<bool>("", "is_active").ok(),
                    }),
                })
            })
            .collect();
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(Some(VoucherCodeCountableConnection {
            page_info: Some(crate::common::PageInfo {
                has_next_page,
                has_previous_page: off > 0,
                start_cursor,
                end_cursor,
            }),
            edges,
            total_count: Some(total as i32),
        }))
    }

    #[graphql(name = "categories")]
    async fn categories(&self, ctx: &Context<'_>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] after: Option<String>, #[graphql(name = "first")] first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<CategoryCountableConnection> {
        let can_manage_discounts = crate::account::require_perm(ctx, "manage_discounts").await.is_ok();
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let vid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{ConnectionTrait, Statement};
        let rows = db
            .query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT c.id, c.name, c.slug, c.description, c.level, c.seo_title, c.seo_description, c.metadata, c.private_metadata, c.external_reference \
                 FROM discount_voucher_categories vc \
                 JOIN product_category c ON c.id = vc.category_id \
                 WHERE vc.voucher_id = $1::int \
                 ORDER BY c.slug ASC, c.id ASC",
                [vid.into()],
            ))
            .await
            .ok()?;
        let total = rows.len();
        let off = after.as_deref().and_then(crate::common::decode_cursor).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(0, 100) as usize;
        let slice: Vec<_> = rows.into_iter().skip(off).take(lim).collect();
        let has_next_page = off + slice.len() < total;
        let edges: Vec<CategoryCountableEdge> = slice
            .into_iter()
            .enumerate()
            .filter_map(|(idx, r)| {
                let cid = r.try_get::<i32>("", "id").ok()?;
                let desc = r.try_get::<Option<serde_json::Value>>("", "description").ok().flatten().map(|v| GenJSONString(v.to_string()));
                let metadata = r.try_get::<serde_json::Value>("", "metadata").ok().map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default();
                let private_metadata = if can_manage_discounts {
                    r.try_get::<serde_json::Value>("", "private_metadata").ok().map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default()
                } else {
                    vec![]
                };
                Some(CategoryCountableEdge {
                    cursor: Some(crate::common::encode_cursor(off + idx)),
                    node: Some(Box::new(Category {
                        id: Some(ID(crate::common::gid("Category", cid))),
                        private_metadata,
                        metadata,
                        seo_title: r.try_get::<Option<String>>("", "seo_title").ok().flatten(),
                        seo_description: r.try_get::<Option<String>>("", "seo_description").ok().flatten(),
                        name: r.try_get::<String>("", "name").ok(),
                        description: desc,
                        full_description: None,
                        slug: r.try_get::<String>("", "slug").ok(),
                        parent: None,
                        level: r.try_get::<i32>("", "level").ok(),
                        updated_at: None,
                        external_reference: r.try_get::<Option<String>>("", "external_reference").ok().flatten(),
                    })),
                })
            })
            .collect();
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Some(CategoryCountableConnection {
            page_info: Some(crate::common::PageInfo {
                has_next_page,
                has_previous_page: off > 0,
                start_cursor,
                end_cursor,
            }),
            edges,
            total_count: Some(total as i32),
        })
    }

    #[graphql(name = "collections")]
    async fn collections(&self, ctx: &Context<'_>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] after: Option<String>, #[graphql(name = "first")] first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<CollectionCountableConnection> {
        let can_manage_discounts = crate::account::require_perm(ctx, "manage_discounts").await.is_ok();
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let vid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{ConnectionTrait, Statement};
        let rows = db
            .query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT c.id, c.name, c.slug, c.description, c.seo_title, c.seo_description, c.metadata, c.private_metadata, c.external_reference \
                 FROM discount_voucher_collections vc \
                 JOIN product_collection c ON c.id = vc.collection_id \
                 WHERE vc.voucher_id = $1::int \
                 ORDER BY c.slug ASC, c.id ASC",
                [vid.into()],
            ))
            .await
            .ok()?;
        let total = rows.len();
        let off = after.as_deref().and_then(crate::common::decode_cursor).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(0, 100) as usize;
        let slice: Vec<_> = rows.into_iter().skip(off).take(lim).collect();
        let has_next_page = off + slice.len() < total;
        let edges: Vec<CollectionCountableEdge> = slice
            .into_iter()
            .enumerate()
            .filter_map(|(idx, r)| {
                let cid = r.try_get::<i32>("", "id").ok()?;
                let desc = r.try_get::<Option<serde_json::Value>>("", "description").ok().flatten().map(|v| GenJSONString(v.to_string()));
                let metadata = r.try_get::<serde_json::Value>("", "metadata").ok().map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default();
                let private_metadata = if can_manage_discounts {
                    r.try_get::<serde_json::Value>("", "private_metadata").ok().map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default()
                } else {
                    vec![]
                };
                Some(CollectionCountableEdge {
                    cursor: Some(crate::common::encode_cursor(off + idx)),
                    node: Some(Collection {
                        id: Some(ID(crate::common::gid("Collection", cid))),
                        private_metadata,
                        metadata,
                        seo_title: r.try_get::<Option<String>>("", "seo_title").ok().flatten(),
                        seo_description: r.try_get::<Option<String>>("", "seo_description").ok().flatten(),
                        name: r.try_get::<String>("", "name").ok(),
                        description: desc,
                        full_description: None,
                        slug: r.try_get::<String>("", "slug").ok(),
                        channel_listings: vec![],
                        external_reference: r.try_get::<Option<String>>("", "external_reference").ok().flatten(),
                    }),
                })
            })
            .collect();
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Some(CollectionCountableConnection {
            page_info: Some(crate::common::PageInfo {
                has_next_page,
                has_previous_page: off > 0,
                start_cursor,
                end_cursor,
            }),
            edges,
            total_count: Some(total as i32),
        })
    }

    #[graphql(name = "products")]
    async fn products(&self, ctx: &Context<'_>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] after: Option<String>, #[graphql(name = "first")] first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<crate::catalog::GqlProductConnection> {
        let can_manage_discounts = crate::account::require_perm(ctx, "manage_discounts").await.is_ok();
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let vid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{ConnectionTrait, Statement};
        let rows = db
            .query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT p.id, p.name, p.slug, p.description, p.seo_title, p.seo_description, p.metadata, p.private_metadata, p.external_reference \
                 FROM discount_voucher_products vp \
                 JOIN product_product p ON p.id = vp.product_id \
                 WHERE vp.voucher_id = $1::int \
                 ORDER BY p.slug ASC, p.id ASC",
                [vid.into()],
            ))
            .await
            .ok()?;
        let total = rows.len();
        let off = after.as_deref().and_then(crate::common::decode_cursor).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(0, 100) as usize;
        let slice: Vec<_> = rows.into_iter().skip(off).take(lim).collect();
        let has_next_page = off + slice.len() < total;
        let edges: Vec<crate::catalog::GqlProductEdge> = slice
            .into_iter()
            .enumerate()
            .filter_map(|(idx, r)| {
                let pid = r.try_get::<i32>("", "id").ok()?;
                let desc = r.try_get::<Option<serde_json::Value>>("", "description").ok().flatten().map(|v| GenJSONString(v.to_string()));
                let metadata = r.try_get::<serde_json::Value>("", "metadata").ok().map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default();
                let private_metadata = if can_manage_discounts {
                    r.try_get::<serde_json::Value>("", "private_metadata").ok().map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default()
                } else {
                    vec![]
                };
                let mut node = crate::metadata::lit_product(crate::common::gid("Product", pid), metadata, private_metadata);
                node.name = r.try_get::<String>("", "name").ok();
                node.slug = r.try_get::<String>("", "slug").ok();
                node.description = desc;
                node.seo_title = r.try_get::<Option<String>>("", "seo_title").ok().flatten();
                node.seo_description = r.try_get::<Option<String>>("", "seo_description").ok().flatten();
                node.external_reference = r.try_get::<Option<String>>("", "external_reference").ok().flatten();
                Some(crate::catalog::GqlProductEdge {
                    cursor: crate::common::encode_cursor(off + idx),
                    node,
                })
            })
            .collect();
        let start_cursor = edges.first().map(|e| e.cursor.clone());
        let end_cursor = edges.last().map(|e| e.cursor.clone());
        Some(crate::catalog::GqlProductConnection {
            page_info: crate::common::PageInfo {
                has_next_page,
                has_previous_page: off > 0,
                start_cursor,
                end_cursor,
            },
            edges,
            total_count: Some(total as i32),
        })
    }

    #[graphql(name = "variants")]
    async fn variants(&self, ctx: &Context<'_>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] after: Option<String>, #[graphql(name = "first")] first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<ProductVariantCountableConnection> {
        let can_manage_discounts = crate::account::require_perm(ctx, "manage_discounts").await.is_ok();
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let vid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{ConnectionTrait, Statement};
        let rows = db
            .query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT pv.id, pv.name, pv.sku, pv.track_inventory, pv.quantity_limit_per_customer, pv.metadata, pv.private_metadata \
                 FROM discount_voucher_variants vv \
                 JOIN product_productvariant pv ON pv.id = vv.productvariant_id \
                 WHERE vv.voucher_id = $1::int \
                 ORDER BY pv.sku ASC NULLS LAST, pv.id ASC",
                [vid.into()],
            ))
            .await
            .ok()?;
        let total = rows.len();
        let off = after.as_deref().and_then(crate::common::decode_cursor).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(0, 100) as usize;
        let slice: Vec<_> = rows.into_iter().skip(off).take(lim).collect();
        let has_next_page = off + slice.len() < total;
        let edges: Vec<ProductVariantCountableEdge> = slice
            .into_iter()
            .enumerate()
            .filter_map(|(idx, r)| {
                let pvid = r.try_get::<i32>("", "id").ok()?;
                let metadata = r.try_get::<serde_json::Value>("", "metadata").ok().map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default();
                let private_metadata = if can_manage_discounts {
                    r.try_get::<serde_json::Value>("", "private_metadata").ok().map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default()
                } else {
                    vec![]
                };
                let mut node = crate::metadata::lit_product_variant(crate::common::gid("ProductVariant", pvid), metadata, private_metadata);
                node.name = r.try_get::<String>("", "name").ok();
                node.sku = r.try_get::<Option<String>>("", "sku").ok().flatten();
                node.track_inventory = r.try_get::<bool>("", "track_inventory").ok();
                node.quantity_limit_per_customer = r.try_get::<Option<i32>>("", "quantity_limit_per_customer").ok().flatten();
                Some(ProductVariantCountableEdge {
                    cursor: Some(crate::common::encode_cursor(off + idx)),
                    node: Some(node),
                })
            })
            .collect();
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Some(ProductVariantCountableConnection {
            page_info: Some(crate::common::PageInfo {
                has_next_page,
                has_previous_page: off > 0,
                start_cursor,
                end_cursor,
            }),
            edges,
            total_count: Some(total as i32),
        })
    }

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<VoucherTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::voucher_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherAddCatalogues")]
pub struct VoucherAddCatalogues {

    #[graphql(name = "voucher")]
    pub voucher: Option<Voucher>,

    #[graphql(name = "errors")]
    pub errors: Vec<DiscountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherBulkDelete")]
pub struct VoucherBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<DiscountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherChannelListing")]
pub struct VoucherChannelListing {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "channel")]
    pub channel: Option<Channel>,

    #[graphql(name = "discountValue")]
    pub discount_value: Option<f64>,

    #[graphql(name = "currency")]
    pub currency: Option<String>,

    #[graphql(name = "minSpent")]
    pub min_spent: Option<crate::common::Money>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherChannelListingUpdate")]
pub struct VoucherChannelListingUpdate {

    #[graphql(name = "voucher")]
    pub voucher: Option<Voucher>,

    #[graphql(name = "errors")]
    pub errors: Vec<DiscountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherCode")]
pub struct VoucherCode {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "used")]
    pub used: Option<i32>,

    #[graphql(name = "isActive")]
    pub is_active: Option<bool>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherCodeBulkDelete")]
pub struct VoucherCodeBulkDelete {

    #[graphql(name = "count")]
    pub count: Option<i32>,

    #[graphql(name = "errors")]
    pub errors: Vec<VoucherCodeBulkDeleteError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherCodeBulkDeleteError")]
pub struct VoucherCodeBulkDeleteError {

    #[graphql(name = "path")]
    pub path: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "voucherCodes")]
    pub voucher_codes: Option<Vec<ID>>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherCodeCountableConnection")]
pub struct VoucherCodeCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<VoucherCodeCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherCodeCountableEdge")]
pub struct VoucherCodeCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<VoucherCode>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherCountableConnection")]
pub struct VoucherCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<VoucherCountableEdge>,


    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherCountableEdge")]
pub struct VoucherCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<Voucher>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherCreate")]
pub struct VoucherCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<DiscountError>,

    #[graphql(name = "voucher")]
    pub voucher: Option<Voucher>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherDelete")]
pub struct VoucherDelete {

    #[graphql(name = "voucher")]
    pub voucher: Option<Voucher>,

    #[graphql(name = "errors")]
    pub errors: Vec<DiscountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherRemoveCatalogues")]
pub struct VoucherRemoveCatalogues {

    #[graphql(name = "voucher")]
    pub voucher: Option<Voucher>,

    #[graphql(name = "errors")]
    pub errors: Vec<DiscountError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherTranslatableContent", complex)]
pub struct VoucherTranslatableContent {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "voucher")]
    pub voucher: Option<Voucher>,

}


#[ComplexObject]
impl VoucherTranslatableContent {

    #[graphql(name = "translation")]
    async fn translation(&self, ctx: &Context<'_>, #[graphql(name = "languageCode")] _arg_language_code: LanguageCodeEnum) -> Option<VoucherTranslation> {

        {
        let db = match ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) {
            Some(d) => d.clone(),
            None => return None,
        };
        let eid: i32 = self.voucher.as_ref().and_then(|e| e.id.as_ref()).and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let lang = crate::gen::language_code_value(&_arg_language_code);
        crate::translations::voucher_translation(&db, eid, lang).await
    }

    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherTranslate")]
pub struct VoucherTranslate {

    #[graphql(name = "errors")]
    pub errors: Vec<TranslationError>,

    #[graphql(name = "voucher")]
    pub voucher: Option<Voucher>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherTranslation")]
pub struct VoucherTranslation {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "language")]
    pub language: Option<crate::commerce::GqlLanguageDisplay>,

    #[graphql(name = "name")]
    pub name: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "VoucherUpdate")]
pub struct VoucherUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<DiscountError>,

    #[graphql(name = "voucher")]
    pub voucher: Option<Voucher>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Warehouse", complex)]
pub struct Warehouse {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "metadata")]
    pub metadata: Vec<crate::common::MetadataItem>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "slug")]
    pub slug: Option<String>,

    #[graphql(name = "email")]
    pub email: Option<String>,

    #[graphql(name = "isPrivate")]
    pub is_private: Option<bool>,

    #[graphql(name = "address")]
    pub address: Option<crate::order::GqlAddress>,

    #[graphql(name = "clickAndCollectOption")]
    pub click_and_collect_option: Option<String>,

    #[graphql(name = "companyName")]
    pub company_name: Option<String>,

    #[graphql(name = "externalReference")]
    pub external_reference: Option<String>,

}


#[ComplexObject]
impl Warehouse {

    #[graphql(name = "shippingZones")]
    async fn shipping_zones(&self, ctx: &Context<'_>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] after: Option<String>, #[graphql(name = "first")] first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<ShippingZoneCountableConnection> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let wid = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0))?;
        use sea_orm::{ConnectionTrait, Statement};
        let rows = db
            .query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT sz.id, sz.name, sz.description, sz.countries, sz.\"default\", sz.metadata, sz.private_metadata \
                 FROM warehouse_warehouse_shipping_zones wz \
                 JOIN shipping_shippingzone sz ON sz.id = wz.shippingzone_id \
                 WHERE wz.warehouse_id = $1::uuid \
                 ORDER BY sz.name ASC, sz.id ASC",
                [wid.into()],
            ))
            .await
            .ok()?;
        let total = rows.len();
        let off = after.as_deref().and_then(crate::common::decode_cursor).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(0, 100) as usize;
        let slice: Vec<_> = rows.into_iter().skip(off).take(lim).collect();
        let has_next_page = off + slice.len() < total;
        let edges: Vec<ShippingZoneCountableEdge> = slice
            .into_iter()
            .enumerate()
            .filter_map(|(idx, r)| {
                let zid = r.try_get::<i32>("", "id").ok()?;
                let countries: Vec<crate::common::GqlCountryDisplay> = r
                    .try_get::<String>("", "countries")
                    .unwrap_or_default()
                    .split(',')
                    .map(|s| s.trim())
                    .filter(|s| !s.is_empty())
                    .map(|code| crate::common::GqlCountryDisplay {
                        code: code.to_string(),
                        country: crate::common::country_name(code),
                    })
                    .collect();
                let metadata = r
                    .try_get::<serde_json::Value>("", "metadata")
                    .ok()
                    .map(|v| crate::common::json_to_metadata_items(&v))
                    .unwrap_or_default();
                let private_metadata = r
                    .try_get::<serde_json::Value>("", "private_metadata")
                    .ok()
                    .map(|v| crate::common::json_to_metadata_items(&v))
                    .unwrap_or_default();
                Some(ShippingZoneCountableEdge {
                    cursor: Some(crate::common::encode_cursor(off + idx)),
                    node: Some(ShippingZone {
                        id: Some(ID(crate::common::gid("ShippingZone", zid))),
                        private_metadata,
                        metadata,
                        name: r.try_get::<String>("", "name").ok(),
                        default: r.try_get::<bool>("", "default").ok(),
                        price_range: None,
                        countries,
                        shipping_methods: vec![],
                        warehouses: vec![],
                        channels: vec![],
                        description: r.try_get::<String>("", "description").ok(),
                    }),
                })
            })
            .collect();
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Some(ShippingZoneCountableConnection {
            page_info: Some(crate::common::PageInfo {
                has_next_page,
                has_previous_page: off > 0,
                start_cursor,
                end_cursor,
            }),
            edges,
            total_count: Some(total as i32),
        })
    }

    #[graphql(name = "stocks")]
    async fn stocks(&self, ctx: &Context<'_>, #[graphql(name = "first")] first: Option<i32>) -> Vec<Stock> {
        let Some(db) = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok()) else {
            return vec![];
        };
        let Some(wid) = self.id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0)) else {
            return vec![];
        };
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let lim = first.unwrap_or(100).clamp(1, 100) as u64;
        let rows = saleor_rustify_db::entities::warehouse_stock::Entity::find()
            .filter(saleor_rustify_db::entities::warehouse_stock::Column::WarehouseId.eq(wid))
            .limit(lim)
            .all(db)
            .await
            .unwrap_or_default();
        rows.into_iter()
            .map(|r| Stock {
                id: Some(ID(crate::common::gid("Stock", r.id))),
                warehouse: Some(self.clone()),
                product_variant: None,
                quantity: Some(r.quantity),
                quantity_allocated: Some(r.quantity_allocated),
                quantity_reserved: None,
            })
            .collect()
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }


    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(&self, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(&self, ctx: &Context<'_>, #[graphql(name = "keys")] keys: Option<Vec<String>>) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {

        self.metadata.clone()

    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }


}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WarehouseCountableConnection")]
pub struct WarehouseCountableConnection {

    #[graphql(name = "pageInfo")]
    pub page_info: Option<crate::common::PageInfo>,

    #[graphql(name = "edges")]
    pub edges: Vec<WarehouseCountableEdge>,

    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WarehouseCountableEdge")]
pub struct WarehouseCountableEdge {

    #[graphql(name = "cursor")]
    pub cursor: Option<String>,

    #[graphql(name = "node")]
    pub node: Option<Warehouse>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WarehouseCreate")]
pub struct WarehouseCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<WarehouseError>,

    #[graphql(name = "warehouse")]
    pub warehouse: Option<Warehouse>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WarehouseDelete")]
pub struct WarehouseDelete {

    #[graphql(name = "errors")]
    pub errors: Vec<WarehouseError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WarehouseError")]
pub struct WarehouseError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

    #[graphql(name = "shippingZones")]
    pub shipping_zones: Vec<ID>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WarehouseUpdate")]
pub struct WarehouseUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<WarehouseError>,

    #[graphql(name = "warehouse")]
    pub warehouse: Option<Warehouse>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Webhook", complex)]
pub struct Webhook {

    #[graphql(name = "id")]
    pub id: Option<ID>,

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "syncEvents")]
    pub sync_events: Vec<WebhookEventSync>,

    #[graphql(name = "asyncEvents")]
    pub async_events: Vec<WebhookEventAsync>,

    #[graphql(name = "app")]
    pub app: Option<Box<App>>,

    #[graphql(name = "targetUrl")]
    pub target_url: Option<String>,

    #[graphql(name = "isActive")]
    pub is_active: Option<bool>,

    #[graphql(name = "secretKey")]
    pub secret_key: Option<String>,

    #[graphql(name = "subscriptionQuery")]
    pub subscription_query: Option<String>,

    #[graphql(name = "customHeaders")]
    pub custom_headers: Option<GenJSONString>,

    #[graphql(name = "payloadGeneration")]
    pub payload_generation: Option<WebhookPayloadGenerationEnum>,

}


#[ComplexObject]
impl Webhook {

    #[graphql(name = "identifier")]
    async fn identifier(&self, ctx: &Context<'_>) -> Option<String> {
        let db = ctx.data_opt::<crate::context::GqlContext>().and_then(|g| g.db().ok())?;
        let wid = self.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::webhook_webhook::Entity::find_by_id(wid)
            .select_only()
            .column(saleor_rustify_db::entities::webhook_webhook::Column::Identifier)
            .into_tuple::<Option<String>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten()
    }

    #[graphql(name = "eventDeliveries")]
    async fn event_deliveries(&self, #[graphql(name = "sortBy")] _arg_sort_by: Option<EventDeliverySortingInput>, #[graphql(name = "filter")] _arg_filter: Option<EventDeliveryFilterInput>, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<crate::apps::GqlEventDeliveryConnection> {

        None

    }

    #[graphql(name = "breakerState")]
    async fn breaker_state(&self) -> crate::apps::GqlCircuitBreakerStateEnum {
        crate::apps::GqlCircuitBreakerStateEnum::Closed
    }

    #[graphql(name = "breakerLastStateChange")]
    async fn breaker_last_state_change(&self) -> Option<DateTime<Utc>> {
        None
    }

    pub async fn gen_iface_id(&self) -> Option<ID> {

        self.id.clone()

    }

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WebhookCreate")]
pub struct WebhookCreate {

    #[graphql(name = "errors")]
    pub errors: Vec<WebhookError>,

    #[graphql(name = "webhook")]
    pub webhook: Option<Webhook>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WebhookDelete")]
pub struct WebhookDelete {

    #[graphql(name = "errors")]
    pub errors: Vec<WebhookError>,

    #[graphql(name = "webhook")]
    pub webhook: Option<Webhook>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WebhookDryRun")]
pub struct WebhookDryRun {

    #[graphql(name = "payload")]
    pub payload: Option<GenJSONString>,

    #[graphql(name = "errors")]
    pub errors: Vec<WebhookDryRunError>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WebhookDryRunError")]
pub struct WebhookDryRunError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<WebhookDryRunErrorCode>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WebhookError")]
pub struct WebhookError {

    #[graphql(name = "field")]
    pub field: Option<String>,

    #[graphql(name = "message")]
    pub message: Option<String>,

    #[graphql(name = "code")]
    pub code: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WebhookEventAsync")]
pub struct WebhookEventAsync {

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "eventType")]
    pub event_type: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WebhookEventSync")]
pub struct WebhookEventSync {

    #[graphql(name = "name")]
    pub name: Option<String>,

    #[graphql(name = "eventType")]
    pub event_type: Option<String>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "WebhookUpdate")]
pub struct WebhookUpdate {

    #[graphql(name = "errors")]
    pub errors: Vec<WebhookError>,

    #[graphql(name = "webhook")]
    pub webhook: Option<Webhook>,

}


#[derive(SimpleObject, Clone)]
#[graphql(name = "Weight")]
pub struct Weight {

    #[graphql(name = "unit")]
    pub unit: Option<String>,

    #[graphql(name = "value")]
    pub value: Option<f64>,

}


#[derive(Union, Clone)]
#[graphql(name = "DeliveryMethod")]
pub enum DeliveryMethod {

    ShippingMethod(ShippingMethod),

    Warehouse(Warehouse),

}


#[derive(Union, Clone)]
#[graphql(name = "IssuingPrincipal")]
pub enum IssuingPrincipal {

    App(App),

    User(User),

}


#[derive(Union, Clone)]
#[graphql(name = "OrderOrCheckout")]
pub enum OrderOrCheckout {

    Checkout(crate::checkout::GqlCheckout),

    Order(Order),

}


#[derive(Union, Clone)]
#[graphql(name = "ReferenceType")]
pub enum ReferenceType {

    PageType(PageType),

    ProductType(ProductType),

}


#[derive(Union, Clone)]
#[graphql(name = "TaxSourceLine")]
pub enum TaxSourceLine {

    OrderLine(OrderLine),

}


#[derive(Union, Clone)]
#[graphql(name = "TaxSourceObject")]
pub enum TaxSourceObject {

    Checkout(crate::checkout::GqlCheckout),

    Order(Order),

}


#[derive(Union, Clone)]
#[graphql(name = "TranslatableItem")]
pub enum TranslatableItem {

    AttributeTranslatableContent(AttributeTranslatableContent),

    AttributeValueTranslatableContent(AttributeValueTranslatableContent),

    CategoryTranslatableContent(CategoryTranslatableContent),

    CollectionTranslatableContent(CollectionTranslatableContent),

    MenuItemTranslatableContent(MenuItemTranslatableContent),

    PageTranslatableContent(PageTranslatableContent),

    ProductMediaTranslatableContent(crate::translations::GqlProductMediaTranslatableContent),

    ProductTranslatableContent(ProductTranslatableContent),

    ProductVariantTranslatableContent(ProductVariantTranslatableContent),

    PromotionRuleTranslatableContent(crate::translations::GqlPromotionRuleTranslatableContent),

    PromotionTranslatableContent(crate::translations::GqlPromotionTranslatableContent),

    SaleTranslatableContent(SaleTranslatableContent),

    ShippingMethodTranslatableContent(ShippingMethodTranslatableContent),

    VoucherTranslatableContent(VoucherTranslatableContent),

}


#[derive(Union, Clone)]
#[graphql(name = "UserOrApp")]
pub enum UserOrApp {

    App(App),

    User(User),

}


#[derive(Interface, Clone)]
#[graphql(field(name = "attribute", method = "gen_iface_attribute", ty = "Option<Attribute>"))]
#[graphql(name = "AssignedAttribute")]
pub enum AssignedAttribute {

    AssignedBooleanAttribute(AssignedBooleanAttribute),

    AssignedDateAttribute(AssignedDateAttribute),

    AssignedDateTimeAttribute(AssignedDateTimeAttribute),

    AssignedFileAttribute(AssignedFileAttribute),

    AssignedMultiCategoryReferenceAttribute(AssignedMultiCategoryReferenceAttribute),

    AssignedMultiChoiceAttribute(AssignedMultiChoiceAttribute),

    AssignedMultiCollectionReferenceAttribute(AssignedMultiCollectionReferenceAttribute),

    AssignedMultiPageReferenceAttribute(AssignedMultiPageReferenceAttribute),

    AssignedMultiProductReferenceAttribute(AssignedMultiProductReferenceAttribute),

    AssignedMultiProductVariantReferenceAttribute(AssignedMultiProductVariantReferenceAttribute),

    AssignedNumericAttribute(AssignedNumericAttribute),

    AssignedPlainTextAttribute(AssignedPlainTextAttribute),

    AssignedSingleCategoryReferenceAttribute(AssignedSingleCategoryReferenceAttribute),

    AssignedSingleChoiceAttribute(AssignedSingleChoiceAttribute),

    AssignedSingleCollectionReferenceAttribute(AssignedSingleCollectionReferenceAttribute),

    AssignedSinglePageReferenceAttribute(AssignedSinglePageReferenceAttribute),

    AssignedSingleProductReferenceAttribute(AssignedSingleProductReferenceAttribute),

    AssignedSingleProductVariantReferenceAttribute(AssignedSingleProductVariantReferenceAttribute),

    AssignedSwatchAttribute(AssignedSwatchAttribute),

    AssignedTextAttribute(AssignedTextAttribute),

}


#[derive(Interface, Clone)]
#[graphql(field(name = "id", method = "gen_iface_id", ty = "Option<ID>"))]
#[graphql(name = "Node")]
pub enum Node {

    Address(crate::order::GqlAddress),

    App(App),

    AppInstallation(AppInstallation),

    Attribute(Attribute),

    AttributeTranslatableContent(AttributeTranslatableContent),

    AttributeValue(AttributeValue),

    AttributeValueTranslatableContent(AttributeValueTranslatableContent),

    Category(Category),

    CategoryTranslatableContent(CategoryTranslatableContent),

    Channel(Channel),

    Checkout(crate::checkout::GqlCheckout),

    Collection(Collection),

    CollectionTranslatableContent(CollectionTranslatableContent),

    CustomerType(CustomerType),

    EventDeliveryAttempt(EventDeliveryAttempt),

    ExportFile(ExportFile),

    Fulfillment(Fulfillment),

    GiftCard(GiftCard),

    GiftCardEvent(GiftCardEvent),

    Group(Group),

    Invoice(Invoice),

    Menu(Menu),

    MenuItem(MenuItem),

    MenuItemTranslatableContent(MenuItemTranslatableContent),

    Order(Order),

    OrderDiscount(OrderDiscount),

    OrderEvent(OrderEvent),

    OrderLine(OrderLine),

    Page(Page),

    PageTranslatableContent(PageTranslatableContent),

    PageType(PageType),

    Payment(Payment),

    Product(Product),

    ProductChannelListing(ProductChannelListing),

    ProductMedia(ProductMedia),

    ProductTranslatableContent(ProductTranslatableContent),

    ProductType(ProductType),

    ProductVariant(ProductVariant),

    ProductVariantChannelListing(ProductVariantChannelListing),

    ProductVariantTranslatableContent(ProductVariantTranslatableContent),

    Promotion(Promotion),

    PromotionRule(PromotionRule),

    Sale(Sale),

    SaleTranslatableContent(SaleTranslatableContent),

    ShippingMethod(ShippingMethod),

    ShippingMethodTranslatableContent(ShippingMethodTranslatableContent),

    ShippingMethodType(ShippingMethodType),

    ShippingZone(ShippingZone),

    Stock(Stock),

    TaxClass(TaxClass),

    TaxConfiguration(TaxConfiguration),

    TransactionEvent(TransactionEvent),

    TransactionItem(TransactionItem),

    User(User),

    Voucher(Voucher),

    VoucherTranslatableContent(VoucherTranslatableContent),

    Warehouse(Warehouse),

    Webhook(Webhook),

}


#[derive(Interface, Clone)]
#[graphql(
    field(name = "metadata", method = "gen_iface_metadata", ty = "Vec<crate::common::MetadataItem>"),
    field(name = "privateMetadata", method = "private_metadata_gated", ty = "Vec<crate::common::MetadataItem>"),
    field(name = "metafield", method = "metafield", arg(name = "key", ty = "String"), ty = "Option<String>"),
    field(name = "metafields", method = "metafields", arg(name = "keys", ty = "Option<Vec<String>>"), ty = "Option<crate::common::GqlMetadata>"),
    field(name = "privateMetafield", method = "private_metafield", arg(name = "key", ty = "String"), ty = "Option<String>"),
    field(name = "privateMetafields", method = "private_metafields", arg(name = "keys", ty = "Option<Vec<String>>"), ty = "Option<crate::common::GqlMetadata>")
)]
#[graphql(name = "ObjectWithMetadata")]
pub enum ObjectWithMetadata {

    Address(crate::order::GqlAddress),

    App(App),

    Attribute(Attribute),

    Category(Category),

    Channel(Channel),

    Checkout(crate::checkout::GqlCheckout),

    Collection(Collection),

    CustomerType(CustomerType),

    Fulfillment(Fulfillment),

    GiftCard(GiftCard),

    Invoice(Invoice),

    Menu(Menu),

    MenuItem(MenuItem),

    Order(Order),

    OrderLine(OrderLine),

    Page(Page),

    PageType(PageType),

    Payment(Payment),

    Product(Product),

    ProductMedia(ProductMedia),

    ProductType(ProductType),

    ProductVariant(ProductVariant),

    Promotion(Promotion),

    Sale(Sale),

    ShippingMethod(ShippingMethod),

    ShippingMethodType(ShippingMethodType),

    ShippingZone(ShippingZone),

    Shop(Shop),

    TaxClass(TaxClass),

    TaxConfiguration(TaxConfiguration),

    TransactionItem(TransactionItem),

    User(User),

    Voucher(Voucher),

    Warehouse(Warehouse),

}


#[derive(Interface, Clone)]
#[graphql(field(name = "name", method = "gen_iface_name", ty = "Option<String>"))]
#[graphql(name = "PaymentMethodDetails")]
pub enum PaymentMethodDetails {

    CardPaymentMethodDetails(CardPaymentMethodDetails),

    GiftCardPaymentMethodDetails(GiftCardPaymentMethodDetails),

    OtherPaymentMethodDetails(OtherPaymentMethodDetails),

}

#[derive(SimpleObject, Clone)]
#[graphql(name = "PreorderThreshold")]
pub struct PreorderThreshold {
    #[graphql(name = "quantity")]
    pub quantity: Option<i32>,
    #[graphql(name = "soldUnits")]
    pub sold_units: i32,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "TransactionSummary")]
pub struct TransactionSummary {
    #[graphql(name = "createdAt")]
    pub created_at: DateTime<Utc>,
    #[graphql(name = "paymentMethodDetails")]
    pub payment_method_details: Option<PaymentMethodDetails>,
    #[graphql(name = "authorizedAmount")]
    pub authorized_amount: crate::common::Money,
    #[graphql(name = "authorizePendingAmount")]
    pub authorize_pending_amount: crate::common::Money,
    #[graphql(name = "chargedAmount")]
    pub charged_amount: crate::common::Money,
    #[graphql(name = "chargePendingAmount")]
    pub charge_pending_amount: crate::common::Money,
    #[graphql(name = "refundedAmount")]
    pub refunded_amount: crate::common::Money,
    #[graphql(name = "canceledAmount")]
    pub canceled_amount: crate::common::Money,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionTranslation")]
pub struct PromotionTranslation {
    #[graphql(name = "id")]
    pub id: ID,
    #[graphql(name = "language")]
    pub language: crate::commerce::GqlLanguageDisplay,
    #[graphql(name = "name")]
    pub name: Option<String>,
    #[graphql(name = "description")]
    pub description: Option<GenJSONString>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionRuleTranslation")]
pub struct PromotionRuleTranslation {
    #[graphql(name = "id")]
    pub id: ID,
    #[graphql(name = "language")]
    pub language: crate::commerce::GqlLanguageDisplay,
    #[graphql(name = "name")]
    pub name: Option<String>,
    #[graphql(name = "description")]
    pub description: Option<GenJSONString>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerEvent")]
pub struct CustomerEvent {
    #[graphql(name = "id")]
    pub id: Option<ID>,
    #[graphql(name = "date")]
    pub date: Option<DateTime<Utc>>,
    #[graphql(name = "type")]
    pub r#type: Option<CustomerEventsEnum>,
    #[graphql(name = "user")]
    pub user: Option<User>,
    #[graphql(name = "app")]
    pub app: Option<App>,
    #[graphql(name = "message")]
    pub message: Option<String>,
    #[graphql(name = "count")]
    pub count: Option<i32>,
    #[graphql(name = "order")]
    pub order: Option<Order>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionCreatedEvent")]
pub struct PromotionCreatedEvent {
    pub id: Option<ID>,
    pub date: DateTime<Utc>,
    #[graphql(name = "type")]
    pub r#type: PromotionEventsEnum,
    #[graphql(name = "createdBy")]
    pub created_by: Option<UserOrApp>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionUpdatedEvent")]
pub struct PromotionUpdatedEvent {
    pub id: Option<ID>,
    pub date: DateTime<Utc>,
    #[graphql(name = "type")]
    pub r#type: PromotionEventsEnum,
    #[graphql(name = "createdBy")]
    pub created_by: Option<UserOrApp>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionStartedEvent")]
pub struct PromotionStartedEvent {
    pub id: Option<ID>,
    pub date: DateTime<Utc>,
    #[graphql(name = "type")]
    pub r#type: PromotionEventsEnum,
    #[graphql(name = "createdBy")]
    pub created_by: Option<UserOrApp>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionEndedEvent")]
pub struct PromotionEndedEvent {
    pub id: Option<ID>,
    pub date: DateTime<Utc>,
    #[graphql(name = "type")]
    pub r#type: PromotionEventsEnum,
    #[graphql(name = "createdBy")]
    pub created_by: Option<UserOrApp>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionRuleCreatedEvent")]
pub struct PromotionRuleCreatedEvent {
    pub id: Option<ID>,
    pub date: DateTime<Utc>,
    #[graphql(name = "type")]
    pub r#type: PromotionEventsEnum,
    #[graphql(name = "createdBy")]
    pub created_by: Option<UserOrApp>,
    #[graphql(name = "ruleId")]
    pub rule_id: Option<String>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionRuleUpdatedEvent")]
pub struct PromotionRuleUpdatedEvent {
    pub id: Option<ID>,
    pub date: DateTime<Utc>,
    #[graphql(name = "type")]
    pub r#type: PromotionEventsEnum,
    #[graphql(name = "createdBy")]
    pub created_by: Option<UserOrApp>,
    #[graphql(name = "ruleId")]
    pub rule_id: Option<String>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionRuleDeletedEvent")]
pub struct PromotionRuleDeletedEvent {
    pub id: Option<ID>,
    pub date: DateTime<Utc>,
    #[graphql(name = "type")]
    pub r#type: PromotionEventsEnum,
    #[graphql(name = "createdBy")]
    pub created_by: Option<UserOrApp>,
    #[graphql(name = "ruleId")]
    pub rule_id: Option<String>,
}

#[derive(Union, Clone)]
#[graphql(name = "PromotionEvent")]
pub enum PromotionEvent {
    Created(PromotionCreatedEvent),
    Updated(PromotionUpdatedEvent),
    Started(PromotionStartedEvent),
    Ended(PromotionEndedEvent),
    RuleCreated(PromotionRuleCreatedEvent),
    RuleUpdated(PromotionRuleUpdatedEvent),
    RuleDeleted(PromotionRuleDeletedEvent),
}

#[derive(Interface, Clone)]
#[graphql(
    name = "PromotionEventInterface",
    field(name = "id", ty = "&Option<ID>"),
    field(name = "date", ty = "&DateTime<Utc>"),
    field(name = "type", ty = "&PromotionEventsEnum"),
    field(name = "createdBy", method = "created_by", ty = "&Option<UserOrApp>")
)]
pub enum PromotionEventInterface {
    Created(PromotionCreatedEvent),
    Updated(PromotionUpdatedEvent),
    Started(PromotionStartedEvent),
    Ended(PromotionEndedEvent),
    RuleCreated(PromotionRuleCreatedEvent),
    RuleUpdated(PromotionRuleUpdatedEvent),
    RuleDeleted(PromotionRuleDeletedEvent),
}

#[derive(Interface, Clone)]
#[graphql(
    name = "PromotionRuleEventInterface",
    field(name = "id", ty = "&Option<ID>"),
    field(name = "date", ty = "&DateTime<Utc>"),
    field(name = "type", ty = "&PromotionEventsEnum"),
    field(name = "createdBy", method = "created_by", ty = "&Option<UserOrApp>"),
    field(name = "ruleId", method = "rule_id", ty = "&Option<String>")
)]
pub enum PromotionRuleEventInterface {
    RuleCreated(PromotionRuleCreatedEvent),
    RuleUpdated(PromotionRuleUpdatedEvent),
    RuleDeleted(PromotionRuleDeletedEvent),
}

