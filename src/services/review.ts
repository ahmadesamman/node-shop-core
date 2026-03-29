import { ReviewModel } from '../models/review';
import AppError from '../utils/appError';
import { Types } from 'mongoose';

export const ReviewService = {
  async createReview(userId: string, productId: string, rating: number, comment: string) {
    const doc = await ReviewModel.create({
      user: new Types.ObjectId(userId),
      product: new Types.ObjectId(productId),
      rating,
      comment,
    });
    return doc.toObject ? doc.toObject() : doc;
  },

  async getReviews(filter: any = {}, opts?: { page?: number; limit?: number }) {
    const page = Math.max(1, opts?.page ?? 1);
    const limit = Math.max(1, Math.min(opts?.limit ?? 100, 1000));
    const skip = (page - 1) * limit;

    const query = ReviewModel.find(filter)
      .populate('user', 'username')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    const [reviews, total] = await Promise.all([
      query.lean().exec(),
      ReviewModel.countDocuments(filter),
    ]);
    return { reviews, total };
  },

  async getReviewById(id: string) {
    return await ReviewModel.findById(id).populate('user', 'username').lean().exec();
  },

  async getReviewByIdRaw(id: string) {
    return await ReviewModel.findById(id).exec();
  },

  async getReviewByUserAndProduct(userId: string, productId: string) {
    return await ReviewModel.findOne({ user: userId, product: productId }).lean().exec();
  },

  async updateReviewById(id: string, updates: any) {
    const allowed: any = {};
    if (updates.rating !== undefined) allowed.rating = updates.rating;
    if (updates.comment !== undefined) allowed.comment = updates.comment;

    const updated = await ReviewModel.findByIdAndUpdate(id, { $set: allowed }, { new: true })
      .populate('user', 'username')
      .lean()
      .exec();
    if (!updated) throw new AppError('Review not found', 404);
    return updated;
  },

  async deleteReviewById(id: string) {
    const res = await ReviewModel.deleteOne({ _id: id }).exec();
    if (res.deletedCount !== 1) throw new AppError('Review not found', 404);
    return;
  },
};
