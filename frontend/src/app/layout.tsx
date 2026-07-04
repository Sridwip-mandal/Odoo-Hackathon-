// src/app/layout.tsx
import './globals.css';
import QueryProvider from '@/components/QueryProvider';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'HRMS - Every workday, perfectly aligned',
  description: 'Enterprise-grade Human Resource Management System for modern professionals.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased selection:bg-primary/30 selection:text-white">
        <div className="purple-glow-bg" />
        <div className="blue-glow-bg" />
        <QueryProvider>
          {children}
        </QueryProvider>
      </body>
    </html>
  );
}
