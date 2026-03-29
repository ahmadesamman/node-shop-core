import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { catchAsync } from '../utils/catchAsync';
import AppError from '../utils/appError';
import {
  signUpService,
  loginService,
  resendActivationService,
  generateAccessToken,
  generateAndSaveRefreshToken,
  logoutService,
  invalidateOtherTokensService,
} from '../services/auth/auth';
import {
  signUpSchema,
  loginSchema,
  resendActivationSchema,
  changePasswordSchema,
} from '../schemas/auth';
import { sendEmail } from '../services/email';
import User, { IUser } from '../models/User';
import { Document } from 'mongoose';
import { randomBytes, createHash } from 'crypto';

type TokenUser = Document & IUser;

const sanitizeUserForOutput = (user: any) => {
  if (!user) return user;
  const obj = user.toObject ? user.toObject() : { ...user };
  delete obj.password;
  delete obj.refreshTokens;
  delete obj.activationToken;
  delete obj.activationTokenExpires;
  delete obj.passwordResetToken;
  delete obj.passwordResetExpires;
  return obj;
};

const createSendTokens = async (
  user: TokenUser,
  statusCode: number,
  req: Request,
  res: Response,
) => {
  const accessToken = generateAccessToken(String(user._id), user.role);
  const refreshToken = await generateAndSaveRefreshToken(user, req);

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 15 * 60 * 1000,
  });

  const safeUser = sanitizeUserForOutput(user);

  res.status(statusCode).json({
    status: 'success',
    accessToken,
    data: { user: safeUser },
  });
};

export const signUp = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const parsedData = signUpSchema.safeParse(req.body);

  if (!parsedData.success) {
    const zodError: ZodError = parsedData.error;
    const errorMessage = zodError.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    return next(new AppError(`Invalid data: ${errorMessage}`, 400));
  }

  const { activationTokenRaw, user: newUser } = await signUpService(parsedData.data);

  res.status(201).json({
    status: 'success',
    message: 'Registration successful. Please check your email to activate your account.',
    userId: newUser._id,
  });
});

export const login = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const parsedData = loginSchema.safeParse(req.body);

  if (!parsedData.success) {
    const zodError: ZodError = parsedData.error;
    const errorMessage = zodError.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    return next(new AppError(`Invalid data: ${errorMessage}`, 400));
  }

  const user = await loginService(parsedData.data);
  await createSendTokens(user, 200, req, res);
});

export const activateAccount = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const { token } = req.params;
    if (!token) return next(new AppError('Activation token is required.', 400));

    const hashed = createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      activationToken: hashed,
      activationTokenExpires: { $gt: new Date() },
    });

    if (!user) {
      return next(new AppError('Invalid or expired activation token.', 400));
    }

    user.active = true;
    user.verified = true;
    user.activationToken = undefined;
    user.activationTokenExpires = undefined;
    await user.save({ validateBeforeSave: false });

    res
      .status(200)
      .json({ status: 'success', message: 'Account activated successfully! You can now log in.' });
  },
);

export const resendActivationToken = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const parsedData = resendActivationSchema.safeParse(req.body);

    if (!parsedData.success) {
      const zodError: ZodError = parsedData.error;
      const errorMessage = zodError.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ');
      return next(new AppError(`Invalid data: ${errorMessage}`, 400));
    }

    await resendActivationService(parsedData.data);

    res.status(200).json({
      status: 'success',
      message: 'A new activation link has been sent to your email.',
    });
  },
);

const cookieClearOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
};

export const logout = catchAsync(async (req: Request, res: Response) => {
  const refreshToken = (req.cookies?.refreshToken as string | undefined) ?? undefined;
  const userAgent = req.header('user-agent') ?? '';
  const ip = req.ip ?? '';

  if (refreshToken) {
    await logoutService(refreshToken, ip, userAgent);
  }

  res.clearCookie('refreshToken', cookieClearOptions);
  res.clearCookie('accessToken', cookieClearOptions);

  res.status(200).json({ status: 'success', message: 'Logged out successfully.' });
});

