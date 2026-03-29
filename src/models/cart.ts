import mongoose, { Document, Schema, Types, Model } from 'mongoose';

export interface ICartItem {
  _id?: Types.ObjectId;
  product: Types.ObjectId;
  variantId?: Types.ObjectId;
  quantity: number;
  priceSnapshot: number;
  nameSnapshot: string;
  metadata?: any;
}

export interface ICart extends Document {
  user: Types.ObjectId | string;
  items: ICartItem[];
  createdAt: Date;
  updatedAt: Date;
}

export const CartItemSchema = new Schema<ICartItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variantId: { type: Schema.Types.ObjectId },
    quantity: { type: Number, required: true },
    priceSnapshot: { type: Number, required: true },
    nameSnapshot: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed },
  },
  { _id: true },
);

const CartSchema = new Schema<ICart>(
  {
    user: { type: Schema.Types.ObjectId, required: true, ref: 'User', index: true },
    items: { type: [CartItemSchema], default: [] },
  },
  { timestamps: true },
);

CartSchema.index({ user: 1 });

export const CartModel: Model<ICart> = mongoose.model<ICart>('Cart', CartSchema);
export default CartModel;
