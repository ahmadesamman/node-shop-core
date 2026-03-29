import { Router } from 'express';
import { createPaymentIntent } from '../controllers/payment';
import { protect } from '../middleware/auth';
import * as paymentGatewayCtrl from '../controllers/paymentGateway';

const router = Router();

router.use(protect);

router.post('/create-intent', createPaymentIntent);
router.get('/gateways', paymentGatewayCtrl.getPaymentGateways);
router.post('/stripe', paymentGatewayCtrl.processStripePayment);
router.post('/paypal', paymentGatewayCtrl.processPayPalPayment);
router.post('/applepay', paymentGatewayCtrl.processApplePayPayment);

export default router;
