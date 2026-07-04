// src/controllers/attendanceController.ts
import { Request, Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AppError } from '../middlewares/errors';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';

// Helper to get company settings
const getCompanySetting = async (companyId: string, key: string, defaultValue: string): Promise<string> => {
  const setting = await prisma.settings.findUnique({
    where: { companyId_key: { companyId, key } },
  });
  return setting ? setting.value : defaultValue;
};

// Check-In (EMPLOYEE or HR_ADMIN)
export const checkIn = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employeeId = req.user?.employeeId;
    const companyId = req.user?.companyId;
    if (!employeeId || !companyId) return next(new AppError('No employee profile linked to user', 400));

    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    // Check if already checked in today
    const existing = await prisma.attendance.findUnique({
      where: {
        employeeId_date: {
          employeeId,
          date: startOfToday,
        },
      },
    });

    if (existing && existing.checkIn) {
      return next(new AppError('You have already checked in today', 400));
    }

    const checkInTime = req.body.time ? new Date(req.body.time) : today;

    // Get company shift start setting and grace period
    const shiftStartStr = await getCompanySetting(companyId, 'working_hours_start', '09:00'); // HH:MM
    const graceMin = parseInt(await getCompanySetting(companyId, 'grace_period_minutes', '15'));

    const [shHour, shMin] = shiftStartStr.split(':').map(Number);
    const shiftStartTime = new Date(checkInTime);
    shiftStartTime.setHours(shHour, shMin, 0, 0);

    let lateMinutes = 0;
    // If checkInTime exceeds shiftStartTime + gracePeriod, calculate late minutes
    const graceTime = new Date(shiftStartTime.getTime() + graceMin * 60 * 1000);
    if (checkInTime > graceTime) {
      const diffMs = checkInTime.getTime() - shiftStartTime.getTime();
      lateMinutes = Math.floor(diffMs / 1000 / 60);
    }

    // Upsert attendance record
    const attendance = await prisma.attendance.upsert({
      where: {
        employeeId_date: {
          employeeId,
          date: startOfToday,
        },
      },
      update: {
        checkIn: checkInTime,
        status: 'PRESENT',
        lateMinutes,
      },
      create: {
        employeeId,
        date: startOfToday,
        checkIn: checkInTime,
        status: 'PRESENT',
        lateMinutes,
      },
    });

    // Create Notification
    await prisma.notification.create({
      data: {
        employeeId,
        title: 'Check-In Successful',
        message: `Checked in successfully at ${checkInTime.toLocaleTimeString()}. Status: PRESENT.`,
        type: 'ATTENDANCE',
      },
    });

    res.status(200).json({
      status: 'success',
      message: 'Checked in successfully. Indicator updated to Green.',
      data: attendance,
    });
  } catch (error) {
    next(error);
  }
};

