// app.js
// Client-side local state database and reactive interface controller

document.addEventListener('DOMContentLoaded', () => {
  initLocalDatabase();
  setupEventListeners();
  checkSession();
});

// Global state tracking
let currentUser = null;
let activeTab = 'overview';
let activeModalTab = 'resume';
let checkInInterval = null;
let currentViewingEmployee = null;

// ==========================================
// 1. LOCAL STATE INITIALIZATION (SEEDING)
// ==========================================
function initLocalDatabase() {
  // If database already seeded, bypass
  if (localStorage.getItem('hrms_seeded')) return;

  console.log('Seeding standalone browser database...');

  // 1.1 Companies
  const companies = [
    { id: 'c1', name: 'Odoo Tech Solutions', companyCode: 'OD', logoUrl: '' },
    { id: 'c2', name: 'Antigravity Solutions', companyCode: 'AS', logoUrl: '' }
  ];

  // 1.2 Departments, Designations & Locations
  const departments = [
    { id: 'd1', companyId: 'c1', name: 'Engineering', code: 'OD_ENG' },
    { id: 'd2', companyId: 'c1', name: 'Human Resources', code: 'OD_HR' },
    { id: 'd3', companyId: 'c2', name: 'Engineering', code: 'AS_ENG' }
  ];
  const locations = [
    { id: 'l1', companyId: 'c1', name: 'New York HQ', address: '500 Madison Ave, NY' },
    { id: 'l2', companyId: 'c2', name: 'Silicon Valley Branch', address: '101 Palo Alto St, CA' }
  ];

  // 1.3 Users (SASUPER20260001, ODHRAD20260001, ODEMSE20260002, ASALME20260001, ASDAMI20260002)
  const users = [
    { id: 'u0', loginId: 'SASUPER20260001', passwordHash: 'Admin@12345', role: 'SUPER_ADMIN', companyId: 'c1', status: 'ACTIVE', mustChangePassword: false },
    { id: 'u1', loginId: 'ODHRAD20260001', passwordHash: 'HrAdmin@12345', role: 'HR_ADMIN', companyId: 'c1', status: 'ACTIVE', mustChangePassword: false },
    { id: 'u2', loginId: 'ODEMSE20260002', passwordHash: 'Employee@12345', role: 'EMPLOYEE', companyId: 'c1', status: 'ACTIVE', mustChangePassword: true },
    { id: 'u3', loginId: 'ASALME20260001', passwordHash: 'MySecurePassword123', role: 'HR_ADMIN', companyId: 'c2', status: 'ACTIVE', mustChangePassword: false },
    { id: 'u4', loginId: 'ASDAMI20260002', passwordHash: 'Employee@12345', role: 'EMPLOYEE', companyId: 'c2', status: 'ACTIVE', mustChangePassword: true }
  ];

  // 1.4 Employees (with bank details and wages calculations)
  const employees = [
    {
      id: 'e1',
      userId: 'u1',
      employeeCode: 'EMP-OD0001',
      firstName: 'Sarah',
      lastName: 'Jenkins',
      personalEmail: 'sarah.jenkins@odoo.com',
      phone: '1235550100',
      joiningDate: '2024-03-15',
      companyId: 'c1',
      departmentId: 'd2',
      locationId: 'l1',
      gender: 'Female',
      dob: '1988-11-20',
      address: '102 Long Island, NY',
      nationality: 'American',
      maritalStatus: 'Married',
      pan: 'PAN-SARA123',
      aadhaar: '1111-2222-3333',
      uan: '10088899901',
      pfNumber: 'PF-OD-10001',
      bankName: 'Federal Reserve Bank',
      bankAccount: '990088771122',
      ifscCode: 'FRB00012',
      monthlySalary: 8000,
      skills: ['Recruiting', 'Conflict Resolution', 'Prisma', 'Excel'],
      certifications: ['SHRM Senior Certified Professional']
    },
    {
      id: 'e2',
      userId: 'u2',
      employeeCode: 'EMP-OD0002',
      firstName: 'John',
      lastName: 'Doe',
      personalEmail: 'john.doe@odoo.com',
      phone: '1235550200',
      joiningDate: '2025-01-10',
      companyId: 'c1',
      departmentId: 'd1',
      locationId: 'l1',
      gender: 'Male',
      dob: '1995-04-12',
      address: '404 Brooklyn St, NY',
      nationality: 'American',
      maritalStatus: 'Single',
      pan: 'PAN-JOHN789',
      aadhaar: '2222-3333-4444',
      uan: '10088899902',
      pfNumber: 'PF-OD-10002',
      bankName: 'City National Bank',
      bankAccount: '112233445566',
      ifscCode: 'CNB00078',
      monthlySalary: 5000,
      skills: ['React', 'TypeScript', 'TailwindCSS', 'Bootstrap'],
      certifications: ['Certified React Developer']
    },
    {
      id: 'e3',
      userId: 'u3',
      employeeCode: 'EMP-AS0001',
      firstName: 'Alex',
      lastName: 'Mercer',
      personalEmail: 'alex.mercer@antigravity.com',
      phone: '1234567890',
      joiningDate: '2024-06-01',
      companyId: 'c2',
      departmentId: 'd3',
      locationId: 'l2',
      gender: 'Male',
      dob: '1986-07-14',
      address: '101 Palo Alto St, CA',
      nationality: 'American',
      maritalStatus: 'Married',
      pan: 'PAN-ALEX456',
      aadhaar: '8888-9999-0000',
      uan: '10088899903',
      pfNumber: 'PF-AS-20001',
      bankName: 'Silicon Valley National Bank',
      bankAccount: '123456789012',
      ifscCode: 'SVNB0001234',
      monthlySalary: 12000,
      skills: ['Node.js', 'PostgreSQL', 'Docker', 'Systems Architecture'],
      certifications: ['AWS Solution Architect Professional']
    },
    {
      id: 'e4',
      userId: 'u4',
      employeeCode: 'EMP-AS0002',
      firstName: 'David',
      lastName: 'Miller',
      personalEmail: 'david.miller@antigravity.com',
      phone: '9876543210',
      joiningDate: '2026-07-04',
      companyId: 'c2',
      departmentId: 'd3',
      locationId: 'l2',
      gender: 'Male',
      dob: '1992-08-14',
      address: '789 San Jose St, CA',
      nationality: 'American',
      maritalStatus: 'Married',
      pan: 'PAN-DAVE999',
      aadhaar: '9999-0000-1111',
      uan: '10088899904',
      pfNumber: 'PF-AS-20002',
      bankName: 'Silicon Valley Savings Bank',
      bankAccount: '987654321098',
      ifscCode: 'SVSB0005678',
      monthlySalary: 6000,
      skills: ['Next.js', 'Express.js', 'PostgreSQL', 'Git'],
      certifications: ['Full Stack Dev Certification']
    }
  ];

  // 1.5 Historical Attendance logs
  const attendance = [
    { id: 'a1', employeeId: 'e2', date: '2026-07-03', checkIn: '2026-07-03T09:02:00.000Z', checkOut: '2026-07-03T18:05:00.000Z', workingHours: 9.05, lateMinutes: 2, overtimeMinutes: 5, status: 'PRESENT' },
    { id: 'a2', employeeId: 'e4', date: '2026-07-03', checkIn: '2026-07-03T08:55:00.000Z', checkOut: '2026-07-03T18:00:00.000Z', workingHours: 9.08, lateMinutes: 0, overtimeMinutes: 8, status: 'PRESENT' }
  ];

  // 1.6 Leave Requests
  const leaves = [
    { id: 'lv1', employeeId: 'e2', type: 'PAID', startDate: '2026-07-10', endDate: '2026-07-12', reason: 'Family gathering event travel', status: 'PENDING', comment: null, approvedById: null }
  ];

  // 1.7 Holidays
  const holidays = [
    { id: 'h1', companyId: 'c1', name: 'New Year Day', date: '2026-01-01', isRestricted: false },
    { id: 'h2', companyId: 'c2', name: 'Independence Day', date: '2026-07-04', isRestricted: false }
  ];

  // 1.8 Audit Logs
  const auditLogs = [
    { id: 'au1', companyId: 'c1', action: 'CREATE', details: 'Database initialized and seeding finalized.', user: 'System Admin', timestamp: new Date().toISOString() }
  ];

  // 1.9 Notifications
  const notifications = [
    { id: 'n1', employeeId: 'e1', title: 'Leave Application', message: 'John Doe has submitted a leave application for approval.', read: false, createdAt: new Date().toISOString() },
    { id: 'n2', employeeId: 'e3', title: 'Onboarding complete', message: 'David Miller was successfully onboarded under your team.', read: false, createdAt: new Date().toISOString() }
  ];

  // Save to LocalStorage
  localStorage.setItem('hrms_companies', JSON.stringify(companies));
  localStorage.setItem('hrms_departments', JSON.stringify(departments));
  localStorage.setItem('hrms_locations', JSON.stringify(locations));
  localStorage.setItem('hrms_users', JSON.stringify(users));
  localStorage.setItem('hrms_employees', JSON.stringify(employees));
  localStorage.setItem('hrms_attendance', JSON.stringify(attendance));
  localStorage.setItem('hrms_leaves', JSON.stringify(leaves));
  localStorage.setItem('hrms_holidays', JSON.stringify(holidays));
  localStorage.setItem('hrms_auditLogs', JSON.stringify(auditLogs));
  localStorage.setItem('hrms_notifications', JSON.stringify(notifications));
  localStorage.setItem('hrms_seeded', 'true');
}

