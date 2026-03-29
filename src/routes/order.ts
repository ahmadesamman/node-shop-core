
import { Router } from 'express';
import { protect, restrictTo } from '../middleware/auth';
import * as orderCtrl from '../controllers/order';
import * as guestCheckoutCtrl from '../controllers/guestCheckout';
import * as shippingCtrl from '../controllers/shipping';

const router = Router();
router.post('/shipping-options', shippingCtrl.getShippingOptions);
router.use(protect);

router.get('/', orderCtrl.getOrders);
router.get('/:id', orderCtrl.getOrderById);

router.post('/guest-checkout', guestCheckoutCtrl.guestCheckout);
router.post('/tax', guestCheckoutCtrl.calculateTax);

router.patch('/:id/status', restrictTo('admin'), orderCtrl.updateOrderStatus);
router.patch('/:id/cancel', orderCtrl.cancelOrder);

export default router;
