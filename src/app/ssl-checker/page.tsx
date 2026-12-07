'use client';

import { useState } from 'react';
import {
  Search,
  Lock,
  Calendar,
  AlertTriangle,
  Globe,
  Loader2,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';

interface LiveTlsInfo {
  subject: string;
  issuer: string;
  validFrom: string;
  validTo: string;
  serialNumber: string;
  fingerprint256: string;
  protocol: string | null;
  cipher: string | null;
  authorized: boolean;
  subjectAltNames: string[];
}

interface CtCertEntry {
  id: number;
  name_value: string;
  issuer_name: string;
  not_before: string;
  not_after: string;
  serial_number: string;
}

export default function SSLChecker() {
  const [domain, setDomain] = useState('');
  const [loading, setLoading] = useState(false);
  const [liveCert, setLiveCert] = useState<LiveTlsInfo | null>(null);
  const [ctLogs, setCtLogs] = useState<CtCertEntry[]>([]);
  const [error, setError] = useState('');

  const sanitizeInput = (val: string) =>
    val.replace(/^https?:\/\//i, '').split('/')[0].split(':')[0];

  const checkSSL = async () => {
    const cleaned = sanitizeInput(domain).trim();
    if (!cleaned) return;
    setLoading(true);
    setError('');
    setLiveCert(null);
    setCtLogs([]);
    try {
      const response = await fetch(`/api/ssl?domain=${encodeURIComponent(cleaned)}`);
      const data = (await response.json()) as {
        liveCert?: LiveTlsInfo | null;
        ctLogs?: CtCertEntry[];
        error?: string;
      };
      if (!response.ok) {
        setError(data.error || 'Failed to inspect SSL/TLS certificate.');
        return;
      }
      setLiveCert(data.liveCert ?? null);
      setCtLogs(data.ctLogs ?? []);
    } catch {
      setError('Failed to reach certificate inspection endpoint.');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const isExpired = (notAfter: string) => new Date(notAfter) < new Date();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">SSL/TLS Certificate Checker</h1>
        <p className="text-gray-400">
          Inspect live TLS handshake certificates (protocol, cipher, SANs, expiry) and public Certificate Transparency logs.
        </p>
      </div>

      <div className="cyber-panel p-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(sanitizeInput(e.target.value))}
              placeholder="example.com"
              className="cyber-input pl-10"
              onKeyDown={(e) => e.key === 'Enter' && checkSSL()}
            />
          </div>
          <button
            type="button"
            onClick={checkSSL}
            disabled={loading || !domain.trim()}
            className="cyber-btn px-8"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Check
          </button>
        </div>
      </div>

      {error && (
        <div className="cyber-panel p-4 border-cyber-danger bg-cyber-danger/10 flex items-center gap-3 text-cyber-danger">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm font-mono">{error}</span>
        </div>
      )}

      {liveCert && (
        <div className="cyber-panel p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  liveCert.authorized && !isExpired(liveCert.validTo)
                    ? 'bg-cyber-primary/20'
                    : 'bg-cyber-danger/20'
                }`}
              >
                {liveCert.authorized && !isExpired(liveCert.validTo) ? (
                  <ShieldCheck className="w-5 h-5 text-cyber-primary" />
                ) : (
                  <ShieldAlert className="w-5 h-5 text-cyber-danger" />
                )}
              </div>
              <div>
                <h3 className="text-white font-semibold font-mono">
                  Live TLS Handshake: {liveCert.subject}
                </h3>
                <p className="text-xs text-gray-400">Issuer: {liveCert.issuer}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {liveCert.protocol && (
                <span className="px-2.5 py-1 rounded text-xs font-mono bg-cyber-secondary/15 text-cyber-secondary border border-cyber-secondary/30">
                  {liveCert.protocol}
                </span>
              )}
              <span
                className={`px-3 py-1 rounded text-xs font-semibold ${
                  isExpired(liveCert.validTo)
                    ? 'bg-cyber-danger/20 text-cyber-danger'
                    : liveCert.authorized
                    ? 'bg-cyber-primary/20 text-cyber-primary'
                    : 'bg-cyber-warning/20 text-cyber-warning'
                }`}
              >
                {isExpired(liveCert.validTo)
                  ? 'EXPIRED'
                  : liveCert.authorized
                  ? 'TRUSTED'
                  : 'UNTRUSTED CHAIN'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="flex items-center gap-2 text-gray-400">
              <Calendar className="w-4 h-4" />
              <span>
                Valid From: <span className="text-white font-mono">{formatDate(liveCert.validFrom)}</span>
              </span>
            </div>
            <div className="flex items-center gap-2 text-gray-400">
              <Calendar className="w-4 h-4" />
              <span>
                Valid To:{' '}
                <span className={`font-mono ${isExpired(liveCert.validTo) ? 'text-cyber-danger' : 'text-white'}`}>
                  {formatDate(liveCert.validTo)}
                </span>
              </span>
            </div>
          </div>

          {liveCert.cipher && (
            <div className="text-xs font-mono text-gray-400">
              Negotiated Cipher: <span className="text-cyber-secondary">{liveCert.cipher}</span>
            </div>
          )}

          {liveCert.subjectAltNames.length > 0 && (
            <div>
              <div className="text-xs font-mono text-gray-500 mb-2">SUBJECT ALTERNATIVE NAMES</div>
              <div className="flex flex-wrap gap-2">
                {liveCert.subjectAltNames.map((san, i) => (
                  <span
                    key={i}
                    className="px-2 py-1 rounded bg-cyber-black border border-cyber-border text-xs font-mono text-cyber-primary"
                  >
                    {san}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-cyber-border text-xs text-gray-500 font-mono space-y-1 break-all">
            <div>Serial: {liveCert.serialNumber}</div>
            <div>SHA-256 Fingerprint: {liveCert.fingerprint256}</div>
          </div>
        </div>
      )}

      {ctLogs.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-white">Certificate Transparency Logs (crt.sh)</h3>
          {ctLogs.map((cert) => {
            const expired = isExpired(cert.not_after);
            return (
              <div key={cert.id} className="cyber-panel p-6">
                <div className="flex items-start justify-between mb-4 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                        expired ? 'bg-cyber-danger/20' : 'bg-cyber-primary/20'
                      }`}
                    >
                      <Lock className={`w-5 h-5 ${expired ? 'text-cyber-danger' : 'text-cyber-primary'}`} />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-white font-semibold font-mono truncate">{cert.name_value}</h4>
                      <p className="text-xs text-gray-500">
                        Issuer: {cert.issuer_name?.match(/O=([^,]+)/)?.[1] || 'Unknown'}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`px-3 py-1 rounded text-xs font-semibold flex-shrink-0 ${
                      expired ? 'bg-cyber-danger/20 text-cyber-danger' : 'bg-cyber-primary/20 text-cyber-primary'
                    }`}
                  >
                    {expired ? 'EXPIRED' : 'VALID'}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="flex items-center gap-2 text-gray-400">
                    <Calendar className="w-4 h-4" />
                    <span>
                      Not Before: <span className="text-white font-mono">{formatDate(cert.not_before)}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-400">
                    <Calendar className="w-4 h-4" />
                    <span>
                      Not After:{' '}
                      <span className={`font-mono ${expired ? 'text-cyber-danger' : 'text-white'}`}>
                        {formatDate(cert.not_after)}
                      </span>
                    </span>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-cyber-border">
                  <p className="text-xs text-gray-500 font-mono break-all">Serial: {cert.serial_number}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
