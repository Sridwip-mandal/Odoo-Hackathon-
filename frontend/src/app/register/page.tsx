// src/app/register/page.tsx
"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, User, Mail, Phone, Lock, AlertCircle, RefreshCw, CheckCircle2 } from 'lucide-react';
import api from '@/lib/api';

export default function RegisterPage() {
  const router = useRouter();

  // Form Fields
  const [companyName, setCompanyName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [adminFirstName, setAdminFirstName] = useState('');
  const [adminLastName, setAdminLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // UI States
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [credentials, setCredentials] = useState<{ loginId: string; companyCode: string } | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/auth/register', {
        companyName,
        logoUrl,
        adminFirstName,
        adminLastName,
        email,
        phone,
        password,
        confirmPassword,
      });

      const { adminLoginId, company } = response.data.data;
      setCredentials({
        loginId: adminLoginId,
        companyCode: company.companyCode,
      });
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12 relative overflow-hidden bg-background">
      {/* Decorative radial blur */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/5 rounded-full filter blur-[100px] pointer-events-none" />

      <div className="w-full max-w-lg glass-card p-8 border border-border/80 shadow-2xl relative z-10">
        
        {success && credentials ? (
          /* SUCCESS SCREEN */
          <div className="flex flex-col items-center text-center space-y-6 py-6">
            <div className="w-16 h-16 bg-success/20 rounded-full flex items-center justify-center border border-success/30">
              <CheckCircle2 className="w-10 h-10 text-success" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-foreground">Registration Successful!</h2>
              <p className="text-sm text-muted-foreground">
                Your company and admin profile have been created. Credentials have been sent to your email.
              </p>
            </div>

            {/* Generated Credentials Callout */}
            <div className="w-full bg-white/5 border border-white/10 rounded-xl p-5 text-left space-y-3">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Generated Admin Login ID</span>
                <p className="text-lg font-mono font-bold text-primary">{credentials.loginId}</p>
              </div>
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Company Code</span>
                <p className="text-lg font-mono font-bold text-secondary">{credentials.companyCode}</p>
              </div>
              <p className="text-xs text-warning bg-warning/10 p-2.5 rounded border border-warning/20">
                Write down your Login ID. You will need it to sign in to the portal.
              </p>
            </div>

            <button
              onClick={() => router.push('/login')}
              className="w-full bg-primary hover:bg-primary-dark text-white font-medium text-sm py-2.5 rounded-lg transition-all"
            >
              Proceed to Sign In
            </button>
          </div>
        ) : (
          /* REGISTRATION FORM */
          <>
            <div className="flex flex-col items-center space-y-2 mb-8">
              <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center border border-primary/30">
                <Building2 className="w-6 h-6 text-primary" />
              </div>
              <h2 className="text-2xl font-bold text-foreground mt-2">Register Your Company</h2>
              <p className="text-sm text-muted-foreground text-center">
                Configure your workspace and generate your primary administrator profile.
              </p>
            </div>

            <form onSubmit={handleRegister} className="space-y-4">
              {error && (
                <div className="flex items-center space-x-2 text-sm text-destructive bg-destructive/10 p-3 rounded-lg border border-destructive/20">
                  <AlertCircle className="w-5 h-5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Grid Layout for Columns */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Company Name */}
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Company Name</label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      placeholder="e.g. Odoo Tech Solutions"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full bg-input border border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-lg py-2 pl-10 text-sm text-foreground outline-none transition-all"
                    />
                    <Building2 className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
                  </div>
                </div>

                {/* Company Logo URL */}
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Company Logo URL (Optional)</label>
                  <div className="relative">
                    <input
                      type="url"
                      placeholder="https://example.com/logo.png"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      className="w-full bg-input border border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-lg py-2 pl-10 text-sm text-foreground outline-none transition-all"
                    />
                    <Building2 className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
                  </div>
                </div>

                {/* Admin First Name */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">First Name</label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      placeholder="Admin First Name"
                      value={adminFirstName}
                      onChange={(e) => setAdminFirstName(e.target.value)}
                      className="w-full bg-input border border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-lg py-2 pl-10 text-sm text-foreground outline-none transition-all"
                    />
                    <User className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
                  </div>
                </div>

                {/* Admin Last Name */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Last Name</label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      placeholder="Admin Last Name"
                      value={adminLastName}
                      onChange={(e) => setAdminLastName(e.target.value)}
                      className="w-full bg-input border border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-lg py-2 pl-10 text-sm text-foreground outline-none transition-all"
                    />
                    <User className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
                  </div>
                </div>

                {/* Admin Email */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Work Email</label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      placeholder="admin@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-input border border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-lg py-2 pl-10 text-sm text-foreground outline-none transition-all"
                    />
                    <Mail className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
                  </div>
                </div>

                {/* Admin Phone */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Contact Phone</label>
                  <div className="relative">
                    <input
                      type="tel"
                      required
                      placeholder="+1234567890"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full bg-input border border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-lg py-2 pl-10 text-sm text-foreground outline-none transition-all"
                    />
                    <Phone className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Password</label>
                  <div className="relative">
                    <input
                      type="password"
                      required
                      placeholder="Min 8 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-input border border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-lg py-2 pl-10 text-sm text-foreground outline-none transition-all"
                    />
                    <Lock className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
                  </div>
                </div>

                {/* Confirm Password */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Confirm Password</label>
                  <div className="relative">
                    <input
                      type="password"
                      required
                      placeholder="Confirm password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-input border border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-lg py-2 pl-10 text-sm text-foreground outline-none transition-all"
                    />
                    <Lock className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary hover:bg-primary-dark text-white font-medium text-sm py-2.5 rounded-lg transition-all duration-200 mt-4 flex items-center justify-center space-x-2 shadow-lg shadow-primary/20"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <span>Register Workspace</span>}
              </button>
            </form>

            <div className="mt-6 pt-6 border-t border-border/40 text-center">
              <p className="text-xs text-muted-foreground">
                Already registered?{' '}
                <button
                  onClick={() => router.push('/login')}
                  className="text-primary hover:text-primary-dark font-medium transition-colors"
                >
                  Sign In
                </button>
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
