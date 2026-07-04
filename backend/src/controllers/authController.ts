// src/controllers/authController.ts
import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../utils/prisma';
import { AppError } from '../middlewares/errors';
import { sendMail } from '../services/emailService';

// Helpers for token generation
const generateAccessToken = (user: { id: string; loginId: string; role: string; companyId: string }) => {
  return jwt.sign(
    { id: user.id, loginId: user.loginId, role: user.role, companyId: user.companyId },
    process.env.JWT_SECRET || 'hrms-access-token-secret-key-12345',
    { expiresIn: '1h' }
  );
};

const generateRefreshToken = (user: { id: string }) => {
  return jwt.sign(
    { id: user.id },
    process.env.JWT_REFRESH_SECRET || 'hrms-refresh-token-secret-key-67890',
    { expiresIn: '7d' }
  );
};

// Helper to generate unique 2-letter Company Code
const generateCompanyCode = async (name: string): Promise<string> => {
  const cleanName = name.replace(/[^a-zA-Z]/g, '').toUpperCase();
  let code = '';
  
  if (cleanName.length >= 2) {
    code = cleanName.substring(0, 2);
  } else {
    code = (cleanName + 'XX').substring(0, 2);
  }

  // Check if code already exists
  const existing = await prisma.company.findUnique({ where: { companyCode: code } });
  if (existing) {
    // Generate random 2 letter code
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let codeIsUnique = false;
    while (!codeIsUnique) {
      code = chars.charAt(Math.floor(Math.random() * chars.length)) + 
             chars.charAt(Math.floor(Math.random() * chars.length));
      const colCheck = await prisma.company.findUnique({ where: { companyCode: code } });
      if (!colCheck) codeIsUnique = true;
    }
  }
  return code;
};

// Helper to generate unique Login ID
export const generateLoginId = async (
  companyCode: string,
  firstName: string,
  lastName: string,
  joiningDate: Date,
  companyId: string
): Promise<string> => {
  const companyPrefix = companyCode.toUpperCase();
  const fnPrefix = firstName.substring(0, 2).toUpperCase().padEnd(2, 'X');
  const lnPrefix = lastName.substring(0, 2).toUpperCase().padEnd(2, 'X');
  const year = new Date(joiningDate).getFullYear();
  
  const count = await prisma.user.count({ where: { companyId } });
  const serial = String(count + 1).padStart(4, '0');
  
  return `${companyPrefix}${fnPrefix}${lnPrefix}${year}${serial}`;
};