// Read database records helper
function dbGet(key) {
  return JSON.parse(localStorage.getItem('hrms_' + key) || '[]');
}
function dbSet(key, val) {
  localStorage.setItem('hrms_' + key, JSON.stringify(val));
}

// ==========================================
// 2. AUTHENTICATION CONTROLLER FLOW
// ==========================================
function checkSession() {
  const sessionUser = JSON.parse(sessionStorage.getItem('hrms_current_user') || localStorage.getItem('hrms_current_user') || 'null');
  if (sessionUser) {
    loginSuccess(sessionUser);
  } else {
    document.getElementById('auth-container').classList.remove('d-none');
    document.getElementById('app-container').classList.add('d-none');
  }
}

function handleLoginSubmit(e) {
  e.preventDefault();
  const loginId = document.getElementById('login-id-input').value.trim();
  const password = document.getElementById('login-password-input').value;
  const remember = document.getElementById('login-remember').checked;
  const errorAlert = document.getElementById('login-error');

  errorAlert.classList.add('d-none');

  const users = dbGet('users');
  const user = users.find(u => u.loginId === loginId && u.passwordHash === password);

  if (!user) {
    showLoginError('Invalid Login ID or Password.');
    return;
  }

  if (user.status !== 'ACTIVE') {
    showLoginError('This account is suspended. Contact HR.');
    return;
  }

  // Check if force password change is active
  if (user.mustChangePassword) {
    const forceModal = new bootstrap.Modal(document.getElementById('forcePasswordModal'));
    document.getElementById('force-password-form').onsubmit = (event) => handleForcePassword(event, user, remember, forceModal);
    forceModal.show();
    return;
  }

  // Save Session & Proceed
  if (remember) {
    localStorage.setItem('hrms_current_user', JSON.stringify(user));
  } else {
    sessionStorage.setItem('hrms_current_user', JSON.stringify(user));
  }

  loginSuccess(user);
}

function handleForcePassword(e, user, remember, modal) {
  e.preventDefault();
  const newPass = document.getElementById('force-pass-new').value;
  const confPass = document.getElementById('force-pass-confirm').value;

  if (newPass.length < 8) {
    alert('Password must be at least 8 characters long.');
    return;
  }
  if (newPass !== confPass) {
    alert('Passwords do not match.');
    return;
  }

  // Update password in DB list
  const users = dbGet('users');
  const userIdx = users.findIndex(u => u.id === user.id);
  users[userIdx].passwordHash = newPass;
  users[userIdx].mustChangePassword = false;
  dbSet('users', users);

  modal.hide();

  user.mustChangePassword = false;
  if (remember) {
    localStorage.setItem('hrms_current_user', JSON.stringify(user));
  } else {
    sessionStorage.setItem('hrms_current_user', JSON.stringify(user));
  }

  loginSuccess(user);
}

function loginSuccess(user) {
  currentUser = user;
  
  // Resolve Employee details row
  const employees = dbGet('employees');
  const emp = employees.find(e => e.userId === user.id);
  currentUser.employee = emp || null;

  // Read Company Name
  const companies = dbGet('companies');
  const comp = companies.find(c => c.id === user.companyId);
  currentUser.companyName = comp ? comp.name : 'SuperAdmin Hub';

  // Toggle visual elements based on Roles
  configureRoleViews();

  // Populate Dashboard details
  renderHeaderAndStatus();
  switchMainTab('overview');

  document.getElementById('auth-container').classList.add('d-none');
  document.getElementById('app-container').classList.remove('d-none');
  
  // Register audit action
  logAudit('LOGIN', `User session initiated: ${user.loginId}`);
}

function logoutUser() {
  logAudit('LOGOUT', `User session terminated: ${currentUser?.loginId}`);
  sessionStorage.removeItem('hrms_current_user');
  localStorage.removeItem('hrms_current_user');
  
  // Stop check-in live timer if any
  if (checkInInterval) clearInterval(checkInInterval);
  
  currentUser = null;
  document.getElementById('auth-container').classList.remove('d-none');
  document.getElementById('app-container').classList.add('d-none');
}

function handleSignupSubmit(e) {
  e.preventDefault();
  const companyName = document.getElementById('signup-company').value.trim();
  const first = document.getElementById('signup-firstname').value.trim();
  const last = document.getElementById('signup-lastname').value.trim();
  const email = document.getElementById('signup-email').value.trim();
  const phone = document.getElementById('signup-phone').value.trim();
  const password = document.getElementById('signup-password').value;
  const confirm = document.getElementById('signup-confirm').value;

  if (password !== confirm) {
    alert('Passwords do not match.');
    return;
  }
  if (password.length < 8) {
    alert('Password must be at least 8 characters long.');
    return;
  }

  // 1. Create company row
  const companies = dbGet('companies');
  const prefix = companyName.substring(0, 2).toUpperCase();
  const companyCode = prefix + String(companies.length + 1).padStart(2, '0');
  const newCompany = {
    id: 'c' + (companies.length + 1),
    name: companyName,
    companyCode: companyCode,
    logoUrl: ''
  };
  companies.push(newCompany);
  dbSet('companies', companies);

  // 2. Generate Login ID (AS + AL + ME + 2026 + 0001 = ASALME20260001)
  const codePart = companyCode;
  const initialsPart = (first.substring(0, 2) + last.substring(0, 2)).toUpperCase();
  const yearPart = new Date().getFullYear();
  const loginId = `${codePart}${initialsPart}${yearPart}0001`;

  // 3. Create Admin User
  const users = dbGet('users');
  const newUser = {
    id: 'u' + (users.length + 1),
    loginId,
    passwordHash: password,
    role: 'HR_ADMIN',
    companyId: newCompany.id,
    status: 'ACTIVE',
    mustChangePassword: false
  };
  users.push(newUser);
  dbSet('users', users);

  // 4. Create Employee record for HR Admin
  const employees = dbGet('employees');
  const newEmp = {
    id: 'e' + (employees.length + 1),
    userId: newUser.id,
    employeeCode: `EMP-${codePart}0001`,
    firstName: first,
    lastName: last,
    personalEmail: email,
    phone,
    joiningDate: new Date().toISOString().split('T')[0],
    companyId: newCompany.id,
    gender: 'Male',
    dob: '1990-01-01',
    address: 'HQ Address',
    nationality: 'American',
    maritalStatus: 'Single',
    bankName: 'Silicon Valley Savings Bank',
    bankAccount: '123456789012',
    ifscCode: 'SVSB0001',
    monthlySalary: 10000,
    skills: ['Administration', 'HR Management'],
    certifications: []
  };
  employees.push(newEmp);
  dbSet('employees', employees);

  // Create default Department & Location for this company
  const depts = dbGet('departments');
  const locs = dbGet('locations');
  const hols = dbGet('holidays');
  const dId = 'd' + (depts.length + 1);
  const lId = 'l' + (locs.length + 1);
  depts.push({ id: dId, companyId: newCompany.id, name: 'Administration', code: `${codePart}_ADM` });
  locs.push({ id: lId, companyId: newCompany.id, name: 'Headquarters', address: 'Office Location Address' });
  hols.push({ id: 'h' + (hols.length + 1), companyId: newCompany.id, name: 'Christmas Day', date: `${yearPart}-12-25`, isRestricted: false });
  
  dbSet('departments', depts);
  dbSet('locations', locs);
  dbSet('holidays', hols);

  // Link admin employee department and location
  newEmp.departmentId = dId;
  newEmp.locationId = lId;
  dbSet('employees', employees);

  // Render signup success screen
  document.getElementById('generated-login-id').innerText = loginId;
  document.getElementById('generated-company-code').innerText = companyCode;

  document.getElementById('signup-form-container').classList.add('d-none');
  document.getElementById('signup-success').classList.remove('d-none');
  
  // Register audit
  const auditLogs = dbGet('auditLogs');
  auditLogs.push({ id: 'au' + (auditLogs.length + 1), companyId: newCompany.id, action: 'CREATE', details: `New Company registered: ${companyName}`, user: 'System Register', timestamp: new Date().toISOString() });
  dbSet('auditLogs', auditLogs);
}

