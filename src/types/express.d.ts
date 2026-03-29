import { Document } from 'mongoose';
import { IUser } from '../../models/User';
import 'express-session';

export {};

declare global {
  namespace Express {
    interface Request {
      user?: Document & IUser;
      ip?: string;
    }
  }
}