// Helper to generate default password
export const generateDefaultPassword = (): string => {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%';
  let password = '';
  for (let i = 0; i < 10; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};

// Company Registration (Only guest/public endpoint)
export const registerCompany = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { companyName, logoUrl, adminFirstName, adminLastName, email, phone, password } = req.body;

    // Check if admin email already registered
    const existingEmployee = await prisma.employee.findFirst({
      where: { personalEmail: email },
    });
    if (existingEmployee) {
      return next(new AppError('An employee with this personal email already exists', 400));
    }

    const companyCode = await generateCompanyCode(companyName);
    
    // Create company, admin user, admin employee in a transaction
    const result = await prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: {
          name: companyName,
          logoUrl,
          companyCode,
        },
      });

      const passwordHash = await bcrypt.hash(password, 10);
      
      const adminLoginId = await generateLoginId(
        companyCode,
        adminFirstName,
        adminLastName,
        new Date(),
        company.id
      );

      const user = await tx.user.create({
        data: {
          loginId: adminLoginId,
          passwordHash,
          role: 'HR_ADMIN', // Company creator is default HR_ADMIN
          companyId: company.id,
          mustChangePassword: false, // Since they set password themselves
        },
      });

      const employee = await tx.employee.create({
        data: {
          userId: user.id,
          employeeCode: `EMP-${companyCode}0001`,
          firstName: adminFirstName,
          lastName: adminLastName,
          personalEmail: email,
          phone,
          joiningDate: new Date(),
          companyId: company.id,
        },
      });

      // Audit Log
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: 'REGISTER_COMPANY',
          details: `Registered company ${companyName} with code ${companyCode}`,
          ipAddress: req.ip,
        },
      });

      return { company, user, employee };
    });

    // Send Welcome Email
    await sendMail({
      to: email,
      subject: 'Welcome to HRMS - Company Registered Successfully',
      text: `Hello ${adminFirstName},\n\nYour company ${companyName} has been registered successfully.\n\nYour Admin Login ID is: ${result.user.loginId}\nCompany Code: ${companyCode}\n\nRegards,\nHRMS Team`,
      html: `<p>Hello ${adminFirstName},</p><p>Your company <strong>${companyName}</strong> has been registered successfully.</p><p><strong>Your Admin Login ID is:</strong> ${result.user.loginId}<br/><strong>Company Code:</strong> ${companyCode}</p><p>Regards,<br/>HRMS Team</p>`,
    });

    res.status(201).json({
      status: 'success',
      message: 'Company registered successfully. Credentials generated and emailed.',
      data: {
        company: result.company,
        adminLoginId: result.user.loginId,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Login User
export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { loginId, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { loginId },
      include: { company: true, employee: true },
    });

    if (!user || user.status !== 'ACTIVE') {
      return next(new AppError('Incorrect Login ID or password.', 401));
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return next(new AppError('Incorrect Login ID or password.', 401));
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Save session in database
    await prisma.session.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      },
    });

    // Audit Log
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'LOGIN',
        details: `User logged in`,
        ipAddress: req.ip,
      },
    });

    res.status(200).json({
      status: 'success',
      data: {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          loginId: user.loginId,
          role: user.role,
          companyId: user.companyId,
          mustChangePassword: user.mustChangePassword,
          employeeId: user.employee?.id,
          firstName: user.employee?.firstName || 'Admin',
          lastName: user.employee?.lastName || '',
          photoUrl: user.employee?.photoUrl,
          companyName: user.company.name,
          companyLogo: user.company.logoUrl,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// Refresh Token
export const refresh = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { token } = req.body;
    if (!token) {
      return next(new AppError('Refresh token is required', 400));
    }

    const session = await prisma.session.findUnique({
      where: { token },
      include: { user: { include: { employee: true, company: true } } },
    });

    if (!session || session.expiresAt < new Date()) {
      if (session) {
        await prisma.session.delete({ where: { token } });
      }
      return next(new AppError('Invalid or expired refresh token', 401));
    }

    // Verify token cryptographically
    try {
      jwt.verify(token, process.env.JWT_REFRESH_SECRET || 'hrms-refresh-token-secret-key-67890');
    } catch (e) {
      await prisma.session.delete({ where: { token } });
      return next(new AppError('Invalid refresh token signature', 401));
    }

    const accessToken = generateAccessToken(session.user);

    res.status(200).json({
      status: 'success',
      data: {
        accessToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Logout User
export const logout = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { token } = req.body;
    if (token) {
      await prisma.session.delete({ where: { token } }).catch(() => {});
    }

    if (req.user) {
      await prisma.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'LOGOUT',
          details: 'User logged out',
          ipAddress: req.ip,
        },
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'Logged out successfully',
    });
  } catch (error) {
    next(error);
  }
};

// Change Password
export const changePassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return next(new AppError('Unauthorized', 401));
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return next(new AppError('User not found', 404));
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return next(new AppError('Incorrect current password', 400));
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: newPasswordHash,
        mustChangePassword: false,
      },
    });

    // Revoke all other sessions on password change for security
    await prisma.session.deleteMany({
      where: { userId, NOT: { token: req.body.refreshToken || '' } },
    });

    // Audit Log
    await prisma.auditLog.create({
      data: {
        userId,
        action: 'CHANGE_PASSWORD',
        details: 'User changed password',
        ipAddress: req.ip,
      },
    });

    // Create Notification
    if (req.user?.employeeId) {
      await prisma.notification.create({
        data: {
          employeeId: req.user.employeeId,
          title: 'Password Changed',
          message: 'Your account password was successfully updated.',
          type: 'SECURITY',
        },
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'Password updated successfully.',
    });
  } catch (error) {
    next(error);
  }
};

// Forgot Password (Mock reset & email send)
export const forgotPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = req.body;

    const employee = await prisma.employee.findFirst({
      where: { personalEmail: email },
      include: { user: true, company: true },
    });

    if (!employee) {
      // Return 200 even if email not found to prevent user enumeration
      res.status(200).json({
        status: 'success',
        message: 'If the email matches an active account, a temporary password has been sent.',
      });
      return;
    }

    const tempPassword = generateDefaultPassword();
    const tempPasswordHash = await bcrypt.hash(tempPassword, 10);

    // Reset password and force change on login
    await prisma.user.update({
      where: { id: employee.userId },
      data: {
        passwordHash: tempPasswordHash,
        mustChangePassword: true,
      },
    });

    // Send email with temp password
    await sendMail({
      to: email,
      subject: 'HRMS Password Reset',
      text: `Hello ${employee.firstName},\n\nYour login password has been reset.\n\nYour Login ID: ${employee.user.loginId}\nTemporary Password: ${tempPassword}\n\nYou will be required to change your password immediately upon logging in.\n\nRegards,\nHR Team`,
      html: `<p>Hello ${employee.firstName},</p><p>Your login password has been reset.</p><p><strong>Your Login ID:</strong> ${employee.user.loginId}<br/><strong>Temporary Password:</strong> <code>${tempPassword}</code></p><p>You will be required to change your password immediately upon logging in.</p><p>Regards,<br/>HR Team</p>`,
    });

    // Audit Log
    await prisma.auditLog.create({
      data: {
        userId: employee.userId,
        action: 'FORGOT_PASSWORD_RESET',
        details: 'Initiated password reset and sent email.',
        ipAddress: req.ip,
      },
    });

    res.status(200).json({
      status: 'success',
      message: 'If the email matches an active account, a temporary password has been sent.',
    });
  } catch (error) {
    next(error);
  }
};
