import { Router } from 'express';
import { issueJwtFromSession } from './auth.controller.js';

const router = Router();

router.post('/', issueJwtFromSession);

export default router;