function showLoginError(msg) {
  const errorAlert = document.getElementById('login-error');
  document.getElementById('login-error-text').innerText = msg;
  errorAlert.classList.remove('d-none');
}

function switchAuthView(view) {
  if (view === 'signup') {
    document.getElementById('login-view').classList.add('d-none');
    document.getElementById('signup-view').classList.remove('d-none');
    document.getElementById('signup-form-container').classList.remove('d-none');
    document.getElementById('signup-success').classList.add('d-none');
  } else {
    document.getElementById('login-view').classList.remove('d-none');
    document.getElementById('signup-view').classList.add('d-none');
  }
}

function togglePasswordVisibility(inputId) {
  const input = document.getElementById(inputId);
  input.type = input.type === 'password' ? 'text' : 'password';
}

// ==========================================
// 3. ROLE ARCHITECTURE & UI ACCESS CONTROL
// ==========================================
function configureRoleViews() {
  const isHRAdmin = currentUser.role === 'SUPER_ADMIN' || currentUser.role === 'HR_ADMIN';

  // Toggle "Create Employee" button visibility
  const addEmpBtn = document.getElementById('btn-add-employee-trigger');
  if (isHRAdmin) {
    addEmpBtn.classList.remove('d-none');
    document.getElementById('metric-payroll-card').classList.remove('d-none');
    document.getElementById('th-attend-emp').classList.remove('d-none');
    document.getElementById('th-leave-actions').classList.remove('d-none');
    document.getElementById('btn-generate-payroll-trigger').classList.remove('d-none');
    document.getElementById('settings-admin-view').classList.remove('d-none');
    document.getElementById('settings-employee-view').classList.add('d-none');
  } else {
    addEmpBtn.classList.add('d-none');
    document.getElementById('metric-payroll-card').classList.add('d-none');
    document.getElementById('th-attend-emp').classList.add('d-none');
    document.getElementById('th-leave-actions').classList.add('d-none');
    document.getElementById('btn-generate-payroll-trigger').classList.add('d-none');
    document.getElementById('settings-admin-view').classList.add('d-none');
    document.getElementById('settings-employee-view').classList.remove('d-none');
  }

  // Load select option items for creation dropdown forms
  populateCreationDropdowns();
}

function populateCreationDropdowns() {
  const depts = dbGet('departments').filter(d => d.companyId === currentUser.companyId);
  const locs = dbGet('locations').filter(l => l.companyId === currentUser.companyId);
  const emps = dbGet('employees').filter(e => e.companyId === currentUser.companyId);

  // Departments selects
  const createDeptSelect = document.getElementById('create-dept');
  const filterDeptSelect = document.getElementById('emp-filter-dept');
  createDeptSelect.innerHTML = '';
  filterDeptSelect.innerHTML = '<option value="">All Departments</option>';

  depts.forEach(d => {
    createDeptSelect.innerHTML += `<option value="${d.id}">${d.name}</option>`;
    filterDeptSelect.innerHTML += `<option value="${d.id}">${d.name}</option>`;
  });

  // Locations select
  const createLocSelect = document.getElementById('create-loc');
  createLocSelect.innerHTML = '';
  locs.forEach(l => {
    createLocSelect.innerHTML += `<option value="${l.id}">${l.name}</option>`;
  });

  // Payroll employee selection select
  const payrollSelect = document.getElementById('payroll-emp-select');
  payrollSelect.innerHTML = '<option value="">Select Employee</option>';
  emps.forEach(e => {
    payrollSelect.innerHTML += `<option value="${e.id}">${e.firstName} ${e.lastName} (${e.employeeCode})</option>`;
  });
}

// ==========================================
// 4. HEADER DETAILS & LIVE CHECK-IN TIMER
// ==========================================
function renderHeaderAndStatus() {
  document.getElementById('header-company-name').innerText = currentUser.companyName;
  
  const initial = currentUser.employee 
    ? `${currentUser.employee.firstName[0]}${currentUser.employee.lastName[0]}` 
    : 'SA';
  const name = currentUser.employee 
    ? `${currentUser.employee.firstName} ${currentUser.employee.lastName}` 
    : 'Super Administrator';
  
  document.getElementById('user-avatar-placeholder').innerText = initial;
  document.getElementById('user-profile-name').innerText = name;
  document.getElementById('user-profile-code').innerText = currentUser.loginId;

  // Retrieve today's attendance status
  refreshTodayAttendanceStatus();
}

function refreshTodayAttendanceStatus() {
  if (!currentUser.employee) return;
  const attendance = dbGet('attendance');
  const todayStr = new Date().toISOString().split('T')[0];
  const todayRecord = attendance.find(a => a.employeeId === currentUser.employee.id && a.date === todayStr);

  const statusDot = document.getElementById('header-status-dot');
  const statusText = document.getElementById('header-status-text');
  const timer = document.getElementById('header-timer');
  const checkinBtn = document.getElementById('btn-checkin');
  const checkoutBtn = document.getElementById('btn-checkout');
  const checkoutDoneBtn = document.getElementById('btn-checkout-done');

  // Reset timers
  if (checkInInterval) {
    clearInterval(checkInInterval);
    checkInInterval = null;
  }

  if (todayRecord) {
    if (todayRecord.checkIn && !todayRecord.checkOut) {
      // Checked in, timer running
      statusDot.className = 'status-dot status-present';
      statusText.innerText = 'Checked In';
      timer.classList.remove('d-none');
      checkinBtn.classList.add('d-none');
      checkoutBtn.classList.remove('d-none');
      checkoutDoneBtn.classList.add('d-none');

      const checkinTime = new Date(todayRecord.checkIn).getTime();
      runLiveTimer(checkinTime);
    } else {
      // Checked out for today
      statusDot.className = 'status-dot status-absent';
      statusText.innerText = 'Checked Out';
      timer.classList.add('d-none');
      checkinBtn.classList.add('d-none');
      checkoutBtn.classList.add('d-none');
      checkoutDoneBtn.classList.remove('d-none');
    }
  } else {
    // Not checked in today yet
    statusDot.className = 'status-dot status-absent';
    statusText.innerText = 'Checked Out';
    timer.classList.add('d-none');
    checkinBtn.classList.remove('d-none');
    checkoutBtn.classList.add('d-none');
    checkoutDoneBtn.classList.add('d-none');
  }
}

