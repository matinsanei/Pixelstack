import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { executeGraphQL } from '../../services/saleor.client.js';
import { BadRequestError, NotFoundError } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';

// REST surface used by the admin panel (admin-vip `productApi`). The data lives
// in Saleor, so every handler validates the body and translates it into one
// GraphQL mutation/query. Mounted under /api/admin (platform-admin gated).

const router = Router();

const MoneyInput = z.object({
  price: z.number().finite().nonnegative(),
  comparePrice: z.number().finite().nonnegative().optional(),
  currency: z.string().min(1).max(8).default('IRT'),
});

const ImageItemInput = z.union([
  z.string().min(1),
  z.object({ url: z.string().min(1) }).passthrough(),
]);

const ProductInput = z.object({
  name: z.string().trim().min(1).max(250),
  slug: z.string().trim().min(1).max(250).optional(),
  description: z.string().max(100_000).optional(),
  productTypeId: z.string().trim().optional(),
  categoryId: z.string().trim().optional(),
  collectionIds: z.array(z.string().trim()).max(100).optional(),
  images: z.array(ImageItemInput).max(50).optional(),
  seoTitle: z.string().max(70).optional(),
  seoDescription: z.string().max(300).optional(),
  isPublished: z.boolean().optional(),
  weight: z.number().finite().nonnegative().optional(),
  price: z.union([z.number().finite().nonnegative(), MoneyInput]).optional(),
});

const ProductUpdateInput = ProductInput.partial().extend({
  id: z.string().trim().optional(),
});

function assertNoGraphQLErrors(result: any, operation: string) {
  if (Array.isArray(result?.errors) && result.errors.length > 0) {
    throw new BadRequestError(
      `Saleor ${operation} GraphQL error: ${result.errors.map((e: any) => e.message).filter(Boolean).join('; ') || 'Unknown error'}`,
    );
  }
}

/** First product type of the channel — Saleor requires one for productCreate. */
async function resolveProductTypeId(): Promise<string | null> {
  const res: any = await executeGraphQL(
    `query DefaultProductType { productTypes(first: 1) { edges { node { id } } } }`,
    {},
  );
  assertNoGraphQLErrors(res, 'DefaultProductType');
  return res?.data?.productTypes?.edges?.[0]?.node?.id ?? null;
}

/** First channel id — used for productChannelListingUpdate when isPublished is set. */
async function resolveDefaultChannelId(): Promise<string | null> {
  const res: any = await executeGraphQL(
    `query DefaultChannel { channels { id } }`,
    {},
  );
  assertNoGraphQLErrors(res, 'DefaultChannel');
  return res?.data?.channels?.[0]?.id ?? null;
}

async function updateProductPublishStatus(productId: string, isPublished: boolean) {
  const channelId = await resolveDefaultChannelId();
  if (!channelId) {
    throw new BadRequestError('No channel exists in this Saleor instance to update publish status.');
  }
  const listingRes: any = await executeGraphQL(
    `mutation ProductChannelListingUpdate($id: ID!, $input: ProductChannelListingUpdateInput!) {
       productChannelListingUpdate(id: $id, input: $input) {
         product { id }
         errors { field message code }
       }
     }`,
    {
      id: productId,
      input: {
        updateChannels: [{ channelId, isPublished }],
      },
    },
  );
  assertNoGraphQLErrors(listingRes, 'productChannelListingUpdate');
  const listingPayload = listingRes?.data?.productChannelListingUpdate;
  if (!listingPayload) {
    throw new BadRequestError('Saleor rejected the product channel listing update request.');
  }
  if (listingPayload.errors?.length) {
    throw new BadRequestError(
      `Saleor productChannelListingUpdate failed: ${listingPayload.errors.map((e: any) => `${e.field ?? ''} ${e.message}`.trim()).join('; ')}`,
    );
  }
}

function rejectUnsupportedFields(data: { images?: unknown[]; price?: unknown }) {
  if (Array.isArray(data.images) && data.images.length > 0) {
    throw new BadRequestError('Product images must be uploaded via the media endpoint rather than the JSON product route.');
  }
  const numericPrice = typeof data.price === 'number' ? data.price : (data.price as { price?: number } | undefined)?.price;
  if (numericPrice !== undefined && numericPrice > 0) {
    throw new BadRequestError('Product pricing must be updated via the variant channel-listing endpoint.');
  }
}

function mapInput(input: Omit<z.infer<typeof ProductInput>, 'name'> & { name?: string }) {
  return {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.slug !== undefined ? { slug: input.slug } : {}),
    ...(input.description !== undefined
      ? {
          description: JSON.stringify({
            type: 'doc',
            content: [{ type: 'paragraph', content: [{ type: 'text', text: input.description }] }],
          }),
        }
      : {}),
    ...(input.categoryId !== undefined ? { category: input.categoryId } : {}),
    ...(input.collectionIds !== undefined ? { collections: input.collectionIds } : {}),
    ...(input.seoTitle !== undefined || input.seoDescription !== undefined
      ? {
          seo: {
            ...(input.seoTitle !== undefined ? { title: input.seoTitle } : {}),
            ...(input.seoDescription !== undefined ? { description: input.seoDescription } : {}),
          },
        }
      : {}),
    ...(input.weight !== undefined ? { weight: input.weight } : {}),
  };
}

function mapProductNode(node: any) {
  if (!node) return node;
  const { channelListings, ...rest } = node;
  return {
    ...rest,
    isPublished: channelListings?.[0]?.isPublished ?? false,
  };
}

