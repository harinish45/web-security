'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FileText,
  Key,
  Code,
  RefreshCw,
  Globe,
  Search,
  Hash,
  Cookie,
  Lock,
  FileCheck,
  Terminal,
  Activity,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
} from 'lucide-react';
import { useState, useEffect } from 'react';

const navGroups = [
  { title: 'Dashboard', items: [{ name: 'Overview', href: '/', icon: Activity }] },
  {
    title: 'Analysis',
    items: [
      { name: 'HTTP Headers', href: '/headers', icon: FileText },
      { name: 'JWT Analyzer', href: '/jwt', icon: Key },
      { name: 'Cookie Security', href: '/cookies', icon: Cookie },
      { name: 'SSL Checker', href: '/ssl-checker', icon: Lock },
    ],
  },
  {
    title: 'Testing',
    items: [
      { name: 'Vuln Scanner', href: '/vuln-scanner', icon: Search },
      { name: 'Payload Generator', href: '/payloads', icon: Code },
      { name: 'CORS Tester', href: '/cors', icon: Globe },
      { name: 'Regex Tester', href: '/regex-tester', icon: FileCheck },
    ],
  },
  {
    title: 'Utilities',
    items: [
      { name: 'Encoder/Decoder', href: '/encoder', icon: RefreshCw },
      { name: 'Hash Generator', href: '/hash', icon: Hash },
    ],
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    Dashboard: true,
    Analysis: true,
    Testing: true,
    Utilities: true,
  });

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const toggleGroup = (title: string) =>
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }));

  const navContent = (
    <>
      <div className="p-6 border-b border-cyber-border flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <Terminal className="w-8 h-8 text-cyber-primary" />
          <div>
            <h1 className="font-bold text-lg text-cyber-primary tracking-tight font-mono">
              SEC-TOOLKIT
            </h1>
            <p className="text-xs text-gray-500 font-mono">v2.0.0 LIVE</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-2 rounded text-gray-400 hover:text-white hover:bg-cyber-black"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.title}>
            <button
              type="button"
              onClick={() => toggleGroup(group.title)}
              className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider hover:text-cyber-primary transition-colors"
            >
              {group.title}
              {openGroups[group.title] ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
            {openGroups[group.title] && (
              <div className="space-y-1 mt-1">
                {group.items.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-cyber-primary/10 text-cyber-primary border-l-2 border-cyber-primary'
                          : 'text-gray-400 hover:bg-cyber-black hover:text-cyber-secondary'
                      }`}
                    >
                      <item.icon className="w-4 h-4 flex-shrink-0" />
                      {item.name}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </nav>
      <div className="p-4 border-t border-cyber-border">
        <div className="cyber-panel p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-2 h-2 rounded-full bg-cyber-primary animate-pulse" />
            <span className="text-xs font-mono text-cyber-primary font-semibold">
              SYSTEM ONLINE
            </span>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">
            Client-side analysis first. Opt-in network checks only when explicitly triggered.
          </p>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-cyber-panel/95 backdrop-blur border-b border-cyber-border px-4 py-3 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <Terminal className="w-6 h-6 text-cyber-primary" />
          <span className="font-bold text-base text-cyber-primary tracking-tight font-mono">
            SEC-TOOLKIT
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="p-2 rounded-lg border border-cyber-border text-gray-300 hover:text-cyber-primary hover:border-cyber-primary/50 transition-colors"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-cyber-panel border-r border-cyber-border flex flex-col h-full z-50">
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop sticky sidebar */}
      <aside className="hidden lg:flex w-72 bg-cyber-panel border-r border-cyber-border flex-col h-screen sticky top-0 flex-shrink-0">
        {navContent}
      </aside>
    </>
  );
}
