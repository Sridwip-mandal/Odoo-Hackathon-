// src/routes/employeeRoutes.ts
import { Router } from 'express';
import { createEmployee, getEmployees, getEmployeeById, updateEmployee, deleteEmployee, getNotifications, markNotificationRead } from '../controllers/employeeController';
import { protect, restrictTo } from '../middlewares/auth';
import { validate } from '../middlewares/validation';
import { createEmployeeSchema, updateEmployeeSchema } from '../utils/validationSchemas';

const router = Router();

// Apply auth protection globally to employee routes
router.use(protect);

router.get('/notifications/list', getNotifications);
router.put('/notifications/:id/read', markNotificationRead);

router.post('/', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), validate(createEmployeeSchema), createEmployee);
router.get('/', getEmployees);
router.get('/:id', getEmployeeById);
router.put('/:id', validate(updateEmployeeSchema), updateEmployee);
router.delete('/:id', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), deleteEmployee);

export default router;
