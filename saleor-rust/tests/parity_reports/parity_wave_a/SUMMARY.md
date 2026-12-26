# Parallel Parity Run Summary

- **Workers**: 8
- **Files run**: 73 (7 green / 66 with failures)
- **Tests**: **177 passed**, **438 failed**, **73 skipped**
- **Wall time**: 1957.5s (32.6m)

## Top Root Causes

- ` 52` × `E   KeyError: 'extensions'`
- ` 39` × `E   TypeError: 'NoneType' object is not subscriptable`
- ` 31` × `E     Use -v to get more diff`
- ` 30` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- ` 22` × `E   IndexError: list index out of range`
- ` 18` × `E   assert []`
- ` 16` × `E    +  where 0 = len([])`
- ` 10` × `Unknown field "refundSettings" on type `
- ` 10` × `Unknown field "returnSettings" on type `
- `  7` × `E   assert True == False`
- `  6` × `Unknown field "availableShippingMethods" on type `
- `  6` × `E    +  and   251 = len(<django_countries.Countries object at 0x755831d195e0>)`
- `  5` × `E   AssertionError: [{'message': 'database error: RecordNotFound Error: no active channel found in d`
- `  4` × `E   assert 1 == 0`
- `  4` × `E    +    where <ShippingErrorCode.INVALID: 'invalid'> = ShippingErrorCode.INVALID`
- `  4` × `E   AssertionError: assert None == 'slug'`
- `  4` × `Unknown field "countries" on type `
- `  4` × `E   AssertionError: assert not [{'code': None, 'field': None}]`
- `  4` × `E   AssertionError: {'data': {'shopAddressUpdate': {'errors': []}}}`
- `  3` × `E   AssertionError: assert not {'description': None, 'maximumDeliveryDays': 5, 'minimumDeliveryDays'`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/shop/tests/mutations/test_shop_settings_update.py` | 4 | 40 | 3 | 796s |
| ❌ | `saleor/graphql/channel/tests/mutations/test_channel_update.py` | 22 | 38 | 19 | 1154s |
| ❌ | `saleor/graphql/shop/tests/queries/test_shop.py` | 1 | 38 | 3 | 689s |
| ❌ | `saleor/graphql/channel/tests/mutations/test_channel_create.py` | 9 | 29 | 5 | 751s |
| ❌ | `saleor/graphql/warehouse/tests/mutations/test_warehouse_update.py` | 3 | 23 | 1 | 538s |
| ❌ | `saleor/graphql/channel/tests/queries/test_channel.py` | 9 | 16 | 0 | 494s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_shipping_method_channel_listing_update.py` | 0 | 14 | 2 | 281s |
| ❌ | `saleor/graphql/tax/tests/mutations/test_tax_configuration_update.py` | 7 | 13 | 0 | 397s |
| ❌ | `saleor/graphql/warehouse/tests/queries/test_warehouses_filtering.py` | 3 | 12 | 0 | 301s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_return_settings_update.py` | 0 | 11 | 0 | 232s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_refund_settings_update.py` | 1 | 10 | 0 | 222s |
| ❌ | `saleor/graphql/tax/tests/mutations/test_tax_country_configuration_update.py` | 2 | 10 | 0 | 240s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_shipping_zone_update.py` | 10 | 9 | 2 | 381s |
| ❌ | `saleor/graphql/warehouse/tests/queries/test_warehouse.py` | 0 | 9 | 0 | 199s |
| ❌ | `saleor/graphql/channel/tests/mutations/test_channel_delete.py` | 2 | 8 | 1 | 209s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_shipping_price_create.py` | 4 | 8 | 1 | 243s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_reason_reference_type_clear.py` | 0 | 8 | 0 | 163s |
| ❌ | `saleor/graphql/shipping/tests/queries/test_shipping_zones_filtering.py` | 0 | 7 | 0 | 147s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_return_reason_reference_type_clear.py` | 0 | 7 | 0 | 147s |
| ❌ | `saleor/graphql/warehouse/tests/mutations/test_warehouse_create.py` | 3 | 7 | 1 | 218s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_shipping_price_update.py` | 5 | 6 | 1 | 218s |
| ❌ | `saleor/graphql/channel/tests/mutations/test_channel_reorder_warehouses.py` | 3 | 5 | 0 | 160s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_gift_card_settings_update.py` | 1 | 5 | 0 | 131s |
| ❌ | `saleor/graphql/shop/tests/queries/test_shop_announcements.py` | 2 | 5 | 0 | 137s |
| ❌ | `saleor/graphql/tax/tests/queries/test_tax_class.py` | 0 | 5 | 0 | 107s |
| ❌ | `saleor/graphql/warehouse/tests/bulk_mutations/test_stock_bulk_update.py` | 4 | 5 | 2 | 205s |
| ❌ | `saleor/graphql/warehouse/tests/mutations/test_warehouse_shipping_zone_assign.py` | 0 | 5 | 0 | 125s |
| ❌ | `saleor/graphql/warehouse/tests/queries/test_stock.py` | 2 | 5 | 0 | 160s |
| ❌ | `saleor/graphql/warehouse/tests/queries/test_warehouses_pagination.py` | 0 | 5 | 0 | 110s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_shipping_price_exclude_products.py` | 0 | 4 | 2 | 88s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_shipping_price_remove_product_from_exclude.py` | 0 | 4 | 2 | 87s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_order_settings_update.py` | 1 | 4 | 0 | 106s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_shop_address_update.py` | 0 | 4 | 0 | 86s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_staff_notification_recipient_create.py` | 1 | 4 | 0 | 117s |
| ❌ | `saleor/graphql/tax/tests/queries/test_tax_configuration.py` | 0 | 4 | 0 | 86s |
| ❌ | `saleor/graphql/shipping/tests/benchmark/test_shipping_methods.py` | 2 | 3 | 0 | 7s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_shipping_zone_create.py` | 3 | 3 | 2 | 124s |
| ❌ | `saleor/graphql/shipping/tests/queries/test_shipping_zone.py` | 2 | 3 | 2 | 106s |
| ❌ | `saleor/graphql/shipping/tests/queries/test_shipping_zones.py` | 0 | 3 | 0 | 68s |
| ❌ | `saleor/graphql/tax/tests/mutations/test_tax_exemption_manage.py` | 0 | 3 | 2 | 70s |
| ❌ | `saleor/graphql/warehouse/tests/queries/test_warehouses.py` | 2 | 3 | 0 | 112s |
| ❌ | `saleor/graphql/channel/tests/queries/test_channels.py` | 4 | 2 | 0 | 128s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_delivery_options_calculate.py` | 0 | 2 | 7 | 48s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_staff_notification_recipient_update.py` | 1 | 2 | 0 | 74s |
| ❌ | `saleor/graphql/shop/tests/queries/test_order_settings.py` | 1 | 2 | 0 | 72s |
| ❌ | `saleor/graphql/tax/tests/mutations/test_tax_class_update.py` | 7 | 2 | 0 | 181s |
| ❌ | `saleor/graphql/tax/tests/mutations/test_tax_country_configuration_delete.py` | 2 | 2 | 0 | 86s |
| ❌ | `saleor/graphql/tax/tests/queries/test_tax_classes.py` | 4 | 2 | 0 | 123s |
| ❌ | `saleor/graphql/warehouse/tests/mutations/test_warehouse_delete.py` | 0 | 2 | 8 | 53s |
| ❌ | `saleor/graphql/channel/tests/benchmark/test_channel.py` | 0 | 1 | 0 | 7s |
| ❌ | `saleor/graphql/channel/tests/mutations/test_channel_activate.py` | 1 | 1 | 1 | 45s |
| ❌ | `saleor/graphql/channel/tests/mutations/test_channel_deactivate.py` | 1 | 1 | 1 | 49s |
| ❌ | `saleor/graphql/shipping/tests/benchmark/test_shipping_zones.py` | 0 | 1 | 0 | 7s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_bulk_delete.py` | 1 | 1 | 2 | 48s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_shipping_price_delete.py` | 0 | 1 | 1 | 31s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_shipping_zone_delete.py` | 0 | 1 | 1 | 27s |
| ❌ | `saleor/graphql/shop/tests/benchmark/test_homepage.py` | 0 | 1 | 0 | 6s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_shop_domain_update.py` | 0 | 1 | 0 | 22s |
| ❌ | `saleor/graphql/shop/tests/queries/test_gift_card_settings.py` | 3 | 1 | 0 | 90s |
| ❌ | `saleor/graphql/shop/tests/queries/test_shop_allow_storefront_traffic.py` | 1 | 1 | 0 | 48s |
| ❌ | `saleor/graphql/tax/tests/queries/test_tax_configurations.py` | 3 | 1 | 0 | 86s |
| ❌ | `saleor/graphql/tax/tests/queries/test_tax_country_configuration.py` | 2 | 1 | 0 | 69s |
| ❌ | `saleor/graphql/tax/tests/queries/test_tax_country_configurations.py` | 2 | 1 | 0 | 69s |
| ❌ | `saleor/graphql/warehouse/tests/benchmark/test_stocks.py` | 0 | 1 | 0 | 9s |
| ❌ | `saleor/graphql/warehouse/tests/mutations/test_warehouse_shipping_zone_unassign.py` | 0 | 1 | 0 | 37s |
| ❌ | `saleor/graphql/warehouse/tests/queries/test_stocks_filtering.py` | 3 | 1 | 0 | 96s |
| ✅ | `saleor/graphql/channel/tests/dataloaders/test_by_transaction.py` | 10 | 0 | 0 | 202s |
| ✅ | `saleor/graphql/channel/tests/mutations/test_base_channel_listing.py` | 9 | 0 | 0 | 183s |
| ✅ | `saleor/graphql/shop/tests/test_shop_utils.py` | 4 | 0 | 0 | 82s |
| ✅ | `saleor/graphql/tax/tests/mutations/test_tax_class_create.py` | 4 | 0 | 0 | 86s |
| ✅ | `saleor/graphql/tax/tests/mutations/test_tax_class_delete.py` | 4 | 0 | 0 | 88s |
| ✅ | `saleor/graphql/warehouse/tests/benchmark/test_stock_bulk_update.py` | 0 | 0 | 1 | 8s |
| ✅ | `saleor/graphql/warehouse/tests/queries/test_stocks.py` | 2 | 0 | 0 | 49s |