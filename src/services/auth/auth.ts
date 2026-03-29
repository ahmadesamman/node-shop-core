import User, { IUser } from '../../models/User';
import AppError from '../../utils/appError';
import { sendEmail } from '../email';
import jwt, { Secret } from 'jsonwebtoken';
import crypto from 'crypto';
import { ZodLogin, ZodSignUp } from '../../schemas/auth';
import { Request } from 'express';

const normalizeExpiresIn = (raw?: string, fallback = '15m') => {
  const v = (raw ?? fallback).trim();

  if (/^\d+$/.test(v)) {
    const seconds = Number(v);
    return { jwtExpiresIn: seconds, ms: seconds * 1000 };
  }

  const match = v.match(/^(\d+)([smhd])$/i);
  if (match) {
    const n = Number(match[1]);
    const unit = match[2].toLowerCase();
    let ms = n * 1000;
    switch (unit) {
      case 's':
        ms = n * 1000;
        break;
      case 'm':
        ms = n * 60 * 1000;
        break;
      case 'h':
        ms = n * 60 * 60 * 1000;
        break;
      case 'd':
        ms = n * 24 * 60 * 60 * 1000;
        break;
      default:
        ms = n * 1000;
    }
    return { jwtExpiresIn: v, ms };
  }

  if (/^\d/.test(fallback)) {
    const seconds = Number(fallback);
    return { jwtExpiresIn: seconds, ms: seconds * 1000 };
  }
  return { jwtExpiresIn: fallback, ms: 15 * 60 * 1000 };
};

const hashToken = (token: string) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

const generateRawToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

export const signUpService = async (data: ZodSignUp) => {
  const { passwordConfirm, ...userData } = data;
  const existingUser = await User.findOne({ email: userData.email });
  if (existingUser) {
    throw new AppError('Email is already in use.', 409);
  }

  const activationTokenRaw = generateRawToken();
  const activationTokenHashed = hashToken(activationTokenRaw);

  const newUser = await User.create({
    ...userData,
    activationToken: activationTokenHashed,
    activationTokenExpires: new Date(Date.now() + 3600 * 1000),
  });

  const activationUrl = `${process.env.FRONTEND_URL}/auth/activate/${activationTokenRaw}`;
  const message = `Please use the following link to activate your account: ${activationUrl}`;

  try {
    await sendEmail({
      email: newUser.email,
      subject: 'Your account activation link',
      message,
      html: `<p>Please use the following link to activate your account:</p><p><a href="${activationUrl}">${activationUrl}</a></p>`,
    });
  } catch (err) {
    newUser.activationToken = undefined;
    newUser.activationTokenExpires = undefined;
    await newUser.save({ validateBeforeSave: false });
    throw new AppError('There was an error sending the email. Please try again later.', 500);
  }

  return { activationTokenRaw, user: newUser };
};

export const loginService = async (data: ZodLogin) => {
  const { email, username, password } = data;
  const identifier = email || username;

  const user = await User.findOne(email ? { email: identifier } : { username: identifier }).select(
    '+password',
  );

  if (!user || !user.active) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.verified) {
    throw new AppError(
      'Account not verified. Please check your email for the activation link.',
      403,
    );
  }

  const isPasswordCorrect = await user.comparePassword(password!);

  if (!isPasswordCorrect) {
    throw new AppError('Invalid email or password.', 401);
  }

  return user;
};

export const resendActivationService = async (data: { email: string }) => {
  const { email } = data;
  const user = await User.findOne({ email });

  if (!user) {
    throw new AppError('User with this email does not exist.', 404);
  }

  if (user.verified) {
    throw new AppError('Account is already activated.', 400);
  }

  const activationTokenRaw = generateRawToken();
  const activationTokenHashed = hashToken(activationTokenRaw);
  user.activationToken = activationTokenHashed;
  user.activationTokenExpires = new Date(Date.now() + 3600 * 1000);
  await user.save({ validateBeforeSave: false });

  const activationUrl = `${process.env.FRONTEND_URL}/auth/activate/${activationTokenRaw}`;
  const message = `Please use the following link to activate your account: ${activationUrl}`;

  try {
    await sendEmail({
      email: user.email,
      subject: 'Your new account activation link',
      message,
      html: `<p>Please use the following link to activate your account:</p><p><a href="${activationUrl}">${activationUrl}</a></p>`,
    });
  } catch (err) {
    throw new AppError('There was an error sending the email. Please try again later.', 500);
  }
};

type AccessTokenPayload = {
  id: string;
  role: string;
};

type RefreshTokenPayload = {
  id: string;
};

export const generateAccessToken = (id: string, role: string) => {
  const tokenSecret = process.env.ACCESS_TOKEN_SECRET as Secret;
  const { jwtExpiresIn } = normalizeExpiresIn(process.env.ACCESS_TOKEN_EXPIRES_IN, '15m');

  const options = { expiresIn: jwtExpiresIn as jwt.SignOptions['expiresIn'] };

  const payload: AccessTokenPayload = { id, role };
  return jwt.sign(payload as jwt.JwtPayload, tokenSecret, options);
};

export const generateAndSaveRefreshToken = async (
  user: IUser & { refreshTokens?: any[] },
  req: Request,
) => {
  const tokenSecret = process.env.REFRESH_TOKEN_SECRET as Secret;
  const { jwtExpiresIn, ms } = normalizeExpiresIn(process.env.REFRESH_TOKEN_EXPIRES_IN, '7d');

  const options = { expiresIn: jwtExpiresIn as jwt.SignOptions['expiresIn'] };

  const payload: RefreshTokenPayload = { id: String(user._id) };
  const refreshToken = jwt.sign(payload as jwt.JwtPayload, tokenSecret, options);

  const tokenHash = hashToken(refreshToken);
  const expiresDate = new Date(Date.now() + ms);

  user.refreshTokens = user.refreshTokens ?? [];
  user.refreshTokens.push({
    token: tokenHash,
    ip: req.ip ?? '',
    userAgent: req.header('user-agent') ?? '',
    expires: expiresDate,
  });

  await (user as any).save({ validateBeforeSave: false });
  return refreshToken;
};

export const logoutService = async (token: string, ip: string, userAgent: string) => {
  const secret = process.env.REFRESH_TOKEN_SECRET as Secret | undefined;
  let userId: string | undefined;

  if (secret) {
    try {
      const payload = jwt.verify(token, secret) as { id?: string } | null;
      if (payload && payload.id) {
        userId = payload.id;
      }
    } catch (err) {}
  }

  const tokenHash = hashToken(token);

  if (userId) {
    await User.updateOne(
      {
        _id: userId,
        refreshTokens: { $elemMatch: { token: tokenHash, ip, userAgent } },
      },
      { $pull: { refreshTokens: { token: tokenHash, ip, userAgent } } },
    ).exec();
    return;
  }

  await User.updateOne(
    { refreshTokens: { $elemMatch: { token: tokenHash, ip, userAgent } } },
    { $pull: { refreshTokens: { token: tokenHash, ip, userAgent } } },
  ).exec();
};

export const invalidateOtherTokensService = async (
  user: IUser & { refreshTokens?: any[] },
  req: Request,
) => {
  const currentIp = req.ip ?? '';
  const currentUserAgent = req.header('user-agent') ?? '';

  user.refreshTokens = (user.refreshTokens ?? []).filter(
    (rt: any) => rt.ip === currentIp && rt.userAgent === currentUserAgent,
  );

  await (user as any).save({ validateBeforeSave: false });
};
