import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IWishlistItem {
  product: Types.ObjectId;
  addedAt: Date;
}

export interface IWishlist extends Document {
  user: Types.ObjectId;
  items: IWishlistItem[];
  createdAt: Date;
  updatedAt: Date;
}

const WishlistItemSchema = new Schema<IWishlistItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    addedAt: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

const WishlistSchema = new Schema<IWishlist>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    items: { type: [WishlistItemSchema], default: [] },
  },
  { timestamps: true },
);

WishlistSchema.index({ user: 1 }, { unique: true });

export const WishlistModel = mongoose.model<IWishlist>('Wishlist', WishlistSchema);
export default WishlistModel;
