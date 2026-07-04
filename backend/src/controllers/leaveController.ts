// src/controllers/leaveController.ts
import { Request, Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AppError } from '../middlewares/errors';
import { sendMail } from '../services/emailService';

// Apply for Leave (EMPLOYEE or HR_ADMIN)
export const applyLeave = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employeeId = req.user?.employeeId;
    const companyId = req.user?.companyId;
    if (!employeeId || !companyId) return next(new AppError('No employee profile linked to user', 400));

    const { type, startDate, endDate, reason, attachmentUrl } = req.body;

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (start > end) {
      return next(new AppError('Start date cannot be after end date', 400));
    }

    // Create Leave request
    const leave = await prisma.leave.create({
      data: {
        employeeId,
        type,
        startDate: start,
        endDate: end,
        reason,
        attachmentUrl,
        status: 'PENDING',
      },
      include: {
        employee: {
          select: {
            firstName: true,
            lastName: true,
            personalEmail: true,
            manager: {
              select: {
                firstName: true,
                lastName: true,
                personalEmail: true,
              },
            },
          },
        },
      },
    });

    // Notify Manager or HR Admin
    const companyCode = req.user?.loginId.substring(0, 2);
    
    // Find HR admins for this company to send email notification
    const hrAdmins = await prisma.employee.findMany({
      where: {
        companyId,
        user: { role: 'HR_ADMIN' },
      },
      select: { personalEmail: true, firstName: true },
    });

    const hrEmails = hrAdmins.map((hr) => hr.personalEmail).filter(Boolean);
    const managerEmail = leave.employee.manager?.personalEmail;
    
    const notifyEmails = [...hrEmails];
    if (managerEmail && !notifyEmails.includes(managerEmail)) {
      notifyEmails.push(managerEmail);
    }

    // Send notifications if there are email targets
    if (notifyEmails.length > 0) {
      await sendMail({
        to: notifyEmails.join(','),
        subject: `New Leave Request - ${leave.employee.firstName} ${leave.employee.lastName}`,
        text: `Hello,\n\nA new leave request has been submitted by ${leave.employee.firstName} ${leave.employee.lastName}.\n\nDetails:\nType: ${type}\nDuration: ${start.toDateString()} to ${end.toDateString()}\nReason: ${reason}\n\nPlease log in to the HRMS portal to approve or reject this request.\n\nRegards,\nHRMS Portal`,
        html: `<p>Hello,</p><p>A new leave request has been submitted by <strong>${leave.employee.firstName} ${leave.employee.lastName}</strong>.</p><p><strong>Details:</strong><br/>Type: ${type}<br/>Duration: ${start.toDateString()} to ${end.toDateString()}<br/>Reason: ${reason}</p><p>Please log in to the HRMS portal to approve or reject this request.</p><p>Regards,<br/>HRMS Portal</p>`,
      });
    }

    // In-app Notification for Employee
    await prisma.notification.create({
      data: {
        employeeId,
        title: 'Leave Submitted',
        message: `Your leave request for ${type} from ${start.toLocaleDateString()} to ${end.toLocaleDateString()} is pending approval.`,
        type: 'LEAVE',
      },
    });

    res.status(201).json({
      status: 'success',
      message: 'Leave application submitted successfully.',
      data: leave,
    });
  } catch (error) {
    next(error);
  }
};

// Approve or Reject Leave (HR_ADMIN or SUPER_ADMIN only)
export const approveRejectLeave = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { status, comment } = req.body;
    const approvedById = req.user?.employeeId;
    const companyId = req.user?.companyId;

    if (!approvedById || !companyId) return next(new AppError('No employee profile linked to user', 400));

    const leave = await prisma.leave.findUnique({
      where: { id },
      include: { employee: { include: { user: true } } },
    });

    if (!leave || leave.employee.companyId !== companyId) {
      return next(new AppError('Leave request not found', 404));
    }

    if (leave.status !== 'PENDING') {
      return next(new AppError('Leave request has already been processed', 400));
    }

    // Process Leave
    const updatedLeave = await prisma.$transaction(async (tx) => {
      const updated = await tx.leave.update({
        where: { id },
        data: {
          status,
          comment,
          approvedById,
        },
      });

      // Update Attendance records for the leave days if status is APPROVED
      if (status === 'APPROVED') {
        let current = new Date(leave.startDate);
        const end = new Date(leave.endDate);

        while (current <= end) {
          // Format date as midnight
          const dateAtMidnight = new Date(current.getFullYear(), current.getMonth(), current.getDate());

          // Upsert attendance for each leave day
          await tx.attendance.upsert({
            where: {
              employeeId_date: {
                employeeId: leave.employeeId,
                date: dateAtMidnight,
              },
            },
            update: {
              status: 'LEAVE',
              workingHours: 0.0,
              breakHours: 0.0,
            },
            create: {
              employeeId: leave.employeeId,
              date: dateAtMidnight,
              status: 'LEAVE',
              workingHours: 0.0,
              breakHours: 0.0,
            },
          });

          // Increment day
          current.setDate(current.getDate() + 1);
        }
      }

      // Create Notification for Employee
      await tx.notification.create({
        data: {
          employeeId: leave.employeeId,
          title: `Leave Request ${status === 'APPROVED' ? 'Approved' : 'Rejected'}`,
          message: `Your leave request from ${leave.startDate.toLocaleDateString()} to ${leave.endDate.toLocaleDateString()} has been ${status.toLowerCase()}.${comment ? ' Comment: ' + comment : ''}`,
          type: 'LEAVE',
        },
      });

      // Audit Log
      await tx.auditLog.create({
        data: {
          userId: req.user?.id,
          action: `PROCESS_LEAVE_${status}`,
          details: `Processed leave ID ${id} as ${status}`,
          ipAddress: req.ip,
        },
      });

      return updated;
    });

    // Send Email to Employee
    await sendMail({
      to: leave.employee.personalEmail,
      subject: `Leave Request Update - ${status}`,
      text: `Hello ${leave.employee.firstName},\n\nYour leave request from ${leave.startDate.toDateString()} to ${leave.endDate.toDateString()} has been ${status.toLowerCase()}.\n\nComment: ${comment || 'No comments.'}\n\nRegards,\nHR Team`,
      html: `<p>Hello ${leave.employee.firstName},</p><p>Your leave request from ${leave.startDate.toDateString()} to ${leave.endDate.toDateString()} has been <strong>${status.toLowerCase()}</strong>.</p><p><strong>Comment:</strong> ${comment || 'No comments.'}</p><p>Regards,<br/>HR Team</p>`,
    });

    res.status(200).json({
      status: 'success',
      message: `Leave request has been ${status.toLowerCase()} successfully.`,
      data: updatedLeave,
    });
  } catch (error) {
    next(error);
  }
};

// Get all Leave requests (All for admin, own for employee)
export const getLeaves = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userRole = req.user?.role;
    const userEmployeeId = req.user?.employeeId;
    const companyId = req.user?.companyId;

    const { employeeId, status, type } = req.query;

    let where: any = {};

    if (companyId) {
      where.employee = { companyId };
    }

    // Set filter by employee
    if (userRole === 'EMPLOYEE') {
      where.employeeId = userEmployeeId;
    } else {
      if (employeeId) where.employeeId = employeeId as string;
    }

    if (status) where.status = status as any;
    if (type) where.type = type as any;

    const leaves = await prisma.leave.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeCode: true,
            department: { select: { name: true } },
            designation: { select: { name: true } },
          },
        },
        approvedBy: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({
      status: 'success',
      results: leaves.length,
      data: leaves,
    });
  } catch (error) {
    next(error);
  }
};
