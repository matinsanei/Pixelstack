/**
 * @fileoverview Saleor GraphQL Mock Data
 * @module test/mocks/saleor
 * 
 * Deep mocks for Saleor GraphQL schemas
 * Covers Products, Collections, Checkout, Orders
 */

/**
 * Mock Saleor Product
 */
export const mockSaleorProduct = {
  __typename: 'Product',
  id: 'UHJvZHVjdDox',
  name: 'Test Product',
  slug: 'test-product',
  description: JSON.stringify({
    blocks: [
      {
        type: 'paragraph',
        data: {
          text: 'This is a test product description',
        },
      },
    ],
  }),
  category: {
    __typename: 'Category',
    id: 'Q2F0ZWdvcnk6MQ==',
    name: 'Electronics',
    slug: 'electronics',
  },
  pricing: {
    __typename: 'ProductPricingInfo',
    onSale: false,
    discount: null,
    priceRange: {
      __typename: 'TaxedMoneyRange',
      start: {
        __typename: 'TaxedMoney',
        gross: {
          __typename: 'Money',
          amount: 99.99,
          currency: 'USD',
        },
        net: {
          __typename: 'Money',
          amount: 90.9,
          currency: 'USD',
        },
      },
      stop: {
        __typename: 'TaxedMoney',
        gross: {
          __typename: 'Money',
          amount: 199.99,
          currency: 'USD',
        },
        net: {
          __typename: 'Money',
          amount: 181.81,
          currency: 'USD',
        },
      },
    },
  },
  thumbnail: {
    __typename: 'Image',
    url: 'https://example.com/media/products/product-1.jpg',
    alt: 'Test Product Image',
  },
  images: [
    {
      __typename: 'ProductImage',
      id: 'UHJvZHVjdEltYWdlOjE=',
      url: 'https://example.com/media/products/product-1-full.jpg',
      alt: 'Product Image 1',
    },
    {
      __typename: 'ProductImage',
      id: 'UHJvZHVjdEltYWdlOjI=',
      url: 'https://example.com/media/products/product-1-angle.jpg',
      alt: 'Product Image 2',
    },
  ],
  variants: [
    {
      __typename: 'ProductVariant',
      id: 'UHJvZHVjdFZhcmlhbnQ6MQ==',
      name: 'Small / Red',
      sku: 'PROD-001-SM-RED',
      pricing: {
        __typename: 'VariantPricingInfo',
        price: {
          __typename: 'TaxedMoney',
          gross: {
            __typename: 'Money',
            amount: 99.99,
            currency: 'USD',
          },
        },
      },
      quantityAvailable: 15,
      attributes: [
        {
          __typename: 'SelectedAttribute',
          attribute: {
            __typename: 'Attribute',
            id: 'QXR0cmlidXRlOjE=',
            name: 'Size',
            slug: 'size',
          },
          values: [
            {
              __typename: 'AttributeValue',
              id: 'QXR0cmlidXRlVmFsdWU6MQ==',
              name: 'Small',
              slug: 'small',
            },
          ],
        },
      ],
    },
  ],
  isAvailable: true,
  availableForPurchase: '2024-01-01T00:00:00Z',
  metadata: [
    {
      __typename: 'MetadataItem',
      key: 'featured',
      value: 'true',
    },
  ],
};

/**
 * Mock Saleor Collection
 */
export const mockSaleorCollection = {
  __typename: 'Collection',
  id: 'Q29sbGVjdGlvbjox',
  name: 'Summer Collection',
  slug: 'summer-collection',
  description: JSON.stringify({
    blocks: [
      {
        type: 'paragraph',
        data: {
          text: 'Hot summer deals',
        },
      },
    ],
  }),
  backgroundImage: {
    __typename: 'Image',
    url: 'https://example.com/media/collections/summer.jpg',
    alt: 'Summer Collection Banner',
  },
  products: {
    __typename: 'ProductCountableConnection',
    edges: [
      {
        __typename: 'ProductCountableEdge',
        node: mockSaleorProduct,
      },
    ],
    pageInfo: {
      __typename: 'PageInfo',
      hasNextPage: false,
      hasPreviousPage: false,
      startCursor: 'YXJyYXljb25uZWN0aW9uOjA=',
      endCursor: 'YXJyYXljb25uZWN0aW9uOjA=',
    },
  },
};

