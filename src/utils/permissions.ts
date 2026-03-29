import { Request, Response, NextFunction } from 'express';
import AppError from './appError';

export const requirePermission = (...perms: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const user: any = req.user;
    if (!user) return next(new AppError('Not authenticated', 401));
    const userPerms = user.permissions || [];
    if (!perms.some((p) => userPerms.includes(p))) {
      return next(new AppError('You do not have the required permission.', 403));
    }
    next();
  };
};