// Check-Out (EMPLOYEE or HR_ADMIN)
export const checkOut = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employeeId = req.user?.employeeId;
    const companyId = req.user?.companyId;
    if (!employeeId || !companyId) return next(new AppError('No employee profile linked to user', 400));

    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    const attendance = await prisma.attendance.findUnique({
      where: {
        employeeId_date: {
          employeeId,
          date: startOfToday,
        },
      },
    });

    if (!attendance || !attendance.checkIn) {
      return next(new AppError('You must check in first before checking out', 400));
    }

    if (attendance.checkOut) {
      return next(new AppError('You have already checked out today', 400));
    }

    const checkOutTime = req.body.time ? new Date(req.body.time) : today;

    // Rules Calculations
    const checkInTime = new Date(attendance.checkIn);
    
    // 1. Break Hours
    const breakHours = parseFloat(await getCompanySetting(companyId, 'break_duration_hours', '1.0'));
    
    // 2. Working Hours
    const diffMs = checkOutTime.getTime() - checkInTime.getTime();
    let durationHours = diffMs / 1000 / 60 / 60;
    let workingHours = Math.max(0, durationHours - breakHours);

    // 3. Shift End settings
    const shiftEndStr = await getCompanySetting(companyId, 'working_hours_end', '18:00'); // HH:MM
    const [seHour, seMin] = shiftEndStr.split(':').map(Number);
    const shiftEndTime = new Date(checkOutTime);
    shiftEndTime.setHours(seHour, seMin, 0, 0);

    // 4. Overtime (checkout after shift end)
    const otGraceMin = parseInt(await getCompanySetting(companyId, 'overtime_start_minutes', '30'));
    let overtimeMinutes = 0;
    const otStartTime = new Date(shiftEndTime.getTime() + otGraceMin * 60 * 1000);
    if (checkOutTime > otStartTime) {
      const otMs = checkOutTime.getTime() - shiftEndTime.getTime();
      overtimeMinutes = Math.floor(otMs / 1000 / 60);
    }

    // 5. Early Exit (checkout before shift end)
    let earlyExitMinutes = 0;
    if (checkOutTime < shiftEndTime) {
      const eeMs = shiftEndTime.getTime() - checkOutTime.getTime();
      earlyExitMinutes = Math.floor(eeMs / 1000 / 60);
    }

    // Determine status (If total working hours is less than 4, set to HALF_DAY)
    let status = attendance.status;
    if (workingHours < 4.0) {
      status = 'HALF_DAY';
    } else {
      status = 'PRESENT';
    }

    const updated = await prisma.attendance.update({
      where: { id: attendance.id },
      data: {
        checkOut: checkOutTime,
        workingHours: parseFloat(workingHours.toFixed(2)),
        breakHours,
        overtimeMinutes,
        earlyExitMinutes,
        status,
      },
    });

    res.status(200).json({
      status: 'success',
      message: 'Checked out successfully. Attendance calculated automatically.',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

// Get Attendance History (daily/weekly/monthly for employee or all employees for admin)
export const getAttendanceHistory = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userRole = req.user?.role;
    const userEmployeeId = req.user?.employeeId;
    const companyId = req.user?.companyId;

    const { employeeId, startDate, endDate, departmentId } = req.query;

    let targetEmployeeId = userEmployeeId;

    // Admin / HR can view anyone's attendance. Employees can only view their own
    if (userRole === 'SUPER_ADMIN' || userRole === 'HR_ADMIN') {
      targetEmployeeId = employeeId ? (employeeId as string) : undefined;
    } else {
      if (employeeId && employeeId !== userEmployeeId) {
        return next(new AppError('You do not have permission to view other employees attendance history.', 403));
      }
    }

    // Set date ranges
    let where: any = {};
    
    if (companyId) {
      where.employee = { companyId };
    }

    if (targetEmployeeId) {
      where.employeeId = targetEmployeeId;
    } else if (departmentId && (userRole === 'SUPER_ADMIN' || userRole === 'HR_ADMIN')) {
      where.employee = {
        ...where.employee,
        departmentId: departmentId as string,
      };
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate as string);
      if (endDate) where.date.lte = new Date(endDate as string);
    }

    const history = await prisma.attendance.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeCode: true,
            department: { select: { name: true } },
          },
        },
      },
      orderBy: { date: 'desc' },
    });

    res.status(200).json({
      status: 'success',
      results: history.length,
      data: history,
    });
  } catch (error) {
    next(error);
  }
};

