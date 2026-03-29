import { Request, Response } from 'express';
import AppError from '../utils/appError';

export const getPaymentGateways = async (req: Request, res: Response) => {
  res.json({
    status: 'success',
    data: {
      gateways: [
        { name: 'Stripe', enabled: true },
        { name: 'PayPal', enabled: true },
        { name: 'Apple Pay', enabled: false },
      ],
    },
  });
};

export const processStripePayment = async (req: Request, res: Response) => {
  res.json({ status: 'success', message: 'Stripe payment processed (mock)' });
};

export const processPayPalPayment = async (req: Request, res: Response) => {
  res.json({ status: 'success', message: 'PayPal payment processed (mock)' });
};

export const processApplePayPayment = async (req: Request, res: Response) => {
  res.json({ status: 'success', message: 'Apple Pay payment processed (mock)' });
};
