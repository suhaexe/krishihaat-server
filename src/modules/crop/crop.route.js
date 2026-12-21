import { Router } from 'express';
import { verifyAdmin, verifyToken } from '../../middlewares/auth.middleware.js';
import {
  createCrop,
  deleteCrop,
  getCrops,
  updateCrop,
} from './crop.controller.js';

const router = Router();

router.get('/crops', getCrops);

router.post('/crops', verifyToken, verifyAdmin, createCrop);
router.patch('/crops/:id', verifyToken, verifyAdmin, updateCrop);
router.delete('/crops/:id', verifyToken, verifyAdmin, deleteCrop);

export default router;