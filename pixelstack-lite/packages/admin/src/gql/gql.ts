/* eslint-disable */
import * as types from './graphql';
import { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  mutation ProductMediaCreate($product: ID!, $image: Upload!, $alt: String) {\n    productMediaCreate(input: { product: $product, image: $image, alt: $alt }) {\n      product {\n        id\n        media {\n          id\n          url\n          alt\n        }\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": typeof types.ProductMediaCreateDocument,
    "\n  mutation CategoryCreate($input: CategoryInput!) {\n    categoryCreate(input: $input) {\n      category {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": typeof types.CategoryCreateDocument,
    "\n  mutation CollectionCreate($input: CollectionCreateInput!) {\n    collectionCreate(input: $input) {\n      collection {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": typeof types.CollectionCreateDocument,
    "\n  query Channels {\n    channels {\n      id\n      name\n      currencyCode\n    }\n  }\n": typeof types.ChannelsDocument,
    "\n  query Warehouses {\n    warehouses(first: 10) {\n      edges {\n        node {\n          id\n          name\n        }\n      }\n    }\n  }\n": typeof types.WarehousesDocument,
    "\n  query Categories {\n    categories(first: 100) {\n      edges {\n        node {\n          id\n          name\n        }\n      }\n    }\n  }\n": typeof types.CategoriesDocument,
    "\n  query Collections {\n    collections(first: 100) {\n      edges {\n        node {\n          id\n          name\n        }\n      }\n    }\n  }\n": typeof types.CollectionsDocument,
    "\n  query ProductAttributes {\n    attributes(first: 100) {\n      edges {\n        node {\n          id\n          name\n          choices(first: 100) {\n            edges {\n              node {\n                id\n                name\n              }\n            }\n          }\n        }\n      }\n    }\n  }\n": typeof types.ProductAttributesDocument,
    "\n  query GetProductDetails($id: ID!) {\n    product(id: $id) {\n      id\n      name\n      description\n      category { # Corrected: categories -> category\n        id\n        name\n      }\n      collections {\n        id\n        name\n      }\n      media { # Corrected: isPrimary field removed\n        url\n        alt\n      }\n      pricing { # Corrected: price is now under pricing\n        priceRange {\n          start {\n            gross { amount currency }\n          }\n        }\n      }\n      variants {\n        id\n        name\n        sku\n        pricing { # Corrected: price is under pricing for variants too\n          price {\n            gross { amount currency }\n          }\n        }\n        stocks { # Corrected: stock -> stocks\n          quantity\n          warehouse { name }\n        }\n      }\n      weight { # Corrected: subfields added\n        value\n        unit\n      }\n      seoTitle     # Corrected: seo fields are top-level\n      seoDescription\n      updatedAt\n    }\n  }\n": typeof types.GetProductDetailsDocument,
    "\n  mutation ProductCreate($input: ProductCreateInput!) {\n    productCreate(input: $input) {\n      product {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": typeof types.ProductCreateDocument,
    "\n  mutation ProductUpdate($id: ID!, $input: ProductInput!) {\n    productUpdate(id: $id, input: $input) {\n      product {\n        id\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": typeof types.ProductUpdateDocument,
    "\n  mutation ProductVariantCreate($input: ProductVariantCreateInput!) {\n    productVariantCreate(input: $input) {\n      productVariant {\n        id\n        name\n        sku\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": typeof types.ProductVariantCreateDocument,
    "\n  mutation ProductChannelListingUpdate($id: ID!, $input: ProductChannelListingUpdateInput!) {\n    productChannelListingUpdate(id: $id, input: $input) {\n      product {\n        id\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": typeof types.ProductChannelListingUpdateDocument,
    "\n  mutation ProductVariantChannelListingUpdate($input: [ProductVariantChannelListingAddInput!]!) {\n    productVariantChannelListingUpdate(input: $input) {\n      variant {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": typeof types.ProductVariantChannelListingUpdateDocument,
};
const documents: Documents = {
    "\n  mutation ProductMediaCreate($product: ID!, $image: Upload!, $alt: String) {\n    productMediaCreate(input: { product: $product, image: $image, alt: $alt }) {\n      product {\n        id\n        media {\n          id\n          url\n          alt\n        }\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": types.ProductMediaCreateDocument,
    "\n  mutation CategoryCreate($input: CategoryInput!) {\n    categoryCreate(input: $input) {\n      category {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": types.CategoryCreateDocument,
    "\n  mutation CollectionCreate($input: CollectionCreateInput!) {\n    collectionCreate(input: $input) {\n      collection {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": types.CollectionCreateDocument,
    "\n  query Channels {\n    channels {\n      id\n      name\n      currencyCode\n    }\n  }\n": types.ChannelsDocument,
    "\n  query Warehouses {\n    warehouses(first: 10) {\n      edges {\n        node {\n          id\n          name\n        }\n      }\n    }\n  }\n": types.WarehousesDocument,
    "\n  query Categories {\n    categories(first: 100) {\n      edges {\n        node {\n          id\n          name\n        }\n      }\n    }\n  }\n": types.CategoriesDocument,
    "\n  query Collections {\n    collections(first: 100) {\n      edges {\n        node {\n          id\n          name\n        }\n      }\n    }\n  }\n": types.CollectionsDocument,
    "\n  query ProductAttributes {\n    attributes(first: 100) {\n      edges {\n        node {\n          id\n          name\n          choices(first: 100) {\n            edges {\n              node {\n                id\n                name\n              }\n            }\n          }\n        }\n      }\n    }\n  }\n": types.ProductAttributesDocument,
    "\n  query GetProductDetails($id: ID!) {\n    product(id: $id) {\n      id\n      name\n      description\n      category { # Corrected: categories -> category\n        id\n        name\n      }\n      collections {\n        id\n        name\n      }\n      media { # Corrected: isPrimary field removed\n        url\n        alt\n      }\n      pricing { # Corrected: price is now under pricing\n        priceRange {\n          start {\n            gross { amount currency }\n          }\n        }\n      }\n      variants {\n        id\n        name\n        sku\n        pricing { # Corrected: price is under pricing for variants too\n          price {\n            gross { amount currency }\n          }\n        }\n        stocks { # Corrected: stock -> stocks\n          quantity\n          warehouse { name }\n        }\n      }\n      weight { # Corrected: subfields added\n        value\n        unit\n      }\n      seoTitle     # Corrected: seo fields are top-level\n      seoDescription\n      updatedAt\n    }\n  }\n": types.GetProductDetailsDocument,
    "\n  mutation ProductCreate($input: ProductCreateInput!) {\n    productCreate(input: $input) {\n      product {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": types.ProductCreateDocument,
    "\n  mutation ProductUpdate($id: ID!, $input: ProductInput!) {\n    productUpdate(id: $id, input: $input) {\n      product {\n        id\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": types.ProductUpdateDocument,
    "\n  mutation ProductVariantCreate($input: ProductVariantCreateInput!) {\n    productVariantCreate(input: $input) {\n      productVariant {\n        id\n        name\n        sku\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": types.ProductVariantCreateDocument,
    "\n  mutation ProductChannelListingUpdate($id: ID!, $input: ProductChannelListingUpdateInput!) {\n    productChannelListingUpdate(id: $id, input: $input) {\n      product {\n        id\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": types.ProductChannelListingUpdateDocument,
    "\n  mutation ProductVariantChannelListingUpdate($input: [ProductVariantChannelListingAddInput!]!) {\n    productVariantChannelListingUpdate(input: $input) {\n      variant {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n": types.ProductVariantChannelListingUpdateDocument,
};

/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = gql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function gql(source: string): unknown;

/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  mutation ProductMediaCreate($product: ID!, $image: Upload!, $alt: String) {\n    productMediaCreate(input: { product: $product, image: $image, alt: $alt }) {\n      product {\n        id\n        media {\n          id\n          url\n          alt\n        }\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ProductMediaCreate($product: ID!, $image: Upload!, $alt: String) {\n    productMediaCreate(input: { product: $product, image: $image, alt: $alt }) {\n      product {\n        id\n        media {\n          id\n          url\n          alt\n        }\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"];
/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  mutation CategoryCreate($input: CategoryInput!) {\n    categoryCreate(input: $input) {\n      category {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CategoryCreate($input: CategoryInput!) {\n    categoryCreate(input: $input) {\n      category {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"];
/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  mutation CollectionCreate($input: CollectionCreateInput!) {\n    collectionCreate(input: $input) {\n      collection {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CollectionCreate($input: CollectionCreateInput!) {\n    collectionCreate(input: $input) {\n      collection {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"];
/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  query Channels {\n    channels {\n      id\n      name\n      currencyCode\n    }\n  }\n"): (typeof documents)["\n  query Channels {\n    channels {\n      id\n      name\n      currencyCode\n    }\n  }\n"];
/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  query Warehouses {\n    warehouses(first: 10) {\n      edges {\n        node {\n          id\n          name\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query Warehouses {\n    warehouses(first: 10) {\n      edges {\n        node {\n          id\n          name\n        }\n      }\n    }\n  }\n"];
/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  query Categories {\n    categories(first: 100) {\n      edges {\n        node {\n          id\n          name\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query Categories {\n    categories(first: 100) {\n      edges {\n        node {\n          id\n          name\n        }\n      }\n    }\n  }\n"];
/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  query Collections {\n    collections(first: 100) {\n      edges {\n        node {\n          id\n          name\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query Collections {\n    collections(first: 100) {\n      edges {\n        node {\n          id\n          name\n        }\n      }\n    }\n  }\n"];
/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  query ProductAttributes {\n    attributes(first: 100) {\n      edges {\n        node {\n          id\n          name\n          choices(first: 100) {\n            edges {\n              node {\n                id\n                name\n              }\n            }\n          }\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query ProductAttributes {\n    attributes(first: 100) {\n      edges {\n        node {\n          id\n          name\n          choices(first: 100) {\n            edges {\n              node {\n                id\n                name\n              }\n            }\n          }\n        }\n      }\n    }\n  }\n"];
/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  query GetProductDetails($id: ID!) {\n    product(id: $id) {\n      id\n      name\n      description\n      category { # Corrected: categories -> category\n        id\n        name\n      }\n      collections {\n        id\n        name\n      }\n      media { # Corrected: isPrimary field removed\n        url\n        alt\n      }\n      pricing { # Corrected: price is now under pricing\n        priceRange {\n          start {\n            gross { amount currency }\n          }\n        }\n      }\n      variants {\n        id\n        name\n        sku\n        pricing { # Corrected: price is under pricing for variants too\n          price {\n            gross { amount currency }\n          }\n        }\n        stocks { # Corrected: stock -> stocks\n          quantity\n          warehouse { name }\n        }\n      }\n      weight { # Corrected: subfields added\n        value\n        unit\n      }\n      seoTitle     # Corrected: seo fields are top-level\n      seoDescription\n      updatedAt\n    }\n  }\n"): (typeof documents)["\n  query GetProductDetails($id: ID!) {\n    product(id: $id) {\n      id\n      name\n      description\n      category { # Corrected: categories -> category\n        id\n        name\n      }\n      collections {\n        id\n        name\n      }\n      media { # Corrected: isPrimary field removed\n        url\n        alt\n      }\n      pricing { # Corrected: price is now under pricing\n        priceRange {\n          start {\n            gross { amount currency }\n          }\n        }\n      }\n      variants {\n        id\n        name\n        sku\n        pricing { # Corrected: price is under pricing for variants too\n          price {\n            gross { amount currency }\n          }\n        }\n        stocks { # Corrected: stock -> stocks\n          quantity\n          warehouse { name }\n        }\n      }\n      weight { # Corrected: subfields added\n        value\n        unit\n      }\n      seoTitle     # Corrected: seo fields are top-level\n      seoDescription\n      updatedAt\n    }\n  }\n"];
/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  mutation ProductCreate($input: ProductCreateInput!) {\n    productCreate(input: $input) {\n      product {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ProductCreate($input: ProductCreateInput!) {\n    productCreate(input: $input) {\n      product {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"];
/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  mutation ProductUpdate($id: ID!, $input: ProductInput!) {\n    productUpdate(id: $id, input: $input) {\n      product {\n        id\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ProductUpdate($id: ID!, $input: ProductInput!) {\n    productUpdate(id: $id, input: $input) {\n      product {\n        id\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"];
/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  mutation ProductVariantCreate($input: ProductVariantCreateInput!) {\n    productVariantCreate(input: $input) {\n      productVariant {\n        id\n        name\n        sku\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ProductVariantCreate($input: ProductVariantCreateInput!) {\n    productVariantCreate(input: $input) {\n      productVariant {\n        id\n        name\n        sku\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"];
/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  mutation ProductChannelListingUpdate($id: ID!, $input: ProductChannelListingUpdateInput!) {\n    productChannelListingUpdate(id: $id, input: $input) {\n      product {\n        id\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ProductChannelListingUpdate($id: ID!, $input: ProductChannelListingUpdateInput!) {\n    productChannelListingUpdate(id: $id, input: $input) {\n      product {\n        id\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"];
/**
 * The gql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function gql(source: "\n  mutation ProductVariantChannelListingUpdate($input: [ProductVariantChannelListingAddInput!]!) {\n    productVariantChannelListingUpdate(input: $input) {\n      variant {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ProductVariantChannelListingUpdate($input: [ProductVariantChannelListingAddInput!]!) {\n    productVariantChannelListingUpdate(input: $input) {\n      variant {\n        id\n        name\n      }\n      errors {\n        field\n        message\n      }\n    }\n  }\n"];

export function gql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;