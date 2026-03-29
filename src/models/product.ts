import mongoose, { Document, Schema, Types, Model } from 'mongoose';

export interface IVariant {
  _id?: Types.ObjectId;
  color?: string;
  size?: string;
  sku?: string;
  price?: number;
  stock: number;
  images?: string[];
  videoUrl?: string;
  model3dUrl?: string;
  metadata?: Record<string, any>;
}

export interface IProduct extends Document {
  name: string;
  slug: string;
  description?: string;
  basePrice: number;
  sku?: string;
  categories: Types.ObjectId[];
  images: string[];
  videos?: string[];
  models3d?: string[];
  tags: string[];
  attributes?: Record<string, any>;
  variants: IVariant[];
  stock?: number;
  archived?: boolean;
  metaTitle?: string;
  metaDescription?: string;
  metaKeywords?: string[];
  structuredData?: Record<string, any>;
  createdAt?: Date;
  updatedAt?: Date;

  getVariantById?: (variantId: string | Types.ObjectId) => IVariant | null;
}

const VariantSchema = new Schema<IVariant>(
  {
    color: { type: String, trim: true, index: true },
    size: { type: String, trim: true, index: true },
    sku: { type: String, trim: true },
    price: { type: Number, min: 0 },
    stock: { type: Number, required: true, default: 0, min: 0 },
    images: [{ type: String }],
    videoUrl: { type: String },
    model3dUrl: { type: String },
    metadata: { type: Schema.Types.Mixed },
  },
  { _id: true },
);

const ProductSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, index: true, unique: true, lowercase: true },
    description: { type: String },
    basePrice: { type: Number, required: true, min: 0 },
    sku: { type: String, trim: true },
    categories: [{ type: Schema.Types.ObjectId, ref: 'Category', index: true }],
    images: [{ type: String }],
    videos: [{ type: String }],
    models3d: [{ type: String }],
    tags: [{ type: String, index: true }],
    attributes: { type: Schema.Types.Mixed },
    variants: { type: [VariantSchema], default: [] },
    stock: { type: Number, default: 0, min: 0 },
    archived: { type: Boolean, default: false },
    metaTitle: { type: String },
    metaDescription: { type: String },
    metaKeywords: [{ type: String }],
    structuredData: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

ProductSchema.index({ name: 'text', description: 'text', tags: 'text' });

function simpleSlugify(input: string) {
  return input
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\-_\s]/g, '')
    .replace(/\s+/g, '-')
    .replace(/\-+/g, '-')
    .replace(/^\-+|\-+$/g, '');
}

ProductSchema.pre<IProduct>('validate', async function (next) {
  if (!this.slug && this.name) {
    this.slug = simpleSlugify(this.name);
  }
  next();
});

ProductSchema.methods.getVariantById = function (variantId: string | Types.ObjectId) {
  if (!variantId) return null;
  const self: any = this;
  if (!self.variants) return null;

  if (typeof self.variants.id === 'function') {
    return self.variants.id(variantId) as IVariant | null;
  }

  const vid = typeof variantId === 'string' ? variantId : String(variantId);
  const found = (self.variants as IVariant[]).find(
    (v: IVariant) => String((v._id as Types.ObjectId) ?? '') === vid,
  );
  return found ?? null;
};

export const ProductModel: Model<IProduct> = mongoose.model<IProduct>('Product', ProductSchema);
export default ProductModel;
