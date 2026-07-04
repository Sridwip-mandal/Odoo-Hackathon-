// src/routes/attendanceRoutes.ts
import { Router } from 'express';
import { checkIn, checkOut, getAttendanceHistory, exportAttendanceExcel, exportAttendancePDF } from '../controllers/attendanceController';
import { protect, restrictTo } from '../middlewares/auth';
import { validate } from '../middlewares/validation';
import { checkInSchema, checkOutSchema } from '../utils/validationSchemas';

const router = Router();

// Apply auth protection globally
router.use(protect);

router.post('/check-in', validate(checkInSchema), checkIn);
router.post('/check-out', validate(checkOutSchema), checkOut);
router.get('/history', getAttendanceHistory);
router.get('/export/excel', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), exportAttendanceExcel);
router.get('/export/pdf', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), exportAttendancePDF);

export default router;
