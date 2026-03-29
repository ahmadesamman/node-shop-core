import { Router } from 'express';
import { protect, restrictTo } from '../middleware/auth';
import * as catCtrl from '../controllers/category';

const router = Router();

router.get('/', catCtrl.listCategories);

router.use(protect);
router.post('/', restrictTo('admin'), ...catCtrl.createCategory);
router.post('/add-sub', restrictTo('admin'), ...catCtrl.addSubcategory);
router.patch('/:id', restrictTo('admin'), ...catCtrl.updateCategory);
router.delete('/:id', restrictTo('admin'), catCtrl.deleteCategory);

export default router;
