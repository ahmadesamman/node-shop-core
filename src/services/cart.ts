import { CartModel } from '../models/cart';
import ProductModel from '../models/product';
import { OrderModel } from '../models/order';
import mongoose, { Types } from 'mongoose';
import { logger } from '../utils/logger';
import { sendEmail } from './email';
import { AddressService } from './address';
import { CouponModel } from '../models/coupon';
import AppError from '../utils/appError';
import { io } from '../server';

export const CartService = {
  async getCartByUser(userId: string) {
    let cart = await CartModel.findOne({ user: userId });
    if (!cart) cart = await CartModel.create({ user: userId, items: [] } as any);
    return cart;
  },

  async addItem(userId: string, productId: string, variantId?: string, qty = 1) {
    const product = await ProductModel.findById(productId);
    if (!product) throw new AppError('Product not found.', 404);

    const variant = variantId
      ? (product.variants.find((v: any) => String(v._id) === String(variantId)) as any)
      : null;

    const price = variant?.price ?? product.basePrice;
    const name = product.name;

    const cart = await CartService.getCartByUser(userId);

    const existing = cart.items.find(
      (i) =>
        String(i.product) === String(productId) &&
        String(i.variantId || '') === String(variantId || ''),
    );

    if (existing) {
      existing.quantity += qty;
    } else {
      const productObjId = new Types.ObjectId(productId);
      const variantObjId = variantId ? new Types.ObjectId(variantId) : undefined;

      (cart as any).items.push({
        product: productObjId,
        name,
        variantId: variantObjId,
        priceSnapshot: price,
        quantity: qty,
      } as any);
    }
    await cart.save();
    return cart;
  },

  async updateItem(userId: string, itemIdOrIndex: string | number, quantity: number) {
    const cart = await CartService.getCartByUser(userId);
    if (typeof itemIdOrIndex === 'number') {
      if (itemIdOrIndex < 0 || itemIdOrIndex >= cart.items.length) {
        throw new AppError('Invalid cart index.', 400);
      }
      if (quantity <= 0) {
        throw new AppError('Quantity must be positive.', 400);
      }
      cart.items[itemIdOrIndex].quantity = quantity;
    } else {
      const item = cart.items.find((i) => String(i._id) === String(itemIdOrIndex));
      if (!item) throw new AppError('Cart item not found.', 404);
      if (quantity <= 0) {
        throw new AppError('Quantity must be positive.', 400);
      }
      item.quantity = quantity;
    }
    await cart.save();
    return cart;
  },

  async removeItem(userId: string, itemIdOrIndex: string | number) {
    const cart = await CartService.getCartByUser(userId);
    if (typeof itemIdOrIndex === 'number') {
      if (itemIdOrIndex < 0 || itemIdOrIndex >= cart.items.length) {
        throw new AppError('Invalid cart index.', 400);
      }
      cart.items.splice(itemIdOrIndex, 1);
    } else {
      const initialLength = cart.items.length;
      cart.items = cart.items.filter((i) => String(i._id) !== String(itemIdOrIndex));
      if (cart.items.length === initialLength) {
        throw new AppError('Cart item not found.', 404);
      }
    }
    await cart.save();
    return cart;
  },

  async checkout(
    userId: string,
    {
      currency = 'usd',
      shippingAddressId,
      couponCode,
    }: { currency?: string; shippingAddressId?: string; couponCode?: string } = {},
  ) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const cart = await CartModel.findOne({ user: userId }).session(session);
      if (!cart || cart.items.length === 0) {
        throw new AppError('Cart is empty.', 400);
      }

      const updatedVariants: { productId: string; variantId: string; remaining: number }[] = [];

      for (const item of cart.items) {
        const productId = String(item.product);
        const variantId = item.variantId ? String(item.variantId) : undefined;
        const qty = item.quantity;

        if (variantId) {
          const prodDoc = await ProductModel.findOneAndUpdate(
            { _id: productId, 'variants._id': variantId, 'variants.stock': { $gte: qty } },
            { $inc: { 'variants.$.stock': -qty } },
            { session, new: true },
          );
          if (!prodDoc) throw new AppError('Insufficient variant stock.', 400);

          const updatedVariant =
            (prodDoc as any).getVariantById?.(variantId) ??
            (prodDoc.variants.find((v: any) => String(v._id) === String(variantId)) as any);
          if (!updatedVariant) throw new AppError('Variant not found after update.', 500);

          updatedVariants.push({
            productId,
            variantId,
            remaining: updatedVariant.stock,
          });
          (item as any).priceSnapshot = updatedVariant.price ?? (item as any).priceSnapshot;
        } else {
          const prod = await ProductModel.findOneAndUpdate(
            { _id: productId, stock: { $gte: qty } },
            { $inc: { stock: -qty } },
            { session, new: true },
          );
          if (!prod) throw new AppError('Insufficient product stock.', 400);

          const remainingStock = (prod.stock ?? 0) as number;
          updatedVariants.push({ productId, variantId: '', remaining: remainingStock });
          (item as any).priceSnapshot = prod.basePrice;
        }
      }

      const itemsForOrder = await Promise.all(
        cart.items.map(async (it) => {
          const prod = await ProductModel.findById(it.product).session(session);
          const productName = prod?.name ?? (it as any).name ?? 'Unknown Product';
          return {
            product: it.product,
            variantId: it.variantId,
            quantity: it.quantity,
            price: (it as any).priceSnapshot ?? 0,
            name: productName,
          };
        }),
      );

      const createdOrders = await OrderModel.create(
        [
          {
            user: cart.user,
            items: itemsForOrder,
            amount: 0,
            shippingCost: 0,
            currency,
            status: 'pending',
            couponCode: undefined,
            discount: 0,
          },
        ],
        { session },
      );
      const createdOrder = createdOrders[0];

      let amount = itemsForOrder.reduce((sum, it) => sum + (it.price ?? 0) * it.quantity, 0);
      let discount = 0;
      if (couponCode) {
        const couponQuery: any = { code: couponCode, active: true };
        couponQuery.$or = [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }];

        const coupon = await CouponModel.findOne(couponQuery).session(session);
        if (!coupon) {
          throw new AppError('Invalid or expired coupon code.', 400);
        }
        if (coupon.maxUses && (coupon.usedCount ?? 0) >= coupon.maxUses) {
          throw new AppError('Coupon usage limit reached.', 400);
        }

        await CouponModel.updateOne(
          {
            _id: coupon._id,
            $expr: {
              $lt: [{ $ifNull: ['$usedCount', 0] }, { $ifNull: [coupon.maxUses, Infinity] }],
            },
          },
          { $inc: { usedCount: 1 } },
          { session },
        );

        discount = (amount * coupon.discount) / 100;
        createdOrder.couponCode = coupon.code;
      }
      createdOrder.discount = discount;

      const shippingCost = Number(process.env.DEFAULT_SHIPPING_COST ?? 10);
      createdOrder.shippingCost = shippingCost;
      createdOrder.amount = amount - discount + shippingCost;

      if (shippingAddressId) {
        const address = await AddressService.getAddressById(shippingAddressId, userId);
        if (!address) {
          throw new AppError('Shipping address not found or unauthorized.', 404);
        }

        createdOrder.shippingAddress = {
          fullName: (address as any).fullName ?? (address as any).name ?? '',
          addressLine1: (address as any).addressLine1 ?? (address as any).line1 ?? '',
          addressLine2: (address as any).addressLine2 ?? (address as any).line2 ?? '',
          city: (address as any).city ?? '',
          state: (address as any).state ?? '',
          postalCode: (address as any).postalCode ?? (address as any).zip ?? '',
          country: (address as any).country ?? '',
          phone: (address as any).phone ?? '',
        } as any;
      }

      await createdOrder.save({ session });

      cart.items = [];
      await cart.save({ session });

      await session.commitTransaction();
      session.endSession();

      const LOW_STOCK_THRESHOLD = Number(process.env.LOW_STOCK_THRESHOLD ?? 5);
      const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@example.com';
      for (const uv of updatedVariants) {
        if (uv.remaining <= LOW_STOCK_THRESHOLD) {
          sendEmail({
            email: adminEmail,
            subject: 'Low Stock Alert',
            text: `Product ${uv.productId} variant ${uv.variantId} stock is low (${uv.remaining}).`,
          }).catch((err) => {
            logger.warn({ err, uv }, 'Failed to send low-stock email (ignored)');
          });
          try {
            io.emit('lowStock', uv);
          } catch (emitErr) {
            logger.warn({ emitErr }, 'Failed to emit low-stock event (ignored)');
          }
        }
      }

      return { order: createdOrder };
    } catch (error) {
      await session.abortTransaction();
      session.endSession();
      throw error;
    }
  },
};
