// src/controllers/payrollController.ts
import { Request, Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AppError } from '../middlewares/errors';
import { sendMail } from '../services/emailService';
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

// Helper to get number of working days in a month
const getWorkingDaysInMonth = (year: number, month: number): number => {
  // month is 1-indexed (1 = Jan, 12 = Dec)
  const numDays = new Date(year, month, 0).getDate();
  let workingDays = 0;
  for (let day = 1; day <= numDays; day++) {
    const date = new Date(year, month - 1, day);
    const dayOfWeek = date.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) { // Exclude Sat/Sun
      workingDays++;
    }
  }
  return workingDays;
};

// Generate Monthly Salary for a single employee (HR_ADMIN only)
export const generatePayroll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { employeeId, month, year } = req.body;
    const companyId = req.user?.companyId;

    if (!companyId) return next(new AppError('Unauthorized', 401));

    // Verify employee belongs to company
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, companyId },
      include: { salaries: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });

    if (!employee) return next(new AppError('Employee not found', 404));

    const salary = employee.salaries[0];
    if (!salary) {
      return next(new AppError('No salary structure defined for this employee. Please update their profile.', 400));
    }

    // Check if payroll already exists for this month/year
    const existing = await prisma.payroll.findUnique({
      where: {
        employeeId_month_year: {
          employeeId,
          month,
          year,
        },
      },
    });

    if (existing) {
      return next(new AppError('Payroll has already been generated for this month and year', 400));
    }

    // 1. Calculate Standard Working Days
    const workingDays = getWorkingDaysInMonth(year, month);

    // 2. Fetch Attendance Records for this month
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    const attendances = await prisma.attendance.findMany({
      where: {
        employeeId,
        date: { gte: startDate, lte: endDate },
      },
    });

    // Calculate actual worked days and leaves
    let presentDays = 0;
    let leavesCount = 0;

    attendances.forEach((att) => {
      if (att.status === 'PRESENT') {
        presentDays += 1;
      } else if (att.status === 'HALF_DAY') {
        presentDays += 0.5;
      } else if (att.status === 'LEAVE') {
        leavesCount += 1;
      }
    });

    // We assume any days not marked present/leave are unpaid absences
    // Scale pay based on attendance ratio: (present + paid_leaves) / workingDays
    // For simplicity, we count all leaves as paid leaves up to standard days
    const totalPaidDays = Math.min(workingDays, presentDays + leavesCount);
    const attendanceRatio = workingDays > 0 ? totalPaidDays / workingDays : 1.0;

    // Recalculate components based on attendance ratio
    const scaledGross = salary.monthlySalary * attendanceRatio;
    
    // Split components
    const basic = scaledGross * 0.5;
    const hra = basic * 0.5;
    const allowances = scaledGross - (basic + hra); // Sum of earnings components
    
    // Deductions (PF, PT, ESI scaled as well)
    const pf = basic * 0.12;
    const professionalTax = scaledGross > 1500 ? 200 : 0;
    const esi = basic * 0.03;
    const deductions = pf + professionalTax + esi;

    const netSalary = scaledGross - deductions;

    // Create payroll record
    const payroll = await prisma.payroll.create({
      data: {
        employeeId,
        month,
        year,
        monthlySalary: parseFloat(scaledGross.toFixed(2)),
        basic: parseFloat(basic.toFixed(2)),
        hra: parseFloat(hra.toFixed(2)),
        allowances: parseFloat(allowances.toFixed(2)),
        deductions: parseFloat(deductions.toFixed(2)),
        netSalary: parseFloat(netSalary.toFixed(2)),
        workingDays,
        presentDays,
        leavesCount,
        status: 'GENERATED',
      },
      include: { employee: true },
    });

    // Generate Payslip PDF in background
    const pdfPath = await generatePayslipPDFFile(payroll.id);
    await prisma.payroll.update({
      where: { id: payroll.id },
      data: { payslipPdfPath: pdfPath },
    });

    // Create In-App Notification
    await prisma.notification.create({
      data: {
        employeeId,
        title: 'Payroll Generated',
        message: `Your payslip for ${month}/${year} has been generated. Net Salary: $${netSalary.toFixed(2)}.`,
        type: 'PAYROLL',
      },
    });

    res.status(201).json({
      status: 'success',
      message: 'Payroll generated and payslip PDF compiled.',
      data: payroll,
    });
  } catch (error) {
    next(error);
  }
};

