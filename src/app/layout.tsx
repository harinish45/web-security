import type { Metadata } from 'next';
import './globals.css';
import Sidebar from '@/components/layout/Sidebar';

export const metadata: Metadata = {
  title: 'Web Security Toolkit | Client-Side AppSec Workbench',
  description:
    'Comprehensive client-side web security analysis, attack-surface visualization, JWT/header/cookie auditing, and payload generation.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-cyber-black min-h-screen flex flex-col lg:flex-row">
        <Sidebar />
        <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 overflow-x-hidden">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </body>
    </html>
  );
}
