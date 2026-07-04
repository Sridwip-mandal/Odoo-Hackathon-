// src/utils/validationSchemas.ts
import { z } from 'zod';

export const registerCompanySchema = z.object({
  body: z.object({
    companyName: z.string().min(2, 'Company Name must be at least 2 characters'),
    adminFirstName: z.string().min(1, 'Admin First Name is required'),
    adminLastName: z.string().min(1, 'Admin Last Name is required'),
    email: z.string().email('Invalid email address'),
    phone: z.string().min(7, 'Phone number must be at least 7 characters'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string()
  }).refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  })
});

export const loginSchema = z.object({
  body: z.object({
    loginId: z.string().min(1, 'Login ID is required'),
    password: z.string().min(1, 'Password is required'),
    rememberMe: z.boolean().optional(),
  })
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters'),
    confirmPassword: z.string(),
  }).refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  })
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address'),
  })
});

export const createEmployeeSchema = z.object({
  body: z.object({
    firstName: z.string().min(1, 'First name is required'),
    lastName: z.string().min(1, 'Last name is required'),
    personalEmail: z.string().email('Invalid email address'),
    phone: z.string().min(7, 'Phone number must be at least 7 characters'),
    joiningDate: z.string().datetime({ message: "Joining Date must be a valid ISO DateTime string" }),
    departmentId: z.string().uuid('Invalid Department ID').optional().nullable(),
    designationId: z.string().uuid('Invalid Designation ID').optional().nullable(),
    locationId: z.string().uuid('Invalid Location ID').optional().nullable(),
    managerId: z.string().uuid('Invalid Manager ID').optional().nullable(),
    
    // Private Info
    dob: z.string().datetime().optional().nullable(),
    address: z.string().optional().nullable(),
    nationality: z.string().optional().nullable(),
    gender: z.string().optional().nullable(),
    maritalStatus: z.string().optional().nullable(),
    emergencyContact: z.string().optional().nullable(),
    
    // Bank & Docs
    pan: z.string().optional().nullable(),
    aadhaar: z.string().optional().nullable(),
    uan: z.string().optional().nullable(),
    pfNumber: z.string().optional().nullable(),
    bankAccount: z.string().optional().nullable(),
    bankName: z.string().optional().nullable(),
    ifscCode: z.string().optional().nullable(),
    
    // Salary Info
    monthlySalary: z.number().min(0, 'Monthly salary must be a positive number'),
  })
});

export const updateEmployeeSchema = z.object({
  body: z.object({
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    personalEmail: z.string().email().optional(),
    phone: z.string().optional(),
    departmentId: z.string().uuid().optional().nullable(),
    designationId: z.string().uuid().optional().nullable(),
    locationId: z.string().uuid().optional().nullable(),
    managerId: z.string().uuid().optional().nullable(),
    
    // Private Info
    dob: z.string().datetime().optional().nullable(),
    address: z.string().optional().nullable(),
    nationality: z.string().optional().nullable(),
    gender: z.string().optional().nullable(),
    maritalStatus: z.string().optional().nullable(),
    emergencyContact: z.string().optional().nullable(),
    
    // Bank & Docs
    pan: z.string().optional().nullable(),
    aadhaar: z.string().optional().nullable(),
    uan: z.string().optional().nullable(),
    pfNumber: z.string().optional().nullable(),
    bankAccount: z.string().optional().nullable(),
    bankName: z.string().optional().nullable(),
    ifscCode: z.string().optional().nullable(),
    
    // Salary Info (Only Admin / HR can edit this, controller will enforce role restriction)
    monthlySalary: z.number().min(0).optional(),
  })
});

export const checkInSchema = z.object({
  body: z.object({
    time: z.string().datetime().optional(), // Check-in time (defaults to now on backend)
  }).optional()
});

export const checkOutSchema = z.object({
  body: z.object({
    time: z.string().datetime().optional(), // Check-out time (defaults to now on backend)
  }).optional()
});

export const applyLeaveSchema = z.object({
  body: z.object({
    type: z.enum(['PAID', 'SICK', 'UNPAID'], { errorMap: () => ({ message: "Type must be PAID, SICK, or UNPAID" }) }),
    startDate: z.string().datetime({ message: "Start Date must be a valid ISO DateTime string" }),
    endDate: z.string().datetime({ message: "End Date must be a valid ISO DateTime string" }),
    reason: z.string().min(5, 'Reason must be at least 5 characters'),
    attachmentUrl: z.string().url('Invalid attachment URL').optional().nullable().or(z.literal('')),
  })
});

export const approveLeaveSchema = z.object({
  body: z.object({
    status: z.enum(['APPROVED', 'REJECTED'], { errorMap: () => ({ message: "Status must be APPROVED or REJECTED" }) }),
    comment: z.string().optional().nullable(),
  })
});

export const generatePayrollSchema = z.object({
  body: z.object({
    month: z.number().int().min(1).max(12, 'Month must be between 1 and 12'),
    year: z.number().int().min(2020).max(2100, 'Year must be a valid calendar year'),
  })
});