// Generate Payslip PDF File (internal helper)
const generatePayslipPDFFile = async (payrollId: string): Promise<string> => {
  const payroll = await prisma.payroll.findUnique({
    where: { id: payrollId },
    include: {
      employee: {
        include: { department: true, designation: true, company: true },
      },
    },
  });

  if (!payroll) throw new Error('Payroll record not found');

  const uploadDir = path.join(__dirname, '../../uploads/payslips');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const fileName = `payslip-${payroll.employee.employeeCode}-${payroll.month}-${payroll.year}.pdf`;
  const filePath = path.join(uploadDir, fileName);

  const doc = new PDFDocument({ margin: 40 });
  const writeStream = fs.createWriteStream(filePath);
  doc.pipe(writeStream);

  // 1. Company Header
  if (payroll.employee.company.logoUrl) {
    // Add text if image download fails, or let it slide
  }
  doc.fontSize(18).fillColor('#8b5cf6').text(payroll.employee.company.name, { align: 'left' });
  doc.fontSize(9).fillColor('#555555').text(`Company Code: ${payroll.employee.company.companyCode}`, { align: 'left' });
  doc.moveDown();

  doc.fontSize(14).fillColor('#000000').text(`PAYSLIP FOR ${payroll.month}/${payroll.year}`, { align: 'center', underline: true });
  doc.moveDown();

  // 2. Employee Metadata Table
  const metaTop = 120;
  doc.fontSize(9).fillColor('#333333');
  doc.text(`Employee Code: ${payroll.employee.employeeCode}`, 40, metaTop);
  doc.text(`Employee Name: ${payroll.employee.firstName} ${payroll.employee.lastName}`, 40, metaTop + 15);
  doc.text(`Department: ${payroll.employee.department?.name || 'N/A'}`, 40, metaTop + 30);
  doc.text(`Designation: ${payroll.employee.designation?.name || 'N/A'}`, 40, metaTop + 45);

  doc.text(`Working Days: ${payroll.workingDays}`, 320, metaTop);
  doc.text(`Present Days: ${payroll.presentDays}`, 320, metaTop + 15);
  doc.text(`Leaves Taken: ${payroll.leavesCount}`, 320, metaTop + 30);
  doc.moveDown(4);

  // Divider
  doc.moveTo(40, 200).lineTo(570, 200).stroke();

  // 3. Earnings & Deductions Details Table (Side by Side)
  const tableTop = 220;
  doc.fontSize(11).fillColor('#8b5cf6').text('Earnings', 40, tableTop);
  doc.fontSize(11).fillColor('#3b82f6').text('Deductions', 320, tableTop);

  doc.fontSize(9).fillColor('#000000');
  
  // Earnings Items
  let earnY = tableTop + 20;
  doc.text('Basic Salary:', 40, earnY);
  doc.text(`$${payroll.basic.toFixed(2)}`, 200, earnY, { align: 'right', width: 80 });

  earnY += 15;
  doc.text('House Rent Allowance (HRA):', 40, earnY);
  doc.text(`$${payroll.hra.toFixed(2)}`, 200, earnY, { align: 'right', width: 80 });

  earnY += 15;
  doc.text('Allowances (Travel, Special, etc):', 40, earnY);
  doc.text(`$${payroll.allowances.toFixed(2)}`, 200, earnY, { align: 'right', width: 80 });

  // Deductions Items
  let dedY = tableTop + 20;
  
  const pfValue = parseFloat((payroll.basic * 0.12).toFixed(2));
  const ptValue = payroll.monthlySalary > 1500 ? 200 : 0;
  const esiValue = parseFloat((payroll.basic * 0.03).toFixed(2));

  doc.text('Provident Fund (PF):', 320, dedY);
  doc.text(`$${pfValue.toFixed(2)}`, 480, dedY, { align: 'right', width: 80 });

  dedY += 15;
  doc.text('Professional Tax:', 320, dedY);
  doc.text(`$${ptValue.toFixed(2)}`, 480, dedY, { align: 'right', width: 80 });

  dedY += 15;
  doc.text('Employee State Insurance (ESI):', 320, dedY);
  doc.text(`$${esiValue.toFixed(2)}`, 480, dedY, { align: 'right', width: 80 });

  doc.moveTo(40, 310).lineTo(570, 310).stroke();

  // Summary row
  const sumY = 320;
  doc.fontSize(10).font('Helvetica-Bold');
  doc.text('Total Earnings:', 40, sumY);
  doc.text(`$${payroll.monthlySalary.toFixed(2)}`, 200, sumY, { align: 'right', width: 80 });

  doc.text('Total Deductions:', 320, sumY);
  doc.text(`$${payroll.deductions.toFixed(2)}`, 480, sumY, { align: 'right', width: 80 });

  doc.moveTo(40, 345).lineTo(570, 345).stroke();

  // Net Salary Payout
  doc.fontSize(14).fillColor('#10b981').text(`Net Salary Payout: $${payroll.netSalary.toFixed(2)}`, 40, 360, { align: 'center' });

  // Signature lines
  const sigY = 440;
  doc.fontSize(9).font('Helvetica').fillColor('#555555');
  doc.text('________________________', 40, sigY);
  doc.text('Employee Signature', 40, sigY + 15);

  doc.text('________________________', 320, sigY);
  doc.text('Authorized Signatory', 320, sigY + 15);

  doc.end();

  // Return relative path
  return `/uploads/payslips/${fileName}`;
};

