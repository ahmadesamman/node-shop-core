import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IOrderItem {
  product: Types.ObjectId;
  variantId?: Types.ObjectId;
  quantity: number;
  price: number;
  name: string;
}

export interface IOrder extends Document {
  user: Types.ObjectId | string;
  items: IOrderItem[];
  amount: number;
  shippingCost: number;
  currency: string;
  paymentIntentId?: string;
  paidAt?: Date;
  lastPaymentError?: string;
  shippingAddress?: {
    fullName: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    phone?: string;
  };
  couponCode?: string;
  discount: number;
  status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'fulfilled' | 'shipped';
  trackingNumber?: string;
  carrier?: string;
  statusHistory?: Array<{
    status: string;
    date: Date;
    note?: string;
  }>;
  metadata?: any;
}

const OrderSchema = new Schema<IOrder>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    items: [
      {
        product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        variantId: { type: Schema.Types.ObjectId },
        quantity: { type: Number, required: true },
        price: { type: Number, required: true },
        name: { type: String, required: true },
      },
    ],
    amount: { type: Number, required: true },
    shippingCost: { type: Number, default: 0 },
    currency: { type: String, required: true },
    shippingAddress: {
      fullName: { type: String },
      addressLine1: { type: String },
      addressLine2: { type: String },
      city: { type: String },
      state: { type: String },
      postalCode: { type: String, required: true },
      country: { type: String, required: true },
      phone: { type: String },
    },
    couponCode: { type: String },
    discount: { type: Number, default: 0 },
    paymentIntentId: { type: String },
    paidAt: { type: Date },
    lastPaymentError: { type: String },
    status: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'cancelled', 'fulfilled', 'shipped'],
      default: 'pending',
    },
    trackingNumber: { type: String },
    carrier: { type: String },
    statusHistory: [
      {
        status: { type: String },
        date: { type: Date, default: Date.now },
        note: { type: String },
      },
    ],
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

OrderSchema.index({ paymentIntentId: 1 });
OrderSchema.index({ user: 1 });

export const OrderModel = mongoose.model<IOrder>('Order', OrderSchema);
export default OrderModel;
