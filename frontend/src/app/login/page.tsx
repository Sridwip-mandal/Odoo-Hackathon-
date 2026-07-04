// src/app/login/page.tsx
"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, User, AlertCircle, RefreshCw } from 'lucide-react';
import api from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  
  // States
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Force Password Change States
  const [mustChange, setMustChange] = useState(false);
  const [tempToken, setTempToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changeError, setChangeError] = useState('');

  // Redirect if already logged in
  useEffect(() => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    if (token) {
      router.push('/');
    }
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await api.post('/auth/login', { loginId, password });
      const { accessToken, refreshToken, user } = response.data.data;

      if (user.mustChangePassword) {
        setMustChange(true);
        // Save access token temporarily to call change-password
        setTempToken(accessToken);
        localStorage.setItem('accessToken', accessToken); // Save temporarily for auth middleware
        setLoading(false);
        return;
      }

      // Save tokens
      const storage = rememberMe ? localStorage : sessionStorage;
      storage.setItem('accessToken', accessToken);
      storage.setItem('refreshToken', refreshToken);
      storage.setItem('userId', user.id);
      storage.setItem('userRole', user.role);
      storage.setItem('userLoginId', user.loginId);
      storage.setItem('userEmployeeId', user.employeeId || '');
      storage.setItem('userName', `${user.firstName} ${user.lastName}`);
      storage.setItem('userPhoto', user.photoUrl || '');
      storage.setItem('companyName', user.companyName);
      storage.setItem('companyLogo', user.companyLogo || '');

      router.push('/');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangeError('');
    
    if (newPassword.length < 8) {
      setChangeError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setChangeError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword: password, // Old temp password
        newPassword,
        confirmPassword,
      });

      // Clear temp storage and redirect to normal login
      localStorage.clear();
      sessionStorage.clear();
      setMustChange(false);
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setError('Password changed successfully. Please login with your new password.');
    } catch (err: any) {
      setChangeError(err.response?.data?.message || 'Password update failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12 relative overflow-hidden bg-background">
      {/* Visual decorative background element */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/5 rounded-full filter blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md glass-card p-8 border border-border/80 shadow-2xl relative z-10">
        <div className="flex flex-col items-center space-y-2 mb-8">
          <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center border border-primary/30">
            <Lock className="w-6 h-6 text-primary" />
          </div>
          <h2 className="text-2xl font-bold text-foreground mt-2">
            {mustChange ? 'Reset Default Password' : 'HR Portal Sign In'}
          </h2>
          <p className="text-sm text-muted-foreground text-center">
            {mustChange 
              ? 'You are logging in for the first time. Please set a secure password.'
              : 'Enter your Login ID and password to access your dashboard.'
            }
          </p>
        </div>

        {/* Force Password Change Form */}
        {mustChange ? (
          <form onSubmit={handleChangePassword} className="space-y-5">
            {changeError && (
              <div className="flex items-center space-x-2 text-sm text-destructive bg-destructive/10 p-3 rounded-lg border border-destructive/20">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span>{changeError}</span>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">New Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="At least 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-input border border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-lg py-2.5 pl-10 pr-10 text-sm text-foreground placeholder-muted-foreground outline-none transition-all"
                />
                <Lock className="w-4 h-4 text-muted-foreground absolute left-3 top-3.5" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Confirm New Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-input border border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-lg py-2.5 pl-10 pr-10 text-sm text-foreground placeholder-muted-foreground outline-none transition-all"
                />
                <Lock className="w-4 h-4 text-muted-foreground absolute left-3 top-3.5" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3.5 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary hover:bg-primary-dark text-white font-medium text-sm py-2.5 rounded-lg transition-all duration-200 flex items-center justify-center space-x-2 shadow-lg shadow-primary/20"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <span>Update Password & Log In</span>}
            </button>
          </form>
        ) : (
          /* Standard Login Form */
          <form onSubmit={handleLogin} className="space-y-5">
            {error && (
              <div className="flex items-center space-x-2 text-sm text-destructive bg-destructive/10 p-3 rounded-lg border border-destructive/20">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Login ID</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="e.g. OIJODO20230001"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  className="w-full bg-input border border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-lg py-2.5 pl-10 text-sm text-foreground placeholder-muted-foreground outline-none transition-all"
                />
                <User className="w-4 h-4 text-muted-foreground absolute left-3 top-3.5" />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Password</label>
                <button
                  type="button"
                  onClick={() => setError('Password reset instructions sent. Please contact HR if you require assistance.')}
                  className="text-xs text-primary hover:text-primary-dark transition-colors font-medium"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-input border border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-lg py-2.5 pl-10 pr-10 text-sm text-foreground outline-none transition-all"
                />
                <Lock className="w-4 h-4 text-muted-foreground absolute left-3 top-3.5" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3.5 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center space-x-2 text-sm text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-border bg-input checked:bg-primary text-primary outline-none focus:ring-0 focus:ring-offset-0 cursor-pointer"
                />
                <span>Remember Me</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary hover:bg-primary-dark text-white font-medium text-sm py-2.5 rounded-lg transition-all duration-200 flex items-center justify-center space-x-2 shadow-lg shadow-primary/20"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <span>Sign In</span>}
            </button>
          </form>
        )}

        <div className="mt-8 pt-6 border-t border-border/40 text-center">
          <p className="text-xs text-muted-foreground">
            Don't have a registered company?{' '}
            <button
              onClick={() => router.push('/register')}
              className="text-primary hover:text-primary-dark font-medium transition-colors"
            >
              Register Company
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
