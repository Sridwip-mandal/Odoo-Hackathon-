// src/controllers/employeeController.ts
import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../utils/prisma';
import { AppError } from '../middlewares/errors';
import { generateLoginId, generateDefaultPassword } from './authController';
import { sendMail } from '../services/emailService';

// Helper to calculate salary components based on Gross Monthly Salary
export const calculateSalaryComponents = (monthlyGross: number) => {
  const basic = monthlyGross * 0.5; // 50% of gross
  const hra = basic * 0.5; // 50% of basic (25% of gross)
  
  // Wireframe components:
  // Standard Allowance = 16.67% of basic (8.33% of gross)
  // Performance Bonus = 8.33% of basic (4.17% of gross)
  // Leave Travel Allowance = 8.33% of basic (4.17% of gross)
  // Fixed Allowance = Gross - (Basic + HRA + Standard + Performance + LTA)
  const standardAllowance = Math.round(basic * 0.1667 * 100) / 100;
  const performanceBonus = Math.round(basic * 0.0833 * 100) / 100;
  const travelAllowance = Math.round(basic * 0.0833 * 100) / 100; // Map travelAllowance to LTA
  const specialAllowance = monthlyGross - (basic + hra + standardAllowance + performanceBonus + travelAllowance); // Fixed Allowance
  
  // Deductions
  const pf = basic * 0.12; // 12% of basic
  const professionalTax = monthlyGross > 1500 ? 200 : 0; // Standard flat PT
  const esi = 0; // Set to 0 to align with Screen 3 components
  
  const totalDeductions = pf + professionalTax + esi;
  const netSalary = monthlyGross - totalDeductions;
  
  return {
    monthlySalary: monthlyGross,
    annualSalary: monthlyGross * 12,
    basic,
    hra,
    standardAllowance,
    performanceBonus,
    travelAllowance, // LTA
    specialAllowance, // Fixed Allowance
    pf,
    professionalTax,
    esi,
    netSalary,
  };
};

