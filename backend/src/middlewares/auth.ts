// src/middlewares/auth.ts
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from './errors';
import prisma from '../utils/prisma';

export interface AuthUser {
  id: string;
  loginId: string;
  role: 'SUPER_ADMIN' | 'HR_ADMIN' | 'EMPLOYEE';
  companyId: string;
  employeeId?: string; // If this is an HR_ADMIN or EMPLOYEE
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const protect = async (req: Request, res: Response, next: NextFunction) => {
  try {
    let token: string | undefined;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return next(new AppError('You are not logged in. Please log in to get access.', 401));
    }

    // Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'hrms-access-token-secret-key-12345') as {
      id: string;
      loginId: string;
      role: 'SUPER_ADMIN' | 'HR_ADMIN' | 'EMPLOYEE';
      companyId: string;
    };

    // Check if user still exists
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      include: { employee: true },
    });

    if (!user || user.status !== 'ACTIVE') {
      return next(new AppError('The user belonging to this token no longer exists or is inactive.', 401));
    }

    // Attach user to request
    req.user = {
      id: user.id,
      loginId: user.loginId,
      role: user.role,
      companyId: user.companyId,
      employeeId: user.employee?.id,
    };

    next();
  } catch (error: any) {
    if (error.name === 'JsonWebTokenError') {
      return next(new AppError('Invalid token. Please log in again.', 401));
    }
    if (error.name === 'TokenExpiredError') {
      return next(new AppError('Your token has expired. Please log in again.', 401));
    }
    next(error);
  }
};

export const restrictTo = (...roles: ('SUPER_ADMIN' | 'HR_ADMIN' | 'EMPLOYEE')[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    next();
  };
};
