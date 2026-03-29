import { Router } from 'express';
import { protect, restrictTo } from '../middleware/auth';
import * as productCtrl from '../controllers/product';
import * as inventoryCtrl from '../controllers/inventory';
import multer from 'multer';
import * as uploadCtrl from '../controllers/upload';
const upload = multer({ dest: 'uploads/' });


import * as recommendCtrl from '../controllers/recommendation';
const router = Router();

router.get('/', ...productCtrl.getProducts);
router.get('/:id', productCtrl.getProductById);

router.get('/recommendations/user', recommendCtrl.getUserRecommendations);
router.get('/recommendations/popular', recommendCtrl.getPopularProducts);

router.get('/admin/inventory/low-stock', restrictTo('admin'), inventoryCtrl.getLowStockProducts);
router.post('/admin/inventory/bulk-update', restrictTo('admin'), inventoryCtrl.bulkUpdateStock);
router.get('/admin/inventory/report', restrictTo('admin'), inventoryCtrl.getInventoryReport);

router.use(protect);

router.post('/', restrictTo('admin'), ...productCtrl.addProduct);
router.patch('/:productId/variant/:variantId/stock', restrictTo('admin'), productCtrl.editStock);
router.post(
  '/:productId/images',
  restrictTo('admin'),
  upload.array('images', 5),
  uploadCtrl.uploadProductImages,
);

export default router;
