import { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync';
import AppError from '../utils/appError';
import { OrderService } from '../services/order';

type RequestWithUser = Request & { user?: { id?: string; role?: string } };

export const getOrders = catchAsync(async (req: RequestWithUser, res: Response) => {
  const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
  const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 100;

  if (Number.isNaN(page) || page < 1) throw new AppError('Invalid page param', 400);
  if (Number.isNaN(limit) || limit < 1) throw new AppError('Invalid limit param', 400);

  const result = await OrderService.getOrders(req.user, { page, limit });
  res.json({
    status: 'success',
    data: { orders: result.orders },
    meta: { total: result.total, page: result.page, limit: result.limit },
  });
});

export const getOrderById = catchAsync(async (req: RequestWithUser, res: Response) => {
  const order = await OrderService.getOrderById(req.params.id, req.user);
  res.json({ status: 'success', data: { order } });
});

export const updateOrderStatus = catchAsync(async (req: RequestWithUser, res: Response) => {
  const newStatus = req.body.status;
  if (!newStatus) throw new AppError('Status is required', 400);

  const order = await OrderService.updateOrderStatus(req.params.id, String(newStatus), req.user);
  res.json({ status: 'success', data: { order } });
});

export const cancelOrder = catchAsync(async (req: RequestWithUser, res: Response) => {
  const order = await OrderService.cancelOrder(req.params.id, req.user);
  res.json({ status: 'success', data: { order } });
});
