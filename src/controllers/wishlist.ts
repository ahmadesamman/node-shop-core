import { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync';
import AppError from '../utils/appError';
import { WishlistService } from '../services/wishlist';
import { validateBody } from '../utils/validate';
import { wishlistSchema } from '../schemas/wishlist';

type RequestWithUser = Request & { user?: { id?: string; _id?: string } };

function getReqUserId(req: RequestWithUser): string | undefined {
  const u: any = (req as any).user;
  if (!u) return undefined;
  return u.id ?? u._id ?? undefined;
}

export const getWishlist = catchAsync(async (req: RequestWithUser, res: Response) => {
  const userId = getReqUserId(req);
  if (!userId) throw new AppError('Not logged in', 401);
  const wishlist = await WishlistService.getWishlist(userId);
  res.json({ status: 'success', data: { wishlist } });
});

export const addWishlistItem = [
  validateBody(wishlistSchema),
  catchAsync(async (req: RequestWithUser, res: Response) => {
    const userId = getReqUserId(req);
    if (!userId) throw new AppError('Not logged in', 401);
    const { productId } = req.body;
    const wishlist = await WishlistService.addToWishlist(userId, productId);
    res.status(201).json({ status: 'success', data: { wishlist } });
  }),
];

export const removeWishlistItem = catchAsync(async (req: RequestWithUser, res: Response) => {
  const userId = getReqUserId(req);
  if (!userId) throw new AppError('Not logged in', 401);
  const productId = req.params.productId;
  if (!productId) throw new AppError('productId param is required', 400);
  const wishlist = await WishlistService.removeFromWishlist(userId, productId);
  res.json({ status: 'success', data: { wishlist } });
});
