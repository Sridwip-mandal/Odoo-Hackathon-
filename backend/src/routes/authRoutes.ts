// src/routes/authRoutes.ts
import { Router } from 'express';
import { registerCompany, login, refresh, logout, changePassword, forgotPassword } from '../controllers/authController';
import { protect } from '../middlewares/auth';
import { validate } from '../middlewares/validation';
import { registerCompanySchema, loginSchema, changePasswordSchema, forgotPasswordSchema } from '../utils/validationSchemas';

const router = Router();

// Public Routes
router.post('/register', validate(registerCompanySchema), registerCompany);
router.post('/login', validate(loginSchema), login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.post('/forgot-password', validate(forgotPasswordSchema), forgotPassword);

// Protected Routes
router.post('/change-password', protect, validate(changePasswordSchema), changePassword);

export default router;
