import express from 'express';
import {
  signUp,
  login,
  activateAccount,
  resendActivationToken,
  changePassword,
  logout,
  logoutAllDevices,
  forgotPassword,
  resetPassword,
} from '../controllers/auth';
import { protect } from '../middleware/auth';
import { refresh } from '../controllers/refreshToken';
import { signupLimiter, loginLimiter, authGeneralLimiter } from '../middleware/rateLimiter';

const router = express.Router();

router.use(authGeneralLimiter);

router.post('/signup', signupLimiter, signUp);
router.post('/login', loginLimiter, login);
router.get('/refresh', refresh);
router.get('/activate/:token', activateAccount);
router.post('/resend-activation', resendActivationToken);

router.post('/forgot-password', forgotPassword);
router.patch('/reset-password/:token', resetPassword);

router.patch('/change-password', protect, changePassword);
router.post('/logout', protect, logout);
router.post('/logout-all', protect, logoutAllDevices);

export default router;
