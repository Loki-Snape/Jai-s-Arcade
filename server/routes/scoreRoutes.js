import express from 'express';
import { getLeaderboard, submitScore } from '../controllers/scoreController.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/:game_id', getLeaderboard);
router.post('/', verifyToken, submitScore);

export default router;