function runLiveTimer(checkinTime) {
  const timerSpan = document.getElementById('header-timer');
  
  function update() {
    const diffMs = Date.now() - checkinTime;
    const seconds = Math.floor(diffMs / 1000);
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    timerSpan.innerText = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  update();
  checkInInterval = setInterval(update, 1000);
}

function toggleCheckIn(action) {
  if (!currentUser.employee) {
    alert('Super Admin cannot check-in/out attendance logs. Sign in as employee.');
    return;
  }

  const attendance = dbGet('attendance');
  const todayStr = new Date().toISOString().split('T')[0];
  const nowISO = new Date().toISOString();

  if (action === 'checkin') {
    const newLog = {
      id: 'a' + (attendance.length + 1),
      employeeId: currentUser.employee.id,
      date: todayStr,
      checkIn: nowISO,
      checkOut: null,
      workingHours: 0,
      lateMinutes: computeLateMinutes(nowISO),
      overtimeMinutes: 0,
      status: 'PRESENT'
    };
    attendance.push(newLog);
    dbSet('attendance', attendance);
    logAudit('ATTENDANCE', `Employee check-in logged: ${currentUser.employee.firstName}`);
  } else {
    const logIdx = attendance.findIndex(a => a.employeeId === currentUser.employee.id && a.date === todayStr);
    if (logIdx !== -1) {
      const checkinTime = new Date(attendance[logIdx].checkIn).getTime();
      const diffMs = Date.now() - checkinTime;
      const hours = Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100;
      const overtime = Math.max(0, Math.floor((hours - 8) * 60)); // overtime above 8 hours

      attendance[logIdx].checkOut = nowISO;
      attendance[logIdx].workingHours = hours;
      attendance[logIdx].overtimeMinutes = overtime;
      dbSet('attendance', attendance);
      logAudit('ATTENDANCE', `Employee check-out logged: ${currentUser.employee.firstName}`);
    }
  }

  refreshTodayAttendanceStatus();
  if (activeTab === 'overview') updateDashboardOverview();
  if (activeTab === 'attendance') renderAttendanceTable();
}

function computeLateMinutes(checkinTimeStr) {
  const checkin = new Date(checkinTimeStr);
  const startHour = 9; // Grace starts at 9:00 AM
  const startMinute = 0;

  const compareDate = new Date(checkin.getTime());
  compareDate.setHours(startHour, startMinute, 0, 0);

  const diffMs = checkin.getTime() - compareDate.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60))); // late minutes
}

