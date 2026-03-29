import { Request, Response } from 'express';
import ProductService from '../services/product';
import { catchAsync } from '../utils/catchAsync';
import { validateBody, validateQuery } from '../utils/validate';
import { createProductSchema, updateProductSchema } from '../schemas/product';
import AppError from '../utils/appError';
import z from 'zod';
import { cacheOrFetch } from '../utils/cache';
import { invalidate } from '../utils/cache';

const filterSchema = z.object({
  size: z.string().optional(),
  color: z.string().optional(),
  category: z.string().optional(),
  minPrice: z.preprocess((v) => (v === undefined ? v : Number(v)), z.number().optional()),
  maxPrice: z.preprocess((v) => (v === undefined ? v : Number(v)), z.number().optional()),
  sortBy: z.string().optional(),
  page: z.preprocess((v) => (v === undefined ? v : Number(v)), z.number().optional()),
  limit: z.preprocess((v) => (v === undefined ? v : Number(v)), z.number().optional()),
  search: z.string().optional(),
  tags: z.string().optional(),
});

function makeProductCacheKey(filters: Record<string, any>): string {
  const allowed = [
    'size',
    'color',
    'category',
    'minPrice',
    'maxPrice',
    'sortBy',
    'page',
    'limit',
    'search',
    'tags',
  ];
  const obj: Record<string, string> = {};

  for (const k of allowed) {
    const v = filters[k];
    if (v === undefined || v === null) continue;
    if (typeof v === 'string' && v.trim() === '') continue;
    obj[k] = String(v);
  }

  const keys = Object.keys(obj).sort();
  if (keys.length === 0) return 'products_all';
  const parts = keys.map((k) => `${k}=${encodeURIComponent(obj[k])}`);
  return `products_${parts.join('&')}`;
}

export const getProducts = [
  validateQuery(filterSchema),
  catchAsync(async (req: Request, res: Response) => {
    const raw: any = req.query || {};

    const page = raw.page ? Number(raw.page) : undefined;
    const limit = raw.limit ? Number(raw.limit) : undefined;

    const filters = {
      size: raw.size,
      color: raw.color,
      category: raw.category,
      minPrice: raw.minPrice !== undefined ? Number(raw.minPrice) : undefined,
      maxPrice: raw.maxPrice !== undefined ? Number(raw.maxPrice) : undefined,
      sortBy: raw.sortBy,
      page,
      limit,
      search: raw.search,
      tags: raw.tags,
    };

    const cacheKey = makeProductCacheKey(filters);

    const products = await cacheOrFetch(
      cacheKey,
      () =>
        ProductService.getProducts({
          size: filters.size,
          color: filters.color,
          category: filters.category,
          minPrice: filters.minPrice,
          maxPrice: filters.maxPrice,
          sortBy: filters.sortBy,
          page: filters.page,
          limit: filters.limit,
          search: filters.search,
          tags: filters.tags,
        }),
      3600,
    );

    res.json({ status: 'success', data: { products } });
  }),
];

export const getProductById = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id;
  const cacheKey = `product_${id}`;
  const product = await cacheOrFetch(cacheKey, () => ProductService.getProductById(id), 3600);
  if (!product) {
    throw new AppError('Product not found.', 404);
  }
  res.json({ status: 'success', data: { product } });
});

export const addProduct = [
  validateBody(createProductSchema),
  catchAsync(async (req: Request, res: Response) => {
    const payload = req.body;
    const product = await ProductService.createProduct(payload);
    await invalidate('products_all');
    res.status(201).json({ status: 'success', data: { product } });
  }),
];

export const updateProduct = [
  validateBody(updateProductSchema),
  catchAsync(async (req: Request, res: Response) => {
    const { productId } = req.params;
    const updates = req.body;
    const updated = await ProductService.updateProduct(productId, updates);
    if (!updated) throw new AppError('Product not found.', 404);
    await invalidate(`product_${productId}`);
    await invalidate('products_all');
    res.json({ status: 'success', data: { product: updated } });
  }),
];

export const deleteProduct = catchAsync(async (req: Request, res: Response) => {
  const { productId } = req.params;
  await ProductService.deleteProduct(productId);
  await invalidate(`product_${productId}`);
  await invalidate('products_all');
  res.status(204).send();
});

export const editStock = catchAsync(async (req: Request, res: Response) => {
  const { productId, variantId } = req.params;
  const { newStock, delta } = req.body;
  if (newStock === undefined && delta === undefined) {
    throw new AppError('Provide newStock or delta to update stock.', 400);
  }
  const result = await ProductService.updateStock(productId, variantId, newStock, delta);
  await invalidate(`product_${productId}`);
  await invalidate('products_all');
  res.json({ status: 'success', data: { product: result } });
});
