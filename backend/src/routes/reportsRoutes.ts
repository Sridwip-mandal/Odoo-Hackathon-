// src/routes/reportsRoutes.ts
import { Router } from 'express';
import { getReportsDashboard } from '../controllers/reportsController';
import { protect, restrictTo } from '../middlewares/auth';

const router = Router();

router.use(protect);

router.get('/dashboard', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), getReportsDashboard);

export default router;
