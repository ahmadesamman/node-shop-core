import { Request, Response } from 'express';

const supportedCurrencies = ['USD', 'EUR', 'GBP', 'JPY', 'CNY', 'INR', 'SAR'];
const rates = {
  USD: 1,
  EUR: 0.93,
  GBP: 0.8,
  JPY: 151.5,
  CNY: 7.2,
  INR: 83.1,
  SAR: 3.75,
};

export const convertCurrency = (req: Request, res: Response) => {
  const { amount, from, to } = req.body;
  if (!supportedCurrencies.includes(from) || !supportedCurrencies.includes(to)) {
    return res.status(400).json({ status: 'error', message: 'Unsupported currency' });
  }
  const usdAmount = Number(amount) / rates[from];
  const converted = usdAmount * rates[to];
  res.json({ status: 'success', data: { amount: converted, currency: to } });
};

export const getSupportedCurrencies = (req: Request, res: Response) => {
  res.json({ status: 'success', data: supportedCurrencies });
};
