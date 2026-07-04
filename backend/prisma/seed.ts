// prisma/seed.ts
import { PrismaClient, Role, UserStatus, LeaveType, LeaveStatus, AttendanceStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Hash passwords
  const adminPasswordHash = await bcrypt.hash('Admin@12345', 10);
  const hrPasswordHash = await bcrypt.hash('HrAdmin@12345', 10);
  const empPasswordHash = await bcrypt.hash('Employee@12345', 10);

  // 1. Create System Admin Company
  const systemCompany = await prisma.company.upsert({
    where: { companyCode: 'SA' },
    update: {},
    create: {
      name: 'System Admin Group',
      companyCode: 'SA',
    },
  });

  // 2. Create Super Admin User
  const superAdmin = await prisma.user.upsert({
    where: { loginId: 'SASUPER20260001' },
    update: {},
    create: {
      loginId: 'SASUPER20260001',
      passwordHash: adminPasswordHash,
      role: Role.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
      companyId: systemCompany.id,
      mustChangePassword: false,
    },
  });
  console.log('Super Admin user created:', superAdmin.loginId);

  // 3. Create Test Company
  const clientCompany = await prisma.company.upsert({
    where: { companyCode: 'OD' },
    update: {},
    create: {
      name: 'Odoo Tech Solutions',
      companyCode: 'OD',
      logoUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100&h=100&fit=crop',
    },
  });
  console.log('Test Client Company created:', clientCompany.name);

  // 4. Create Departments
  const engDept = await prisma.department.create({
    data: { name: 'Engineering', code: 'ENG', companyId: clientCompany.id },
  });
  const hrDept = await prisma.department.create({
    data: { name: 'Human Resources', code: 'HR', companyId: clientCompany.id },
  });
  const salesDept = await prisma.department.create({
    data: { name: 'Sales & Marketing', code: 'MKT', companyId: clientCompany.id },
  });

  // 5. Create Designations
  const devDesignation = await prisma.designation.create({
    data: { name: 'Software Engineer', code: 'SWE', companyId: clientCompany.id },
  });
  const hrDesignation = await prisma.designation.create({
    data: { name: 'HR Executive', code: 'HRE', companyId: clientCompany.id },
  });
  const leadDesignation = await prisma.designation.create({
    data: { name: 'Tech Lead', code: 'TL', companyId: clientCompany.id },
  });

  // 6. Create Locations
  const hqLocation = await prisma.location.create({
    data: { name: 'HQ San Francisco', code: 'SFO', address: '123 Market St, San Francisco, CA', timezone: 'America/Los_Angeles', companyId: clientCompany.id },
  });

  // 7. Create HR Admin User & Employee profile
  const hrUser = await prisma.user.create({
    data: {
      loginId: 'ODHRAD20260001',
      passwordHash: hrPasswordHash,
      role: Role.HR_ADMIN,
      status: UserStatus.ACTIVE,
      companyId: clientCompany.id,
      mustChangePassword: false,
    },
  });

  const hrEmployee = await prisma.employee.create({
    data: {
      userId: hrUser.id,
      employeeCode: 'EMP-OD0001',
      firstName: 'Sarah',
      lastName: 'Jenkins',
      personalEmail: 'sarah.jenkins@odootech.com',
      phone: '1234567890',
      joiningDate: new Date('2026-01-10'),
      companyId: clientCompany.id,
      departmentId: hrDept.id,
      designationId: hrDesignation.id,
      locationId: hqLocation.id,
      gender: 'Female',
    },
  });
  console.log('HR Admin Employee created:', hrEmployee.firstName, hrEmployee.lastName);

  // 8. Create Test Employee (Software Engineer)
  const empUser = await prisma.user.create({
    data: {
      loginId: 'ODEMSE20260002',
      passwordHash: empPasswordHash,
      role: Role.EMPLOYEE,
      status: UserStatus.ACTIVE,
      companyId: clientCompany.id,
      mustChangePassword: false,
    },
  });

  const developerEmployee = await prisma.employee.create({
    data: {
      userId: empUser.id,
      employeeCode: 'EMP-OD0002',
      firstName: 'John',
      lastName: 'Doe',
      personalEmail: 'john.doe@odootech.com',
      phone: '9876543210',
      joiningDate: new Date('2026-02-15'),
      companyId: clientCompany.id,
      departmentId: engDept.id,
      designationId: devDesignation.id,
      locationId: hqLocation.id,
      managerId: hrEmployee.id,
      gender: 'Male',
      dob: new Date('1995-05-20'),
      address: '456 Castro St, San Francisco, CA',
      nationality: 'American',
      maritalStatus: 'Single',
      emergencyContact: 'Jane Doe (Mother): +15550199',
      pan: 'ABCDE1234F',
      aadhaar: '1234-5678-9012',
      uan: '10029384756',
      pfNumber: 'SF/SFO/1002938/001',
    },
  });
  console.log('Regular Employee created:', developerEmployee.firstName, developerEmployee.lastName);

  // 9. Create Salaries for both employees
  await prisma.salary.create({
    data: {
      employeeId: developerEmployee.id,
      monthlySalary: 8000,
      annualSalary: 96000,
      basic: 4000,
      hra: 2000,
      standardAllowance: 500,
      performanceBonus: 500,
      travelAllowance: 500,
      specialAllowance: 500,
      pf: 480,
      professionalTax: 200,
      esi: 120,
      netSalary: 7200,
    },
  });

  await prisma.salary.create({
    data: {
      employeeId: hrEmployee.id,
      monthlySalary: 9000,
      annualSalary: 108000,
      basic: 4500,
      hra: 2250,
      standardAllowance: 500,
      performanceBonus: 750,
      travelAllowance: 500,
      specialAllowance: 500,
      pf: 540,
      professionalTax: 200,
      esi: 135,
      netSalary: 8125,
    },
  });

  // 10. Seed Attendance records for Developer Employee for the past few days
  const today = new Date();
  for (let i = 1; i <= 5; i++) {
    const date = new Date();
    date.setDate(today.getDate() - i);
    // Ignore weekends
    if (date.getDay() === 0 || date.getDay() === 6) continue;

    const checkIn = new Date(date);
    checkIn.setHours(9, 15, 0); // 15 mins late

    const checkOut = new Date(date);
    checkOut.setHours(18, 15, 0); // 9 hours work

    await prisma.attendance.create({
      data: {
        employeeId: developerEmployee.id,
        date: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
        checkIn,
        checkOut,
        workingHours: 8.0,
        breakHours: 1.0,
        lateMinutes: 15,
        overtimeMinutes: 0,
        earlyExitMinutes: 0,
        status: AttendanceStatus.PRESENT,
      },
    });
  }

  // 11. Create a pending leave request for Developer
  await prisma.leave.create({
    data: {
      employeeId: developerEmployee.id,
      type: LeaveType.PAID,
      startDate: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 5),
      endDate: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7),
      reason: 'Family gathering event.',
      status: LeaveStatus.PENDING,
    },
  });

  // 12. Create default holidays
  await prisma.holiday.create({
    data: {
      name: 'New Year Day',
      date: new Date('2026-01-01'),
      companyId: clientCompany.id,
    },
  });
  await prisma.holiday.create({
    data: {
      name: 'Christmas',
      date: new Date('2026-12-25'),
      companyId: clientCompany.id,
    },
  });

  // 13. Create default settings
  const defaultSettings = [
    { key: 'working_hours_start', value: '09:00', description: 'Office Check-in Start Time' },
    { key: 'working_hours_end', value: '18:00', description: 'Office Check-out End Time' },
    { key: 'grace_period_minutes', value: '15', description: 'Late check-in grace period in minutes' },
    { key: 'break_duration_hours', value: '1.0', description: 'Standard lunch break duration in hours' },
    { key: 'overtime_start_minutes', value: '30', description: 'Minimum minutes after checkout to count as overtime' },
  ];

  for (const s of defaultSettings) {
    await prisma.settings.create({
      data: {
        companyId: clientCompany.id,
        key: s.key,
        value: s.value,
        description: s.description,
      },
    });
  }

  console.log('Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
