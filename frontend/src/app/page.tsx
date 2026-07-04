// src/app/page.tsx
"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Building2, Users, Calendar, Clock, FileText, Settings, Bell, LogOut, User,
  Plus, Search, Filter, CheckCircle2, XCircle, AlertCircle, Eye, Download, Send,
  TrendingUp, BarChart3, PieChart, Info, RefreshCw, ChevronRight, FileSpreadsheet, FileDown
} from 'lucide-react';
import api from '@/lib/api';

type Tab = 'overview' | 'employees' | 'attendance' | 'leaves' | 'payroll' | 'settings';

export default function Dashboard() {
  const router = useRouter();
  
  // App States
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [user, setUser] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [appLoading, setAppLoading] = useState(true);

  // Active check-in timer states
  const [todayAttendance, setTodayAttendance] = useState<any>(null);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // General state triggers
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Authenticate user on mount
  useEffect(() => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    if (!token) {
      router.push('/login');
      return;
    }

    // Read details from storage
    const storage = localStorage.getItem('accessToken') ? localStorage : sessionStorage;
    setUser({
      id: storage.getItem('userId'),
      loginId: storage.getItem('userLoginId'),
      role: storage.getItem('userRole'),
      employeeId: storage.getItem('userEmployeeId'),
      name: storage.getItem('userName'),
      photoUrl: storage.getItem('userPhoto'),
      companyName: storage.getItem('companyName'),
      companyLogo: storage.getItem('companyLogo'),
    });
    setAppLoading(false);
  }, [router]);

  // Fetch Notifications
  useEffect(() => {
    if (!user?.employeeId) return;
    const fetchNotifications = async () => {
      try {
        const response = await api.get('/employees/notifications/list');
        setNotifications(response.data.data);
      } catch (err) {
        console.error('Failed to load notifications', err);
      }
    };
    fetchNotifications();
  }, [user, refreshTrigger]);

  // Fetch today's checkin status and run elapsed timer
  useEffect(() => {
    if (!user?.employeeId) return;
    const fetchTodayAttendance = async () => {
      try {
        const response = await api.get(`/attendance/history?employeeId=${user.employeeId}`);
        const list = response.data.data;
        const todayStr = new Date().toISOString().split('T')[0];
        
        // Find if check-in exists for today
        const todayRecord = list.find((r: any) => r.date.split('T')[0] === todayStr);
        setTodayAttendance(todayRecord || null);

        if (todayRecord && todayRecord.checkIn && !todayRecord.checkOut) {
          // Checked in but not checked out: run live timer
          const checkInTime = new Date(todayRecord.checkIn).getTime();
          
          if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
          
          timerIntervalRef.current = setInterval(() => {
            const diffMs = Date.now() - checkInTime;
            setTimerSeconds(Math.floor(diffMs / 1000));
          }, 1000);
        } else {
          setTimerSeconds(0);
          if (timerIntervalRef.current) {
            clearInterval(timerIntervalRef.current);
            timerIntervalRef.current = null;
          }
        }
      } catch (err) {
        console.error('Failed to fetch today attendance status', err);
      }
    };
    fetchTodayAttendance();

    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [user, refreshTrigger]);

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.clear();
    router.push('/login');
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await api.put(`/employees/notifications/${id}/read`);
      setRefreshTrigger(prev => prev + 1);
    } catch (err) {
      console.error(err);
    }
  };

  const formatTimer = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  if (appLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center space-y-4">
          <RefreshCw className="w-10 h-10 text-primary animate-spin" />
          <p className="text-sm font-medium text-muted-foreground">Authenticating session...</p>
        </div>
      </div>
    );
  }

  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'HR_ADMIN';

  return (
    <div className="min-h-screen flex flex-col bg-background select-none">
      
      {/* HEADER NAVBAR */}
      <header className="h-16 flex items-center justify-between px-6 border-b border-border/60 bg-black/40 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center space-x-3">
          {user?.companyLogo ? (
            <img src={user.companyLogo} alt="Logo" className="w-8 h-8 rounded-lg object-cover" />
          ) : (
            <div className="w-8 h-8 bg-primary/20 rounded-lg flex items-center justify-center border border-primary/30">
              <Building2 className="w-5 h-5 text-primary" />
            </div>
          )}
          <span className="font-bold text-lg text-foreground tracking-wide">{user?.companyName || 'HRMS Dashboard'}</span>
        </div>

        <div className="flex items-center space-x-4">
          
          {/* Real-time Indicator */}
          <div className="flex items-center px-3 py-1 bg-white/5 border border-white/10 rounded-full text-xs">
            <span className={`status-dot ${todayAttendance?.checkIn && !todayAttendance?.checkOut ? 'status-present' : 'status-absent'}`} />
            <span>{todayAttendance?.checkIn && !todayAttendance?.checkOut ? 'Checked In' : 'Checked Out'}</span>
            {todayAttendance?.checkIn && !todayAttendance?.checkOut && (
              <span className="ml-2 font-mono text-primary">{formatTimer(timerSeconds)}</span>
            )}
          </div>

          {/* Notifications Trigger */}
          <div className="relative">
            <button 
              onClick={() => { setShowNotifications(!showNotifications); setShowProfileMenu(false); }}
              className="p-2 text-muted-foreground hover:text-foreground rounded-lg hover:bg-white/5 transition-colors relative"
            >
              <Bell className="w-5 h-5" />
              {notifications.filter(n => !n.read).length > 0 && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-primary rounded-full ring-2 ring-background animate-pulse" />
              )}
            </button>

            {/* Notifications Dropdown */}
            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 glass-card p-4 border border-border/80 shadow-2xl z-50">
                <div className="flex justify-between items-center mb-3">
                  <h4 className="font-bold text-sm text-foreground">Recent Notifications</h4>
                  <span className="text-xs text-primary font-medium">{notifications.filter(n => !n.read).length} Unread</span>
                </div>
                <div className="max-h-60 overflow-y-auto space-y-2.5">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <div 
                        key={n.id} 
                        onClick={() => handleMarkNotificationRead(n.id)}
                        className={`p-2.5 rounded-lg border transition-all cursor-pointer ${n.read ? 'bg-white/2 border-white/5 hover:bg-white/5' : 'bg-primary/5 border-primary/20 hover:bg-primary/10'}`}
                      >
                        <div className="flex justify-between items-start">
                          <h5 className="font-semibold text-xs text-foreground">{n.title}</h5>
                          <span className="text-[10px] text-muted-foreground">{new Date(n.createdAt).toLocaleDateString()}</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Profile Menu */}
          <div className="relative">
            <button 
              onClick={() => { setShowProfileMenu(!showProfileMenu); setShowNotifications(false); }}
              className="flex items-center space-x-2 p-1 hover:bg-white/5 rounded-lg transition-colors outline-none"
            >
              {user?.photoUrl ? (
                <img src={user.photoUrl} alt="Avatar" className="w-8 h-8 rounded-full object-cover border border-white/10" />
              ) : (
                <div className="w-8 h-8 bg-primary/20 rounded-full flex items-center justify-center border border-primary/30">
                  <User className="w-4 h-4 text-primary" />
                </div>
              )}
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-48 glass-card p-2 border border-border/80 shadow-2xl z-50">
                <div className="px-3 py-2 border-b border-border/40 mb-1">
                  <p className="text-xs font-semibold text-foreground truncate">{user?.name || 'User Profile'}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{user?.loginId}</p>
                </div>
                <button 
                  onClick={() => { setActiveTab('employees'); setShowProfileMenu(false); }}
                  className="w-full text-left px-3 py-2 text-xs text-foreground hover:bg-primary/10 hover:text-primary rounded-md transition-colors flex items-center space-x-2"
                >
                  <User className="w-4 h-4" />
                  <span>My Profile</span>
                </button>
                <button 
                  onClick={() => { setActiveTab('settings'); setShowProfileMenu(false); }}
                  className="w-full text-left px-3 py-2 text-xs text-foreground hover:bg-primary/10 hover:text-primary rounded-md transition-colors flex items-center space-x-2"
                >
                  <Settings className="w-4 h-4" />
                  <span>Settings</span>
                </button>
                <button 
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 text-xs text-destructive hover:bg-destructive/10 rounded-md transition-colors flex items-center space-x-2 border-t border-border/40 mt-1"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>

        </div>
      </header>

      {/* WORKSPACE CONTENT LAYOUT */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* SIDEBAR NAVIGATION */}
        <aside className="w-64 border-r border-border/60 bg-black/20 flex flex-col p-4 space-y-2">
          
          <button 
            onClick={() => setActiveTab('overview')}
            className={`flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${activeTab === 'overview' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'}`}
          >
            <BarChart3 className="w-5 h-5" />
            <span>Dashboard</span>
          </button>

          <button 
            onClick={() => setActiveTab('employees')}
            className={`flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${activeTab === 'employees' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'}`}
          >
            <Users className="w-5 h-5" />
            <span>Employees</span>
          </button>

          <button 
            onClick={() => setActiveTab('attendance')}
            className={`flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${activeTab === 'attendance' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'}`}
          >
            <Clock className="w-5 h-5" />
            <span>Attendance</span>
          </button>

          <button 
            onClick={() => setActiveTab('leaves')}
            className={`flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${activeTab === 'leaves' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'}`}
          >
            <Calendar className="w-5 h-5" />
            <span>Time Off</span>
          </button>

          <button 
            onClick={() => setActiveTab('payroll')}
            className={`flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${activeTab === 'payroll' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'}`}
          >
            <FileText className="w-5 h-5" />
            <span>Payroll</span>
          </button>

          <button 
            onClick={() => setActiveTab('settings')}
            className={`flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${activeTab === 'settings' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'}`}
          >
            <Settings className="w-5 h-5" />
            <span>Settings</span>
          </button>

          {/* Quick Check-in Module inside Sidebar footer */}
          <div className="mt-auto border-t border-border/40 pt-4 px-2 space-y-3">
            <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Attendance Console</p>
            {todayAttendance?.checkIn && !todayAttendance?.checkOut ? (
              <button 
                onClick={async () => {
                  try {
                    await api.post('/attendance/check-out');
                    setRefreshTrigger(prev => prev + 1);
                  } catch (err: any) { alert(err.response?.data?.message || 'Check-out failed'); }
                }}
                className="w-full bg-destructive hover:bg-destructive/80 text-white font-medium text-xs py-2 rounded-lg transition-colors flex items-center justify-center space-x-2"
              >
                <Clock className="w-4 h-4 animate-pulse" />
                <span>Check Out</span>
              </button>
            ) : (
              <button 
                onClick={async () => {
                  try {
                    await api.post('/attendance/check-in');
                    setRefreshTrigger(prev => prev + 1);
                  } catch (err: any) { alert(err.response?.data?.message || 'Check-in failed'); }
                }}
                disabled={!!todayAttendance?.checkOut}
                className="w-full bg-success disabled:bg-success/40 hover:bg-success/80 text-white font-medium text-xs py-2 rounded-lg transition-colors flex items-center justify-center space-x-2"
              >
                <Clock className="w-4 h-4" />
                <span>{todayAttendance?.checkOut ? 'Checked Out Today' : 'Check In'}</span>
              </button>
            )}
          </div>
        </aside>

        {/* WORKSPACE DETAIL MAIN PANEL */}
        <main className="flex-1 overflow-y-auto p-8">
          {activeTab === 'overview' && <OverviewTab isAdmin={isAdmin} refreshTrigger={refreshTrigger} />}
          {activeTab === 'employees' && <EmployeesTab isAdmin={isAdmin} user={user} />}
          {activeTab === 'attendance' && <AttendanceTab isAdmin={isAdmin} user={user} refreshTrigger={refreshTrigger} />}
          {activeTab === 'leaves' && <LeavesTab isAdmin={isAdmin} user={user} />}
          {activeTab === 'payroll' && <PayrollTab isAdmin={isAdmin} user={user} />}
          {activeTab === 'settings' && <SettingsTab isAdmin={isAdmin} />}
        </main>

      </div>
    </div>
  );
}

