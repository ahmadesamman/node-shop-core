import { Request, Response } from 'express';
import { CouponService } from '../services/coupon';
import { catchAsync } from '../utils/catchAsync';
import { validateBody } from '../utils/validate';
import { createCouponSchema } from '../schemas/coupon';
import AppError from '../utils/appError';

export const createCoupon = [
  validateBody(createCouponSchema),
  catchAsync(async (req: Request, res: Response) => {
    const coupon = await CouponService.createCoupon(req.body);
    res
      .status(201)
      .location(`/coupons/${coupon._id}`)
      .json({ status: 'success', data: { coupon } });
  }),
];

export const getCoupons = catchAsync(async (req: Request, res: Response) => {
  const activeQuery = req.query.active;
  const active = typeof activeQuery === 'string' ? activeQuery.toLowerCase() === 'true' : undefined;
  const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
  const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 100;

  if (Number.isNaN(page) || page < 1) throw new AppError('Invalid page query param', 400);
  if (Number.isNaN(limit) || limit < 1) throw new AppError('Invalid limit query param', 400);

  const { coupons, total } = await CouponService.getAllCoupons({ active, page, limit });
  res.json({ status: 'success', data: { coupons }, meta: { total, page, limit } });
});

export const getCoupon = catchAsync(async (req: Request, res: Response) => {
  const coupon = await CouponService.getCouponById(req.params.id);
  if (!coupon) throw new AppError('Coupon not found.', 404);
  res.json({ status: 'success', data: { coupon } });
});

export const updateCoupon = catchAsync(async (req: Request, res: Response) => {
  const updated = await CouponService.updateCoupon(req.params.id, req.body);
  if (!updated) throw new AppError('Coupon not found.', 404);
  res.json({ status: 'success', data: { coupon: updated } });
});

export const deleteCoupon = catchAsync(async (req: Request, res: Response) => {
  await CouponService.deleteCoupon(req.params.id);
  res.status(204).send();
});
