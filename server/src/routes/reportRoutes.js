import { Router } from 'express';
import { exportIncidentsCsv, getReportSummary } from '../controllers/reportController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.get('/summary', getReportSummary);
router.get('/export', exportIncidentsCsv);

export default router;
