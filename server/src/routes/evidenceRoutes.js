import { Router } from 'express';
import {
  downloadEvidence,
  getEvidenceById,
  listEvidence,
  verifyEvidenceIntegrity,
} from '../controllers/evidenceController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', listEvidence);
router.get('/:id', getEvidenceById);
router.get('/:id/download', downloadEvidence);
router.post('/:id/verify', verifyEvidenceIntegrity);

export default router;
