import { Router } from 'express';
import { 
  createGroup, 
  getUserGroups, 
  getGroup, 
  joinGroup, 
  updateGroup, 
  leaveGroup 
} from '../controllers/group.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

router.post('/', createGroup);
router.get('/', getUserGroups);
router.get('/:id', getGroup);
router.post('/:id/join', joinGroup);
router.put('/:id', updateGroup);
router.delete('/:id/leave', leaveGroup);

export default router;
