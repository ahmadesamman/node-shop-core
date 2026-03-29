import { Request, Response } from 'express';
import User from '../models/User';
import AppError from '../utils/appError';

export const getPaymentMethods = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  const found = await User.findById(user._id).select('paymentMethods').lean();
  res.json({ status: 'success', data: { paymentMethods: found?.paymentMethods || [] } });
};

export const addPaymentMethod = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  const method = req.body;
  const updated = await User.findByIdAndUpdate(
    user._id,
    { $push: { paymentMethods: method } },
    { new: true, select: 'paymentMethods' }
  ).lean();
  res.status(201).json({ status: 'success', data: { paymentMethods: updated?.paymentMethods || [] } });
};

export const removePaymentMethod = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  const { last4 } = req.params;
  const updated = await User.findByIdAndUpdate(
    user._id,
    { $pull: { paymentMethods: { last4 } } },
    { new: true, select: 'paymentMethods' }
  ).lean();
  res.json({ status: 'success', data: { paymentMethods: updated?.paymentMethods || [] } });
};

export const getAddressBook = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  const found = await User.findById(user._id).select('addressBook').lean();
  res.json({ status: 'success', data: { addressBook: found?.addressBook || [] } });
};

export const addAddressBookEntry = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  const entry = req.body;
  const updated = await User.findByIdAndUpdate(
    user._id,
    { $push: { addressBook: entry } },
    { new: true, select: 'addressBook' }
  ).lean();
  res.status(201).json({ status: 'success', data: { addressBook: updated?.addressBook || [] } });
};

export const removeAddressBookEntry = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  const { label } = req.params;
  const updated = await User.findByIdAndUpdate(
    user._id,
    { $pull: { addressBook: { label } } },
    { new: true, select: 'addressBook' }
  ).lean();
  res.json({ status: 'success', data: { addressBook: updated?.addressBook || [] } });
};
