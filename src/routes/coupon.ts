import { Router } from 'express';
import { protect, restrictTo } from '../middleware/auth';
import {
  createCoupon,
  getCoupons,
  getCoupon,
  updateCoupon,
  deleteCoupon,
} from '../controllers/coupon';

const router = Router();

router.use(protect, restrictTo('admin'));

router.get('/', getCoupons);
router.get('/:id', getCoupon);
router.post('/', createCoupon);
router.patch('/:id', updateCoupon);
router.delete('/:id', deleteCoupon);

export default router;
