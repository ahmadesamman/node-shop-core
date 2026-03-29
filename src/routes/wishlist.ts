import { Router } from 'express';
import { protect } from '../middleware/auth';
import { getWishlist, addWishlistItem, removeWishlistItem } from '../controllers/wishlist';
import { validateBody } from '../utils/validate';
import { wishlistSchema } from '../schemas/wishlist';

const router = Router();

router.use(protect);

router.get('/', getWishlist);
router.post('/', validateBody(wishlistSchema), addWishlistItem);
router.delete('/:productId', removeWishlistItem);

export default router;
