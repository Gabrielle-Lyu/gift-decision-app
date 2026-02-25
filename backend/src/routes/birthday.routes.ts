import { Router } from 'express';
import { 
  addBirthday, 
  getBirthday,
  getGroupBirthdays, 
  updateBirthday, 
  deleteBirthday,
  getCalendar 
} from '../controllers/birthday.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

router.post('/group/:groupId', addBirthday);
router.get('/group/:groupId', getGroupBirthdays);
router.get('/group/:groupId/calendar', getCalendar);
router.get('/:id', getBirthday);
router.put('/:id', updateBirthday);
router.delete('/:id', deleteBirthday);

export default router;
