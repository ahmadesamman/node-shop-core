import { Router } from 'express';
import { protect } from '../middleware/auth';
import * as cartCtrl from '../controllers/cart';

const router = Router();

router.use(protect);

router.post('/add', ...cartCtrl.addToCart);
router.post('/update', ...cartCtrl.updateCartItem);
router.post('/remove', ...cartCtrl.removeCartItem);
router.post('/purchase', ...cartCtrl.purchaseCart);

export default router;
