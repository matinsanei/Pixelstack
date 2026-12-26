//! GraphQL Query and Mutation root fallback stubs.

use async_graphql::*;

use super::enums::*;
use super::inputs::*;
use super::objects::*;

#[derive(Default)]
pub struct GenQuery;

#[Object]
impl GenQuery {

    #[graphql(name = "homepageEvents")]
    async fn homepage_events(&self, #[graphql(name = "before")] _arg_before: Option<String>, #[graphql(name = "after")] _arg_after: Option<String>, #[graphql(name = "first")] _arg_first: Option<i32>, #[graphql(name = "last")] _arg_last: Option<i32>) -> Option<OrderEventCountableConnection> {

        Some(OrderEventCountableConnection {
            page_info: Some(crate::common::PageInfo {
                has_next_page: false,
                has_previous_page: false,
                start_cursor: None,
                end_cursor: None,
            }),
            edges: vec![],
            total_count: Some(0),
        })

    }

    #[graphql(name = "ordersTotal")]
    async fn orders_total(&self, ctx: &Context<'_>, #[graphql(name = "period")] _arg_period: Option<ReportingPeriod>, #[graphql(name = "channel")] _arg_channel: Option<String>) -> Result<Option<crate::order::GqlTaxedMoney>> {
        crate::account::require_perm(ctx, "manage_orders").await?;
        Ok(None)
    }

}


#[derive(Default)]
pub struct GenMutation;

#[Object]
impl GenMutation {

    #[graphql(name = "shopAddressUpdate")]
    async fn shop_address_update(&self, #[graphql(name = "input")] _arg_input: Option<AddressInput>) -> Option<ShopAddressUpdate> {

        Some(ShopAddressUpdate { shop: None, errors: vec![] })

    }

    #[graphql(name = "menuItemBulkDelete")]
    async fn menu_item_bulk_delete(&self, #[graphql(name = "ids")] _arg_ids: Vec<ID>) -> Option<MenuItemBulkDelete> {

        Some(MenuItemBulkDelete { count: Some(0), errors: vec![] })

    }

}
