import sgMail from '@sendgrid/mail';
import AppError from '../utils/appError';

export interface SendEmailOpts {
  email: string;
  subject: string;
  message: string;
  html?: string;
  from?: string;
}

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
const DEFAULT_FROM = process.env.SENDGRID_FROM_EMAIL;

if (!SENDGRID_API_KEY) {
  throw new AppError('Missing SENDGRID_API_KEY environment variable', 500);
}
if (!DEFAULT_FROM) {
  throw new AppError('SENDGRID_FROM_EMAIL not set', 500);
}
sgMail.setApiKey(SENDGRID_API_KEY);

export const sendEmail = async (opts: SendEmailOpts): Promise<void> => {
  const msg = {
    to: opts.email,
    from: opts.from || DEFAULT_FROM!,
    subject: opts.subject,
    text: opts.message,
    html: opts.html,
  };
  await sgMail.send(msg);
};
