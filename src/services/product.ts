import AppError from '../utils/appError';
import { ProductModel } from '../models/product';
import { Types } from 'mongoose';

export type ProductFilter = {
  size?: string;
  color?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: string;
  search?: string;
  tags?: string;
  page?: number;
  limit?: number;
};

const ALLOWED_PRODUCT_FIELDS = [
  'name',
  'slug',
  'description',
  'basePrice',
  'sku',
  'categories',
  'images',
  'tags',
  'attributes',
  'variants',
  'stock',
  'archived',
];

function pickAllowed(data: any) {
  const out: Record<string, any> = {};
  if (!data || typeof data !== 'object') return out;
  for (const k of ALLOWED_PRODUCT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(data, k)) {
      out[k] = data[k];
    }
  }
  return out;
}

const ProductService = {
  async getProducts(filter: ProductFilter = {}) {
    const {
      search,
      category,
      color,
      size,
      tags,
      minPrice,
      maxPrice,
      page = 1,
      limit = 50,
      sortBy,
    } = filter;

    const andConditions: any[] = [{ archived: { $ne: true } }];

    if (category) {
      const catClause = Types.ObjectId.isValid(category) ? new Types.ObjectId(category) : category;
      andConditions.push({ categories: catClause });
    }

    if (tags) {
      const tagArr = tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      if (tagArr.length > 0) {
        andConditions.push({ tags: { $in: tagArr } });
      }
    }

    if (search) {
      andConditions.push({
        $or: [
          { $text: { $search: search } },
          { name: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
        ],
      });
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      const priceOr: any[] = [];

      const basePriceCond: any = {};
      if (minPrice != null) basePriceCond.$gte = minPrice;
      if (maxPrice != null) basePriceCond.$lte = maxPrice;
      if (Object.keys(basePriceCond).length > 0) {
        priceOr.push({ basePrice: basePriceCond });
      }

      const variantPriceElem: any = {};
      if (minPrice != null)
        variantPriceElem.price = { ...(variantPriceElem.price || {}), $gte: minPrice };
      if (maxPrice != null)
        variantPriceElem.price = { ...(variantPriceElem.price || {}), $lte: maxPrice };
      if (Object.keys(variantPriceElem).length > 0) {
        priceOr.push({ variants: { $elemMatch: variantPriceElem } });
      }

      if (priceOr.length > 0) {
        andConditions.push({ $or: priceOr });
      }
    }

    const variantElemMatch: any = {};
    if (color) variantElemMatch.color = color;
    if (size) variantElemMatch.size = size;
    if (Object.keys(variantElemMatch).length > 0) {
      andConditions.push({ variants: { $elemMatch: variantElemMatch } });
    }

    const finalQuery: any = andConditions.length > 0 ? { $and: andConditions } : {};

    let mongooseQuery = ProductModel.find(finalQuery);

    if (sortBy) {
      const sortParts = String(sortBy)
        .split(':')
        .map((s) => s.trim());
      if (
        sortParts.length === 2 &&
        (sortParts[1].toLowerCase() === 'asc' || sortParts[1].toLowerCase() === 'desc')
      ) {
        const direction = sortParts[1].toLowerCase() === 'asc' ? 1 : -1;
        const field = sortParts[0] === 'price' ? 'basePrice' : sortParts[0];
        mongooseQuery = mongooseQuery.sort({ [field]: direction });
      } else {
        mongooseQuery = mongooseQuery.sort(sortBy as any);
      }
    }

    const skipCount = Math.max(0, (Math.max(1, page) - 1) * Math.max(1, limit));
    mongooseQuery = mongooseQuery.skip(skipCount).limit(Math.max(1, limit));

    return await mongooseQuery.lean().exec();
  },

  async getProductById(id: string) {
    return await ProductModel.findById(id).lean().exec();
  },

  async createProduct(data: any) {
    const allowed = pickAllowed(data);
    if (!allowed.name && !allowed.slug) throw new AppError('Product name or slug is required', 400);
    if (allowed.slug) {
      const existing = await ProductModel.findOne({ slug: allowed.slug }).lean();
      if (existing) throw new AppError('Product slug already exists', 409);
    }
    const created = await ProductModel.create(allowed);
    return created.toObject ? created.toObject() : created;
  },

  async updateProduct(id: string, data: any) {
    const product = await ProductModel.findById(id);
    if (!product) throw new AppError('Product not found.', 404);

    const allowed = pickAllowed(data);

    if (allowed.slug && String(allowed.slug) !== String(product.slug)) {
      const existing = await ProductModel.findOne({ slug: allowed.slug }).lean();
      if (existing) throw new AppError('Product slug already exists', 409);
    }

    Object.assign(product, allowed);
    const saved = await product.save();
    return saved.toObject ? saved.toObject() : saved;
  },

  async deleteProduct(id: string) {
    const product = await ProductModel.findById(id);
    if (!product) throw new AppError('Product not found.', 404);
    await product.deleteOne();
  },

  async setVariantStock(productId: string, variantId: string | undefined, newStock: number) {
    if (!productId) throw new AppError('productId required', 400);
    if (typeof newStock !== 'number' || newStock < 0) {
      throw new AppError('newStock must be a non-negative number', 400);
    }

    const product = await ProductModel.findById(productId);
    if (!product) throw new AppError('Product not found', 404);

    if (!variantId) {
      if (product.variants.length > 0) {
        throw new AppError('variantId required for products with variants', 400);
      }
      (product as any).stock = newStock;
      await product.save();
      return product.toObject ? product.toObject() : product;
    }

    const updated = await ProductModel.findOneAndUpdate(
      { _id: productId, 'variants._id': variantId },
      { $set: { 'variants.$.stock': newStock } },
      { new: true },
    ).exec();
    if (!updated) {
      const p = await ProductModel.findById(productId);
      if (!p) throw new AppError('Product not found', 404);
      const v = p.variants.find((vv) => String(vv._id) === String(variantId));
      if (!v) throw new AppError('Variant not found', 404);
      throw new AppError('Failed to set variant stock', 500);
    }
    return updated.toObject ? updated.toObject() : updated;
  },

  async adjustVariantStock(productId: string, variantId: string | undefined, delta: number) {
    if (!productId) throw new AppError('productId required', 400);
    if (typeof delta !== 'number') throw new AppError('delta must be a number', 400);

    const product = await ProductModel.findById(productId);
    if (!product) throw new AppError('Product not found', 404);

    if (!variantId) {
      if (product.variants.length > 0) {
        throw new AppError('variantId required for products with variants', 400);
      }
      const currentStock = (product as any).stock ?? 0;
      if (currentStock + delta < 0) {
        throw new AppError('Insufficient stock', 400);
      }
      (product as any).stock = currentStock + delta;
      await product.save();
      return product.toObject ? product.toObject() : product;
    }

    const updated = await ProductModel.findOneAndUpdate(
      {
        _id: productId,
        'variants._id': variantId,
        'variants.stock': { $gte: Math.max(0, -delta) },
      },
      { $inc: { 'variants.$.stock': delta } },
      { new: true },
    ).exec();

    if (!updated) {
      const p = await ProductModel.findById(productId);
      if (!p) throw new AppError('Product not found', 404);
      const v = p.variants.find((vv) => String(vv._id) === String(variantId));
      if (!v) throw new AppError('Variant not found', 404);
      if ((v.stock ?? 0) + delta < 0) {
        throw new AppError('Insufficient stock', 400);
      }
      throw new AppError('Failed to update stock', 500);
    }
    return updated.toObject ? updated.toObject() : updated;
  },

  async updateStock(
    productId: string,
    variantId: string | undefined,
    newStock?: number,
    delta?: number,
  ) {
    if (typeof newStock === 'number') {
      return this.setVariantStock(productId, variantId, newStock);
    }
    if (typeof delta === 'number') {
      return this.adjustVariantStock(productId, variantId, delta);
    }
    throw new AppError('Either newStock or delta must be provided', 400);
  },
};

export default ProductService;
