import { Router } from 'express';
import { protect } from '../middleware/auth';
import {
  listAddresses,
  getAddress,
  createAddress,
  updateAddress,
  deleteAddress,
} from '../controllers/address';

const router = Router();
router.use(protect);

router.get('/', listAddresses);
router.get('/:id', getAddress);
router.post('/', createAddress);
router.patch('/:id', updateAddress);
router.delete('/:id', deleteAddress);

export default router;