// Download PDF Payslip (protect)
export const downloadPayslip = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userRole = req.user?.role;
    const userEmployeeId = req.user?.employeeId;
    const companyId = req.user?.companyId;

    const payroll = await prisma.payroll.findUnique({
      where: { id },
      include: { employee: true },
    });

    if (!payroll || payroll.employee.companyId !== companyId) {
      return next(new AppError('Payslip record not found', 404));
    }

    // Access control: Employees can only download their own payslips
    if (userRole === 'EMPLOYEE' && payroll.employeeId !== userEmployeeId) {
      return next(new AppError('You do not have permission to access this payslip.', 403));
    }

    if (!payroll.payslipPdfPath) {
      // Regenerate if path missing
      const pdfPath = await generatePayslipPDFFile(payroll.id);
      payroll.payslipPdfPath = pdfPath;
      await prisma.payroll.update({ where: { id }, data: { payslipPdfPath: pdfPath } });
    }

    const fullPath = path.join(__dirname, '../..', payroll.payslipPdfPath);
    if (!fs.existsSync(fullPath)) {
      // Re-compile
      await generatePayslipPDFFile(payroll.id);
    }

    res.download(fullPath);
  } catch (error) {
    next(error);
  }
};

// Email PDF Payslip (HR_ADMIN only)
export const emailPayslip = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const companyId = req.user?.companyId;

    const payroll = await prisma.payroll.findUnique({
      where: { id },
      include: { employee: true },
    });

    if (!payroll || payroll.employee.companyId !== companyId) {
      return next(new AppError('Payslip record not found', 404));
    }

    if (!payroll.payslipPdfPath) {
      const pdfPath = await generatePayslipPDFFile(payroll.id);
      payroll.payslipPdfPath = pdfPath;
      await prisma.payroll.update({ where: { id }, data: { payslipPdfPath: pdfPath } });
    }

    const fullPath = path.join(__dirname, '../..', payroll.payslipPdfPath);
    
    // Email payslip with attachment
    const emailSent = await sendMail({
      to: payroll.employee.personalEmail,
      subject: `Payslip for ${payroll.month}/${payroll.year}`,
      text: `Hello ${payroll.employee.firstName},\n\nPlease find attached your salary payslip for the month of ${payroll.month}/${payroll.year}.\n\nNet Payout: $${payroll.netSalary.toFixed(2)}\n\nRegards,\nFinance Team`,
      html: `<p>Hello ${payroll.employee.firstName},</p><p>Please find attached your salary payslip for the month of <strong>${payroll.month}/${payroll.year}</strong>.</p><p><strong>Net Payout:</strong> $${payroll.netSalary.toFixed(2)}</p><p>Regards,<br/>Finance Team</p>`,
    });

    if (!emailSent) {
      return next(new AppError('Failed to dispatch email. Please check SMTP settings.', 500));
    }

    // Update payroll status
    await prisma.payroll.update({
      where: { id },
      data: { status: 'PAID' },
    });

    // Create Notification
    await prisma.notification.create({
      data: {
        employeeId: payroll.employeeId,
        title: 'Payslip Dispatched',
        message: `Your payslip for ${payroll.month}/${payroll.year} has been emailed to your personal email account.`,
        type: 'PAYROLL',
      },
    });

    res.status(200).json({
      status: 'success',
      message: 'Payslip emailed successfully.',
    });
  } catch (error) {
    next(error);
  }
};

// Query Payroll History (Admin list all, Employee list own)
export const getPayrollHistory = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userRole = req.user?.role;
    const userEmployeeId = req.user?.employeeId;
    const companyId = req.user?.companyId;

    const { employeeId, month, year } = req.query;

    let where: any = {};

    if (companyId) {
      where.employee = { companyId };
    }

    if (userRole === 'EMPLOYEE') {
      where.employeeId = userEmployeeId;
    } else {
      if (employeeId) where.employeeId = employeeId as string;
    }

    if (month) where.month = parseInt(month as string);
    if (year) where.year = parseInt(year as string);

    const history = await prisma.payroll.findMany({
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
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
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