export const logoutAllDevices = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const userFromReq = req.user as (IUser & { _id?: any }) | undefined;
    if (!userFromReq || !userFromReq._id) {
      return next(new AppError('Not authenticated.', 401));
    }

    const user = await User.findById(userFromReq._id);
    if (!user) return next(new AppError('User not found.', 404));

    user.refreshTokens = [];
    await user.save({ validateBeforeSave: false });

    res.clearCookie('refreshToken', cookieClearOptions);
    res.clearCookie('accessToken', cookieClearOptions);

    res.status(200).json({ status: 'success', message: 'Logged out of all devices.' });
  },
);

export const changePassword = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const parsedData = changePasswordSchema.safeParse(req.body);

    if (!parsedData.success) {
      const zodError: ZodError = parsedData.error;
      const errorMessage = zodError.issues
        .map((issue) => `${String(issue.path.join('.'))}: ${issue.message}`)
        .join('; ');
      return next(new AppError(`Invalid data: ${errorMessage}`, 400));
    }

    const { currentPassword, newPassword } = parsedData.data;
    const tokenUser = req.user as (IUser & { _id?: any }) | undefined;
    if (!tokenUser || !tokenUser._id) {
      return next(new AppError('Not authenticated.', 401));
    }

    const user = await User.findById(tokenUser._id).select('+password');
    if (!user) return next(new AppError('User not found.', 404));

    if (!(await user.comparePassword(currentPassword))) {
      return next(new AppError('Your current password is incorrect.', 401));
    }

    user.password = newPassword;
    user.passwordChangedAt = new Date();
    await user.save();

    await invalidateOtherTokensService(user as TokenUser, req);

    res.status(200).json({ status: 'success', message: 'Password changed successfully.' });
  },
);

export const forgotPassword = catchAsync(async (req: Request, res: Response) => {
  const { email } = req.body;
  if (!email) throw new AppError('Email is required', 400);

  const user = await User.findOne({ email });
  if (!user) {
    throw new AppError('No user with that email address.', 404);
  }

  const resetToken = randomBytes(32).toString('hex');
  user.passwordResetToken = createHash('sha256').update(resetToken).digest('hex');
  user.passwordResetExpires = new Date(Date.now() + 10 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  const resetURL = `${req.protocol}://${req.get('host')}/api/v1/auth/reset-password/${resetToken}`;
  await sendEmail({
    email: user.email,
    subject: 'Password Reset',
    message: `Reset your password using this link (valid 10 minutes): ${resetURL}`,
    html: `<p>You requested a password reset. Click the link below to reset your password (valid 10 minutes):</p><p><a href="${resetURL}">${resetURL}</a></p>`,
  });

  res.status(200).json({ status: 'success', message: 'Password reset email sent.' });
});

export const resetPassword = catchAsync(async (req: Request, res: Response) => {
  const hashedToken = createHash('sha256').update(req.params.token).digest('hex');
  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: new Date() },
  }).select('+password');

  if (!user) {
    throw new AppError('Token is invalid or has expired.', 400);
  }

  const { newPassword, passwordConfirm } = req.body;
  if (!newPassword || !passwordConfirm) {
    throw new AppError('New password and passwordConfirm are required.', 400);
  }
  if (newPassword !== passwordConfirm) {
    throw new AppError('Passwords do not match.', 400);
  }

  user.password = newPassword;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.passwordChangedAt = new Date();
  await user.save();

  const accessToken = generateAccessToken(String(user._id), user.role);
  const refreshToken = await generateAndSaveRefreshToken(user as TokenUser, req);

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 15 * 60 * 1000,
  });

  const safeUser = sanitizeUserForOutput(user);
  res.status(200).json({ status: 'success', accessToken, data: { user: safeUser } });
});
