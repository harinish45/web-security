'use client';

import dynamic from 'next/dynamic';
import {
  Shield,
  Zap,
  Lock,
  Code,
  Terminal,
  CheckCircle,
  FileText,
  Key,
  RefreshCw,
  Globe,
  Search,
  Cookie,
  FileCheck,
  Hash,
} from 'lucide-react';
import Link from 'next/link';

const AttackSurfaceShield = dynamic(
  () => import('@/components/three/AttackSurfaceShield'),
  {
    ssr: false,
    loading: () => (
      <div className="cyber-panel p-6 h-[430px] flex items-center justify-center text-sm font-mono text-cyber-primary">
        Initializing 3D Attack-Surface Shield...
      </div>
    ),
  }
);

const features = [
  {
    icon: FileText,
    title: 'HTTP Header Analyzer',
    desc: 'Audit security headers (A+ to F grade), build CSP policies, and compute SRI tags.',
    href: '/headers',
    color: 'text-cyber-primary',
  },
  {
    icon: Key,
    title: 'JWT Analyzer',
    desc: 'Decode tokens locally, detect alg:none exploits, expiry issues, and weak HMAC secrets.',
    href: '/jwt',
    color: 'text-cyber-secondary',
  },
  {
    icon: Code,
    title: 'Payload Generator',
    desc: 'Generate context-aware XSS, SQLi, CMDi, SSRF, and XXE payloads with wordlist export.',
    href: '/payloads',
    color: 'text-cyber-warning',
  },
  {
    icon: RefreshCw,
    title: 'Encoder/Decoder',
    desc: 'Instant UTF-8 safe conversion for Base64, URL, Hex, HTML entities, and ROT13.',
    href: '/encoder',
    color: 'text-cyber-info',
  },
  {
    icon: Globe,
    title: 'CORS Tester',
    desc: 'Simulate OPTIONS preflight handshakes, detect Origin reflection, or probe live endpoints.',
    href: '/cors',
    color: 'text-cyber-danger',
  },
  {
    icon: Search,
    title: 'Vulnerability Scanner',
    desc: 'Signature-based detection for SQLi, XSS, Path Traversal, CMDi, SSRF, and SSTI.',
    href: '/vuln-scanner',
    color: 'text-cyber-primary',
  },
  {
    icon: Cookie,
    title: 'Cookie Analyzer',
    desc: 'Inspect Set-Cookie directives for Secure, HttpOnly, SameSite, and __Host- rules.',
    href: '/cookies',
    color: 'text-cyber-secondary',
  },
  {
    icon: Lock,
    title: 'SSL/TLS Checker',
    desc: 'Live TLS handshake certificate inspection and crt.sh Certificate Transparency logs.',
    href: '/ssl-checker',
    color: 'text-cyber-warning',
  },
  {
    icon: FileCheck,
    title: 'Regex Tester',
    desc: 'Live ECMAScript pattern testing against security signatures and custom expressions.',
    href: '/regex-tester',
    color: 'text-cyber-info',
  },
  {
    icon: Hash,
    title: 'Hash Generator',
    desc: 'Real-time SHA-256/384/512 + SRI digests via Web Crypto API and legacy MD5/SHA-1.',
    href: '/hash',
    color: 'text-cyber-primary',
  },
];

export default function Dashboard() {
  return (
    <div className="space-y-8">
      <div className="cyber-panel p-6 sm:p-8 relative">
        <div className="scanline" />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <Shield className="w-9 h-9 sm:w-10 sm:h-10 text-cyber-primary flex-shrink-0" />
            <h1 className="text-2xl sm:text-3xl font-bold text-white">Web Security Toolkit</h1>
          </div>
          <p className="text-gray-400 max-w-2xl text-base sm:text-lg mb-6 leading-relaxed">
            A comprehensive, zero-telemetry web security workbench for analyzing HTTP headers, JWTs, cookies, CORS policies, TLS certificates, and attack-surface vectors.
          </p>
          <div className="flex flex-wrap gap-3 sm:gap-4">
            <Link href="/vuln-scanner" className="cyber-btn">
              <Zap className="w-4 h-4" /> Start Scanning
            </Link>
            <Link href="/payloads" className="cyber-btn-secondary">
              <Terminal className="w-4 h-4" /> Generate Payloads
            </Link>
          </div>
        </div>
      </div>

      <AttackSurfaceShield />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {features.map((feature, idx) => (
          <Link
            key={idx}
            href={feature.href}
            className="cyber-panel p-6 hover:border-cyber-primary/50 transition-all group"
          >
            <div
              className={`w-12 h-12 rounded-lg bg-cyber-black flex items-center justify-center mb-4 group-hover:scale-110 transition-transform ${feature.color}`}
            >
              <feature.icon className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
            <p className="text-sm text-gray-400 leading-relaxed">{feature.desc}</p>
          </Link>
        ))}
      </div>

      <div className="cyber-panel p-6">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Lock className="w-5 h-5 text-cyber-primary" /> Privacy &amp; Security Guarantee
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-gray-400">
          <div className="flex items-start gap-3">
            <CheckCircle className="w-5 h-5 text-cyber-primary mt-0.5 flex-shrink-0" />
            <span>
              <strong className="text-white block mb-1">Client-Side Cryptography</strong> All hashing, JWT verification, encoding, and scanning happen locally via Web Crypto API.
            </span>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle className="w-5 h-5 text-cyber-primary mt-0.5 flex-shrink-0" />
            <span>
              <strong className="text-white block mb-1">Zero Telemetry Storage</strong> Inputs, tokens, and payloads are never logged, persisted, or sent to analytics.
            </span>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle className="w-5 h-5 text-cyber-primary mt-0.5 flex-shrink-0" />
            <span>
              <strong className="text-white block mb-1">SSRF-Hardened Probes</strong> Opt-in live header and TLS checks enforce strict public-host validation.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
