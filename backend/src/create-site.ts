// src/create-site.ts
import { PrismaClient, Role, UserStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Registering company site "Antigravity Solutions"...');

  const companyName = 'Antigravity Solutions';
  const companyCode = 'AS';
  
  // 1. Cleanup existing records for this company if any
  const existingCompany = await prisma.company.findUnique({ where: { companyCode } });
  if (existingCompany) {
    console.log('Cleaning up existing database records for company "AS"...');
    await prisma.company.delete({ where: { id: existingCompany.id } });
  }
  
  // 2. Create Company
  const company = await prisma.company.create({
    data: {
      name: companyName,
      companyCode,
      logoUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100&h=100&fit=crop',
    },
  });
  console.log(`Company site created: ${company.name} [Code: ${company.companyCode}]`);

  // 2. Create Departments & Designations for Antigravity Solutions
  const engDept = await prisma.department.create({
    data: { name: 'Engineering', code: 'AS_ENG', companyId: company.id },
  });
  const devDesignation = await prisma.designation.create({
    data: { name: 'Senior Software Engineer', code: 'AS_SWE', companyId: company.id },
  });
  const hqLocation = await prisma.location.create({
    data: { name: 'Silicon Valley Branch', code: 'AS_SVB', address: '101 Palo Alto St, CA', timezone: 'America/Los_Angeles', companyId: company.id },
  });

  // 3. Create Admin User (Alex Mercer)
  const adminPasswordHash = await bcrypt.hash('MySecurePassword123', 10);
  const adminLoginId = 'ASALME20260001'; // AS + AL (Alex) + ME (Mercer) + 2026 + 0001

  const adminUser = await prisma.user.upsert({
    where: { loginId: adminLoginId },
    update: {},
    create: {
      loginId: adminLoginId,
      passwordHash: adminPasswordHash,
      role: Role.HR_ADMIN,
      status: UserStatus.ACTIVE,
      companyId: company.id,
      mustChangePassword: false,
    },
  });

  const adminEmployee = await prisma.employee.create({
    data: {
      userId: adminUser.id,
      employeeCode: 'EMP-AS0001',
      firstName: 'Alex',
      lastName: 'Mercer',
      personalEmail: 'alex.mercer@antigravity.com',
      phone: '1234567890',
      joiningDate: new Date(),
      companyId: company.id,
      locationId: hqLocation.id,
      gender: 'Male',
      bankName: 'Silicon Valley National Bank',
      bankAccount: '123456789012',
      ifscCode: 'SVNB0001234',
    },
  });

  await prisma.salary.create({
    data: {
      employeeId: adminEmployee.id,
      monthlySalary: 12000,
      annualSalary: 144000,
      basic: 6000,
      hra: 3000,
      standardAllowance: 1000,
      performanceBonus: 500,
      travelAllowance: 500,
      specialAllowance: 1000,
      pf: 720,
      professionalTax: 200,
      esi: 0,
      netSalary: 11080,
    },
  });

  console.log(`Admin created. Login ID: ${adminLoginId} | Password: MySecurePassword123`);

  // 4. Create Employee (David Miller)
  const empPasswordHash = await bcrypt.hash('Employee@12345', 10);
  const empLoginId = 'ASDAMI20260002'; // AS + DA (David) + MI (Miller) + 2026 + 0002

  const empUser = await prisma.user.create({
    data: {
      loginId: empLoginId,
      passwordHash: empPasswordHash,
      role: Role.EMPLOYEE,
      status: UserStatus.ACTIVE,
      companyId: company.id,
      mustChangePassword: true,
    },
  });

  const employee = await prisma.employee.create({
    data: {
      userId: empUser.id,
      employeeCode: 'EMP-AS0002',
      firstName: 'David',
      lastName: 'Miller',
      personalEmail: 'david.miller@antigravity.com',
      phone: '9876543210',
      joiningDate: new Date(),
      companyId: company.id,
      departmentId: engDept.id,
      designationId: devDesignation.id,
      locationId: hqLocation.id,
      managerId: adminEmployee.id,
      gender: 'Male',
      dob: new Date('1992-08-14'),
      address: '789 San Jose St, CA',
      nationality: 'American',
      maritalStatus: 'Married',
      emergencyContact: 'Sarah Miller (Wife): +15550299',
      bankName: 'Silicon Valley Savings Bank',
      bankAccount: '987654321098',
      ifscCode: 'SVSB0005678',
    },
  });

  await prisma.salary.create({
    data: {
      employeeId: employee.id,
      monthlySalary: 6000,
      annualSalary: 72000,
      basic: 3000,
      hra: 1500,
      standardAllowance: 500,
      performanceBonus: 250,
      travelAllowance: 250,
      specialAllowance: 500,
      pf: 360,
      professionalTax: 200,
      esi: 0,
      netSalary: 5440,
    },
  });

  console.log(`Employee created: ${employee.firstName} ${employee.lastName} (${employee.employeeCode})`);
  console.log(`Employee Login ID: ${empLoginId} | Password: Employee@12345`);
  console.log('Site creation and onboarding completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