// POST /api/admin/products — create a product in Saleor.
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = ProductInput.safeParse(req.body);
    if (!parsed.success) {
      return next(new BadRequestError(`Invalid product payload: ${parsed.error.issues.map((i) => i.path.join('.') || 'body').join(', ')}`));
    }
    rejectUnsupportedFields(parsed.data);

    const productTypeId = parsed.data.productTypeId ?? (await resolveProductTypeId());
    if (!productTypeId) {
      return next(new BadRequestError('No product type exists in this Saleor instance; create one first.'));
    }

    const result: any = await executeGraphQL(
      `mutation ProductCreate($input: ProductCreateInput!) {
         productCreate(input: $input) {
           product { id name slug }
           errors { field message code }
         }
       }`,
      { input: { ...mapInput(parsed.data), productType: productTypeId } },
    );
    assertNoGraphQLErrors(result, 'productCreate');

    const payload = result?.data?.productCreate;
    if (!payload) {
      return next(new BadRequestError('Saleor rejected the product creation request.'));
    }
    if (payload.errors?.length) {
      return next(
        new BadRequestError(
          `Saleor productCreate failed: ${payload.errors.map((e: any) => `${e.field ?? ''} ${e.message}`.trim()).join('; ')}`,
        ),
      );
    }

    if (parsed.data.isPublished !== undefined && payload.product?.id) {
      await updateProductPublishStatus(payload.product.id, parsed.data.isPublished);
    }

    logger.info(`[Admin Products] created product ${payload.product?.id ?? '?'} (${parsed.data.name})`);
    return res.status(201).json({
      success: true,
      data: {
        ...payload.product,
        ...(parsed.data.isPublished !== undefined ? { isPublished: parsed.data.isPublished } : {}),
      },
    });
  } catch (error) {
    return next(error);
  }
});

// PUT /api/admin/products/:id — update an existing product.
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) return next(new BadRequestError('Product id is required'));

    const parsed = ProductUpdateInput.safeParse(req.body);
    if (!parsed.success) {
      return next(new BadRequestError(`Invalid product payload: ${parsed.error.issues.map((i) => i.path.join('.') || 'body').join(', ')}`));
    }
    rejectUnsupportedFields(parsed.data);

    const { isPublished, ...rest } = parsed.data;

    const result: any = await executeGraphQL(
      `mutation ProductUpdate($id: ID!, $input: ProductInput!) {
         productUpdate(id: $id, input: $input) {
           product { id name slug }
           errors { field message code }
         }
       }`,
      { id, input: mapInput(rest) },
    );
    assertNoGraphQLErrors(result, 'productUpdate');

    const payload = result?.data?.productUpdate;
    if (!payload) return next(new BadRequestError('Saleor rejected the product update request.'));
    if (payload.errors?.length) {
      return next(
        new BadRequestError(
          `Saleor productUpdate failed: ${payload.errors.map((e: any) => `${e.field ?? ''} ${e.message}`.trim()).join('; ')}`,
        ),
      );
    }

    if (isPublished !== undefined && payload.product?.id) {
      await updateProductPublishStatus(payload.product.id, isPublished);
    }

    return res.json({
      success: true,
      data: {
        ...payload.product,
        ...(isPublished !== undefined ? { isPublished } : {}),
      },
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/admin/products/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) return next(new BadRequestError('Product id is required'));

    const result: any = await executeGraphQL(
      `query Product($id: ID!) {
         product(id: $id) {
           id
           name
           slug
           description
           seoTitle
           seoDescription
           channelListings { isPublished channel { id slug } }
         }
       }`,
      { id },
    );
    assertNoGraphQLErrors(result, 'product');
    const product = result?.data?.product;
    if (!product) return next(new NotFoundError(`Product ${id} not found`));
    return res.json({ success: true, data: mapProductNode(product) });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/admin/products/:id
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (!id) return next(new BadRequestError('Product id is required'));

    const result: any = await executeGraphQL(
      `mutation ProductDelete($id: ID!) {
         productDelete(id: $id) { product { id } errors { field message code } }
       }`,
      { id },
    );
    assertNoGraphQLErrors(result, 'productDelete');
    const payload = result?.data?.productDelete;
    if (!payload) {
      return next(new BadRequestError('Saleor rejected the product delete request.'));
    }
    if (payload.errors?.length) {
      return next(
        new BadRequestError(
          `Saleor productDelete failed: ${payload.errors.map((e: any) => `${e.field ?? ''} ${e.message}`.trim()).join('; ')}`,
        ),
      );
    }
    return res.json({ success: true, data: payload.product ?? null });
  } catch (error) {
    return next(error);
  }
});

// GET /api/admin/products — list (paginated by Saleor cursor).
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const first = Math.min(Math.max(Number(req.query.first) || 50, 1), 100);
    const after = typeof req.query.after === 'string' ? req.query.after : null;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;

    const result: any = await executeGraphQL(
      `query Products($first: Int!, $after: String, $search: String) {
         products(first: $first, after: $after, filter: { search: $search }) {
           edges { node { id name slug channelListings { isPublished channel { id slug } } } cursor }
           pageInfo { hasNextPage endCursor }
         }
       }`,
      { first, after, search },
    );
    assertNoGraphQLErrors(result, 'products');
    const data = result?.data?.products;
    return res.json({
      success: true,
      data: data?.edges?.map((e: any) => mapProductNode(e.node)) ?? [],
      pageInfo: data?.pageInfo ?? null,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
