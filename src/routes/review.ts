import { Router } from 'express';
import {
  createReview,
  getReviews,
  getReview,
  updateReview,
  deleteReview,
} from '../controllers/review';
import { protect } from '../middleware/auth';

const router = Router();

router.get('/', getReviews);
router.get('/:id', getReview);

router.use(protect);
router.post('/', createReview);
router.patch('/:id', updateReview);
router.delete('/:id', deleteReview);

export default router;
