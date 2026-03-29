import Stripe from 'stripe';
import AppError from '../utils/appError';
import { OrderModel } from '../models/order';

const stripeSecret = process.env.STRIPE_SECRET_KEY;
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
export const stripeInstance = stripeSecret ? new Stripe(stripeSecret) : null;

export const StripeService = {
  async createPaymentIntent({
    orderId,
    currency,
    idempotencyKey,
  }: {
    orderId: string;
    currency: string;
    idempotencyKey?: string;
  }) {
    if (!stripeInstance) throw new AppError('Stripe not configured.', 500);
    const order = await OrderModel.findById(orderId);
    if (!order) throw new AppError('Order not found.', 404);
    if (order.status !== 'pending') {
      throw new AppError(`Order not payable: status is ${order.status}`, 400);
    }

    const paymentIntent = await stripeInstance.paymentIntents.create(
      {
        amount: Math.round(order.amount * 100),
        currency,
        metadata: { orderId },
      },
      { idempotencyKey },
    );
    order.paymentIntentId = paymentIntent.id;
    await order.save();
    return { clientSecret: paymentIntent.client_secret!, paymentIntentId: paymentIntent.id };
  },

  constructEvent(rawBody: Buffer, sig: string) {
    if (!stripeInstance) throw new AppError('Stripe not configured.', 500);
    if (!webhookSecret) throw new AppError('Stripe webhook secret not set.', 500);
    return stripeInstance.webhooks.constructEvent(rawBody, sig, webhookSecret);
  },
};
