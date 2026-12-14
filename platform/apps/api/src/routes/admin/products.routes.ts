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

const ProductInput = z.object({
  name: z.string().trim().min(1).max(250),
  slug: z.string().trim().min(1).max(250).optional(),
  description: z.string().max(100_000).optional(),
  productTypeId: z.string().trim().optional(),
  categoryId: z.string().trim().optional(),
  collectionIds: z.array(z.string().trim()).max(100).optional(),
  images: z.array(z.string().url()).max(50).optional(),
  seoTitle: z.string().max(70).optional(),
  seoDescription: z.string().max(300).optional(),
  isPublished: z.boolean().optional(),
  weight: z.number().finite().nonnegative().optional(),
  price: MoneyInput.optional(),
});

const ProductUpdateInput = ProductInput.partial().extend({
  id: z.string().trim().optional(),
});

/** First product type of the channel — Saleor requires one for productCreate. */
async function resolveProductTypeId(): Promise<string | null> {
  const res: any = await executeGraphQL(
    `query DefaultProductType { productTypes(first: 1) { edges { node { id } } } }`,
    {},
  );
  return res?.data?.productTypes?.edges?.[0]?.node?.id ?? null;
}

function mapInput(input: Omit<z.infer<typeof ProductInput>, 'name'> & { name?: string }) {
  return {
    ...(input.name ? { name: input.name } : {}),
    ...(input.slug ? { slug: input.slug } : {}),
    ...(input.description !== undefined
      ? {
          description: JSON.stringify({
            type: 'doc',
            content: [{ type: 'paragraph', content: [{ type: 'text', text: input.description }] }],
          }),
        }
      : {}),
    ...(input.categoryId ? { category: input.categoryId } : {}),
    ...(input.collectionIds?.length ? { collections: input.collectionIds } : {}),
    ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {}),
    ...(input.seoTitle || input.seoDescription
      ? {
          seo: {
            ...(input.seoTitle ? { title: input.seoTitle } : {}),
            ...(input.seoDescription ? { description: input.seoDescription } : {}),
          },
        }
      : {}),
    ...(input.weight !== undefined ? { weight: input.weight } : {}),
  };
}

// POST /api/admin/products — create a product in Saleor.
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = ProductInput.safeParse(req.body);
    if (!parsed.success) {
      return next(new BadRequestError(`Invalid product payload: ${parsed.error.issues.map((i) => i.path.join('.') || 'body').join(', ')}`));
    }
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

    logger.info(`[Admin Products] created product ${payload.product?.id ?? '?'} (${parsed.data.name})`);
    return res.status(201).json({ success: true, data: payload.product });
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
    const { price, ...rest } = parsed.data;
    void price; // prices need variant listings; handled by the variant endpoints

    const result: any = await executeGraphQL(
      `mutation ProductUpdate($id: ID!, $input: ProductInput!) {
         productUpdate(id: $id, input: $input) {
           product { id name slug }
           errors { field message code }
         }
       }`,
      { id, input: mapInput(rest) },
    );

    const payload = result?.data?.productUpdate;
    if (!payload) return next(new BadRequestError('Saleor rejected the product update request.'));
    if (payload.errors?.length) {
      return next(
        new BadRequestError(
          `Saleor productUpdate failed: ${payload.errors.map((e: any) => `${e.field ?? ''} ${e.message}`.trim()).join('; ')}`,
        ),
      );
    }
    return res.json({ success: true, data: payload.product });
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
      `query Product($id: ID!) { product(id: $id) { id name slug isPublished } }`,
      { id },
    );
    const product = result?.data?.product;
    if (!product) return next(new NotFoundError(`Product ${id} not found`));
    return res.json({ success: true, data: product });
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
    const payload = result?.data?.productDelete;
    if (payload?.errors?.length) {
      return next(
        new BadRequestError(
          `Saleor productDelete failed: ${payload.errors.map((e: any) => `${e.field ?? ''} ${e.message}`.trim()).join('; ')}`,
        ),
      );
    }
    return res.json({ success: true, data: payload?.product ?? null });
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
           edges { node { id name slug isPublished } cursor }
           pageInfo { hasNextPage endCursor }
         }
       }`,
      { first, after, search },
    );
    const data = result?.data?.products;
    return res.json({ success: true, data: data?.edges?.map((e: any) => e.node) ?? [], pageInfo: data?.pageInfo ?? null });
  } catch (error) {
    return next(error);
  }
});

export default router;
