import express from 'express';
import { protect } from '../middleware/auth';
import { IUser } from '../models/User';
import { updateMe } from '../controllers/user';
import * as paymentProfileCtrl from '../controllers/paymentProfile';
import * as securityCtrl from '../controllers/security';
import * as gdprCtrl from '../controllers/gdpr';
import * as loyaltyCtrl from '../controllers/loyalty';

const router = express.Router();

router.post('/me/2fa/setup', protect, securityCtrl.setup2FA);
router.post('/me/2fa/verify', protect, securityCtrl.verify2FA);
router.get('/me/audit-logs', protect, securityCtrl.getAuditLogs);
router.get('/me/export', protect, gdprCtrl.exportUserData);
router.delete('/me/delete', protect, gdprCtrl.deleteUserData);
router.get('/me/loyalty', protect, loyaltyCtrl.getLoyaltyPoints);
router.post('/me/loyalty/add', protect, loyaltyCtrl.addLoyaltyPoints);
router.post('/me/loyalty/redeem', protect, loyaltyCtrl.redeemLoyaltyPoints);

router.use(protect);

router.get('/me', (req, res) => {
  const user = req.user as IUser;
  res.status(200).json({
    status: 'success',
    data: {
      user: {
        id: user._id,
        name: user.username,
        email: user.email,
        role: user.role,
      },
    },
  });
});

router.get('/me/payment-methods', protect, paymentProfileCtrl.getPaymentMethods);
router.post('/me/payment-methods', protect, paymentProfileCtrl.addPaymentMethod);
router.delete('/me/payment-methods/:last4', protect, paymentProfileCtrl.removePaymentMethod);

router.get('/me/address-book', protect, paymentProfileCtrl.getAddressBook);
router.post('/me/address-book', protect, paymentProfileCtrl.addAddressBookEntry);
router.delete('/me/address-book/:label', protect, paymentProfileCtrl.removeAddressBookEntry);

router.patch('/update', updateMe);

export default router;
