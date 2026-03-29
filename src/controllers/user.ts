import { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync';
import AppError from '../utils/appError';
import { UserService } from '../services/user';

type RequestWithUser = Request & { user?: { id?: string; _id?: string; role?: string } };

function getReqUserId(req: Request): string | undefined {
  const u: any = (req as any).user;
  if (!u) return undefined;
  return u.id ?? u._id ?? undefined;
}

export const updateMe = catchAsync(async (req: RequestWithUser, res: Response) => {
  const userId = getReqUserId(req);
  if (!userId) throw new AppError('Not authenticated.', 401);

  const allowedFields = ['username', 'email'];
  const updates: Record<string, any> = {};
  for (const key of allowedFields) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  if (Object.keys(updates).length === 0) {
    throw new AppError('No valid fields to update.', 400);
  }

  const updated = await UserService.updateProfile(userId, updates);
  res.status(200).json({ status: 'success', data: { user: updated } });
});

export const getAllUsers = catchAsync(async (req: RequestWithUser, res: Response) => {
  const users = await UserService.getAllUsers();
  res.status(200).json({ status: 'success', data: { users } });
});

export const getUserById = catchAsync(async (req: RequestWithUser, res: Response) => {
  const user = await UserService.getUserById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  res.status(200).json({ status: 'success', data: { user } });
});

export const updateUser = catchAsync(async (req: RequestWithUser, res: Response) => {
  if ((req.user as any)?.role !== 'admin') throw new AppError('Forbidden', 403);
  const updates: any = { ...req.body };
  const updated = await UserService.updateUserById(req.params.id, updates);
  res.status(200).json({ status: 'success', data: { user: updated } });
});

export const deleteUser = catchAsync(async (req: RequestWithUser, res: Response) => {
  if ((req.user as any)?.role !== 'admin') throw new AppError('Forbidden', 403);
  await UserService.deleteUserById(req.params.id);
  res.status(204).send();
});
