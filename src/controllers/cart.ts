import { Request, Response } from 'express';
import { CartService } from '../services/cart';
import { StripeService } from '../services/stripe';
import { catchAsync } from '../utils/catchAsync';
import { validateBody } from '../utils/validate';
import {
  addToCartSchema,
  updateCartSchema,
  removeCartSchema,
  purchaseSchema,
} from '../schemas/cart';
import AppError from '../utils/appError';

type RequestWithUser = Request & { user?: { id?: string; role?: string } };

const getUserId = (req: RequestWithUser) => {
  if (!req.user || !req.user.id) throw new AppError('You are not logged in.', 401);
  return req.user.id as string;
};

export const addToCart = [
  validateBody(addToCartSchema),
  catchAsync(async (req: RequestWithUser, res: Response) => {
    const userId = getUserId(req);
    const { productId, variantId, quantity } = req.body;
    const cart = await CartService.addItem(userId, productId, variantId, quantity ?? 1);
    res.json({ status: 'success', data: { cart } });
  }),
];

export const updateCartItem = [
  validateBody(updateCartSchema),
  catchAsync(async (req: RequestWithUser, res: Response) => {
    const userId = getUserId(req);
    const { itemIdOrIndex, quantity } = req.body;
    const cart = await CartService.updateItem(userId, itemIdOrIndex as any, quantity);
    res.json({ status: 'success', data: { cart } });
  }),
];

export const removeCartItem = [
  validateBody(removeCartSchema),
  catchAsync(async (req: RequestWithUser, res: Response) => {
    const userId = getUserId(req);
    const { itemIdOrIndex } = req.body;
    const cart = await CartService.removeItem(userId, itemIdOrIndex as any);
    res.json({ status: 'success', data: { cart } });
  }),
];

export const purchaseCart = [
  validateBody(purchaseSchema),
  catchAsync(async (req: RequestWithUser, res: Response) => {
    const userId = getUserId(req);
    const { currency = 'usd', idempotencyKey, shippingAddressId, couponCode } = req.body;

    const { order } = await CartService.checkout(userId, {
      currency,
      shippingAddressId,
      couponCode,
    });

    let clientSecret: string | undefined;
    let paymentIntentId: string | undefined;
    if (typeof (StripeService as any).createPaymentIntent === 'function') {
      try {
        const piResult = await StripeService.createPaymentIntent({
          orderId: String(order._id),
          currency: order.currency || currency,
          idempotencyKey,
        });
        clientSecret = piResult.clientSecret;
        paymentIntentId = piResult.paymentIntentId;
      } catch (err: any) {
        throw new AppError('Payment initialization failed: ' + (err?.message ?? String(err)), 502);
      }
    }

    res.json({ status: 'success', data: { order, clientSecret, paymentIntentId } });
  }),
];