// Export Attendance to Excel
export const exportAttendanceExcel = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    const userRole = req.user?.role;
    if (!companyId || (userRole !== 'SUPER_ADMIN' && userRole !== 'HR_ADMIN')) {
      return next(new AppError('Unauthorized', 401));
    }

    const { startDate, endDate, departmentId } = req.query;

    let where: any = { employee: { companyId } };

    if (departmentId) {
      where.employee.departmentId = departmentId as string;
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate as string);
      if (endDate) where.date.lte = new Date(endDate as string);
    }

    const records = await prisma.attendance.findMany({
      where,
      include: {
        employee: {
          include: { department: true, designation: true },
        },
      },
      orderBy: { date: 'asc' },
    });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Attendance Report');

    worksheet.columns = [
      { header: 'Employee ID', key: 'code', width: 15 },
      { header: 'Employee Name', key: 'name', width: 25 },
      { header: 'Department', key: 'department', width: 20 },
      { header: 'Designation', key: 'designation', width: 20 },
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Check In', key: 'checkIn', width: 20 },
      { header: 'Check Out', key: 'checkOut', width: 20 },
      { header: 'Working Hours', key: 'workingHours', width: 15 },
      { header: 'Break Hours', key: 'breakHours', width: 15 },
      { header: 'Late Minutes', key: 'lateMinutes', width: 15 },
      { header: 'Overtime Minutes', key: 'overtimeMinutes', width: 15 },
      { header: 'Status', key: 'status', width: 15 },
    ];

    records.forEach((r) => {
      worksheet.addRow({
        code: r.employee.employeeCode,
        name: `${r.employee.firstName} ${r.employee.lastName}`,
        department: r.employee.department?.name || 'N/A',
        designation: r.employee.designation?.name || 'N/A',
        date: r.date.toISOString().split('T')[0],
        checkIn: r.checkIn ? r.checkIn.toLocaleTimeString() : 'N/A',
        checkOut: r.checkOut ? r.checkOut.toLocaleTimeString() : 'N/A',
        workingHours: r.workingHours,
        breakHours: r.breakHours,
        lateMinutes: r.lateMinutes,
        overtimeMinutes: r.overtimeMinutes,
        status: r.status,
      });
    });

    // Formatting
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF8B5CF6' }, // Purple Header
    };

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=' + 'Attendance_Report.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
};

// Export Attendance to PDF
export const exportAttendancePDF = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    const userRole = req.user?.role;
    if (!companyId || (userRole !== 'SUPER_ADMIN' && userRole !== 'HR_ADMIN')) {
      return next(new AppError('Unauthorized', 401));
    }

    const { startDate, endDate, departmentId } = req.query;

    let where: any = { employee: { companyId } };

    if (departmentId) {
      where.employee.departmentId = departmentId as string;
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate as string);
      if (endDate) where.date.lte = new Date(endDate as string);
    }

    const records = await prisma.attendance.findMany({
      where,
      include: {
        employee: {
          include: { department: true },
        },
      },
      orderBy: { date: 'asc' },
    });

    const doc = new PDFDocument({ margin: 30 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=' + 'Attendance_Report.pdf');

    doc.pipe(res);

    // Title
    doc.fontSize(20).text('Attendance Summary Report', { align: 'center' });
    doc.moveDown();
    
    // Print range
    if (startDate || endDate) {
      doc.fontSize(10).text(`Range: ${startDate || 'Start'} to ${endDate || 'End'}`, { align: 'center' });
      doc.moveDown();
    }

    // Draw Table Headers
    const tableTop = 150;
    doc.fontSize(10).font('Helvetica-Bold');
    doc.text('Emp Code', 30, tableTop);
    doc.text('Name', 90, tableTop);
    doc.text('Date', 200, tableTop);
    doc.text('Check In', 280, tableTop);
    doc.text('Check Out', 350, tableTop);
    doc.text('Hours', 420, tableTop);
    doc.text('Status', 480, tableTop);
    
    doc.moveTo(30, tableTop + 15).lineTo(550, tableTop + 15).stroke();

    // Table Content
    let y = tableTop + 25;
    doc.font('Helvetica');
    
    records.forEach((r) => {
      if (y > 700) {
        doc.addPage();
        y = 50; // Reset page top
      }
      doc.text(r.employee.employeeCode, 30, y);
      doc.text(`${r.employee.firstName} ${r.employee.lastName}`, 90, y);
      doc.text(r.date.toISOString().split('T')[0], 200, y);
      doc.text(r.checkIn ? r.checkIn.toLocaleTimeString() : 'N/A', 280, y);
      doc.text(r.checkOut ? r.checkOut.toLocaleTimeString() : 'N/A', 350, y);
      doc.text(r.workingHours.toString(), 420, y);
      doc.text(r.status, 480, y);
      y += 20;
    });

    doc.end();
  } catch (error) {
    next(error);
  }
};
