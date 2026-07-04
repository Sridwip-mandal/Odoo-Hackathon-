// src/routes/settingsRoutes.ts
import { Router } from 'express';
import {
  getDepartments, createDepartment, deleteDepartment,
  getDesignations, createDesignation, deleteDesignation,
  getLocations, createLocation, deleteLocation,
  getHolidays, createHoliday, deleteHoliday,
  getSettings, updateSettings
} from '../controllers/settingsController';
import { protect, restrictTo } from '../middlewares/auth';

const router = Router();

router.use(protect);

// Departments
router.get('/departments', getDepartments);
router.post('/departments', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), createDepartment);
router.delete('/departments/:id', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), deleteDepartment);

// Designations
router.get('/designations', getDesignations);
router.post('/designations', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), createDesignation);
router.delete('/designations/:id', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), deleteDesignation);

// Locations
router.get('/locations', getLocations);
router.post('/locations', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), createLocation);
router.delete('/locations/:id', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), deleteLocation);

// Holidays
router.get('/holidays', getHolidays);
router.post('/holidays', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), createHoliday);
router.delete('/holidays/:id', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), deleteHoliday);

// Settings
router.get('/config', getSettings);
router.post('/config', restrictTo('HR_ADMIN', 'SUPER_ADMIN'), updateSettings);

export default router;
