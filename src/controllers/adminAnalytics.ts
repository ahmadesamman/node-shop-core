import { Request, Response } from 'express';
import { OrderModel } from '../models/order';
import userModel from '../models/User';
import { ProductModel } from '../models/product';
import { ReviewModel } from '../models/review';
import AppError from '../utils/appError';

export const getSalesStats = async (req: Request, res: Response) => {
  const sales = await OrderModel.aggregate([
    { $match: { status: { $in: ['paid', 'fulfilled', 'shipped'] } } },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
        },
        totalRevenue: { $sum: '$amount' },
        orderCount: { $sum: 1 },
      },
    },
    { $sort: { '_id.year': -1, '_id.month': -1 } },
  ]);
  const totalRevenue = sales.reduce((sum, s) => sum + s.totalRevenue, 0);
  const totalOrders = sales.reduce((sum, s) => sum + s.orderCount, 0);
  res.json({ status: 'success', data: { sales, totalRevenue, totalOrders } });
};

export const getOrderStats = async (req: Request, res: Response) => {
  const byStatus = await OrderModel.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
  const byDay = await OrderModel.aggregate([
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.year': -1, '_id.month': -1, '_id.day': -1 } },
  ]);
  res.json({ status: 'success', data: { byStatus, byDay } });
};

export const getTopProducts = async (req: Request, res: Response) => {
  const top = await OrderModel.aggregate([
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.product',
        totalSold: { $sum: '$items.quantity' },
        totalRevenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
      },
    },
    { $sort: { totalSold: -1 } },
    { $limit: 10 },
  ]);
  const products = await ProductModel.find({ _id: { $in: top.map(t => t._id) } }).lean();
  const result = top.map(t => ({
    ...t,
    product: products.find(p => String(p._id) === String(t._id)),
  }));
  res.json({ status: 'success', data: { topProducts: result } });
};

export const getUserStats = async (req: Request, res: Response) => {
  const usersByMonth = await userModel.aggregate([
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.year': -1, '_id.month': -1 } },
  ]);
  const totalUsers = await userModel.countDocuments();
  res.json({ status: 'success', data: { usersByMonth, totalUsers } });
};
