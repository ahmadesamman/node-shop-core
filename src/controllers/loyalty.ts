import { Request, Response } from 'express';
import User from '../models/User';
import AppError from '../utils/appError';

export const getLoyaltyPoints = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  const found = await User.findById(user._id).select('loyaltyPoints loyaltyHistory').lean();
  res.json({ status: 'success', data: { loyaltyPoints: found?.loyaltyPoints || 0, loyaltyHistory: found?.loyaltyHistory || [] } });
};

export const addLoyaltyPoints = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  const { points, reason } = req.body;
  if (typeof points !== 'number') throw new AppError('Points must be a number', 400);
  const updated = await User.findByIdAndUpdate(
    user._id,
    {
      $inc: { loyaltyPoints: points },
      $push: { loyaltyHistory: { date: new Date(), points, reason } },
    },
    { new: true, select: 'loyaltyPoints loyaltyHistory' }
  ).lean();
  res.status(201).json({ status: 'success', data: { loyaltyPoints: updated?.loyaltyPoints || 0, loyaltyHistory: updated?.loyaltyHistory || [] } });
};

export const redeemLoyaltyPoints = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  const { points, reason } = req.body;
  if (typeof points !== 'number' || points <= 0) throw new AppError('Points must be a positive number', 400);
  const found = await User.findById(user._id).select('loyaltyPoints').lean();
  if ((found?.loyaltyPoints || 0) < points) throw new AppError('Not enough points', 400);
  const updated = await User.findByIdAndUpdate(
    user._id,
    {
      $inc: { loyaltyPoints: -points },
      $push: { loyaltyHistory: { date: new Date(), points: -points, reason } },
    },
    { new: true, select: 'loyaltyPoints loyaltyHistory' }
  ).lean();
  res.json({ status: 'success', data: { loyaltyPoints: updated?.loyaltyPoints || 0, loyaltyHistory: updated?.loyaltyHistory || [] } });
};
