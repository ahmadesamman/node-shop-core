import { Request, Response } from 'express';
import { OrderModel } from '../models/order';
import AppError from '../utils/appError';

export const guestCheckout = async (req: Request, res: Response) => {
  const { items, shippingAddress, email, paymentMethod, currency } = req.body;
  if (!items || !shippingAddress || !email || !paymentMethod || !currency) {
    throw new AppError('Missing required fields for guest checkout', 400);
  }
  const order = await OrderModel.create({
    user: null,
    items,
    shippingAddress,
    amount: 0, 
    currency,
    status: 'pending',
    metadata: { guestEmail: email, paymentMethod },
  });
  res.status(201).json({ status: 'success', data: { order } });
};

export const calculateTax = async (req: Request, res: Response) => {
  const { amount, country, state } = req.body;
  if (typeof amount !== 'number' || !country) {
    throw new AppError('Missing required fields for tax calculation', 400);
  }
  let taxRate = 0;
  if (country === 'US') taxRate = 0.1;
  else if (country === 'DE' || country === 'FR' || country === 'IT' || country === 'ES') taxRate = 0.2;
  const tax = amount * taxRate;
  res.json({ status: 'success', data: { tax, taxRate } });
};
