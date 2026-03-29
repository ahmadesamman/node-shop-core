import { Request, Response } from 'express';
import User from '../models/User';
import AppError from '../utils/appError';
import speakeasy from 'speakeasy';

export const setup2FA = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  const secret = speakeasy.generateSecret({ name: `EcommerceApp (${user.email})` });
  await User.findByIdAndUpdate(user._id, { twoFASecret: secret.base32 });
  res.json({ status: 'success', data: { otpauth_url: secret.otpauth_url, base32: secret.base32 } });
};

export const verify2FA = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  const { token } = req.body;
  const found = await User.findById(user._id).lean();
  if (!found?.twoFASecret) throw new AppError('2FA not set up', 400);
  const verified = speakeasy.totp.verify({
    secret: found.twoFASecret,
    encoding: 'base32',
    token,
  });
  res.json({ status: verified ? 'success' : 'fail', verified });
};

export const getAuditLogs = async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) throw new AppError('Not authenticated', 401);
  const found = await User.findById(user._id).select('auditLogs').lean();
  res.json({ status: 'success', data: { auditLogs: found?.auditLogs || [] } });
};