// Create Employee (HR_ADMIN or SUPER_ADMIN only)
export const createEmployee = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      firstName,
      lastName,
      personalEmail,
      phone,
      joiningDate,
      departmentId,
      designationId,
      locationId,
      managerId,
      dob,
      address,
      nationality,
      gender,
      maritalStatus,
      emergencyContact,
      pan,
      aadhaar,
      uan,
      pfNumber,
      bankAccount,
      bankName,
      ifscCode,
      monthlySalary,
    } = req.body;

    const companyId = req.user?.companyId;
    if (!companyId) return next(new AppError('Company ID not found in session', 400));

    // Check if email already exists
    const emailCheck = await prisma.employee.findFirst({ where: { personalEmail } });
    if (emailCheck) return next(new AppError('Personal email already registered', 400));

    // Get Company Code
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) return next(new AppError('Company not found', 404));

    // Generate credentials
    const loginId = await generateLoginId(company.companyCode, firstName, lastName, new Date(joiningDate), companyId);
    const rawPassword = generateDefaultPassword();
    const passwordHash = await bcrypt.hash(rawPassword, 10);
    
    // Generate sequential Employee Code
    const empCount = await prisma.employee.count({ where: { companyId } });
    const employeeCode = `EMP-${company.companyCode}${String(empCount + 1).padStart(4, '0')}`;

    // Transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Create User
      const user = await tx.user.create({
        data: {
          loginId,
          passwordHash,
          role: 'EMPLOYEE',
          companyId,
          mustChangePassword: true, // Force password change on first login
        },
      });

      // 2. Create Employee
      const employee = await tx.employee.create({
        data: {
          userId: user.id,
          employeeCode,
          firstName,
          lastName,
          personalEmail,
          phone,
          joiningDate: new Date(joiningDate),
          companyId,
          departmentId,
          designationId,
          locationId,
          managerId,
          dob: dob ? new Date(dob) : null,
          address,
          nationality,
          gender,
          maritalStatus,
          emergencyContact,
          pan,
          aadhaar,
          uan,
          pfNumber,
          bankAccount,
          bankName,
          ifscCode,
        },
      });

      // 3. Create Salary Record
      const salaryDetails = calculateSalaryComponents(monthlySalary);
      await tx.salary.create({
        data: {
          employeeId: employee.id,
          ...salaryDetails,
        },
      });

      // 4. Audit Log
      await tx.auditLog.create({
        data: {
          userId: req.user?.id,
          action: 'CREATE_EMPLOYEE',
          details: `Created employee ${firstName} ${lastName} with ID ${loginId}`,
          ipAddress: req.ip,
        },
      });

      return { user, employee };
    });

    // Send Credentials Email
    await sendMail({
      to: personalEmail,
      subject: 'Welcome to HRMS - Your Account Details',
      text: `Hello ${firstName},\n\nYour HR profile has been created successfully.\n\nYour Login Credentials:\nLogin ID: ${loginId}\nDefault Password: ${rawPassword}\nEmployee Code: ${employeeCode}\n\nPlease login at ${process.env.FRONTEND_URL || 'http://localhost:3000'} and change your password on first login.\n\nRegards,\nHR Team`,
      html: `<p>Hello ${firstName},</p><p>Your HR profile has been created successfully.</p><p><strong>Your Login Credentials:</strong><br/>Login ID: <code>${loginId}</code><br/>Default Password: <code>${rawPassword}</code><br/>Employee Code: <code>${employeeCode}</code></p><p>Please log in at <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}">${process.env.FRONTEND_URL || 'http://localhost:3000'}</a> and change your password on first login.</p><p>Regards,<br/>HR Team</p>`,
    });

    res.status(201).json({
      status: 'success',
      message: 'Employee created successfully. Credentials generated and sent via email.',
      data: {
        employee: result.employee,
        loginId,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get Employees List (Filters, Search, Pagination)
export const getEmployees = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    if (!companyId) return next(new AppError('Unauthorized', 401));

    const { page = '1', limit = '10', search = '', department = '', designation = '', status = '' } = req.query;
    const p = parseInt(page as string);
    const l = parseInt(limit as string);
    const skip = (p - 1) * l;

    // Build filter query
    const where: any = {
      companyId,
      OR: [
        { firstName: { contains: search as string, mode: 'insensitive' } },
        { lastName: { contains: search as string, mode: 'insensitive' } },
        { employeeCode: { contains: search as string, mode: 'insensitive' } },
      ],
    };

    if (department) where.departmentId = department as string;
    if (designation) where.designationId = designation as string;

    // Fetch employees
    const employees = await prisma.employee.findMany({
      where,
      include: {
        department: true,
        designation: true,
        location: true,
        user: { select: { status: true, role: true } },
      },
      skip,
      take: l,
    });

    const total = await prisma.employee.count({ where });

    // Enhance each employee record with their real-time today's status
    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    const enhancedEmployees = await Promise.all(
      employees.map(async (emp) => {
        // Fetch today's attendance record
        const attendance = await prisma.attendance.findUnique({
          where: {
            employeeId_date: {
              employeeId: emp.id,
              date: startOfToday,
            },
          },
        });

        let currentStatus: 'PRESENT' | 'ABSENT' | 'LEAVE' = 'ABSENT';

        if (attendance) {
          if (attendance.status === 'PRESENT' || attendance.status === 'HALF_DAY') {
            currentStatus = 'PRESENT';
          } else if (attendance.status === 'LEAVE') {
            currentStatus = 'LEAVE';
          }
        } else {
          // If no attendance, check if they are on approved leave today
          const activeLeave = await prisma.leave.findFirst({
            where: {
              employeeId: emp.id,
              status: 'APPROVED',
              startDate: { lte: today },
              endDate: { gte: today },
            },
          });
          if (activeLeave) {
            currentStatus = 'LEAVE';
          }
        }

        // Return matched structure
        return {
          id: emp.id,
          employeeCode: emp.employeeCode,
          firstName: emp.firstName,
          lastName: emp.lastName,
          fullName: `${emp.firstName} ${emp.lastName}`,
          personalEmail: emp.personalEmail,
          phone: emp.phone,
          photoUrl: emp.photoUrl,
          joiningDate: emp.joiningDate,
          department: emp.department?.name || 'Unassigned',
          designation: emp.designation?.name || 'Unassigned',
          location: emp.location?.name || 'Unassigned',
          role: emp.user.role,
          userStatus: emp.user.status,
          attendanceStatus: currentStatus, // Used for the green/yellow/blue status indicator
        };
      })
    );

    // Apply client-side status filter if status filter was provided
    let finalEmployees = enhancedEmployees;
    if (status) {
      finalEmployees = enhancedEmployees.filter((emp) => emp.attendanceStatus === status);
    }

    res.status(200).json({
      status: 'success',
      results: finalEmployees.length,
      total,
      data: finalEmployees,
    });
  } catch (error) {
    next(error);
  }
};

// Get Employee Details (Tabs: Resume, Private Info, Salary)
export const getEmployeeById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userRole = req.user?.role;
    const userEmployeeId = req.user?.employeeId;
    const companyId = req.user?.companyId;

    // Access control: Employees can only view their own profile
    if (userRole === 'EMPLOYEE' && userEmployeeId !== id) {
      return next(new AppError('You do not have permission to view other employee profiles.', 403));
    }

    const employee = await prisma.employee.findFirst({
      where: { id, companyId },
      include: {
        department: true,
        designation: true,
        location: true,
        manager: { select: { id: true, firstName: true, lastName: true } },
        salaries: { orderBy: { createdAt: 'desc' }, take: 1 },
        user: { select: { loginId: true, role: true, status: true } },
      },
    });

    if (!employee) {
      return next(new AppError('Employee not found', 404));
    }

    // Hide Salary tab content if requestor is EMPLOYEE (even for own profile, per prompt: "Salary: Visible only to Admin, HR. Not Employee")
    const includeSalary = userRole === 'SUPER_ADMIN' || userRole === 'HR_ADMIN';
    const salary = includeSalary ? employee.salaries[0] || null : null;

    res.status(200).json({
      status: 'success',
      data: {
        profile: {
          id: employee.id,
          employeeCode: employee.employeeCode,
          loginId: employee.user.loginId,
          firstName: employee.firstName,
          lastName: employee.lastName,
          fullName: `${employee.firstName} ${employee.lastName}`,
          personalEmail: employee.personalEmail,
          phone: employee.phone,
          photoUrl: employee.photoUrl,
          joiningDate: employee.joiningDate,
          department: employee.department,
          designation: employee.designation,
          location: employee.location,
          manager: employee.manager,
          role: employee.user.role,
          status: employee.user.status,
        },
        privateInfo: {
          dob: employee.dob,
          address: employee.address,
          nationality: employee.nationality,
          gender: employee.gender,
          maritalStatus: employee.maritalStatus,
          emergencyContact: employee.emergencyContact,
          pan: employee.pan,
          aadhaar: employee.aadhaar,
          uan: employee.uan,
          pfNumber: employee.pfNumber,
          bankAccount: employee.bankAccount,
          bankName: employee.bankName,
          ifscCode: employee.ifscCode,
        },
        salary,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Edit Employee details
export const updateEmployee = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userRole = req.user?.role;
    const userEmployeeId = req.user?.employeeId;
    const companyId = req.user?.companyId;

    // Access control: Employees can only edit limited fields of their own profile
    if (userRole === 'EMPLOYEE' && userEmployeeId !== id) {
      return next(new AppError('You do not have permission to modify this profile.', 403));
    }

    const employee = await prisma.employee.findFirst({ where: { id, companyId } });
    if (!employee) return next(new AppError('Employee not found', 404));

    const {
      firstName,
      lastName,
      personalEmail,
      phone,
      departmentId,
      designationId,
      locationId,
      managerId,
      dob,
      address,
      nationality,
      gender,
      maritalStatus,
      emergencyContact,
      pan,
      aadhaar,
      uan,
      pfNumber,
      bankAccount,
      bankName,
      ifscCode,
      monthlySalary,
      photoUrl,
    } = req.body;

    // Define updates
    let empUpdateData: any = {};

    if (userRole === 'SUPER_ADMIN' || userRole === 'HR_ADMIN') {
      // HR/Admin can update all fields
      if (firstName !== undefined) empUpdateData.firstName = firstName;
      if (lastName !== undefined) empUpdateData.lastName = lastName;
      if (personalEmail !== undefined) empUpdateData.personalEmail = personalEmail;
      if (phone !== undefined) empUpdateData.phone = phone;
      if (departmentId !== undefined) empUpdateData.departmentId = departmentId;
      if (designationId !== undefined) empUpdateData.designationId = designationId;
      if (locationId !== undefined) empUpdateData.locationId = locationId;
      if (managerId !== undefined) empUpdateData.managerId = managerId;
      if (dob !== undefined) empUpdateData.dob = dob ? new Date(dob) : null;
      if (address !== undefined) empUpdateData.address = address;
      if (nationality !== undefined) empUpdateData.nationality = nationality;
      if (gender !== undefined) empUpdateData.gender = gender;
      if (maritalStatus !== undefined) empUpdateData.maritalStatus = maritalStatus;
      if (emergencyContact !== undefined) empUpdateData.emergencyContact = emergencyContact;
      if (pan !== undefined) empUpdateData.pan = pan;
      if (aadhaar !== undefined) empUpdateData.aadhaar = aadhaar;
      if (uan !== undefined) empUpdateData.uan = uan;
      if (pfNumber !== undefined) empUpdateData.pfNumber = pfNumber;
      if (bankAccount !== undefined) empUpdateData.bankAccount = bankAccount;
      if (bankName !== undefined) empUpdateData.bankName = bankName;
      if (ifscCode !== undefined) empUpdateData.ifscCode = ifscCode;
      if (photoUrl !== undefined) empUpdateData.photoUrl = photoUrl;
    } else {
      // Regular Employees can only update limited fields
      // "Employees can edit limited fields (address, phone, profile picture)."
      if (phone !== undefined) empUpdateData.phone = phone;
      if (address !== undefined) empUpdateData.address = address;
      if (photoUrl !== undefined) empUpdateData.photoUrl = photoUrl;
    }

    // Execute update in a transaction to handle salary changes if any
    const updatedEmployee = await prisma.$transaction(async (tx) => {
      const emp = await tx.employee.update({
        where: { id },
        data: empUpdateData,
      });

      // Update Salary details if provided and requestor is HR/Admin
      if (monthlySalary !== undefined && (userRole === 'SUPER_ADMIN' || userRole === 'HR_ADMIN')) {
        const newSalaryDetails = calculateSalaryComponents(monthlySalary);
        
        // Find existing salary record
        const existingSalary = await tx.salary.findFirst({
          where: { employeeId: id },
        });

        if (existingSalary) {
          await tx.salary.update({
            where: { id: existingSalary.id },
            data: newSalaryDetails,
          });
        } else {
          await tx.salary.create({
            data: {
              employeeId: id,
              ...newSalaryDetails,
            },
          });
        }
      }

      // Create Notification
      await tx.notification.create({
        data: {
          employeeId: id,
          title: 'Profile Updated',
          message: 'Your profile information has been successfully updated.',
          type: 'PROFILE',
        },
      });

      // Audit Log
      await tx.auditLog.create({
        data: {
          userId: req.user?.id,
          action: 'UPDATE_EMPLOYEE',
          details: `Updated employee profile for ID ${id}`,
          ipAddress: req.ip,
        },
      });

      return emp;
    });

    res.status(200).json({
      status: 'success',
      message: 'Profile updated successfully.',
      data: updatedEmployee,
    });
  } catch (error) {
    next(error);
  }
};

// Delete Employee
export const deleteEmployee = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const companyId = req.user?.companyId;

    const employee = await prisma.employee.findFirst({ where: { id, companyId } });
    if (!employee) return next(new AppError('Employee not found', 404));

    // Delete related User record (cascade deletes settings, sessions, leaves, salaries, payrolls, attendances)
    await prisma.$transaction(async (tx) => {
      await tx.user.delete({ where: { id: employee.userId } });

      await tx.auditLog.create({
        data: {
          userId: req.user?.id,
          action: 'DELETE_EMPLOYEE',
          details: `Deleted employee ${employee.firstName} ${employee.lastName} (${employee.employeeCode})`,
          ipAddress: req.ip,
        },
      });
    });

    res.status(200).json({
      status: 'success',
      message: 'Employee deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

// Get Notifications (for logged-in Employee)
export const getNotifications = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employeeId = req.user?.employeeId;
    if (!employeeId) return next(new AppError('No employee profile linked to user', 400));

    const notifications = await prisma.notification.findMany({
      where: { employeeId },
      orderBy: { createdAt: 'desc' },
      take: 50, // Limit to recent 50
    });

    res.status(200).json({
      status: 'success',
      data: notifications,
    });
  } catch (error) {
    next(error);
  }
};

// Mark Notification as Read
export const markNotificationRead = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const employeeId = req.user?.employeeId;
    if (!employeeId) return next(new AppError('No employee profile linked to user', 400));

    const notification = await prisma.notification.findUnique({ where: { id } });
    if (!notification || notification.employeeId !== employeeId) {
      return next(new AppError('Notification not found', 404));
    }

    const updated = await prisma.notification.update({
      where: { id },
      data: { read: true },
    });

    res.status(200).json({
      status: 'success',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

