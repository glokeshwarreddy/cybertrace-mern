import { Router } from 'express';
import {
  archiveIncident,
  assignInvestigator,
  createIncident,
  getIncidentById,
  listIncidents,
  updateIncident,
  updateIncidentStatus,
} from '../controllers/incidentController.js';
import { uploadEvidence } from '../controllers/evidenceController.js';
import { createNote, listNotes } from '../controllers/noteController.js';
import { getIncidentActivity } from '../controllers/auditController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { evidenceUpload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  assignInvestigatorSchema,
  createIncidentSchema,
  createNoteSchema,
  updateIncidentSchema,
  updateStatusSchema,
} from '../validators/incidentValidator.js';
import { uploadEvidenceSchema } from '../validators/evidenceValidator.js';

const router = Router();

router.use(authenticate);

router.get('/', listIncidents);
router.post('/', validate(createIncidentSchema), createIncident);
router.get('/:id', getIncidentById);
router.patch('/:id', validate(updateIncidentSchema), updateIncident);
router.patch('/:id/status', validate(updateStatusSchema), updateIncidentStatus);
router.patch(
  '/:id/assign',
  authorize(ROLES.ADMIN),
  validate(assignInvestigatorSchema),
  assignInvestigator
);
router.patch('/:id/archive', authorize(ROLES.ADMIN), archiveIncident);

// Evidence upload nested under incident
router.post(
  '/:id/evidence',
  evidenceUpload.single('file'),
  validate(uploadEvidenceSchema),
  uploadEvidence
);

// Investigation notes nested under incident
router.get('/:id/notes', listNotes);
router.post('/:id/notes', validate(createNoteSchema), createNote);

// Incident activity timeline
router.get('/:id/activity', getIncidentActivity);

export default router;
