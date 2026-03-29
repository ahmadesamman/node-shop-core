import User, { IUser } from '../models/User';
import AppError from '../utils/appError';
import { Types } from 'mongoose';

function sanitizeUser(user: any) {
  if (!user) return user;
  const obj = user.toObject ? user.toObject() : { ...user };
  delete obj.password;
  delete obj.refreshTokens;
  delete obj.passwordResetToken;
  delete obj.passwordResetExpires;
  delete obj.activationToken;
  delete obj.activationTokenExpires;
  return obj;
}

export const UserService = {
  async updateProfile(userId: string, updates: Record<string, any>) {
    const allowed = ['username', 'email'];
    const payload: any = {};
    for (const k of allowed) {
      if (Object.prototype.hasOwnProperty.call(updates, k) && updates[k] !== undefined) {
        payload[k] = updates[k];
      }
    }
    if (Object.keys(payload).length === 0) {
      throw new AppError('No valid fields to update.', 400);
    }

    if (payload.email) {
      const exists = await User.findOne({
        email: payload.email,
        _id: { $ne: new Types.ObjectId(userId) },
      }).lean();
      if (exists) throw new AppError('Email already in use.', 409);
    }
    if (payload.username) {
      const exists = await User.findOne({
        username: payload.username,
        _id: { $ne: new Types.ObjectId(userId) },
      }).lean();
      if (exists) throw new AppError('Username already in use.', 409);
    }

    const updated = await User.findByIdAndUpdate(userId, payload, {
      new: true,
      runValidators: true,
      context: 'query',
    })
      .select('-password -refreshTokens')
      .exec();

    if (!updated) throw new AppError('User not found', 404);
    return sanitizeUser(updated);
  },

  async getAllUsers() {
    const users = await User.find()
      .select(
        '-password -refreshTokens -passwordResetToken -passwordResetExpires -activationToken -activationTokenExpires',
      )
      .lean()
      .exec();
    return users;
  },

  async getUserById(id: string) {
    const user = await User.findById(id)
      .select(
        '-password -refreshTokens -passwordResetToken -passwordResetExpires -activationToken -activationTokenExpires',
      )
      .lean()
      .exec();
    return user;
  },

  async updateUserById(id: string, updates: Record<string, any>) {
    if (updates.password || updates.passwordConfirm) {
      throw new AppError('Cannot update password here.', 400);
    }

    const disallowed = [
      'refreshTokens',
      'passwordResetToken',
      'passwordResetExpires',
      'activationToken',
      'activationTokenExpires',
    ];
    for (const d of disallowed) {
      if (d in updates) delete updates[d];
    }

    const allowedAdminFields = ['username', 'email', 'role', 'archived'];
    const payload: any = {};
    for (const k of allowedAdminFields) {
      if (Object.prototype.hasOwnProperty.call(updates, k) && updates[k] !== undefined) {
        payload[k] = updates[k];
      }
    }
    if (Object.keys(payload).length === 0) {
      throw new AppError('No valid fields to update.', 400);
    }

    if (payload.email) {
      const exists = await User.findOne({
        email: payload.email,
        _id: { $ne: new Types.ObjectId(id) },
      }).lean();
      if (exists) throw new AppError('Email already in use.', 409);
    }
    if (payload.username) {
      const exists = await User.findOne({
        username: payload.username,
        _id: { $ne: new Types.ObjectId(id) },
      }).lean();
      if (exists) throw new AppError('Username already in use.', 409);
    }

    const updated = await User.findByIdAndUpdate(id, payload, {
      new: true,
      runValidators: true,
      context: 'query',
    })
      .select('-password -refreshTokens')
      .exec();

    if (!updated) throw new AppError('User not found', 404);
    return sanitizeUser(updated);
  },

  async deleteUserById(id: string) {
    const user = await User.findById(id).exec();
    if (!user) throw new AppError('User not found', 404);
    await user.deleteOne();
    return;
  },
};
