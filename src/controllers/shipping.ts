import { Request, Response } from 'express';

export const getShippingOptions = async (req: Request, res: Response) => {
  const { country, postalCode, items } = req.body;
  const options = [
    { id: 'standard', name: 'Standard Shipping', rate: 5.99, estimatedDays: 5 },
    { id: 'express', name: 'Express Shipping', rate: 14.99, estimatedDays: 2 },
    { id: 'overnight', name: 'Overnight Shipping', rate: 29.99, estimatedDays: 1 },
  ];
  res.json({ status: 'success', data: { options } });
};
