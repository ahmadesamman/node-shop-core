import { Request, Response, NextFunction } from 'express';
import { catchAsync } from '../utils/catchAsync';
import AppError from '../utils/appError';
import User, { IUser } from '../models/User';
import jwt, { JwtPayload, Secret } from 'jsonwebtoken';

export const protect = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  let token: string | undefined;

  if (req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies?.accessToken) {
    token = req.cookies.accessToken;
  }

  if (!token) {
    return next(new AppError('You are not logged in! Please log in to get access.', 401));
  }

  const secret: Secret = process.env.ACCESS_TOKEN_SECRET as Secret;
  if (!secret) {
    return next(new AppError('JWT secret not configured.', 500));
  }

  try {
    const decoded = jwt.verify(token, secret) as JwtPayload;

    const currentUser = (await User.findById(decoded.id)) as IUser | null;
    if (!currentUser) {
      return next(new AppError('The user belonging to this token no longer exists.', 401));
    }

    if (
      typeof decoded.iat === 'number' &&
      typeof currentUser.passwordChangedAfter === 'function' &&
      currentUser.passwordChangedAfter(decoded.iat)
    ) {
      return next(new AppError('User recently changed password! Please log in again.', 401));
    }

    if (!currentUser.verified) {
      return next(
        new AppError(
          'Your account has not been verified. Please check your email for the verification link.',
          403,
        ),
      );
    }
    if (!currentUser.active) {
      return next(new AppError('Your account is inactive. Please contact support.', 403));
    }

    req.user = currentUser;
    next();
  } catch (err) {
    return next(new AppError('Invalid or expired access token.', 401));
  }
});

export const restrictTo = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user as IUser;
    if (!user) return next(new AppError('Not authenticated', 401));
    if (!roles.includes(user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    next();
  };
};
