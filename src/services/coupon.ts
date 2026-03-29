import { CouponModel } from '../models/coupon';
import AppError from '../utils/appError';

const ALLOWED_FIELDS = ['code', 'discount', 'type', 'maxUses', 'expiresAt', 'active', 'metadata'];

function pickAllowed(data: any) {
  const out: Record<string, any> = {};
  if (!data || typeof data !== 'object') return out;
  for (const k of ALLOWED_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(data, k)) {
      out[k] = data[k];
    }
  }
  return out;
}

function normalizeCouponFields(obj: any) {
  if (obj.discount !== undefined) {
    obj.discount = Number(obj.discount);
    if (Number.isNaN(obj.discount) || obj.discount < 0) {
      throw new AppError('Invalid discount value', 400);
    }
  }

  if (obj.maxUses !== undefined) {
    obj.maxUses = Number(obj.maxUses);
    if (Number.isNaN(obj.maxUses) || obj.maxUses < 0) {
      throw new AppError('Invalid maxUses value', 400);
    }
  }

  if (obj.expiresAt !== undefined) {
    const d = new Date(obj.expiresAt);
    if (Number.isNaN(d.getTime())) throw new AppError('Invalid expiresAt date', 400);
    obj.expiresAt = d;
  }

  if (obj.active !== undefined) {
    obj.active = Boolean(obj.active);
  }

  return obj;
}

export const CouponService = {
  async createCoupon(data: any) {
    const allowed = pickAllowed(data);
    normalizeCouponFields(allowed);

    if (!allowed.code) throw new AppError('Coupon code is required.', 400);
    const existing = await CouponModel.findOne({ code: allowed.code }).lean();
    if (existing) {
      throw new AppError('Coupon code already exists.', 409);
    }

    const doc = {
      ...allowed,
      usedCount: 0,
      active: typeof allowed.active === 'boolean' ? allowed.active : true,
    } as any;

    const created = await CouponModel.create(doc);
    return created.toObject ? created.toObject() : created;
  },

  async getAllCoupons(opts?: { active?: boolean; page?: number; limit?: number }) {
    const page = Math.max(1, opts?.page ?? 1);
    const limit = Math.max(1, Math.min(opts?.limit ?? 100, 1000));
    const skip = (page - 1) * limit;

    const filter: any = {};
    if (opts?.active !== undefined) filter.active = opts.active;

    const [coupons, total] = await Promise.all([
      CouponModel.find(filter).skip(skip).limit(limit).lean(),
      CouponModel.countDocuments(filter),
    ]);

    return { coupons, total };
  },

  async getCouponById(id: string) {
    return await CouponModel.findById(id).lean();
  },

  async getCouponByCode(code: string) {
    return await CouponModel.findOne({ code }).lean();
  },

  async updateCoupon(id: string, data: any) {
    const coupon = await CouponModel.findById(id);
    if (!coupon) throw new AppError('Coupon not found', 404);

    const allowed = pickAllowed(data);
    normalizeCouponFields(allowed);

    if (allowed.maxUses !== undefined) {
      const newMax = Number(allowed.maxUses);
      if (!Number.isNaN(newMax) && coupon.usedCount !== undefined && coupon.usedCount > newMax) {
        throw new AppError('Cannot set maxUses smaller than current used count.', 400);
      }
    }

    Object.assign(coupon, allowed);
    const saved = await coupon.save();
    return saved.toObject ? saved.toObject() : saved;
  },

  async deleteCoupon(id: string) {
    const coupon = await CouponModel.findById(id);
    if (!coupon) throw new AppError('Coupon not found', 404);

    if ((coupon.usedCount ?? 0) > 0) {
      throw new AppError('Cannot delete coupon that has been used.', 400);
    }

    await coupon.deleteOne();
  },
};