// ==========================================
// 5. SCREEN VIEWS MANAGER (TAB SWITCHING)
// ==========================================
function switchMainTab(tab) {
  activeTab = tab;
  
  // Reset active classes sidebar
  document.querySelectorAll('.btn-sidebar').forEach(b => b.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');

  // Toggle section visibility
  document.querySelectorAll('.tab-section').forEach(s => s.classList.add('d-none'));
  document.getElementById('sect-' + tab).classList.remove('d-none');

  // Load tab-specific content
  if (tab === 'overview') updateDashboardOverview();
  if (tab === 'employees') renderEmployeesDirectory();
  if (tab === 'attendance') renderAttendanceTable();
  if (tab === 'leaves') renderLeavesTable();
  if (tab === 'payroll') renderPayrollTable();
  if (tab === 'settings') renderSettingsPanel();
}

// ==========================================
// 5.1 OVERVIEW METRICS & AUDIT LOGS
// ==========================================
function updateDashboardOverview() {
  const companyId = currentUser.companyId;
  const employees = dbGet('employees').filter(e => e.companyId === companyId);
  const attendance = dbGet('attendance');
  const leaves = dbGet('leaves').filter(l => l.status === 'APPROVED');
  const todayStr = new Date().toISOString().split('T')[0];

  // Present, absent and leave counts
  let presentCount = 0;
  let leaveCount = 0;

  employees.forEach(emp => {
    const isPresent = attendance.some(a => a.employeeId === emp.id && a.date === todayStr && a.status === 'PRESENT');
    if (isPresent) {
      presentCount++;
    } else {
      const isOnLeave = leaves.some(l => l.employeeId === emp.id && todayStr >= l.startDate && todayStr <= l.endDate);
      if (isOnLeave) leaveCount++;
    }
  });

  const absentCount = Math.max(0, employees.length - (presentCount + leaveCount));
  
  // Total Gross Payroll
  let totalPayroll = 0;
  employees.forEach(e => totalPayroll += e.monthlySalary || 0);

  document.getElementById('metric-total-emp').innerText = employees.length;
  document.getElementById('metric-present').innerText = presentCount;
  document.getElementById('metric-absent').innerText = absentCount;
  document.getElementById('metric-leaves').innerText = leaveCount;
  document.getElementById('metric-payroll').innerText = `$${totalPayroll.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Populate Audit log items list
  const auditLogs = dbGet('auditLogs').filter(a => a.companyId === companyId || !a.companyId).reverse();
  const container = document.getElementById('audit-logs-container');
  container.innerHTML = '';

  if (auditLogs.length === 0) {
    container.innerHTML = '<div class="text-center text-muted fs-8 py-3">No system logs registered.</div>';
    return;
  }

  auditLogs.slice(0, 15).forEach(log => {
    container.innerHTML += `
      <div class="d-flex align-items-start justify-content-between p-2.5 bg-white-3 border border-white-5 rounded-3">
        <div>
          <span class="badge bg-purple-20 text-purple uppercase-label fs-9 fw-bold">${log.action}</span>
          <p class="fs-8 text-white mt-1.5 mb-0.5">${log.details}</p>
          <span class="fs-9 text-muted">Author: ${log.user}</span>
        </div>
        <span class="fs-9 text-muted font-mono">${new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
      </div>
    `;
  });

  // Populate Notifications Dropdown in Header Navbar
  refreshNotificationsList();
}

function refreshNotificationsList() {
  const notifs = dbGet('notifications').filter(n => {
    const emp = dbGet('employees').find(e => e.id === n.employeeId);
    return emp && emp.companyId === currentUser.companyId;
  }).reverse();

  const unread = notifs.filter(n => !n.read);
  const badge = document.getElementById('notif-badge');
  const countText = document.getElementById('notif-count-text');
  
  if (unread.length > 0) {
    badge.classList.remove('d-none');
    countText.innerText = `${unread.length} Unread`;
  } else {
    badge.classList.add('d-none');
    countText.innerText = `0 Unread`;
  }

  const itemsList = document.getElementById('notif-items-list');
  itemsList.innerHTML = '';

  if (notifs.length === 0) {
    itemsList.innerHTML = '<p class="text-muted text-center py-3 m-0">No notifications.</p>';
    return;
  }

  notifs.forEach(n => {
    itemsList.innerHTML += `
      <div onclick="markNotifRead('${n.id}')" class="p-2 border-bottom border-white-5 cursor-pointer rounded ${n.read ? 'bg-transparent text-muted' : 'bg-white-5 text-white'}" style="transition: background 0.2s">
        <div class="d-flex justify-content-between font-semibold">
          <span>${n.title}</span>
          <span class="fs-9 font-normal">${new Date(n.createdAt).toLocaleDateString()}</span>
        </div>
        <p class="fs-8 mt-1 mb-0">${n.message}</p>
      </div>
    `;
  });
}

function markNotifRead(id) {
  const notifs = dbGet('notifications');
  const idx = notifs.findIndex(n => n.id === id);
  if (idx !== -1) {
    notifs[idx].read = true;
    dbSet('notifications', notifs);
    refreshNotificationsList();
  }
}

// ==========================================
// 5.2 EMPLOYEE DIRECTORY & DETAIL TABS MODAL
// ==========================================
function renderEmployeesDirectory() {
  filterEmployees();
}

function filterEmployees() {
  const search = document.getElementById('emp-search').value.toLowerCase();
  const deptFilter = document.getElementById('emp-filter-dept').value;
  const statusFilter = document.getElementById('emp-filter-status').value;
  const companyId = currentUser.companyId;

  const employees = dbGet('employees').filter(e => e.companyId === companyId);
  const depts = dbGet('departments');
  const locations = dbGet('locations');
  const attendance = dbGet('attendance');
  const leaves = dbGet('leaves').filter(l => l.status === 'APPROVED');
  const todayStr = new Date().toISOString().split('T')[0];

  const grid = document.getElementById('employees-grid');
  grid.innerHTML = '';

  const filtered = employees.filter(emp => {
    // Search query match
    const fullName = `${emp.firstName} ${emp.lastName}`.toLowerCase();
    const code = emp.employeeCode.toLowerCase();
    const matchesSearch = fullName.includes(search) || code.includes(search);

    // Department match
    const matchesDept = !deptFilter || emp.departmentId === deptFilter;

    // Status match
    let status = 'ABSENT';
    const isPresent = attendance.some(a => a.employeeId === emp.id && a.date === todayStr && a.status === 'PRESENT');
    if (isPresent) {
      status = 'PRESENT';
    } else {
      const isOnLeave = leaves.some(l => l.employeeId === emp.id && todayStr >= l.startDate && todayStr <= l.endDate);
      if (isOnLeave) status = 'LEAVE';
    }
    const matchesStatus = !statusFilter || status === statusFilter;

    return matchesSearch && matchesDept && matchesStatus;
  });

  if (filtered.length === 0) {
    grid.innerHTML = '<div class="text-center text-muted fs-7 py-5">No employees matching search criteria.</div>';
    return;
  }

  filtered.forEach(emp => {
    const dept = depts.find(d => d.id === emp.departmentId)?.name || 'Unassigned';
    
    // Status dot color
    let statusClass = 'status-absent';
    const isPresent = attendance.some(a => a.employeeId === emp.id && a.date === todayStr && a.status === 'PRESENT');
    if (isPresent) {
      statusClass = 'status-present';
    } else {
      const isOnLeave = leaves.some(l => l.employeeId === emp.id && todayStr >= l.startDate && todayStr <= l.endDate);
      if (isOnLeave) statusClass = 'status-leave';
    }

    const initial = `${emp.firstName[0]}${emp.lastName[0]}`;

    grid.innerHTML += `
      <div class="col-md-6 col-lg-4">
        <div onclick="openEmployeeDetail('${emp.id}')" class="glass-card p-4 cursor-pointer glass-card-hover text-start d-flex flex-column justify-content-between h-100 position-relative">
          
          <!-- Top Right status dot -->
          <span class="position-absolute top-3 right-3 status-dot ${statusClass}"></span>

          <div class="d-flex gap-3 align-items-start">
            <div class="w-45 h-45 rounded-circle bg-purple-20 border border-purple-30 d-flex align-items-center justify-content-center text-purple fw-bold uppercase">
              ${initial}
            </div>
            <div>
              <h5 class="fw-bold text-white fs-7.5 mb-0.5">${emp.firstName} ${emp.lastName}</h5>
              <p class="text-muted fs-8 mb-1">Senior Developer</p>
              <span class="badge bg-purple-20 text-purple font-mono fs-9 py-0.5 px-2">${dept}</span>
            </div>
          </div>
          
          <div class="d-flex justify-content-between align-items-center mt-4 pt-2 border-top border-white-10 text-muted fs-8">
            <span class="font-mono">${emp.employeeCode}</span>
            <span class="text-purple fw-semibold flex-align-gap fs-9">
              <span>View Details</span>
              <i class="bi bi-chevron-right"></i>
            </span>
          </div>

        </div>
      </div>
    `;
  });
}

function resetEmployeeFilters() {
  document.getElementById('emp-search').value = '';
  document.getElementById('emp-filter-dept').value = '';
  document.getElementById('emp-filter-status').value = '';
  filterEmployees();
}

function openEmployeeDetail(empId) {
  const employees = dbGet('employees');
  const emp = employees.find(e => e.id === empId);
  if (!emp) return;

  currentViewingEmployee = emp;

  // Resolve sub-relations
  const depts = dbGet('departments');
  const locs = dbGet('locations');
  const deptName = depts.find(d => d.id === emp.departmentId)?.name || 'Unassigned';
  
  // Set overview banner info
  document.getElementById('modal-emp-fullname').innerText = `${emp.firstName} ${emp.lastName}`;
  document.getElementById('modal-emp-designation').innerText = 'Senior Software Engineer';
  document.getElementById('modal-emp-department').innerText = deptName;
  document.getElementById('modal-emp-photo').innerText = `${emp.firstName[0]}${emp.lastName[0]}`;

  // Tab 1: Resume render
  const skillsContainer = document.getElementById('modal-resume-skills');
  skillsContainer.innerHTML = '';
  const skills = emp.skills || ['React', 'TypeScript', 'Bootstrap'];
  skills.forEach(s => {
    skillsContainer.innerHTML += `<span class="badge bg-purple-20 text-purple border border-purple-30 px-2 py-0.5 rounded fs-9 font-semibold">${s}</span>`;
  });

  // Tab 2: Private Info render
  document.getElementById('modal-private-dob').innerText = emp.dob ? new Date(emp.dob).toLocaleDateString() : 'N/A';
  document.getElementById('modal-private-gender').innerText = emp.gender || 'Male';
  document.getElementById('modal-private-marital').innerText = emp.maritalStatus || 'Single';
  document.getElementById('modal-private-email').innerText = emp.personalEmail;
  document.getElementById('modal-private-phone').innerText = emp.phone;
  document.getElementById('modal-private-nationality').innerText = emp.nationality || 'N/A';
  document.getElementById('modal-private-joining').innerText = new Date(emp.joiningDate).toLocaleDateString();
  document.getElementById('modal-private-address').innerText = emp.address || 'N/A';

  // Bank Info render
  document.getElementById('modal-bank-name').innerText = emp.bankName || 'N/A';
  document.getElementById('modal-bank-account').innerText = emp.bankAccount || 'N/A';
  document.getElementById('modal-bank-ifsc').innerText = emp.ifscCode || 'N/A';
  document.getElementById('modal-bank-pan').innerText = emp.pan || 'N/A';
  document.getElementById('modal-bank-uan').innerText = emp.uan || 'N/A';
  document.getElementById('modal-bank-pf').innerText = emp.pfNumber || 'N/A';
  document.getElementById('modal-bank-code').innerText = emp.employeeCode;

  // Tab 3: Salary structure calculations
  const isHRAdmin = currentUser.role === 'SUPER_ADMIN' || currentUser.role === 'HR_ADMIN';
  const tabSalaryBtn = document.getElementById('modal-tab-salary');

  if (isHRAdmin || emp.userId === currentUser.id) {
    // Allow viewing own salary or as HR admin
    tabSalaryBtn.classList.remove('d-none');
    document.getElementById('modal-salary-authorized-view').classList.remove('d-none');
    document.getElementById('modal-salary-unauthorized-view').classList.add('d-none');
    
    const gross = emp.monthlySalary || 5000;
    const basic = gross * 0.5;
    const hra = basic * 0.5;
    const std = Math.round(basic * 0.1667 * 100) / 100;
    const perf = Math.round(basic * 0.0833 * 100) / 100;
    const lta = Math.round(basic * 0.0833 * 100) / 100;
    const fixed = gross - (basic + hra + std + perf + lta);
    const pf = basic * 0.12;
    const pt = gross > 1500 ? 200 : 0;
    const net = gross - (pf + pt);

    document.getElementById('modal-sal-monthly').innerText = `$${gross.toFixed(2)}`;
    document.getElementById('modal-sal-yearly').innerText = `$${(gross * 12).toFixed(2)}`;
    document.getElementById('modal-sal-basic').innerText = `$${basic.toFixed(2)}`;
    document.getElementById('modal-sal-hra').innerText = `$${hra.toFixed(2)}`;
    document.getElementById('modal-sal-std').innerText = `$${std.toFixed(2)}`;
    document.getElementById('modal-sal-bonus').innerText = `$${perf.toFixed(2)}`;
    document.getElementById('modal-sal-lta').innerText = `$${lta.toFixed(2)}`;
    document.getElementById('modal-sal-fixed').innerText = `$${fixed.toFixed(2)}`;
    document.getElementById('modal-sal-pf').innerText = `$${pf.toFixed(2)}`;
    document.getElementById('modal-sal-pt').innerText = `$${pt.toFixed(2)}`;
    document.getElementById('modal-sal-net').innerText = `$${net.toFixed(2)}`;
  } else {
    // Hide salary tab for employee viewing another card
    tabSalaryBtn.classList.add('d-none');
    document.getElementById('modal-salary-authorized-view').classList.add('d-none');
    document.getElementById('modal-salary-unauthorized-view').classList.remove('d-none');
  }

  // Set default view tab to Resume
  switchProfileModalTab('resume');

  // Trigger modal launch
  const detailModal = new bootstrap.Modal(document.getElementById('employeeDetailModal'));
  detailModal.show();
}

function viewMyOwnProfile() {
  if (currentUser.employee) {
    openEmployeeDetail(currentUser.employee.id);
  } else {
    alert('Super Admin does not have an employee profile card associated.');
  }
}

function switchProfileModalTab(tab) {
  activeModalTab = tab;

  // Toggle active class on modal buttons
  document.querySelectorAll('.btn-modal-tab').forEach(b => b.classList.remove('active'));
  document.getElementById('modal-tab-' + tab).classList.add('active');

  // Toggle visual tabs displays
  document.querySelectorAll('.modal-tab-sect').forEach(s => s.classList.add('d-none'));
  document.getElementById('modal-sect-' + tab).classList.remove('d-none');
}

function handleCreateEmployeeSubmit(e) {
  e.preventDefault();

  const first = document.getElementById('create-firstname').value.trim();
  const last = document.getElementById('create-lastname').value.trim();
  const email = document.getElementById('create-email').value.trim();
  const phone = document.getElementById('create-phone').value.trim();
  const joiningDate = document.getElementById('create-joining').value;
  const deptId = document.getElementById('create-dept').value;
  const designation = document.getElementById('create-desig').value;
  const locId = document.getElementById('create-loc').value;
  const dob = document.getElementById('create-dob').value;
  const nationality = document.getElementById('create-nationality').value.trim();
  const pan = document.getElementById('create-pan').value.trim();
  const aadhaar = document.getElementById('create-aadhaar').value.trim();
  const uan = document.getElementById('create-uan').value.trim();
  const bankName = document.getElementById('create-bank-name').value.trim();
  const bankAccount = document.getElementById('create-bank-acc').value.trim();
  const ifscCode = document.getElementById('create-bank-ifsc').value.trim();
  const gross = parseFloat(document.getElementById('create-gross').value);

  // Generate sequential Employee Code
  const companyId = currentUser.companyId;
  const companies = dbGet('companies');
  const company = companies.find(c => c.id === companyId);
  const employees = dbGet('employees');
  const companyEmps = employees.filter(emp => emp.companyId === companyId);
  const employeeCode = `EMP-${company.companyCode}${String(companyEmps.length + 1).padStart(4, '0')}`;

  // Generate sequential credentials
  const initialsPart = (first.substring(0, 2) + last.substring(0, 2)).toUpperCase();
  const yearPart = new Date(joiningDate).getFullYear();
  const serialPart = String(companyEmps.length + 1).padStart(4, '0');
  const loginId = `${company.companyCode}${initialsPart}${yearPart}${serialPart}`;
  const defaultPassword = 'Employee@12345';

  // 1. Create User
  const users = dbGet('users');
  const newUser = {
    id: 'u' + (users.length + 1),
    loginId,
    passwordHash: defaultPassword,
    role: 'EMPLOYEE',
    companyId,
    status: 'ACTIVE',
    mustChangePassword: true // force reset on first login
  };
  users.push(newUser);
  dbSet('users', users);

  // 2. Create Employee Profile record
  const newEmp = {
    id: 'e' + (employees.length + 1),
    userId: newUser.id,
    employeeCode,
    firstName: first,
    lastName: last,
    personalEmail: email,
    phone,
    joiningDate,
    companyId,
    departmentId: deptId,
    locationId: locId,
    gender: 'Male',
    dob,
    address: 'Seeded Office Address',
    nationality,
    maritalStatus: 'Single',
    pan,
    aadhaar,
    uan,
    pfNumber: `PF-${company.companyCode}-${serialPart}`,
    bankName,
    bankAccount,
    ifscCode,
    monthlySalary: gross,
    skills: [],
    certifications: []
  };
  employees.push(newEmp);
  dbSet('employees', employees);

  // Close Modal and trigger re-render
  bootstrap.Modal.getInstance(document.getElementById('createEmployeeModal')).hide();
  document.getElementById('create-employee-form').reset();
  
  filterEmployees();
  logAudit('CREATE', `New Employee profile onboarded: ${employeeCode} - ${first} ${last}`);
  alert(`Employee created successfully!\n\nGenerated Access Credentials:\nLogin ID: ${loginId}\nTemporary Password: ${defaultPassword}`);
}

// ==========================================
// 5.3 ATTENDANCE HISTORY LIST
// ==========================================
function renderAttendanceTable() {
  const tableBody = document.getElementById('attendance-table-body');
  tableBody.innerHTML = '';

  const companyId = currentUser.companyId;
  const isHRAdmin = currentUser.role === 'SUPER_ADMIN' || currentUser.role === 'HR_ADMIN';

  const attendance = dbGet('attendance');
  const employees = dbGet('employees');
  
  // Filter list logs
  const logs = attendance.filter(log => {
    const emp = employees.find(e => e.id === log.employeeId);
    if (!emp) return false;
    
    // Auth security limits
    if (!isHRAdmin && emp.userId !== currentUser.id) return false;
    return emp.companyId === companyId;
  }).reverse();

  if (logs.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="${isHRAdmin ? 8 : 7}" class="p-4 text-center text-muted">No attendance logs found.</td></tr>`;
    return;
  }

  logs.forEach(log => {
    const emp = employees.find(e => e.id === log.employeeId);
    const empNameCell = isHRAdmin 
      ? `<td class="p-3 fw-semibold text-white">${emp.firstName} ${emp.lastName}<span class="text-muted block fs-9 font-mono mt-0.5">${emp.employeeCode}</span></td>`
      : '';
    
    const checkin = log.checkIn ? new Date(log.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A';
    const checkout = log.checkOut ? new Date(log.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A';
    const hours = log.workingHours ? `${log.workingHours} hrs` : '-';
    const late = log.lateMinutes > 0 ? `${log.lateMinutes} min` : '-';
    const overtime = log.overtimeMinutes > 0 ? `${log.overtimeMinutes} min` : '-';

    tableBody.innerHTML += `
      <tr class="border-bottom border-white-5">
        ${empNameCell}
        <td class="p-3">${new Date(log.date).toLocaleDateString()}</td>
        <td class="p-3 font-mono">${checkin}</td>
        <td class="p-3 font-mono">${checkout}</td>
        <td class="p-3 font-mono">${hours}</td>
        <td class="p-3 text-warning font-mono">${late}</td>
        <td class="p-3 text-success font-mono">${overtime}</td>
        <td class="p-3">
          <span class="badge ${log.status === 'PRESENT' ? 'bg-success-20 text-success' : 'bg-warning-20 text-warning'} fs-9 fw-bold">${log.status}</span>
        </td>
      </tr>
    `;
  });
}

function exportAttendance(type) {
  alert(`Exporting attendance ledger to mock ${type.toUpperCase()} file...\n\nDownloaded file: Attendance_Report_${new Date().toISOString().split('T')[0]}.${type === 'excel' ? 'xlsx' : 'pdf'}`);
}

// ==========================================
// 5.4 TIME OFF / LEAVES APPLICATION
// ==========================================
function renderLeavesTable() {
  const tableBody = document.getElementById('leaves-table-body');
  tableBody.innerHTML = '';

  const companyId = currentUser.companyId;
  const isHRAdmin = currentUser.role === 'SUPER_ADMIN' || currentUser.role === 'HR_ADMIN';

  const leaves = dbGet('leaves');
  const employees = dbGet('employees');

  const filtered = leaves.filter(lv => {
    const emp = employees.find(e => e.id === lv.employeeId);
    if (!emp) return false;
    
    if (!isHRAdmin && emp.userId !== currentUser.id) return false;
    return emp.companyId === companyId;
  }).reverse();

  if (filtered.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="${isHRAdmin ? 7 : 6}" class="p-4 text-center text-muted">No time off applications registered.</td></tr>`;
    return;
  }

  filtered.forEach(lv => {
    const emp = employees.find(e => e.id === lv.employeeId);
    const duration = `${new Date(lv.startDate).toLocaleDateString()} to ${new Date(lv.endDate).toLocaleDateString()}`;
    const comment = lv.comment || '-';

    let actionCell = '';
    if (isHRAdmin) {
      actionCell = lv.status === 'PENDING'
        ? `<td class="p-3 text-center">
             <div class="d-flex gap-1 justify-content-center">
               <button class="btn btn-success py-0.5 px-2 fs-9 font-semibold" onclick="processLeave('${lv.id}', 'APPROVED')">Approve</button>
               <button class="btn btn-danger py-0.5 px-2 fs-9 font-semibold" onclick="processLeave('${lv.id}', 'REJECTED')">Reject</button>
             </div>
           </td>`
        : `<td class="p-3 text-center text-muted fs-9">Processed</td>`;
    }

    tableBody.innerHTML += `
      <tr class="border-bottom border-white-5">
        <td class="p-3 fw-semibold text-white">${emp.firstName} ${emp.lastName}<span class="text-muted block fs-9 font-mono mt-0.5">${emp.employeeCode}</span></td>
        <td class="p-3 fw-bold text-white">${lv.type}</td>
        <td class="p-3">${duration}</td>
        <td class="p-3 text-muted max-w-200 text-truncate">${lv.reason}</td>
        <td class="p-3">
          <span class="badge ${lv.status === 'APPROVED' ? 'bg-success-20 text-success' : lv.status === 'REJECTED' ? 'bg-danger-20 text-danger' : 'bg-warning-20 text-warning animate-pulse'} fs-9 fw-bold">${lv.status}</span>
        </td>
        <td class="p-3 text-muted">${comment}</td>
        ${actionCell}
      </tr>
    `;
  });
}

function handleApplyLeaveSubmit(e) {
  e.preventDefault();
  const type = document.getElementById('leave-type').value;
  const start = document.getElementById('leave-start').value;
  const end = document.getElementById('leave-end').value;
  const reason = document.getElementById('leave-reason').value;

  const leaves = dbGet('leaves');
  const newLeave = {
    id: 'lv' + (leaves.length + 1),
    employeeId: currentUser.employee.id,
    type,
    startDate: start,
    endDate: end,
    reason,
    status: 'PENDING',
    comment: null,
    approvedById: null
  };
  leaves.push(newLeave);
  dbSet('leaves', leaves);

  // Send admin notification
  const admins = dbGet('employees').filter(e => e.companyId === currentUser.companyId && e.id !== currentUser.employee.id);
  const notifs = dbGet('notifications');
  admins.forEach(adm => {
    notifs.push({
      id: 'n' + (notifs.length + 1),
      employeeId: adm.id,
      title: 'Time Off Request',
      message: `${currentUser.employee.firstName} has applied for Leave (${type}) starting ${start}.`,
      read: false,
      createdAt: new Date().toISOString()
    });
  });
  dbSet('notifications', notifs);

  bootstrap.Modal.getInstance(document.getElementById('applyLeaveModal')).hide();
  document.getElementById('apply-leave-form').reset();
  
  renderLeavesTable();
  alert('Time off application submitted successfully!');
}

function processLeave(id, status) {
  const remark = prompt(`Enter ${status.toLowerCase()} comment:`) || '';
  const leaves = dbGet('leaves');
  const idx = leaves.findIndex(l => l.id === id);
  
  if (idx !== -1) {
    leaves[idx].status = status;
    leaves[idx].comment = remark;
    leaves[idx].approvedById = currentUser.employee?.id || 'e1';
    dbSet('leaves', leaves);

    // Send notifications back to employee
    const notifs = dbGet('notifications');
    notifs.push({
      id: 'n' + (notifs.length + 1),
      employeeId: leaves[idx].employeeId,
      title: `Leave ${status}`,
      message: `Your Leave application has been ${status.toLowerCase()}. Remarks: ${remark}`,
      read: false,
      createdAt: new Date().toISOString()
    });
    dbSet('notifications', notifs);

    renderLeavesTable();
    logAudit('UPDATE', `Leave Request ID ${id} set to ${status}`);
    alert(`Leave application has been ${status.toLowerCase()}.`);
  }
}

// ==========================================
// 5.5 PAYROLL SLIPS MANAGER
// ==========================================
function renderPayrollTable() {
  const tableBody = document.getElementById('payroll-table-body');
  tableBody.innerHTML = '';

  const companyId = currentUser.companyId;
  const isHRAdmin = currentUser.role === 'SUPER_ADMIN' || currentUser.role === 'HR_ADMIN';

  const payroll = dbGet('payroll') || [];
  const employees = dbGet('employees');

  const filtered = payroll.filter(p => {
    const emp = employees.find(e => e.id === p.employeeId);
    if (!emp) return false;
    
    if (!isHRAdmin && emp.userId !== currentUser.id) return false;
    return emp.companyId === companyId;
  }).reverse();

  if (filtered.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="7" class="p-4 text-center text-muted">No monthly salary slips compiled.</td></tr>`;
    return;
  }

  filtered.forEach(p => {
    const emp = employees.find(e => e.id === p.employeeId);
    const datePeriod = `${p.month}/${p.year}`;

    tableBody.innerHTML += `
      <tr class="border-bottom border-white-5">
        <td class="p-3 fw-semibold text-white">${emp.firstName} ${emp.lastName}<span class="text-muted block fs-9 font-mono mt-0.5">${emp.employeeCode}</span></td>
        <td class="p-3 fw-semibold text-white">${datePeriod}</td>
        <td class="p-3">$${p.monthlySalary.toFixed(2)}</td>
        <td class="p-3 text-danger">$${p.deductions.toFixed(2)}</td>
        <td class="p-3 font-bold text-success">$${p.netSalary.toFixed(2)}</td>
        <td class="p-3">
          <span class="badge bg-success-20 text-success fs-9 fw-bold">${p.status}</span>
        </td>
        <td class="p-3 text-center">
          <div class="d-flex gap-2 justify-content-center">
            <button class="btn btn-outline-white-20 py-0.5 px-2 fs-9 font-semibold text-purple" onclick="downloadPayslip('${p.id}')">PDF</button>
            ${isHRAdmin ? `<button class="btn btn-purple py-0.5 px-2 fs-9 font-semibold" onclick="emailPayslip('${p.id}')">Email Slip</button>` : ''}
          </div>
        </td>
      </tr>
    `;
  });
}

function handleGeneratePayrollSubmit(e) {
  e.preventDefault();
  const empId = document.getElementById('payroll-emp-select').value;
  const month = parseInt(document.getElementById('payroll-month').value);
  const year = parseInt(document.getElementById('payroll-year').value);

  if (!empId) {
    alert('Select an employee.');
    return;
  }

  const employees = dbGet('employees');
  const emp = employees.find(e => e.id === empId);

  // Compile calculations
  const gross = emp.monthlySalary || 5000;
  const basic = gross * 0.5;
  const hra = basic * 0.5;
  const allowances = gross - (basic + hra);
  const pf = basic * 0.12;
  const pt = gross > 1500 ? 200 : 0;
  const deductions = pf + pt;
  const netSalary = gross - deductions;

  const payroll = dbGet('payroll') || [];
  
  // check duplication
  const duplicate = payroll.some(p => p.employeeId === empId && p.month === month && p.year === year);
  if (duplicate) {
    alert('A salary slip is already compiled for this employee in the selected month.');
    return;
  }

  const newSlip = {
    id: 'pay' + (payroll.length + 1),
    employeeId: empId,
    month,
    year,
    monthlySalary: gross,
    basic,
    hra,
    allowances,
    deductions,
    netSalary,
    workingDays: 22,
    presentDays: 22,
    status: 'PAID'
  };
  payroll.push(newSlip);
  dbSet('payroll', payroll);

  bootstrap.Modal.getInstance(document.getElementById('generatePayrollModal')).hide();
  document.getElementById('generate-payroll-form').reset();
  
  renderPayrollTable();
  logAudit('PAYROLL', `Salary slip compiled: ${emp.firstName} for Period ${month}/${year}`);
  alert('Salary slip compiled and generated successfully!');
}

function downloadPayslip(id) {
  const p = dbGet('payroll').find(sl => sl.id === id);
  const emp = dbGet('employees').find(e => e.id === p.employeeId);
  
  alert(`Downloading PDF Payslip file...\n\n===================================\nPayslip for: ${emp.firstName} ${emp.lastName}\nPeriod: ${p.month}/${p.year}\nEmployee Code: ${emp.employeeCode}\n-----------------------------------\nGross Earnings: $${p.monthlySalary.toFixed(2)}\nDeductions (PF/Tax): -$${p.deductions.toFixed(2)}\nNet Salary Payout: $${p.netSalary.toFixed(2)}\n===================================`);
}

function emailPayslip(id) {
  alert('Payslip PDF dispatched to employee work email address successfully via mock mailer.');
}

// ==========================================
// 5.6 CONFIGURATION SETTINGS PANEL
// ==========================================
function renderSettingsPanel() {
  const depts = dbGet('departments').filter(d => d.companyId === currentUser.companyId);
  const locs = dbGet('locations').filter(l => l.companyId === currentUser.companyId);
  const hols = dbGet('holidays').filter(h => h.companyId === currentUser.companyId);

  // Departments List
  const deptsList = document.getElementById('settings-depts-list');
  deptsList.innerHTML = '';
  depts.forEach(d => {
    deptsList.innerHTML += `
      <div class="d-flex justify-content-between align-items-center p-2 bg-white-3 border border-white-5 rounded">
        <div>
          <span class="fw-bold">${d.name}</span>
          <span class="text-muted font-mono fs-9 ms-2">[${d.code}]</span>
        </div>
        <button class="btn btn-link text-danger p-0 border-0 fs-9 text-decoration-none" onclick="deleteSetting('departments', '${d.id}')">Delete</button>
      </div>
    `;
  });

  // Locations List
  const locsList = document.getElementById('settings-locs-list');
  locsList.innerHTML = '';
  locs.forEach(l => {
    locsList.innerHTML += `
      <div class="d-flex justify-content-between align-items-center p-2 bg-white-3 border border-white-5 rounded">
        <div>
          <span class="fw-bold">${l.name}</span>
          <span class="text-muted block fs-9 mt-0.5">${l.address}</span>
        </div>
        <button class="btn btn-link text-danger p-0 border-0 fs-9 text-decoration-none" onclick="deleteSetting('locations', '${l.id}')">Delete</button>
      </div>
    `;
  });

  // Holidays List
  const holsGrid = document.getElementById('settings-holidays-grid');
  holsGrid.innerHTML = '';
  hols.forEach(h => {
    holsGrid.innerHTML += `
      <div class="col-md-6">
        <div class="d-flex justify-content-between align-items-center p-2 bg-white-3 border border-white-5 rounded">
          <div>
            <span class="fw-bold">${h.name}</span>
            <span class="text-purple block fs-9 mt-0.5 font-mono">${new Date(h.date).toLocaleDateString()}</span>
          </div>
          <button class="btn btn-link text-danger p-0 border-0 fs-9 text-decoration-none" onclick="deleteSetting('holidays', '${h.id}')">Delete</button>
        </div>
      </div>
    `;
  });
}

function handleAddDeptSubmit(e) {
  e.preventDefault();
  const name = document.getElementById('add-dept-name').value.trim();
  const code = document.getElementById('add-dept-code').value.trim().toUpperCase();

  const depts = dbGet('departments');
  depts.push({
    id: 'd' + (depts.length + 1),
    companyId: currentUser.companyId,
    name,
    code
  });
  dbSet('departments', depts);

  document.getElementById('add-dept-form').reset();
  renderSettingsPanel();
  populateCreationDropdowns();
  logAudit('SETTINGS', `Department code added: ${code}`);
}

function handleAddLocSubmit(e) {
  e.preventDefault();
  const name = document.getElementById('add-loc-name').value.trim();
  const code = document.getElementById('add-loc-code').value.trim().toUpperCase();
  const address = document.getElementById('add-loc-address').value.trim();

  const locs = dbGet('locations');
  locs.push({
    id: 'l' + (locs.length + 1),
    companyId: currentUser.companyId,
    name,
    code,
    address
  });
  dbSet('locations', locs);

  document.getElementById('add-loc-form').reset();
  renderSettingsPanel();
  populateCreationDropdowns();
  logAudit('SETTINGS', `Office Location added: ${name}`);
}

function handleAddHolidaySubmit(e) {
  e.preventDefault();
  const name = document.getElementById('add-holiday-name').value.trim();
  const date = document.getElementById('add-holiday-date').value;

  const hols = dbGet('holidays');
  hols.push({
    id: 'h' + (hols.length + 1),
    companyId: currentUser.companyId,
    name,
    date,
    isRestricted: false
  });
  dbSet('holidays', hols);

  document.getElementById('add-holiday-form').reset();
  renderSettingsPanel();
  logAudit('SETTINGS', `Holiday event added: ${name}`);
}

function deleteSetting(module, id) {
  if (!confirm('Are you sure you want to delete this setting?')) return;
  const list = dbGet(module);
  const filtered = list.filter(item => item.id !== id);
  dbSet(module, filtered);
  
  renderSettingsPanel();
  populateCreationDropdowns();
  logAudit('SETTINGS', `Setting deleted from ${module} ID: ${id}`);
}

// ==========================================
// 6. SHARED EVENTS REGISTRATIONS
// ==========================================
function setupEventListeners() {
  // Forms submit binders
  document.getElementById('login-form').addEventListener('submit', handleLoginSubmit);
  document.getElementById('signup-form').addEventListener('submit', handleSignupSubmit);
  document.getElementById('create-employee-form').addEventListener('submit', handleCreateEmployeeSubmit);
  document.getElementById('apply-leave-form').addEventListener('submit', handleApplyLeaveSubmit);
  document.getElementById('generate-payroll-form').addEventListener('submit', handleGeneratePayrollSubmit);
  
  // Settings forms binders
  document.getElementById('add-dept-form').addEventListener('submit', handleAddDeptSubmit);
  document.getElementById('add-loc-form').addEventListener('submit', handleAddLocSubmit);
  document.getElementById('add-holiday-form').addEventListener('submit', handleAddHolidaySubmit);

  // Profile modal password change submit
  document.getElementById('modal-password-form').addEventListener('submit', handleModalPasswordSubmit);
}

function handleModalPasswordSubmit(e) {
  e.preventDefault();
  const cur = document.getElementById('modal-pass-current').value;
  const next = document.getElementById('modal-pass-new').value;
  const conf = document.getElementById('modal-pass-confirm').value;

  if (next !== conf) {
    alert('Passwords do not match.');
    return;
  }
  if (next.length < 8) {
    alert('New password must be at least 8 characters long.');
    return;
  }

  const users = dbGet('users');
  const userIdx = users.findIndex(u => u.id === currentUser.id);

  if (users[userIdx].passwordHash !== cur) {
    alert('Incorrect current password.');
    return;
  }

  users[userIdx].passwordHash = next;
  dbSet('users', users);

  document.getElementById('modal-password-form').reset();
  alert('Security password updated successfully!');
}

function logAudit(action, details) {
  const logs = dbGet('auditLogs');
  const nextId = 'au' + (logs.length + 1);
  const companyId = currentUser ? currentUser.companyId : null;
  const username = currentUser 
    ? (currentUser.employee ? `${currentUser.employee.firstName} ${currentUser.employee.lastName}` : currentUser.loginId)
    : 'System';
  
  logs.push({
    id: nextId,
    companyId,
    action,
    details,
    user: username,
    timestamp: new Date().toISOString()
  });
  dbSet('auditLogs', logs);
}
