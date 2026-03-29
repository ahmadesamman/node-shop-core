import { Request, Response } from 'express';
import User from '../models/User';
import AppError from '../utils/appError';

export const exportUserData = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  const found = await User.findById(user._id).lean() as { [key: string]: any, password?: string, refreshTokens?: any };
  if (!found) throw new AppError('User not found', 404);
  if ('password' in found) delete found.password;
  if ('refreshTokens' in found) delete found.refreshTokens;
  res.json({ status: 'success', data: found });
};

export const deleteUserData = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  await User.findByIdAndDelete(user._id);
  res.json({ status: 'success', message: 'User data deleted' });
};
