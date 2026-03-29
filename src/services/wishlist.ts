import WishlistModel from '../models/wishlist';
import ProductModel from '../models/product';
import AppError from '../utils/appError';
import { Types } from 'mongoose';

export const WishlistService = {
  async getWishlist(userId: string) {
    const doc = await WishlistModel.findOne({ user: userId })
      .populate({ path: 'items.product', select: 'name slug basePrice images archived' })
      .lean()
      .exec();

    if (!doc) return [];
    return (doc.items ?? []).map((it: any) => ({ product: it.product, addedAt: it.addedAt }));
  },

  async addToWishlist(userId: string, productId: string) {
    if (!Types.ObjectId.isValid(productId)) throw new AppError('Invalid productId', 400);

    const product = await ProductModel.findById(productId).select('_id archived').lean().exec();
    if (!product) throw new AppError('Product not found', 404);
    if ((product as any).archived)
      throw new AppError('Cannot add archived product to wishlist', 400);

    const addedAt = new Date();

    const updated = await WishlistModel.findOneAndUpdate(
      { user: userId, 'items.product': { $ne: new Types.ObjectId(productId) } },
      { $push: { items: { product: new Types.ObjectId(productId), addedAt } } },
      { upsert: true, new: true },
    )
      .populate({ path: 'items.product', select: 'name slug basePrice images archived' })
      .lean()
      .exec();

    const doc =
      updated ??
      (await WishlistModel.findOne({ user: userId })
        .populate({ path: 'items.product', select: 'name slug basePrice images archived' })
        .lean()
        .exec());
    return (doc?.items ?? []).map((it: any) => ({ product: it.product, addedAt: it.addedAt }));
  },

  async removeFromWishlist(userId: string, productId: string) {
    if (!Types.ObjectId.isValid(productId)) throw new AppError('Invalid productId', 400);

    const updated = await WishlistModel.findOneAndUpdate(
      { user: userId },
      { $pull: { items: { product: new Types.ObjectId(productId) } } },
      { new: true },
    )
      .populate({ path: 'items.product', select: 'name slug basePrice images archived' })
      .lean()
      .exec();

    if (!updated) {
      return [];
    }
    return (updated.items ?? []).map((it: any) => ({ product: it.product, addedAt: it.addedAt }));
  },
};
