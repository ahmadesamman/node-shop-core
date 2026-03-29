import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';

import authRouter from './routes/auth';
import userRouter from './routes/user';
import productRouter from './routes/product';
import categoryRouter from './routes/category';
import cartRouter from './routes/cart';
import orderRouter from './routes/order';
import paymentRouter from './routes/payment';
import reviewsRouter from './routes/review';
import addressRouter from './routes/address';
import wishlistRouter from './routes/wishlist';
import couponsRouter from './routes/coupon';
import adminRouter from './routes/admin';
import { webhookHandler } from './controllers/payment';
import { globalErrorHandler } from './controllers/error';

const app = express();

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(cookieParser());

app.post('/api/v1/payments/webhook', express.raw({ type: 'application/json' }), webhookHandler);

app.use(express.json());

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/products', productRouter);
app.use('/api/v1/categories', categoryRouter);
app.use('/api/v1/cart', cartRouter);
app.use('/api/v1/orders', orderRouter);
app.use('/api/v1/payments', paymentRouter);
app.use('/api/v1/reviews', reviewsRouter);
app.use('/api/v1/address', addressRouter);
app.use('/api/v1/wishlist', wishlistRouter);
app.use('/api/v1/coupons', couponsRouter);
app.use('/api/v1/admin', adminRouter);

app.use(globalErrorHandler);

export default app;
