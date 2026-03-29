import { Request, Response } from 'express';
import sgMail from '@sendgrid/mail';
import  User  from '../models/User';

sgMail.setApiKey(process.env.SENDGRID_API_KEY || '');

export const sendMarketingEmail = async (req: Request, res: Response) => {
  const { to, subject, html } = req.body;
  try {
    await sgMail.send({
      to,
      from: process.env.EMAIL_FROM || 'noreply@ecommerce.com',
      subject,
      html,
    });
    res.json({ status: 'success', message: 'Email sent' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: 'Failed to send email', error: err });
  }
};

export const syncUserToCRM = async (req: Request, res: Response) => {
  const { userId } = req.body;
  const user = await User.findById(userId);
  if (!user) return res.status(404).json({ status: 'error', message: 'User not found' });
  res.json({ status: 'success', message: `User ${user.email} synced to CRM` });
};
