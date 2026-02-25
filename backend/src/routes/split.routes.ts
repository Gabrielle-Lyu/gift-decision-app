import { Router } from 'express';
import {
  createSplit,
  getSplit,
  updatePaymentStatus,
  updateSplit,
  getGroupSplitHistory,
} from '../controllers/split.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

router.post('/gift/:giftId', createSplit);
router.get('/:id', getSplit);
router.put('/:id', updateSplit);
router.put('/:splitId/payment/:paymentUserId', updatePaymentStatus);
router.get('/group/:groupId/history', getGroupSplitHistory);

export default router;
