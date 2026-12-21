import { Router } from 'express';
import { verifyToken, verifyUser } from '../../middlewares/auth.middleware.js';
import { harvestAssistant } from './ai.controller.js';

const router = Router();

router.post('/ai/assistant', verifyToken, verifyUser, harvestAssistant);

export default router;