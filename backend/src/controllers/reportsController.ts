// src/controllers/reportsController.ts
import { Request, Response, NextFunction } from 'express';
import prisma from '../utils/prisma';
import { AppError } from '../middlewares/errors';

export const getReportsDashboard = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user?.companyId;
    if (!companyId) return next(new AppError('Unauthorized', 401));

    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    // 1. Total Employees
    const totalEmployees = await prisma.employee.count({
      where: { companyId },
    });

    // 2. Present Today
    const presentToday = await prisma.attendance.count({
      where: {
        employee: { companyId },
        date: startOfToday,
        status: { in: ['PRESENT', 'HALF_DAY'] },
      },
    });

    // 3. On Leave Today
    const onLeaveToday = await prisma.attendance.count({
      where: {
        employee: { companyId },
        date: startOfToday,
        status: 'LEAVE',
      },
    });

    // Absent Today
    const absentToday = Math.max(0, totalEmployees - (presentToday + onLeaveToday));

    // 4. Payroll Monthly Cost (Total net payout for the latest month)
    const latestPayroll = await prisma.payroll.aggregate({
      where: {
        employee: { companyId },
      },
      _sum: {
        netSalary: true,
      },
    });
    const payrollCost = latestPayroll._sum.netSalary || 0.0;

    // --- CHARTS DATA ---

    // A. Department Distribution
    const deptDataRaw = await prisma.employee.groupBy({
      by: ['departmentId'],
      where: { companyId, NOT: { departmentId: null } },
      _count: { id: true },
    });

    const departmentDistribution = await Promise.all(
      deptDataRaw.map(async (item) => {
        const dept = await prisma.department.findUnique({
          where: { id: item.departmentId as string },
          select: { name: true },
        });
        return {
          name: dept?.name || 'Unknown',
          value: item._count.id,
        };
      })
    );

    // B. Leave Statistics (Type split)
    const leaveStatsRaw = await prisma.leave.groupBy({
      by: ['type'],
      where: { employee: { companyId } },
      _count: { id: true },
    });
    const leaveStatistics = leaveStatsRaw.map((item) => ({
      name: item.type,
      value: item._count.id,
    }));

    // C. Monthly Hiring Trend (Current Year)
    const currentYear = today.getFullYear();
    const hiringTrend = [];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    for (let m = 0; m < 12; m++) {
      const monthStart = new Date(currentYear, m, 1);
      const monthEnd = new Date(currentYear, m + 1, 0, 23, 59, 59);
      
      const count = await prisma.employee.count({
        where: {
          companyId,
          joiningDate: { gte: monthStart, lte: monthEnd },
        },
      });

      hiringTrend.push({
        name: months[m],
        hired: count,
      });
    }

    // D. Attendance Trend (Last 7 Days)
    const attendanceTrend = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(today.getDate() - i);
      const dayMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate());

      // If weekend, skip or show 0
      const dayOfWeek = dayMidnight.getDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) continue;

      const presentCount = await prisma.attendance.count({
        where: {
          employee: { companyId },
          date: dayMidnight,
          status: { in: ['PRESENT', 'HALF_DAY'] },
        },
      });

      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
      const attendancePercent = totalEmployees > 0 ? Math.round((presentCount * 100) / totalEmployees) : 0;
      
      attendanceTrend.push({
        name: dayName,
        attendance: attendancePercent,
      });
    }

    // E. Recent Activities (Fetch last 10 Audit Logs)
    const recentActivities = await prisma.auditLog.findMany({
      where: {
        user: { companyId },
      },
      include: {
        user: {
          include: { employee: { select: { firstName: true, lastName: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    const formattedActivities = recentActivities.map((act) => ({
      id: act.id,
      action: act.action,
      details: act.details,
      user: act.user?.employee ? `${act.user.employee.firstName} ${act.user.employee.lastName}` : 'System / Admin',
      timestamp: act.createdAt,
    }));

    res.status(200).json({
      status: 'success',
      data: {
        metrics: {
          totalEmployees,
          presentToday,
          absentToday,
          onLeaveToday,
          payrollCost,
        },
        charts: {
          departmentDistribution,
          leaveStatistics,
          hiringTrend,
          attendanceTrend,
          recentActivities: formattedActivities,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
