// src/controllers/settingsController.ts
import { Request, Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AppError } from '../middlewares/errors';

// Departments CRUD
export const getDepartments = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    const depts = await prisma.department.findMany({ where: { companyId }, orderBy: { name: 'asc' } });
    res.status(200).json({ status: 'success', data: depts });
  } catch (error) { next(error); }
};

export const createDepartment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    if (!companyId) return next(new AppError('Unauthorized', 401));
    const { name, code, description } = req.body;
    const dept = await prisma.department.create({
      data: { name, code, description, companyId },
    });
    res.status(201).json({ status: 'success', data: dept });
  } catch (error) { next(error); }
};

export const deleteDepartment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    await prisma.department.delete({ where: { id } });
    res.status(200).json({ status: 'success', message: 'Department deleted successfully' });
  } catch (error) { next(error); }
};

// Designations CRUD
export const getDesignations = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    const desigs = await prisma.designation.findMany({ where: { companyId }, orderBy: { name: 'asc' } });
    res.status(200).json({ status: 'success', data: desigs });
  } catch (error) { next(error); }
};

export const createDesignation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    if (!companyId) return next(new AppError('Unauthorized', 401));
    const { name, code, description } = req.body;
    const desig = await prisma.designation.create({
      data: { name, code, description, companyId },
    });
    res.status(201).json({ status: 'success', data: desig });
  } catch (error) { next(error); }
};

export const deleteDesignation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    await prisma.designation.delete({ where: { id } });
    res.status(200).json({ status: 'success', message: 'Designation deleted successfully' });
  } catch (error) { next(error); }
};

// Locations CRUD
export const getLocations = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    const locs = await prisma.location.findMany({ where: { companyId }, orderBy: { name: 'asc' } });
    res.status(200).json({ status: 'success', data: locs });
  } catch (error) { next(error); }
};

export const createLocation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    if (!companyId) return next(new AppError('Unauthorized', 401));
    const { name, code, address, timezone } = req.body;
    const loc = await prisma.location.create({
      data: { name, code, address, timezone, companyId },
    });
    res.status(201).json({ status: 'success', data: loc });
  } catch (error) { next(error); }
};

export const deleteLocation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    await prisma.location.delete({ where: { id } });
    res.status(200).json({ status: 'success', message: 'Location deleted successfully' });
  } catch (error) { next(error); }
};

// Holidays CRUD
export const getHolidays = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    const hols = await prisma.holiday.findMany({ where: { companyId }, orderBy: { date: 'asc' } });
    res.status(200).json({ status: 'success', data: hols });
  } catch (error) { next(error); }
};

export const createHoliday = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    if (!companyId) return next(new AppError('Unauthorized', 401));
    const { name, date, isRestricted } = req.body;
    const hol = await prisma.holiday.create({
      data: { name, date: new Date(date), isRestricted: !!isRestricted, companyId },
    });
    res.status(201).json({ status: 'success', data: hol });
  } catch (error) { next(error); }
};

export const deleteHoliday = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    await prisma.holiday.delete({ where: { id } });
    res.status(200).json({ status: 'success', message: 'Holiday deleted successfully' });
  } catch (error) { next(error); }
};

// Company Settings (Key-Value)
export const getSettings = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    const settings = await prisma.settings.findMany({ where: { companyId } });
    res.status(200).json({ status: 'success', data: settings });
  } catch (error) { next(error); }
};

export const updateSettings = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    if (!companyId) return next(new AppError('Unauthorized', 401));
    const settingsList: { key: string; value: string; description?: string }[] = req.body.settings;

    if (!Array.isArray(settingsList)) {
      return next(new AppError('Settings list must be an array', 400));
    }

    const updatedSettings = await prisma.$transaction(
      settingsList.map((s) =>
        prisma.settings.upsert({
          where: { companyId_key: { companyId, key: s.key } },
          update: { value: s.value },
          create: { companyId, key: s.key, value: s.value, description: s.description },
        })
      )
    );

    // Audit Log
    await prisma.auditLog.create({
      data: {
        userId: req.user?.id,
        action: 'UPDATE_SETTINGS',
        details: `Updated ${settingsList.length} settings configuration keys`,
        ipAddress: req.ip,
      },
    });

    res.status(200).json({ status: 'success', data: updatedSettings });
  } catch (error) { next(error); }
};
