import { Request, Response } from 'express';
import { StripeService } from '../services/stripe';
import { OrderModel } from '../models/order';
import { catchAsync } from '../utils/catchAsync';
import { logger } from '../utils/logger';
import { sendEmail } from '../services/email';
import User from '../models/User';
import AppError from '../utils/appError';

export const createPaymentIntent = catchAsync(async (req: Request, res: Response) => {
  const { orderId, idempotencyKey } = req.body;
  if (!orderId) return res.status(400).json({ error: 'orderId required' });

  const currentUserId = (req.user && ((req.user as any).id || (req.user as any)._id)) || null;
  if (!currentUserId) return res.status(401).json({ error: 'Unauthorized' });

  const order = await OrderModel.findById(orderId);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  if (String(order.user) !== String(currentUserId)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (order.status === 'paid') {
    return res.status(400).json({ error: 'Order is already paid' });
  }

  if (typeof order.amount !== 'number' || isNaN(order.amount) || order.amount <= 0) {
    return res.status(400).json({ error: 'Order has invalid amount' });
  }

  const currency = (order.currency || 'usd').toLowerCase();

  const stripeRequest = {
    orderId: String(order._id),
    currency,
    ...(idempotencyKey ? { idempotencyKey: String(idempotencyKey) } : {}),
  };

  const result = await StripeService.createPaymentIntent(stripeRequest);

  if (result?.paymentIntentId) {
    order.paymentIntentId = result.paymentIntentId;
    await order.save();
  }

  res.json({
    status: 'success',
    data: {
      clientSecret: result?.clientSecret,
      paymentIntentId: result?.paymentIntentId,
    },
  });
});

export const webhookHandler = catchAsync(async (req: Request, res: Response) => {
  const rawBody = (req as any).rawBody ?? (req.body as Buffer | string | undefined);
  const sig = (req.headers['stripe-signature'] as string) || '';

  if (!rawBody) {
    logger.error('Stripe webhook called without raw body');
    return res.status(400).send('No raw body');
  }
  if (!sig) {
    logger.error('Stripe webhook missing stripe-signature header');
    return res.status(400).send('Missing stripe-signature header');
  }

  let event: any;
  try {
    event = StripeService.constructEvent(rawBody as Buffer, sig);
  } catch (err: any) {
    logger.error({ err }, 'Stripe webhook signature verification failed');
    return res.status(400).send(`Webhook Error: ${err?.message || 'Invalid signature'}`);
  }

  try {
    switch (event.type) {
      case 'payment_intent.succeeded': {
        const pi: any = event.data.object;
        const metadataOrderId = pi.metadata?.orderId;
        let order = null;

        if (metadataOrderId) {
          order = await OrderModel.findById(metadataOrderId);
        }
        if (!order) {
          order = await OrderModel.findOne({ paymentIntentId: pi.id });
        }

        if (!order) {
          logger.warn(
            { paymentIntentId: pi.id, metadataOrderId },
            'Order not found for payment_intent.succeeded',
          );
          break;
        }

        if (order.status !== 'paid') {
          order.status = 'paid';
          order.paymentIntentId = pi.id;
          (order as any).paidAt = new Date();
          await order.save();
          logger.info({ orderId: order._id }, 'Order marked as paid via Stripe webhook');

          (async () => {
            try {
              const user = await User.findById(order.user);
              if (user && user.email) {
                await sendEmail({
                  email: user.email,
                  subject: 'Order Confirmed',
                  message: `Dear ${user.username || 'Customer'},\n\nYour order (ID: ${order._id}) has been confirmed. The total amount is ${order.currency.toUpperCase()} ${order.amount}.\n\nThank you for shopping with us!`,
                  html: `<p>Dear ${user.username || 'Customer'},</p>
                         <p>Your order (ID: <strong>${order._id}</strong>) has been confirmed. The total amount is <strong>${order.currency.toUpperCase()} ${order.amount}</strong>.</p>
                         <p>Thank you for shopping with us!</p>`,
                });
              }
            } catch (emailErr) {
              logger.error(
                { err: emailErr, orderId: order._id },
                'Failed to send order confirmation email',
              );
            }
          })();
        } else {
          logger.info(
            { orderId: order._id },
            'Stripe webhook received but order already marked paid',
          );
        }
        break;
      }

      case 'payment_intent.payment_failed': {
        const pi: any = event.data.object;
        const metadataOrderId = pi.metadata?.orderId;
        let order = null;

        if (metadataOrderId) {
          order = await OrderModel.findById(metadataOrderId);
        }
        if (!order) {
          order = await OrderModel.findOne({ paymentIntentId: pi.id });
        }

        if (!order) {
          logger.warn(
            { paymentIntentId: pi.id, metadataOrderId },
            'Order not found for payment_intent.payment_failed',
          );
          break;
        }

        order.status = 'failed';
        order.paymentIntentId = pi.id;
        (order as any).lastPaymentError = pi.last_payment_error?.message || undefined;
        await order.save();
        logger.info({ orderId: order._id }, 'Order marked as failed via Stripe webhook');

        (async () => {
          try {
            const user = await User.findById(order.user);
            if (user && user.email) {
              await sendEmail({
                email: user.email,
                subject: 'Payment Failed',
                message: `Dear ${user.username || 'Customer'},\n\nPayment for your order (ID: ${order._id}) has failed. Reason: ${order.lastPaymentError || 'Unknown'}.\n\nPlease try again or contact support.`,
                html: `<p>Dear ${user.username || 'Customer'},</p>
                       <p>Payment for your order (ID: <strong>${order._id}</strong>) has failed. Reason: <strong>${order.lastPaymentError || 'Unknown'}</strong>.</p>
                       <p>Please try again or contact support.</p>`,
              });
            }
          } catch (emailErr) {
            logger.error(
              { err: emailErr, orderId: order._id },
              'Failed to send payment failure email',
            );
          }
        })();
        break;
      }

      default:
        logger.info({ type: event.type }, 'Unhandled Stripe event type');
    }

    return res.json({ received: true });
  } catch (err: any) {
    logger.error({ err, eventType: event?.type }, 'Error handling Stripe webhook event');
    return res.status(500).send(`Webhook handler error: ${err?.message || 'internal error'}`);
  }
});

export default {
  createPaymentIntent,
  webhookHandler,
};
