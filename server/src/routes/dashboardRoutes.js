import { Router } from 'express';
import { getDashboardStats, getDashboardTrends } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.get('/stats', getDashboardStats);
router.get('/trends', getDashboardTrends);

export default router;
