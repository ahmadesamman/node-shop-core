import { Request, Response, NextFunction } from 'express';
import { catchAsync } from '../utils/catchAsync';
import AppError from '../utils/appError';
import { refreshTokenService } from '../services/auth/refreshToken';
import User from '../models/User';

export const refresh = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const refreshToken = (req.cookies?.refreshToken as string | undefined) ?? undefined;
  if (!refreshToken) {
    return next(new AppError('Refresh token missing from cookies.', 401));
  }

  const {
    accessToken,
    refreshToken: newRefreshToken,
    user,
  } = await refreshTokenService(refreshToken, req);

  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };

  res.cookie('refreshToken', newRefreshToken, cookieOptions);

  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    maxAge: 15 * 60 * 1000,
  });

  const safeUser = await User.findById(user._id).lean().exec();

  res.status(200).json({
    status: 'success',
    accessToken,
    data: { user: safeUser },
  });
});