/**
 * Mock Saleor Checkout
 */
export const mockSaleorCheckout = {
  __typename: 'Checkout',
  id: 'Q2hlY2tvdXQ6MQ==',
  token: 'checkout-token-123',
  email: 'customer@example.com',
  lines: [
    {
      __typename: 'CheckoutLine',
      id: 'Q2hlY2tvdXRMaW5lOjE=',
      quantity: 2,
      variant: mockSaleorProduct.variants[0],
      totalPrice: {
        __typename: 'TaxedMoney',
        gross: {
          __typename: 'Money',
          amount: 199.98,
          currency: 'USD',
        },
      },
    },
  ],
  totalPrice: {
    __typename: 'TaxedMoney',
    gross: {
      __typename: 'Money',
      amount: 199.98,
      currency: 'USD',
    },
    net: {
      __typename: 'Money',
      amount: 181.8,
      currency: 'USD',
    },
    tax: {
      __typename: 'Money',
      amount: 18.18,
      currency: 'USD',
    },
  },
  shippingPrice: {
    __typename: 'TaxedMoney',
    gross: {
      __typename: 'Money',
      amount: 0,
      currency: 'USD',
    },
  },
  availableShippingMethods: [],
  availablePaymentGateways: [
    {
      __typename: 'PaymentGateway',
      id: 'stripe',
      name: 'Stripe',
      config: [],
      currencies: ['USD', 'EUR'],
    },
  ],
};

/**
 * Mock Saleor Order
 */
export const mockSaleorOrder = {
  __typename: 'Order',
  id: 'T3JkZXI6MQ==',
  number: '1001',
  status: 'FULFILLED',
  created: '2024-01-01T00:00:00Z',
  user: {
    __typename: 'User',
    id: 'VXNlcjox',
    email: 'customer@example.com',
    firstName: 'John',
    lastName: 'Doe',
  },
  lines: [
    {
      __typename: 'OrderLine',
      id: 'T3JkZXJMaW5lOjE=',
      productName: 'Test Product',
      variantName: 'Small / Red',
      quantity: 2,
      unitPrice: {
        __typename: 'TaxedMoney',
        gross: {
          __typename: 'Money',
          amount: 99.99,
          currency: 'USD',
        },
      },
      totalPrice: {
        __typename: 'TaxedMoney',
        gross: {
          __typename: 'Money',
          amount: 199.98,
          currency: 'USD',
        },
      },
    },
  ],
  total: {
    __typename: 'TaxedMoney',
    gross: {
      __typename: 'Money',
      amount: 199.98,
      currency: 'USD',
    },
  },
  shippingAddress: {
    __typename: 'Address',
    firstName: 'John',
    lastName: 'Doe',
    streetAddress1: '123 Main St',
    city: 'New York',
    postalCode: '10001',
    country: {
      __typename: 'CountryDisplay',
      code: 'US',
      country: 'United States',
    },
  },
};

/**
 * Mock Saleor GraphQL Query Response
 */
export const mockSaleorQueryResponse = {
  data: {
    products: {
      __typename: 'ProductCountableConnection',
      edges: [
        {
          __typename: 'ProductCountableEdge',
          node: mockSaleorProduct,
        },
      ],
      pageInfo: {
        __typename: 'PageInfo',
        hasNextPage: true,
        hasPreviousPage: false,
        startCursor: 'YXJyYXljb25uZWN0aW9uOjA=',
        endCursor: 'YXJyYXljb25uZWN0aW9uOjk=',
      },
      totalCount: 42,
    },
  },
};

/**
 * Mock Saleor GraphQL Error Response
 */
export const mockSaleorErrorResponse = {
  errors: [
    {
      message: 'Product not found',
      locations: [{ line: 2, column: 3 }],
      path: ['product'],
      extensions: {
        code: 'NOT_FOUND',
      },
    },
  ],
};
