import mongoose, { Schema, Types } from 'mongoose';
import validator from 'validator';
import bcrypt from 'bcryptjs';

export interface IRefreshToken {
  token: string;
  ip?: string;
  userAgent?: string;
  expires?: Date;
}

export type Role = 'user' | 'admin' | 'manager' | 'staff';
export interface IPaymentMethod {
  cardType: string;
  last4: string;
  expMonth: number;
  expYear: number;
  brand?: string;
  tokenId?: string;
  isDefault?: boolean;
}

export interface IAddressBookEntry {
  label?: string;
  fullName: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone?: string;
  isDefault?: boolean;
}


export interface IUser extends mongoose.Document {
  email: string;
  username: string;
  password?: string | undefined;
  role: Role;
  permissions?: string[];
  verified: boolean;
  active: boolean;
  passwordChangedAt?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  activationToken?: string;
  activationTokenExpires?: Date;
  refreshTokens: IRefreshToken[];
  passwordConfirm?: string;
  comparePassword(candidatePassword: string): Promise<boolean>;
  passwordChangedAfter?(JWTTimestamp: number): boolean;
  paymentMethods?: IPaymentMethod[];
  addressBook?: IAddressBookEntry[];
  loyaltyPoints?: number;
  loyaltyHistory?: { date: Date; points: number; reason?: string }[];
  twoFASecret?: string;
  auditLogs?: { date: Date; action: string; ip?: string; userAgent?: string }[];
}

const userSchema = new Schema<IUser>({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    validate: [validator.isEmail, 'Invalid email address'],
  },
  username: {
    type: String,
    required: [true, 'Username is required'],
    unique: true,
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: 6,
    select: false,
  },
  passwordChangedAt: { type: Date },
  passwordResetToken: { type: String },
  passwordResetExpires: { type: Date },
  activationToken: { type: String },
  activationTokenExpires: { type: Date },
  role: { type: String, enum: ['user', 'admin', 'manager', 'staff'], default: 'user' },
  permissions: [{ type: String }],
  verified: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  paymentMethods: [
    {
      cardType: String,
      last4: String,
      expMonth: Number,
      expYear: Number,
      brand: String,
      tokenId: String,
      isDefault: Boolean,
    },
  ],
  addressBook: [
    {
      label: String,
      fullName: String,
      addressLine1: String,
      addressLine2: String,
      city: String,
      state: String,
      postalCode: String,
      country: String,
      phone: String,
      isDefault: Boolean,
    },
  ],
  loyaltyPoints: { type: Number, default: 0 },
  loyaltyHistory: [
    {
      date: { type: Date, default: Date.now },
      points: Number,
      reason: String,
    },
  ],
  twoFASecret: { type: String },
  auditLogs: [
    {
      date: { type: Date, default: Date.now },
      action: String,
      ip: String,
      userAgent: String,
    },
  ],
  refreshTokens: [
    {
      token: { type: String, required: true },
      ip: String,
      userAgent: String,
      expires: Date,
    },
  ],
}, { timestamps: true });

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ username: 1 }, { unique: true });

userSchema.pre<IUser>('save', async function (next) {
  if (!this.isModified('password')) return next();
  if (!this.password) return next();
  this.password = await bcrypt.hash(this.password, 12);
  this.passwordConfirm = undefined;
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  if (!candidatePassword) return false;
  const hashed: any = (this as any).password;
  if (!hashed) return false;
  return await bcrypt.compare(candidatePassword, hashed);
};

userSchema.methods.passwordChangedAfter = function (JWTTimestamp: number): boolean {
  if (this.passwordChangedAt) {
    const changedTimestamp = Math.floor(this.passwordChangedAt.getTime() / 1000);
    return JWTTimestamp < changedTimestamp;
  }
  return false;
};

const userModel = mongoose.model<IUser>('User', userSchema);
export default userModel;

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ username: 1 }, { unique: true });


