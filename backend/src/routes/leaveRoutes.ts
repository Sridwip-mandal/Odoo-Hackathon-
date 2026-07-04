// src/routes/leaveRoutes.ts
import { Router } from 'express';
import { applyLeave, approveRejectLeave, getLeaves } from '../controllers/leaveController';
import { protect, restrictTo } from '../middlewares/auth';
import { validate } from '../middlewares/validation';
import { applyLeaveSchema, approveLeaveSchema } from '../utils/validationSchemas';

const router = Router();

// Apply auth protection globally
router.use(protect);

router.post('/', validate(applyLeaveSchema), applyLeave);
router.put('/:id/approve', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), validate(approveLeaveSchema), approveRejectLeave);
router.get('/', getLeaves);

export default router;