// ----------------------------------------------------
// TAB COMPONENTS
// ----------------------------------------------------

// 1. OVERVIEW TAB
function OverviewTab({ isAdmin, refreshTrigger }: { isAdmin: boolean; refreshTrigger: number }) {
  const [metrics, setMetrics] = useState<any>(null);
  const [charts, setCharts] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return; // Metrics visible only to HR/Admin
    }
    const fetchDashboardData = async () => {
      try {
        const response = await api.get('/reports/dashboard');
        setMetrics(response.data.data.metrics);
        setCharts(response.data.data.charts);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, [isAdmin, refreshTrigger]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-white/5 rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 bg-white/5 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-64 bg-white/5 rounded-xl animate-pulse" />
          <div className="h-64 bg-white/5 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="glass-card p-8 flex flex-col items-center text-center space-y-3">
        <Info className="w-12 h-12 text-primary" />
        <h3 className="text-xl font-bold">Welcome to Odoo HRMS Portal</h3>
        <p className="text-sm text-muted-foreground max-w-md">
          Use the navigation menu to log your attendance, review time-off balance, submit leaves, and download monthly pay stubs.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">System Analytics</h1>
        <p className="text-sm text-muted-foreground">Real-time indicators and metrics aggregate.</p>
      </div>

      {/* METRIC CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <div className="glass-card p-5">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Employees</p>
          <p className="text-3xl font-bold mt-2 text-foreground">{metrics?.totalEmployees || 0}</p>
        </div>
        <div className="glass-card p-5 border-l-4 border-l-success">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Present Today</p>
          <p className="text-3xl font-bold mt-2 text-success">{metrics?.presentToday || 0}</p>
        </div>
        <div className="glass-card p-5 border-l-4 border-l-warning">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Absent Today</p>
          <p className="text-3xl font-bold mt-2 text-warning">{metrics?.absentToday || 0}</p>
        </div>
        <div className="glass-card p-5 border-l-4 border-l-accent">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">On Leave Today</p>
          <p className="text-3xl font-bold mt-2 text-accent">{metrics?.onLeaveToday || 0}</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Payroll Outflow</p>
          <p className="text-3xl font-bold mt-2 text-primary">${metrics?.payrollCost ? metrics.payrollCost.toFixed(2) : '0.00'}</p>
        </div>
      </div>

      {/* CHARTS ROW */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Custom Attendance Bar Chart (SVG/Tailwind) */}
        <div className="glass-card p-6 flex flex-col">
          <div className="flex items-center space-x-2 mb-4">
            <TrendingUp className="w-5 h-5 text-primary" />
            <h4 className="font-bold text-sm text-foreground">Attendance Trend (Daily %)</h4>
          </div>
          <div className="flex-1 flex items-end justify-between h-48 pt-6 border-b border-border">
            {charts?.attendanceTrend?.map((item: any, i: number) => (
              <div key={i} className="flex flex-col items-center flex-1 group">
                <span className="text-xs text-primary font-bold opacity-0 group-hover:opacity-100 transition-opacity mb-2">{item.attendance}%</span>
                <div 
                  style={{ height: `${item.attendance || 5}%` }} 
                  className="w-8 bg-gradient-to-t from-primary/40 to-primary rounded-t-md transition-all duration-500 ease-out" 
                />
                <span className="text-xs text-muted-foreground mt-2">{item.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Custom Department Distribution Chart */}
        <div className="glass-card p-6 flex flex-col">
          <div className="flex items-center space-x-2 mb-4">
            <PieChart className="w-5 h-5 text-secondary" />
            <h4 className="font-bold text-sm text-foreground">Department Distribution</h4>
          </div>
          <div className="flex-1 flex flex-col justify-center space-y-3.5">
            {charts?.departmentDistribution?.map((item: any, i: number) => (
              <div key={i} className="space-y-1">
                <div className="flex justify-between text-xs font-medium">
                  <span>{item.name}</span>
                  <span className="text-muted-foreground">{item.value} ({Math.round(item.value * 100 / (metrics?.totalEmployees || 1))})%</span>
                </div>
                <div className="w-full bg-white/5 h-2.5 rounded-full overflow-hidden">
                  <div 
                    style={{ width: `${item.value * 100 / (metrics?.totalEmployees || 1)}%` }} 
                    className="bg-primary h-full rounded-full" 
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Hiring Timeline Chart */}
        <div className="glass-card p-6 md:col-span-2 flex flex-col">
          <div className="flex items-center space-x-2 mb-4">
            <Users className="w-5 h-5 text-success" />
            <h4 className="font-bold text-sm text-foreground">Monthly Hiring Timeline</h4>
          </div>
          <div className="flex-1 flex items-end justify-between h-40 pt-6 border-b border-border">
            {charts?.hiringTrend?.map((item: any, i: number) => (
              <div key={i} className="flex flex-col items-center flex-1 group">
                {item.hired > 0 && (
                  <span className="text-xs text-success font-bold opacity-0 group-hover:opacity-100 transition-opacity mb-1">{item.hired}</span>
                )}
                <div 
                  style={{ height: `${item.hired * 30 || 2}px` }} 
                  className={`w-6 rounded-t-md transition-all duration-500 ease-out ${item.hired > 0 ? 'bg-success' : 'bg-white/5'}`} 
                />
                <span className="text-[10px] text-muted-foreground mt-2">{item.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Audit Log / Recent Activities */}
        <div className="glass-card p-6 md:col-span-2">
          <h4 className="font-bold text-sm text-foreground mb-4">Recent Activities</h4>
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {charts?.recentActivities?.map((item: any) => (
              <div key={item.id} className="flex items-start justify-between p-3 bg-white/2 border border-white/5 rounded-lg hover:border-white/10 transition-all">
                <div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-primary/20 text-primary">{item.action}</span>
                  <p className="text-xs text-foreground mt-1.5">{item.details}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">By {item.user}</p>
                </div>
                <span className="text-[10px] text-muted-foreground">{new Date(item.timestamp).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}

// 2. EMPLOYEES TAB
function EmployeesTab({ isAdmin, user }: { isAdmin: boolean; user: any }) {
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Search & Filter
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [desigFilter, setDesigFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  
  // Master Lists
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  
  // Selected Profile Details Modal
  const [selectedEmp, setSelectedEmp] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [modalTab, setModalTab] = useState<'resume' | 'private' | 'salary' | 'security'>('resume');

  // Creation panel state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newEmp, setNewEmp] = useState({
    firstName: '', lastName: '', personalEmail: '', phone: '',
    joiningDate: new Date().toISOString().split('T')[0],
    departmentId: '', designationId: '', locationId: '', managerId: '',
    dob: '', address: '', nationality: '', gender: 'Male', maritalStatus: 'Single',
    emergencyContact: '', pan: '', aadhaar: '', uan: '', pfNumber: '', 
    bankAccount: '', bankName: '', ifscCode: '', monthlySalary: 0
  });

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/employees?search=${search}&department=${deptFilter}&designation=${desigFilter}&status=${statusFilter}`);
      setEmployees(response.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, [search, deptFilter, desigFilter, statusFilter]);

  // Load masters
  useEffect(() => {
    const fetchMasters = async () => {
      try {
        const [depts, desigs, locs] = await Promise.all([
          api.get('/settings/departments'),
          api.get('/settings/designations'),
          api.get('/settings/locations')
        ]);
        setDepartments(depts.data.data);
        setDesignations(desigs.data.data);
        setLocations(locs.data.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchMasters();
  }, []);

  const handleOpenDetail = async (empId: string) => {
    setDetailLoading(true);
    try {
      const response = await api.get(`/employees/${empId}`);
      setSelectedEmp(response.data.data);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to load details');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/employees', {
        ...newEmp,
        joiningDate: new Date(newEmp.joiningDate).toISOString(),
        dob: newEmp.dob ? new Date(newEmp.dob).toISOString() : null,
        monthlySalary: parseFloat(newEmp.monthlySalary.toString()),
        departmentId: newEmp.departmentId || null,
        designationId: newEmp.designationId || null,
        locationId: newEmp.locationId || null,
        managerId: newEmp.managerId || null,
      });
      alert('Employee created successfully! Credentials emailed.');
      setShowAddForm(false);
      fetchEmployees();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Creation failed.');
    }
  };

  return (
    <div className="space-y-6">
      
      {/* HEADER SECTION */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight font-sans">Employee Directory</h1>
          <p className="text-sm text-muted-foreground">Manage profile data and salaries.</p>
        </div>
        {isAdmin && (
          <button 
            onClick={() => setShowAddForm(true)}
            className="bg-primary hover:bg-primary-dark text-white font-medium text-xs px-4 py-2.5 rounded-lg transition-colors flex items-center space-x-2"
          >
            <Plus className="w-4 h-4" />
            <span>Create Employee</span>
          </button>
        )}
      </div>

      {/* FILTER CONTROLS BAR */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-white/2 border border-white/5 rounded-xl p-4">
        
        {/* Search */}
        <div className="relative">
          <input
            type="text"
            placeholder="Search by name, ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-input border border-border/80 rounded-lg py-2 pl-9 pr-3 text-xs text-foreground placeholder-muted-foreground outline-none focus:border-primary/50"
          />
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
        </div>

        {/* Dept Filter */}
        <select 
          value={deptFilter} 
          onChange={(e) => setDeptFilter(e.target.value)}
          className="bg-input border border-border/80 rounded-lg py-2 px-3 text-xs text-foreground outline-none focus:border-primary/50"
        >
          <option value="">All Departments</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>

        {/* Desig Filter */}
        <select 
          value={desigFilter} 
          onChange={(e) => setDesigFilter(e.target.value)}
          className="bg-input border border-border/80 rounded-lg py-2 px-3 text-xs text-foreground outline-none focus:border-primary/50"
        >
          <option value="">All Designations</option>
          {designations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>

        {/* Status Filter */}
        <select 
          value={statusFilter} 
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-input border border-border/80 rounded-lg py-2 px-3 text-xs text-foreground outline-none focus:border-primary/50"
        >
          <option value="">All Statuses</option>
          <option value="PRESENT">Present Today</option>
          <option value="ABSENT">Absent Today</option>
          <option value="LEAVE">On Leave</option>
        </select>
      </div>

      {/* EMPLOYEE LIST CARDS */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-44 bg-white/5 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {employees.map((emp) => (
            <div 
              key={emp.id} 
              onClick={() => handleOpenDetail(emp.id)}
              className="glass-card p-5 cursor-pointer glass-card-hover text-left flex flex-col justify-between"
            >
              <div className="flex items-start justify-between">
                <div className="flex space-x-3.5">
                  {emp.photoUrl ? (
                    <img src={emp.photoUrl} alt="Photo" className="w-12 h-12 rounded-full object-cover border border-white/10" />
                  ) : (
                    <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center border border-primary/30">
                      <User className="w-6 h-6 text-primary" />
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-sm text-foreground">{emp.fullName}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{emp.designation}</p>
                    <p className="text-[10px] font-semibold text-primary mt-1">{emp.department}</p>
                  </div>
                </div>

                {/* Status indicator */}
                <span className={`w-3 h-3 rounded-full ${emp.attendanceStatus === 'PRESENT' ? 'bg-success shadow-[0_0_8px_rgba(16,185,129,0.6)]' : emp.attendanceStatus === 'LEAVE' ? 'bg-accent shadow-[0_0_8px_rgba(59,130,246,0.6)]' : 'bg-warning shadow-[0_0_8px_rgba(245,158,11,0.6)]'}`} />
              </div>
              
              <div className="mt-5 pt-3 border-t border-border/40 flex justify-between items-center">
                <span className="text-[10px] font-mono text-muted-foreground">{emp.employeeCode}</span>
                <span className="text-xs text-primary font-medium hover:underline flex items-center">
                  <span>View Details</span>
                  <ChevronRight className="w-4 h-4 ml-0.5" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE EMPLOYEE MODAL */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center p-4 z-[100] overflow-y-auto">
          <div className="glass-card max-w-2xl w-full p-6 border border-border/80 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-bold">Add New Employee Profile</h2>
              <button onClick={() => setShowAddForm(false)} className="text-xs text-muted-foreground hover:text-foreground">Close</button>
            </div>
            
            <form onSubmit={handleCreateEmployee} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Core Details */}
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">First Name</label>
                  <input type="text" required value={newEmp.firstName} onChange={(e) => setNewEmp({...newEmp, firstName: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50" />
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Last Name</label>
                  <input type="text" required value={newEmp.lastName} onChange={(e) => setNewEmp({...newEmp, lastName: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50" />
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Work Email</label>
                  <input type="email" required value={newEmp.personalEmail} onChange={(e) => setNewEmp({...newEmp, personalEmail: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50" />
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Phone Number</label>
                  <input type="text" required value={newEmp.phone} onChange={(e) => setNewEmp({...newEmp, phone: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50" />
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Joining Date</label>
                  <input type="date" required value={newEmp.joiningDate} onChange={(e) => setNewEmp({...newEmp, joiningDate: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50" />
                </div>

                {/* Job Metadata */}
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Department</label>
                  <select value={newEmp.departmentId} onChange={(e) => setNewEmp({...newEmp, departmentId: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50">
                    <option value="">Select Dept</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Designation</label>
                  <select value={newEmp.designationId} onChange={(e) => setNewEmp({...newEmp, designationId: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50">
                    <option value="">Select Designation</option>
                    {designations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Location</label>
                  <select value={newEmp.locationId} onChange={(e) => setNewEmp({...newEmp, locationId: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50">
                    <option value="">Select Location</option>
                    {locations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>

                {/* Private Information */}
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Date of Birth</label>
                  <input type="date" value={newEmp.dob} onChange={(e) => setNewEmp({...newEmp, dob: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50" />
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Nationality</label>
                  <input type="text" value={newEmp.nationality} onChange={(e) => setNewEmp({...newEmp, nationality: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50" />
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">PAN Card Number</label>
                  <input type="text" value={newEmp.pan} onChange={(e) => setNewEmp({...newEmp, pan: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50" />
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Aadhaar Number</label>
                  <input type="text" value={newEmp.aadhaar} onChange={(e) => setNewEmp({...newEmp, aadhaar: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50" />
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Bank Name</label>
                  <input type="text" value={newEmp.bankName} onChange={(e) => setNewEmp({...newEmp, bankName: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50" />
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Bank Account Number</label>
                  <input type="text" value={newEmp.bankAccount} onChange={(e) => setNewEmp({...newEmp, bankAccount: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50" />
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">IFSC Code</label>
                  <input type="text" value={newEmp.ifscCode} onChange={(e) => setNewEmp({...newEmp, ifscCode: e.target.value})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50" />
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Monthly Gross Salary ($)</label>
                  <input type="number" required value={newEmp.monthlySalary} onChange={(e) => setNewEmp({...newEmp, monthlySalary: parseFloat(e.target.value) || 0})} className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50" />
                </div>

              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-2 rounded-lg transition-colors flex items-center justify-center space-x-2 text-xs"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <span>Add Employee</span>}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* VIEW DETAILS MODAL */}
      {selectedEmp && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center p-4 z-[100] overflow-y-auto">
          <div className="glass-card max-w-2xl w-full p-6 border border-border/80 shadow-2xl overflow-y-auto max-h-[90vh] text-left">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-bold">Employee Profile Detail</h2>
              <button onClick={() => setSelectedEmp(null)} className="text-xs text-muted-foreground hover:text-foreground">Close</button>
            </div>

            {/* Profile Overview Banner */}
            <div className="flex items-center space-x-4 bg-white/5 border border-white/10 rounded-xl p-4 mb-6">
              {selectedEmp.profile.photoUrl ? (
                <img src={selectedEmp.profile.photoUrl} alt="Photo" className="w-16 h-16 rounded-full object-cover border border-white/10" />
              ) : (
                <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center border border-primary/30">
                  <User className="w-8 h-8 text-primary" />
                </div>
              )}
              <div>
                <h3 className="font-bold text-lg">{selectedEmp.profile.fullName}</h3>
                <p className="text-xs text-muted-foreground">{selectedEmp.profile.designation?.name || 'N/A'}</p>
                <p className="text-xs text-primary font-semibold mt-0.5">{selectedEmp.profile.department?.name || 'N/A'}</p>
              </div>
            </div>

            {/* Modal Tabs Header */}
            <div className="flex space-x-1 border-b border-border/40 mb-6 overflow-x-auto scrollbar-none">
              <button 
                type="button"
                onClick={() => setModalTab('resume')}
                className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all ${modalTab === 'resume' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
              >
                Resume
              </button>
              <button 
                type="button"
                onClick={() => setModalTab('private')}
                className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all ${modalTab === 'private' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
              >
                Private Info
              </button>
              {selectedEmp.salary && (
                <button 
                  type="button"
                  onClick={() => setModalTab('salary')}
                  className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all ${modalTab === 'salary' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                >
                  Salary Info
                </button>
              )}
              <button 
                type="button"
                onClick={() => setModalTab('security')}
                className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all ${modalTab === 'security' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
              >
                Security
              </button>
            </div>

            {/* Tab Sections inside Modal */}
            <div className="space-y-6 text-xs">
              
              {/* 1. RESUME TAB */}
              {modalTab === 'resume' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fadeIn">
                  {/* Bio lists */}
                  <div className="md:col-span-2 space-y-4">
                    <div className="bg-white/3 border border-white/5 rounded-xl p-4 space-y-2">
                      <h4 className="font-bold text-xs text-primary">About</h4>
                      <p className="text-muted-foreground text-xs leading-relaxed">
                        Highly motivated professional dedicated to engineering top-tier systems, executing complex architecture strategies, and developing responsive interfaces with clean structures.
                      </p>
                    </div>
                    <div className="bg-white/3 border border-white/5 rounded-xl p-4 space-y-2">
                      <h4 className="font-bold text-xs text-primary">What I love about my job</h4>
                      <p className="text-muted-foreground text-xs leading-relaxed">
                        Collaborating with brilliant cross-functional teams to build clean full-stack systems, automating tedious developer workflows, and shipping features that improve corporate operations.
                      </p>
                    </div>
                    <div className="bg-white/3 border border-white/5 rounded-xl p-4 space-y-2">
                      <h4 className="font-bold text-xs text-primary">My interests and hobbies</h4>
                      <p className="text-muted-foreground text-xs leading-relaxed">
                        Exploring open-source repositories, analyzing scalable cloud deployments, cycling, and reading deep technical guides on database optimizations.
                      </p>
                    </div>
                  </div>
                  {/* Skills / Certifications */}
                  <div className="space-y-4">
                    <div className="bg-white/3 border border-white/5 rounded-xl p-4 space-y-3">
                      <h4 className="font-bold text-xs text-primary">Skills</h4>
                      <div className="flex flex-wrap gap-1">
                        {['React', 'TypeScript', 'Node.js', 'Next.js', 'PostgreSQL', 'TailwindCSS', 'REST APIs', 'Git'].map((s, idx) => (
                          <span key={idx} className="bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded text-[10px] font-semibold">{s}</span>
                        ))}
                      </div>
                      <button type="button" className="w-full text-center text-[10px] text-muted-foreground hover:text-foreground font-semibold border border-dashed border-border/60 py-1 rounded mt-2 hover:bg-white/5 transition-all">
                        + Add Skills
                      </button>
                    </div>
                    
                    <div className="bg-white/3 border border-white/5 rounded-xl p-4 space-y-3">
                      <h4 className="font-bold text-xs text-primary">Certifications</h4>
                      <div className="space-y-2">
                        <div className="border border-white/5 bg-white/2 p-2 rounded">
                          <p className="font-bold text-[10px]">AWS Certified Developer</p>
                          <p className="text-[9px] text-muted-foreground">Issued Dec 2025</p>
                        </div>
                        <div className="border border-white/5 bg-white/2 p-2 rounded">
                          <p className="font-bold text-[10px]">Full Stack Software Engineer</p>
                          <p className="text-[9px] text-muted-foreground">Issued May 2024</p>
                        </div>
                      </div>
                      <button type="button" className="w-full text-center text-[10px] text-muted-foreground hover:text-foreground font-semibold border border-dashed border-border/60 py-1 rounded mt-2 hover:bg-white/5 transition-all">
                        + Add Certifications
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. PRIVATE INFO TAB */}
              {modalTab === 'private' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-fadeIn">
                  {/* Left Column: Private Particulars */}
                  <div className="space-y-3">
                    <h4 className="font-bold text-xs text-primary border-b border-border/40 pb-1">Private Details</h4>
                    <div className="grid grid-cols-1 gap-2.5">
                      <div className="flex justify-between py-1 border-b border-border/10">
                        <span className="text-muted-foreground">Date of Birth</span>
                        <span>{selectedEmp.privateInfo.dob ? new Date(selectedEmp.privateInfo.dob).toLocaleDateString() : 'N/A'}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/10">
                        <span className="text-muted-foreground">Gender</span>
                        <span>{selectedEmp.privateInfo.gender || 'Male'}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/10">
                        <span className="text-muted-foreground">Marital Status</span>
                        <span>{selectedEmp.privateInfo.maritalStatus || 'Single'}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/10">
                        <span className="text-muted-foreground">Personal Email</span>
                        <span className="font-mono">{selectedEmp.profile.personalEmail}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/10">
                        <span className="text-muted-foreground">Contact Phone</span>
                        <span>{selectedEmp.profile.phone}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/10">
                        <span className="text-muted-foreground">Nationality</span>
                        <span>{selectedEmp.privateInfo.nationality || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/10">
                        <span className="text-muted-foreground">Date of Joining</span>
                        <span>{new Date(selectedEmp.profile.joiningDate).toLocaleDateString()}</span>
                      </div>
                      <div className="flex flex-col py-1">
                        <span className="text-muted-foreground mb-1">Residential Address</span>
                        <span className="bg-white/2 border border-white/5 rounded p-2 text-muted-foreground">{selectedEmp.privateInfo.address || 'N/A'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Bank Details */}
                  <div className="space-y-3">
                    <h4 className="font-bold text-xs text-primary border-b border-border/40 pb-1">Bank & Documentation</h4>
                    <div className="grid grid-cols-1 gap-2.5 bg-white/2 border border-white/5 p-4 rounded-xl">
                      <div className="flex justify-between py-1 border-b border-border/10">
                        <span className="text-muted-foreground">Bank Name</span>
                        <span className="font-semibold">{selectedEmp.privateInfo.bankName || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/10">
                        <span className="text-muted-foreground">Account Number</span>
                        <span className="font-mono font-semibold">{selectedEmp.privateInfo.bankAccount || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/10">
                        <span className="text-muted-foreground">IFSC Code</span>
                        <span className="font-mono font-semibold text-secondary">{selectedEmp.privateInfo.ifscCode || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/10">
                        <span className="text-muted-foreground">PAN Card</span>
                        <span className="font-mono">{selectedEmp.privateInfo.pan || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/10">
                        <span className="text-muted-foreground">UAN Number</span>
                        <span className="font-mono">{selectedEmp.privateInfo.uan || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/10">
                        <span className="text-muted-foreground">PF Number</span>
                        <span className="font-mono">{selectedEmp.privateInfo.pfNumber || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-muted-foreground">Employee Code</span>
                        <span className="font-mono font-bold text-primary">{selectedEmp.profile.employeeCode}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. SALARY INFO TAB */}
              {modalTab === 'salary' && selectedEmp.salary && (
                <div className="space-y-6 animate-fadeIn">
                  {/* Summary row */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-white/3 border border-white/5 rounded-xl p-4 text-center">
                    <div>
                      <span className="text-muted-foreground block text-[9px] uppercase font-semibold">Monthly Wage</span>
                      <span className="text-base font-bold text-foreground">${selectedEmp.salary.monthlySalary.toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[9px] uppercase font-semibold">Yearly Wage</span>
                      <span className="text-base font-bold text-primary">${(selectedEmp.salary.monthlySalary * 12).toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[9px] uppercase font-semibold">Weekly Working Days</span>
                      <span className="text-base font-bold text-foreground">5 Days</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[9px] uppercase font-semibold">Daily Break Time</span>
                      <span className="text-base font-bold text-foreground">1.0 hrs</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Earnings components table */}
                    <div className="space-y-3">
                      <h4 className="font-bold text-xs text-success border-b border-border/40 pb-1">Earnings Structure</h4>
                      <div className="space-y-2">
                        <div className="flex justify-between py-1 border-b border-border/10">
                          <span>Basic Salary <span className="text-[10px] text-muted-foreground">(50% of Wage)</span></span>
                          <span className="font-semibold">${selectedEmp.salary.basic.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-border/10">
                          <span>House Rent Allowance <span className="text-[10px] text-muted-foreground">(50% of Basic)</span></span>
                          <span className="font-semibold">${selectedEmp.salary.hra.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-border/10">
                          <span>Standard Allowance <span className="text-[10px] text-muted-foreground">(16.67% of Basic)</span></span>
                          <span className="font-semibold">${selectedEmp.salary.standardAllowance.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-border/10">
                          <span>Performance Bonus <span className="text-[10px] text-muted-foreground">(8.33% of Basic)</span></span>
                          <span className="font-semibold">${selectedEmp.salary.performanceBonus.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-border/10">
                          <span>Leave Travel Allowance <span className="text-[10px] text-muted-foreground">(8.33% of Basic)</span></span>
                          <span className="font-semibold">${selectedEmp.salary.travelAllowance.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span>Fixed Allowance <span className="text-[10px] text-muted-foreground">(Remaining)</span></span>
                          <span className="font-semibold text-primary">${selectedEmp.salary.specialAllowance.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Deductions components table */}
                    <div className="space-y-4">
                      <div className="space-y-3">
                        <h4 className="font-bold text-xs text-destructive border-b border-border/40 pb-1">Statutory Deductions</h4>
                        <div className="space-y-2">
                          <div className="flex justify-between py-1 border-b border-border/10">
                            <span>Provident Fund (PF) <span className="text-[10px] text-muted-foreground">(12% of Basic)</span></span>
                            <span className="font-semibold text-destructive">${selectedEmp.salary.pf.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between py-1">
                            <span>Professional Tax (PT)</span>
                            <span className="font-semibold text-destructive">${selectedEmp.salary.professionalTax.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="bg-success/5 border border-success/20 rounded-xl p-4 mt-2">
                        <div className="flex justify-between items-center font-semibold">
                          <span>Net Take-Home Payout</span>
                          <span className="text-base font-bold text-success">${selectedEmp.salary.netSalary.toFixed(2)}</span>
                        </div>
                        <p className="text-[10px] text-muted-foreground mt-2 leading-relaxed">
                          * Salaries are computed monthly based on days present. Deductions PF/PT are automatically calculated.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 4. SECURITY TAB */}
              {modalTab === 'security' && (
                <div className="max-w-xs mx-auto space-y-4 py-4 animate-fadeIn">
                  <div className="text-center space-y-1">
                    <h4 className="font-bold text-xs text-primary">Change Password</h4>
                    <p className="text-[10px] text-muted-foreground">Reset security access key credentials.</p>
                  </div>
                  <form 
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const target = e.target as any;
                      const currentPassword = target.currentPassword.value;
                      const newPassword = target.newPassword.value;
                      const confirmPassword = target.confirmPassword.value;

                      if (newPassword !== confirmPassword) {
                        alert("Passwords do not match.");
                        return;
                      }

                      try {
                        await api.post('/auth/change-password', { currentPassword, newPassword, confirmPassword });
                        alert("Password updated successfully!");
                        target.reset();
                      } catch (err: any) {
                        alert(err.response?.data?.message || "Failed to update password.");
                      }
                    }}
                    className="space-y-3 text-xs"
                  >
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Current Password</label>
                      <input name="currentPassword" required type="password" placeholder="••••••••" className="w-full bg-input border border-border p-1.5 rounded outline-none focus:border-primary/50" />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">New Password</label>
                      <input name="newPassword" required type="password" placeholder="Min 8 characters" className="w-full bg-input border border-border p-1.5 rounded outline-none focus:border-primary/50" />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Confirm Password</label>
                      <input name="confirmPassword" required type="password" placeholder="Confirm new password" className="w-full bg-input border border-border p-1.5 rounded outline-none focus:border-primary/50" />
                    </div>
                    <button type="submit" className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-2 rounded transition-colors mt-2 shadow-lg shadow-primary/20">
                      Update Password
                    </button>
                  </form>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

    </div>
  );
}

// 3. ATTENDANCE TAB
function AttendanceTab({ isAdmin, user, refreshTrigger }: { isAdmin: boolean; user: any; refreshTrigger: number }) {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchAttendance = async () => {
    setLoading(true);
    try {
      const url = isAdmin 
        ? `/attendance/history?startDate=${startDate}&endDate=${endDate}` 
        : `/attendance/history?employeeId=${user.employeeId}&startDate=${startDate}&endDate=${endDate}`;
      const response = await api.get(url);
      setLogs(response.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendance();
  }, [startDate, endDate, refreshTrigger]);

  const handleExport = async (type: 'excel' | 'pdf') => {
    try {
      const url = `/attendance/export/${type}?startDate=${startDate}&endDate=${endDate}`;
      const response = await api.get(url, { responseType: 'blob' });
      
      const blob = new Blob([response.data], { type: response.headers['content-type'] as string });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `Attendance_Report_${new Date().toISOString().split('T')[0]}.${type === 'excel' ? 'xlsx' : 'pdf'}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert('Export failed. Ensure the server backend is fully compiling PDFKit and ExcelJS.');
    }
  };

  return (
    <div className="space-y-6">
      
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Attendance Ledger</h1>
          <p className="text-sm text-muted-foreground">Check-in history and computed working times.</p>
        </div>
        {isAdmin && (
          <div className="flex space-x-3">
            <button 
              onClick={() => handleExport('excel')}
              className="bg-secondary/10 hover:bg-secondary/20 text-secondary border border-secondary/20 font-medium text-xs px-3.5 py-2 rounded-lg transition-colors flex items-center space-x-1.5"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Excel</span>
            </button>
            <button 
              onClick={() => handleExport('pdf')}
              className="bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 font-medium text-xs px-3.5 py-2 rounded-lg transition-colors flex items-center space-x-1.5"
            >
              <FileDown className="w-4 h-4" />
              <span>Export PDF</span>
            </button>
          </div>
        )}
      </div>

      {/* Date Range Filter Bar */}
      <div className="flex space-x-4 bg-white/2 border border-white/5 rounded-xl p-4 items-center">
        <div className="flex items-center space-x-2 text-xs">
          <span className="text-muted-foreground font-medium">From:</span>
          <input 
            type="date" 
            value={startDate} 
            onChange={(e) => setStartDate(e.target.value)} 
            className="bg-input border border-border/80 rounded p-1.5 text-foreground outline-none" 
          />
        </div>
        <div className="flex items-center space-x-2 text-xs">
          <span className="text-muted-foreground font-medium">To:</span>
          <input 
            type="date" 
            value={endDate} 
            onChange={(e) => setEndDate(e.target.value)} 
            className="bg-input border border-border/80 rounded p-1.5 text-foreground outline-none" 
          />
        </div>
        <button 
          onClick={() => { setStartDate(''); setEndDate(''); }}
          className="text-xs text-primary font-medium hover:underline pl-2"
        >
          Reset Filter
        </button>
      </div>

      {/* History Grid/Table */}
      {loading ? (
        <div className="h-64 bg-white/5 rounded-xl animate-pulse" />
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border/60 bg-white/3 font-semibold text-muted-foreground">
                  {isAdmin && <th className="p-4">Employee</th>}
                  <th className="p-4">Date</th>
                  <th className="p-4">Check In</th>
                  <th className="p-4">Check Out</th>
                  <th className="p-4">Hours Logged</th>
                  <th className="p-4">Late Arrivals</th>
                  <th className="p-4">Overtime (Min)</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-border/40 hover:bg-white/2 transition-colors">
                    {isAdmin && (
                      <td className="p-4 font-semibold text-foreground">
                        {log.employee.firstName} {log.employee.lastName}
                        <span className="text-[10px] text-muted-foreground block font-mono font-normal mt-0.5">{log.employee.employeeCode}</span>
                      </td>
                    )}
                    <td className="p-4">{new Date(log.date).toLocaleDateString()}</td>
                    <td className="p-4 font-mono">{log.checkIn ? new Date(log.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A'}</td>
                    <td className="p-4 font-mono">{log.checkOut ? new Date(log.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A'}</td>
                    <td className="p-4 font-mono">{log.workingHours ? `${log.workingHours} hrs` : '0 hrs'}</td>
                    <td className="p-4 text-warning font-mono">{log.lateMinutes > 0 ? `${log.lateMinutes} min` : '-'}</td>
                    <td className="p-4 text-success font-mono">{log.overtimeMinutes > 0 ? `${log.overtimeMinutes} min` : '-'}</td>
                    <td className="p-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${log.status === 'PRESENT' ? 'bg-success/20 text-success' : log.status === 'LEAVE' ? 'bg-accent/20 text-accent' : 'bg-warning/20 text-warning'}`}>
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={isAdmin ? 8 : 7} className="p-8 text-center text-muted-foreground">No attendance logs match the filter query.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}

// 4. LEAVES TAB
function LeavesTab({ isAdmin, user }: { isAdmin: boolean; user: any }) {
  const [leaves, setLeaves] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Apply Form
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [leaveData, setLeaveData] = useState({
    type: 'PAID',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    reason: '',
    attachmentUrl: ''
  });

  const fetchLeaves = async () => {
    setLoading(true);
    try {
      const response = await api.get('/leaves');
      setLeaves(response.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaves();
  }, []);

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/leaves', {
        ...leaveData,
        startDate: new Date(leaveData.startDate).toISOString(),
        endDate: new Date(leaveData.endDate).toISOString(),
      });
      alert('Leave application submitted!');
      setShowApplyForm(false);
      fetchLeaves();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Submission failed');
    }
  };

  const handleApproveReject = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    const comment = prompt(`Enter ${status.toLowerCase()} comment (optional):`) || '';
    try {
      await api.put(`/leaves/${id}/approve`, { status, comment });
      alert(`Leave request has been ${status.toLowerCase()}.`);
      fetchLeaves();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Processing failed');
    }
  };

  return (
    <div className="space-y-6">
      
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Time Off / Leaves</h1>
          <p className="text-sm text-muted-foreground">Request sick, paid, or unpaid leave.</p>
        </div>
        {!isAdmin && (
          <button 
            onClick={() => setShowApplyForm(true)}
            className="bg-primary hover:bg-primary-dark text-white font-medium text-xs px-4 py-2.5 rounded-lg transition-colors flex items-center space-x-2"
          >
            <Plus className="w-4 h-4" />
            <span>Apply for Leave</span>
          </button>
        )}
      </div>

      {/* Leaves Listing */}
      {loading ? (
        <div className="h-64 bg-white/5 rounded-xl animate-pulse" />
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border/60 bg-white/3 font-semibold text-muted-foreground">
                  <th className="p-4">Employee</th>
                  <th className="p-4">Leave Type</th>
                  <th className="p-4">Duration</th>
                  <th className="p-4">Reason</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Approver Remark</th>
                  {isAdmin && <th className="p-4 text-center">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {leaves.map((l) => (
                  <tr key={l.id} className="border-b border-border/40 hover:bg-white/2 transition-colors">
                    <td className="p-4 font-semibold text-foreground">
                      {l.employee.firstName} {l.employee.lastName}
                      <span className="text-[10px] text-muted-foreground block font-mono font-normal mt-0.5">{l.employee.employeeCode}</span>
                    </td>
                    <td className="p-4 font-bold">{l.type}</td>
                    <td className="p-4">
                      {new Date(l.startDate).toLocaleDateString()} to {new Date(l.endDate).toLocaleDateString()}
                    </td>
                    <td className="p-4 text-muted-foreground max-w-xs truncate">{l.reason}</td>
                    <td className="p-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${l.status === 'APPROVED' ? 'bg-success/20 text-success' : l.status === 'REJECTED' ? 'bg-destructive/20 text-destructive' : 'bg-warning/20 text-warning animate-pulse'}`}>
                        {l.status}
                      </span>
                    </td>
                    <td className="p-4 text-muted-foreground max-w-xs truncate">{l.comment || '-'}</td>
                    {isAdmin && (
                      <td className="p-4 text-center">
                        {l.status === 'PENDING' ? (
                          <div className="flex justify-center space-x-2">
                            <button 
                              onClick={() => handleApproveReject(l.id, 'APPROVED')}
                              className="bg-success/10 hover:bg-success/20 text-success border border-success/20 px-2 py-1 rounded text-[10px] font-semibold"
                            >
                              Approve
                            </button>
                            <button 
                              onClick={() => handleApproveReject(l.id, 'REJECTED')}
                              className="bg-destructive/10 hover:bg-destructive/20 text-destructive border border-destructive/20 px-2 py-1 rounded text-[10px] font-semibold"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">Processed by {l.approvedBy?.firstName || 'HR'}</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
                {leaves.length === 0 && (
                  <tr>
                    <td colSpan={isAdmin ? 7 : 6} className="p-8 text-center text-muted-foreground">No leave records registered.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* APPLY LEAVE MODAL */}
      {showApplyForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center p-4 z-[100]">
          <div className="glass-card max-w-md w-full p-6 border border-border/80 shadow-2xl text-left">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-base font-bold">Apply for Leave</h2>
              <button onClick={() => setShowApplyForm(false)} className="text-xs text-muted-foreground hover:text-foreground">Close</button>
            </div>

            <form onSubmit={handleApplyLeave} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-muted-foreground block mb-1">Leave Type</label>
                <select 
                  value={leaveData.type} 
                  onChange={(e) => setLeaveData({...leaveData, type: e.target.value})} 
                  className="w-full bg-input border border-border rounded p-2 outline-none focus:border-primary/50 text-foreground"
                >
                  <option value="PAID">Paid Leave</option>
                  <option value="SICK">Sick Leave</option>
                  <option value="UNPAID">Unpaid Leave</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Start Date</label>
                  <input 
                    type="date" 
                    required 
                    value={leaveData.startDate} 
                    onChange={(e) => setLeaveData({...leaveData, startDate: e.target.value})} 
                    className="w-full bg-input border border-border rounded p-2 outline-none text-foreground focus:border-primary/50" 
                  />
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">End Date</label>
                  <input 
                    type="date" 
                    required 
                    value={leaveData.endDate} 
                    onChange={(e) => setLeaveData({...leaveData, endDate: e.target.value})} 
                    className="w-full bg-input border border-border rounded p-2 outline-none text-foreground focus:border-primary/50" 
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-muted-foreground block mb-1">Reason for Leave</label>
                <textarea 
                  required 
                  rows={3} 
                  placeholder="Details of reason..." 
                  value={leaveData.reason} 
                  onChange={(e) => setLeaveData({...leaveData, reason: e.target.value})} 
                  className="w-full bg-input border border-border rounded p-2 outline-none text-foreground focus:border-primary/50 resize-none" 
                />
              </div>

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-2 rounded-lg transition-colors text-xs shadow-lg shadow-primary/20"
              >
                Submit Application
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

// 5. PAYROLL TAB
function PayrollTab({ isAdmin, user }: { isAdmin: boolean; user: any }) {
  const [payrollHistory, setPayrollHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Generate payroll states
  const [showGenForm, setShowGenForm] = useState(false);
  const [employeesList, setEmployeesList] = useState<any[]>([]);
  const [genData, setGenData] = useState({
    employeeId: '',
    month: new Date().getMonth() + 1, // 1-12
    year: new Date().getFullYear()
  });

  const fetchPayroll = async () => {
    setLoading(true);
    try {
      const response = await api.get('/payroll/history');
      setPayrollHistory(response.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayroll();
  }, []);

  // Fetch employees list for payroll select dropdown
  useEffect(() => {
    if (!isAdmin) return;
    const fetchEmployeesList = async () => {
      try {
        const response = await api.get('/employees');
        setEmployeesList(response.data.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchEmployeesList();
  }, [isAdmin]);

  const handleGeneratePayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/payroll/generate', {
        employeeId: genData.employeeId,
        month: parseInt(genData.month.toString()),
        year: parseInt(genData.year.toString()),
      });
      alert('Payroll record and payslip generated successfully!');
      setShowGenForm(false);
      fetchPayroll();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Generation failed.');
    }
  };

  const handleDownloadPayslip = async (id: string, code: string, month: number, year: number) => {
    try {
      const response = await api.get(`/payroll/${id}/payslip`, { responseType: 'blob' });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `payslip-${code}-${month}-${year}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert('Failed to retrieve payslip PDF.');
    }
  };

  const handleEmailPayslip = async (id: string) => {
    try {
      await api.post(`/payroll/${id}/email`);
      alert('Payslip PDF emailed to employee work address successfully!');
      fetchPayroll();
    } catch (err) {
      alert('Failed to dispatch email. Please check Ethereal mock settings.');
    }
  };

  return (
    <div className="space-y-6">
      
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Payroll & Payslips</h1>
          <p className="text-sm text-muted-foreground">Manage salary slip records and payouts.</p>
        </div>
        {isAdmin && (
          <button 
            onClick={() => setShowGenForm(true)}
            className="bg-primary hover:bg-primary-dark text-white font-medium text-xs px-4 py-2.5 rounded-lg transition-colors flex items-center space-x-2"
          >
            <Plus className="w-4 h-4" />
            <span>Generate Monthly Salary</span>
          </button>
        )}
      </div>

      {/* Payroll Records Listing */}
      {loading ? (
        <div className="h-64 bg-white/5 rounded-xl animate-pulse" />
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border/60 bg-white/3 font-semibold text-muted-foreground">
                  <th className="p-4">Employee</th>
                  <th className="p-4">Period</th>
                  <th className="p-4">Gross Payout</th>
                  <th className="p-4">Deductions (Sum)</th>
                  <th className="p-4">Net Payout</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {payrollHistory.map((p) => (
                  <tr key={p.id} className="border-b border-border/40 hover:bg-white/2 transition-colors">
                    <td className="p-4 font-semibold text-foreground">
                      {p.employee.firstName} {p.employee.lastName}
                      <span className="text-[10px] text-muted-foreground block font-mono font-normal mt-0.5">{p.employee.employeeCode}</span>
                    </td>
                    <td className="p-4 font-semibold">{p.month}/{p.year}</td>
                    <td className="p-4">${p.monthlySalary.toFixed(2)}</td>
                    <td className="p-4 text-destructive">${p.deductions.toFixed(2)}</td>
                    <td className="p-4 font-bold text-success">${p.netSalary.toFixed(2)}</td>
                    <td className="p-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${p.status === 'PAID' ? 'bg-success/20 text-success' : 'bg-primary/20 text-primary'}`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex justify-center space-x-3.5">
                        <button 
                          onClick={() => handleDownloadPayslip(p.id, p.employee.employeeCode, p.month, p.year)}
                          className="text-primary hover:text-primary-dark transition-colors flex items-center space-x-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                        {isAdmin && (
                          <button 
                            onClick={() => handleEmailPayslip(p.id)}
                            className="text-secondary hover:text-secondary/80 transition-colors flex items-center space-x-1"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Email Payslip</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {payrollHistory.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-muted-foreground">No payroll stubs generated.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* GENERATE PAYROLL MODAL */}
      {showGenForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center p-4 z-[100]">
          <div className="glass-card max-w-sm w-full p-6 border border-border/80 shadow-2xl text-left">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-base font-bold">Generate Employee Payroll</h2>
              <button onClick={() => setShowGenForm(false)} className="text-xs text-muted-foreground hover:text-foreground">Close</button>
            </div>

            <form onSubmit={handleGeneratePayroll} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-muted-foreground block mb-1">Select Employee</label>
                <select 
                  required
                  value={genData.employeeId} 
                  onChange={(e) => setGenData({...genData, employeeId: e.target.value})} 
                  className="w-full bg-input border border-border rounded p-2 outline-none text-foreground focus:border-primary/50"
                >
                  <option value="">Select Employee</option>
                  {employeesList.map((e) => (
                    <option key={e.id} value={e.id}>{e.fullName} ({e.employeeCode})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Month (1-12)</label>
                  <input 
                    type="number" 
                    required 
                    min={1} 
                    max={12} 
                    value={genData.month} 
                    onChange={(e) => setGenData({...genData, month: parseInt(e.target.value) || 1})} 
                    className="w-full bg-input border border-border rounded p-2 outline-none text-foreground focus:border-primary/50" 
                  />
                </div>
                <div>
                  <label className="font-semibold text-muted-foreground block mb-1">Year</label>
                  <input 
                    type="number" 
                    required 
                    min={2020} 
                    max={2100} 
                    value={genData.year} 
                    onChange={(e) => setGenData({...genData, year: parseInt(e.target.value) || 2026})} 
                    className="w-full bg-input border border-border rounded p-2 outline-none text-foreground focus:border-primary/50" 
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-2 rounded-lg transition-colors text-xs shadow-lg shadow-primary/20"
              >
                Compile and Generate
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

// 6. SETTINGS TAB
function SettingsTab({ isAdmin }: { isAdmin: boolean }) {
  const [departments, setDepartments] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // New item inputs
  const [newDept, setNewDept] = useState({ name: '', code: '', description: '' });
  const [newLoc, setNewLoc] = useState({ name: '', code: '', address: '', timezone: 'UTC' });
  const [newHol, setNewHol] = useState({ name: '', date: '', isRestricted: false });

  const fetchMasters = async () => {
    setLoading(true);
    try {
      const [depts, locs, hols] = await Promise.all([
        api.get('/settings/departments'),
        api.get('/settings/locations'),
        api.get('/settings/holidays')
      ]);
      setDepartments(depts.data.data);
      setLocations(locs.data.data);
      setHolidays(hols.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMasters();
  }, []);

  if (!isAdmin) {
    return (
      <div className="glass-card p-6 text-center text-muted-foreground text-xs">
        System configurations are viewable and editable by administrators only.
      </div>
    );
  }

  const handleAddDept = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/settings/departments', newDept);
      setNewDept({ name: '', code: '', description: '' });
      fetchMasters();
    } catch (err) { alert('Failed to add'); }
  };

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/settings/locations', newLoc);
      setNewLoc({ name: '', code: '', address: '', timezone: 'UTC' });
      fetchMasters();
    } catch (err) { alert('Failed to add'); }
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/settings/holidays', newHol);
      setNewHol({ name: '', date: '', isRestricted: false });
      fetchMasters();
    } catch (err) { alert('Failed to add'); }
  };

  const handleDelete = async (module: string, id: string) => {
    if (!confirm('Are you sure you want to delete this setting?')) return;
    try {
      await api.delete(`/settings/${module}/${id}`);
      fetchMasters();
    } catch (err) { alert('Delete failed. Ensure no foreign key dependencies exist.'); }
  };

  return (
    <div className="space-y-8 text-left text-xs">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">HR Settings Panel</h1>
        <p className="text-sm text-muted-foreground">Configure departments, locations, and holiday calendar events.</p>
      </div>

      {loading ? (
        <div className="h-64 bg-white/5 rounded-xl animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

          {/* DEPARTMENTS CARD */}
          <div className="glass-card p-6 space-y-4">
            <h3 className="font-bold text-sm text-primary">Workspace Departments</h3>
            
            {/* List */}
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {departments.map((d) => (
                <div key={d.id} className="flex justify-between items-center p-2.5 bg-white/3 border border-white/5 rounded-lg">
                  <div>
                    <span className="font-bold">{d.name}</span>
                    <span className="font-mono text-[10px] text-muted-foreground ml-2">[{d.code}]</span>
                  </div>
                  <button onClick={() => handleDelete('departments', d.id)} className="text-[10px] text-destructive hover:underline">Delete</button>
                </div>
              ))}
            </div>

            {/* Add Form */}
            <form onSubmit={handleAddDept} className="grid grid-cols-3 gap-2 pt-2.5 border-t border-border/40">
              <input required type="text" placeholder="Dept Name" value={newDept.name} onChange={(e) => setNewDept({...newDept, name: e.target.value})} className="bg-input border border-border p-1.5 rounded outline-none" />
              <input required type="text" placeholder="CODE" value={newDept.code} onChange={(e) => setNewDept({...newDept, code: e.target.value})} className="bg-input border border-border p-1.5 rounded outline-none" />
              <button type="submit" className="bg-primary hover:bg-primary-dark font-medium rounded text-white py-1">Add</button>
            </form>
          </div>

          {/* LOCATIONS CARD */}
          <div className="glass-card p-6 space-y-4">
            <h3 className="font-bold text-sm text-primary">Office Locations</h3>
            
            {/* List */}
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {locations.map((l) => (
                <div key={l.id} className="flex justify-between items-center p-2.5 bg-white/3 border border-white/5 rounded-lg">
                  <div>
                    <span className="font-bold">{l.name}</span>
                    <span className="text-[10px] text-muted-foreground block mt-0.5">{l.address}</span>
                  </div>
                  <button onClick={() => handleDelete('locations', l.id)} className="text-[10px] text-destructive hover:underline">Delete</button>
                </div>
              ))}
            </div>

            {/* Add Form */}
            <form onSubmit={handleAddLocation} className="space-y-2 pt-2.5 border-t border-border/40">
              <div className="grid grid-cols-2 gap-2">
                <input required type="text" placeholder="Branch Name" value={newLoc.name} onChange={(e) => setNewLoc({...newLoc, name: e.target.value})} className="bg-input border border-border p-1.5 rounded outline-none" />
                <input required type="text" placeholder="CODE" value={newLoc.code} onChange={(e) => setNewLoc({...newLoc, code: e.target.value})} className="bg-input border border-border p-1.5 rounded outline-none" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input required type="text" placeholder="Full Address" value={newLoc.address} onChange={(e) => setNewLoc({...newLoc, address: e.target.value})} className="col-span-2 bg-input border border-border p-1.5 rounded outline-none" />
                <button type="submit" className="bg-primary hover:bg-primary-dark font-medium rounded text-white py-1">Add</button>
              </div>
            </form>
          </div>

          {/* HOLIDAY CALENDAR CARD */}
          <div className="glass-card p-6 space-y-4 md:col-span-2">
            <h3 className="font-bold text-sm text-primary">Holiday Calendar</h3>
            
            {/* List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-48 overflow-y-auto pr-1">
              {holidays.map((h) => (
                <div key={h.id} className="flex justify-between items-center p-2.5 bg-white/3 border border-white/5 rounded-lg">
                  <div>
                    <span className="font-bold">{h.name}</span>
                    <span className="text-[10px] text-primary block mt-0.5">{new Date(h.date).toLocaleDateString()}</span>
                  </div>
                  <button onClick={() => handleDelete('holidays', h.id)} className="text-[10px] text-destructive hover:underline">Delete</button>
                </div>
              ))}
            </div>

            {/* Add Form */}
            <form onSubmit={handleAddHoliday} className="grid grid-cols-4 gap-2 pt-2.5 border-t border-border/40">
              <input required type="text" placeholder="Holiday Title" value={newHol.name} onChange={(e) => setNewHol({...newHol, name: e.target.value})} className="col-span-2 bg-input border border-border p-1.5 rounded outline-none" />
              <input required type="date" value={newHol.date} onChange={(e) => setNewHol({...newHol, date: e.target.value})} className="bg-input border border-border p-1.5 rounded outline-none" />
              <button type="submit" className="bg-primary hover:bg-primary-dark font-medium rounded text-white py-1">Add Holiday</button>
            </form>
          </div>

        </div>
      )}
    </div>
  );
}
