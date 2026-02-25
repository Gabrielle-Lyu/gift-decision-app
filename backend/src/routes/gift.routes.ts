import { Router } from 'express';
import {
  generateGiftSuggestions,
  addCustomGift,
  getBirthdayGifts,
  voteForGift,
  removeVote,
  getVotingResults,
  updateGift,
  deleteGift,
} from '../controllers/gift.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

router.post('/birthday/:birthdayId/generate', generateGiftSuggestions);
router.post('/birthday/:birthdayId', addCustomGift);
router.get('/birthday/:birthdayId', getBirthdayGifts);
router.get('/birthday/:birthdayId/results', getVotingResults);
router.post('/:id/vote', voteForGift);
router.delete('/:id/vote', removeVote);
router.put('/:id', updateGift);
router.delete('/:id', deleteGift);

export default router;
