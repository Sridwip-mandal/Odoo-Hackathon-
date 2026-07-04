// src/routes/payrollRoutes.ts
import { Router } from 'express';
import { generatePayroll, downloadPayslip, emailPayslip, getPayrollHistory } from '../controllers/payrollController';
import { protect, restrictTo } from '../middlewares/auth';
import { validate } from '../middlewares/validation';
import { generatePayrollSchema } from '../utils/validationSchemas';

const router = Router();

// Apply auth protection globally
router.use(protect);

router.post('/generate', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), validate(generatePayrollSchema), generatePayroll);
router.get('/history', getPayrollHistory);
router.get('/:id/payslip', downloadPayslip);
router.post('/:id/email', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), emailPayslip);

export default router;
