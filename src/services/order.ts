import { OrderModel } from '../models/order';
import AppError from '../utils/appError';
import mongoose from 'mongoose';

type UserRef = { id?: string; role?: string } | undefined;

const PROCESSED_STATUSES = ['paid', 'fulfilled', 'shipped'];
const ALLOWED_STATUSES = ['pending', 'paid', 'fulfilled', 'shipped', 'cancelled'];

export const OrderService = {
  async getOrders(user: UserRef, opts?: { page?: number; limit?: number }) {
    const page = Math.max(1, opts?.page ?? 1);
    const limit = Math.max(1, Math.min(opts?.limit ?? 100, 1000));
    const skip = (page - 1) * limit;

    const filter: any = {};
    if (!user || user.role !== 'admin') {
      if (!user || !user.id) throw new AppError('Not authenticated', 401);
      filter.user = user.id;
    }

    const [orders, total] = await Promise.all([
      OrderModel.find(filter).skip(skip).limit(limit).exec(),
      OrderModel.countDocuments(filter),
    ]);

    return { orders, total, page, limit };
  },

  async getOrderById(orderId: string, user: UserRef) {
    const order = await OrderModel.findById(orderId).exec();
    if (!order) throw new AppError('Order not found.', 404);

    if (!user) throw new AppError('Not authenticated.', 401);
    if (user.role !== 'admin' && String(order.user) !== String(user.id)) {
      throw new AppError('Forbidden: you do not own this order.', 403);
    }

    return order;
  },

  async updateOrderStatus(orderId: string, newStatus: string, user: UserRef) {
    if (!user) throw new AppError('Not authenticated.', 401);
    if (user.role !== 'admin')
      throw new AppError('Forbidden: only admins can update order status.', 403);

    if (!ALLOWED_STATUSES.includes(newStatus)) {
      throw new AppError(`Invalid status. Allowed statuses: ${ALLOWED_STATUSES.join(', ')}`, 400);
    }

    const order = await OrderModel.findById(orderId).exec();
    if (!order) throw new AppError('Order not found.', 404);

    order.status = newStatus;
    await order.save();
    return order;
  },

  async cancelOrder(orderId: string, user: UserRef) {
    if (!user) throw new AppError('Not authenticated.', 401);

    const order = await OrderModel.findById(orderId).exec();
    if (!order) throw new AppError('Order not found.', 404);
    if (user.role !== 'admin' && String(order.user) !== String(user.id)) {
      throw new AppError('Forbidden: you do not own this order.', 403);
    }

    if (PROCESSED_STATUSES.includes(order.status)) {
      throw new AppError('Cannot cancel an order that has been processed.', 400);
    }

    order.status = 'cancelled';
    await order.save();
    return order;
  },
};
