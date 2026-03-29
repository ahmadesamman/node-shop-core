import { Router } from 'express';
import { protect, restrictTo } from '../middleware/auth';
import { getAllUsers, getUserById, updateUser, deleteUser } from '../controllers/user';
import { getSalesStats, getOrderStats, getTopProducts, getUserStats } from '../controllers/adminAnalytics';
import { cacheSet, cacheGet, startBackgroundJob } from '../controllers/cacheJob';
import { sendMarketingEmail, syncUserToCRM } from '../controllers/marketing';
import { runTests, runLint, runBuild } from '../controllers/ciCd';
import { logEvent, getHealth } from '../controllers/monitoring';
import { getTranslation } from '../controllers/i18n';
import { convertCurrency, getSupportedCurrencies } from '../controllers/currency';

const router = Router();
router.use(protect, restrictTo('admin'));

router.get('/users', getAllUsers);
router.get('/users/:id', getUserById);
router.patch('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

router.get('/analytics/sales', getSalesStats);
router.get('/analytics/orders', getOrderStats);
router.get('/analytics/top-products', getTopProducts);
router.get('/analytics/users', getUserStats);

router.post('/cache/set', cacheSet);
router.get('/cache/get', cacheGet);

router.post('/background-job', startBackgroundJob);

router.post('/marketing/email', sendMarketingEmail);

router.post('/crm/sync', syncUserToCRM);

router.post('/cicd/test', runTests);
router.post('/cicd/lint', runLint);
router.post('/cicd/build', runBuild);

router.post('/monitor/log', logEvent);
router.get('/monitor/health', getHealth);

router.get('/i18n/translate', getTranslation);

router.post('/currency/convert', convertCurrency);
router.get('/currency/list', getSupportedCurrencies);

export default router;
