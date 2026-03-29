import { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync';
import AppError from '../utils/appError';
import { ReviewService } from '../services/review';
import { validateBody } from '../utils/validate';
import { createReviewSchema, updateReviewSchema } from '../schemas/review';
import ProductModel from '../models/product';

type RequestWithUser = Request & {
  user?: { id?: string; role?: string; username?: string; email?: string };
};

export const createReview = [
  validateBody(createReviewSchema),
  catchAsync(async (req: RequestWithUser, res: Response) => {
    const userId = req.user?.id;
    if (!userId) throw new AppError('You must be logged in to create a review.', 401);

    const { productId, rating, comment } = req.body;

    const product = await ProductModel.findById(productId).lean();
    if (!product) throw new AppError('Product not found.', 404);

    const existing = await ReviewService.getReviewByUserAndProduct(userId, productId);
    if (existing) throw new AppError('You have already reviewed this product.', 409);

    const review = await ReviewService.createReview(userId, productId, rating, comment);
    res.status(201).json({ status: 'success', data: { review } });
  }),
];

export const getReviews = catchAsync(async (req: Request, res: Response) => {
  const filter: any = {};
  if (req.query.productId) filter.product = String(req.query.productId);

  const page = req.query.page ? Number(req.query.page) : 1;
  const limit = req.query.limit ? Number(req.query.limit) : 50;
  if (Number.isNaN(page) || page < 1) throw new AppError('Invalid page query param', 400);
  if (Number.isNaN(limit) || limit < 1) throw new AppError('Invalid limit query param', 400);

  const { reviews, total } = await ReviewService.getReviews(filter, { page, limit });
  res.json({ status: 'success', data: { reviews }, meta: { total, page, limit } });
});

export const getReview = catchAsync(async (req: Request, res: Response) => {
  const review = await ReviewService.getReviewById(req.params.id);
  if (!review) throw new AppError('Review not found.', 404);
  res.json({ status: 'success', data: { review } });
});

export const updateReview = [
  validateBody(updateReviewSchema),
  catchAsync(async (req: RequestWithUser, res: Response) => {
    const review = await ReviewService.getReviewByIdRaw(req.params.id);
    if (!review) throw new AppError('Review not found.', 404);

    const userId = req.user?.id;
    const isAdmin = (req.user as any)?.role === 'admin';
    if (String(review.user) !== String(userId) && !isAdmin) {
      throw new AppError('Not authorized to update this review.', 403);
    }

    const updates: any = {};
    if (req.body.rating !== undefined) updates.rating = req.body.rating;
    if (req.body.comment !== undefined) updates.comment = req.body.comment;

    const updatedReview = await ReviewService.updateReviewById(req.params.id, updates);
    res.json({ status: 'success', data: { review: updatedReview } });
  }),
];

export const deleteReview = catchAsync(async (req: RequestWithUser, res: Response) => {
  const review = await ReviewService.getReviewByIdRaw(req.params.id);
  if (!review) throw new AppError('Review not found.', 404);

  const userId = req.user?.id;
  const isAdmin = (req.user as any)?.role === 'admin';
  if (String(review.user) !== String(userId) && !isAdmin) {
    throw new AppError('Not authorized to delete this review.', 403);
  }

  await ReviewService.deleteReviewById(req.params.id);
  res.status(204).send();
});
