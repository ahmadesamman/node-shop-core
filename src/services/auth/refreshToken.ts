import jwt from 'jsonwebtoken';
import User, { IUser } from '../../models/User';
import AppError from '../../utils/appError';
import { Request } from 'express';
import { generateAccessToken, generateAndSaveRefreshToken } from './auth';
import { Document } from 'mongoose';
import crypto from 'crypto';

type RefreshResult = {
  accessToken: string;
  refreshToken: string;
  user: Document & IUser;
};

const hashToken = (token: string) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

export const refreshTokenService = async (token: string, req: Request): Promise<RefreshResult> => {
  const secret = process.env.REFRESH_TOKEN_SECRET;
  if (!secret) {
    throw new AppError('Server configuration error.', 500);
  }

  let payload: any;
  try {
    payload = jwt.verify(token, secret) as { id?: string };
  } catch (err) {
    throw new AppError('Invalid refresh token.', 401);
  }

  const uid = payload?.id;
  if (!uid) {
    throw new AppError('Invalid refresh token payload.', 401);
  }

  const ip = req.ip || '';
  const userAgent = req.header('user-agent') || '';
  const tokenHash = hashToken(token);
  const now = new Date();

  const user = (await User.findOneAndUpdate(
    {
      _id: uid,
      refreshTokens: { $elemMatch: { token: tokenHash, ip, userAgent, expires: { $gt: now } } },
    },
    { $pull: { refreshTokens: { token: tokenHash, ip, userAgent } } },
    { new: false },
  )) as (Document & IUser) | null;

  if (!user || !user.active) {
    throw new AppError('Refresh token revoked or not found.', 401);
  }

  const accessToken = generateAccessToken(String(user._id), user.role);
  const newRefreshToken = await generateAndSaveRefreshToken(
    user as IUser & { refreshTokens?: any[] },
    req,
  );

  user.password = undefined as any;

  return { accessToken, refreshToken: newRefreshToken, user };
};
