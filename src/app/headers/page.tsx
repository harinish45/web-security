'use client';

import { useState } from 'react';
import {
  CheckCircle,
  XCircle,
  AlertTriangle,
  Info,
  Copy,
  Globe,
  Loader2,
  Shield,
  Sliders,
  KeyRound,
} from 'lucide-react';
import { copyToClipboard } from '@/lib/utils';
import {
  analyzeHeaders,
  buildCspPolicy,
  parseCspDirectives,
  type CspBuilderConfig,
  type HeaderAuditSummary,
} from '@/lib/security/headers';

const DEFAULT_CSP: CspBuilderConfig = {
  defaultSrc: "'self'",
  scriptSrc: "'self'",
  styleSrc: "'self'",
  imgSrc: "'self' data:",
  connectSrc: "'self'",
  frameAncestors: "'none'",
  objectSrcNone: true,
  upgradeInsecureRequests: true,
};

export default function HeadersAnalyzer() {
  const [activeTab, setActiveTab] = useState<'auditor' | 'csp' | 'sri'>('auditor');
  const [input, setInput] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [audit, setAudit] = useState<HeaderAuditSummary | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // CSP Builder state
  const [cspConfig, setCspConfig] = useState<CspBuilderConfig>(DEFAULT_CSP);

  // SRI Generator state
  const [sriContent, setSriContent] = useState('');
  const [sriTagType, setSriTagType] = useState<'script' | 'style'>('script');
  const [sriSrcUrl, setSriSrcUrl] = useState('https://cdn.example.com/app.min.js');
  const [sriAlgo, setSriAlgo] = useState<'SHA-256' | 'SHA-384' | 'SHA-512'>('SHA-384');
  const [sriHash, setSriHash] = useState('');

  const handleAnalyze = () => {
    if (!input.trim()) return;
    setAudit(analyzeHeaders(input));
  };

  const handleLiveFetch = async () => {
    if (!liveUrl.trim()) return;
    setFetching(true);
    setFetchError('');
    try {
      const res = await fetch(`/api/headers?url=${encodeURIComponent(liveUrl.trim())}`);
      const data = (await res.json()) as { rawHeaders?: string; error?: string };
      if (!res.ok || !data.rawHeaders) {
        setFetchError(data.error || 'Failed to fetch headers.');
        return;
      }
      setInput(data.rawHeaders);
      setAudit(analyzeHeaders(data.rawHeaders));
    } catch {
      setFetchError('Network error while fetching headers.');
    } finally {
      setFetching(false);
    }
  };

  const loadExample = () => {
    const sample = `HTTP/1.1 200 OK
Date: Mon, 25 Jul 2026 12:00:00 GMT
Server: nginx/1.24.0
Content-Type: text/html; charset=UTF-8
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; img-src 'self' https:; frame-ancestors 'none'
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(), camera=(), microphone=()`;
    setInput(sample);
    setAudit(analyzeHeaders(sample));
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await copyToClipboard(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const generateSri = async () => {
    if (!sriContent) {
      setSriHash('');
      return;
    }
    const data = new TextEncoder().encode(sriContent);
    const digest = await crypto.subtle.digest(sriAlgo, data);
    const bytes = new Uint8Array(digest);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const prefix = sriAlgo.toLowerCase().replace('-', '');
    setSriHash(`${prefix}-${btoa(binary)}`);
  };

  const generatedCsp = buildCspPolicy(cspConfig);
  const generatedCspDirectives = parseCspDirectives(generatedCsp);

  const gradeColor = (grade: HeaderAuditSummary['grade']) => {
    if (grade === 'A+' || grade === 'A') return 'text-cyber-primary border-cyber-primary bg-cyber-primary/10';
    if (grade === 'B') return 'text-cyber-secondary border-cyber-secondary bg-cyber-secondary/10';
    if (grade === 'C') return 'text-cyber-warning border-cyber-warning bg-cyber-warning/10';
    return 'text-cyber-danger border-cyber-danger bg-cyber-danger/10';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">HTTP Security Header Analyzer</h1>
        <p className="text-gray-400">
          Audit response headers with posture scoring (A+ to F), build strict CSP policies, and generate SRI hashes.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-cyber-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('auditor')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors ${
            activeTab === 'auditor'
              ? 'bg-cyber-primary text-cyber-black'
              : 'bg-cyber-panel text-gray-400 hover:text-white border border-cyber-border'
          }`}
        >
          <Shield className="w-4 h-4" /> Header Auditor
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('csp')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors ${
            activeTab === 'csp'
              ? 'bg-cyber-primary text-cyber-black'
              : 'bg-cyber-panel text-gray-400 hover:text-white border border-cyber-border'
          }`}
        >
          <Sliders className="w-4 h-4" /> CSP Builder
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('sri')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors ${
            activeTab === 'sri'
              ? 'bg-cyber-primary text-cyber-black'
              : 'bg-cyber-panel text-gray-400 hover:text-white border border-cyber-border'
          }`}
        >
          <KeyRound className="w-4 h-4" /> SRI Generator
        </button>
      </div>

      {activeTab === 'auditor' && (
        <div className="space-y-6">
          <div className="cyber-panel p-6 space-y-4">
            <div>
              <label className="text-xs font-mono text-cyber-secondary mb-2 block">
                OPT-IN LIVE URL HEADER FETCH (HEAD REQUEST)
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="url"
                    value={liveUrl}
                    onChange={(e) => setLiveUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="cyber-input pl-9"
                    onKeyDown={(e) => e.key === 'Enter' && handleLiveFetch()}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleLiveFetch}
                  disabled={fetching || !liveUrl.trim()}
                  className="cyber-btn-secondary px-5"
                >
                  {fetching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
                  Fetch Live Headers
                </button>
              </div>
              {fetchError && (
                <p className="text-xs text-cyber-danger font-mono mt-2">{fetchError}</p>
              )}
            </div>

            <div className="border-t border-cyber-border pt-4">
              <div className="flex justify-between items-center mb-3">
                <label className="text-sm font-semibold text-cyber-primary">Raw HTTP Response Headers</label>
                <button
                  type="button"
                  onClick={loadExample}
                  className="text-xs text-cyber-secondary hover:underline font-mono"
                >
                  Load Example
                </button>
              </div>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={'Paste headers here...\nStrict-Transport-Security: max-age=31536000\nX-Frame-Options: DENY'}
                className="cyber-input h-44 font-mono text-xs resize-none"
              />
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={!input.trim()}
                className="cyber-btn mt-4 w-full justify-center"
              >
                Analyze Headers
              </button>
            </div>
          </div>

          {audit && (
            <div className="space-y-4">
              <div className="cyber-panel p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-mono text-gray-400 uppercase">Posture Summary</span>
                  <h2 className="text-xl font-bold text-white mt-1">
                    Score: {audit.score} / {audit.maxScore}
                  </h2>
                  <p className="text-xs text-gray-400 mt-1">
                    Parsed {audit.parsedCount} response header{audit.parsedCount === 1 ? '' : 's'}.
                  </p>
                </div>
                <div className={`px-6 py-3 rounded-lg border-2 text-center ${gradeColor(audit.grade)}`}>
                  <div className="text-[10px] font-mono uppercase tracking-widest opacity-80">Grade</div>
                  <div className="text-3xl font-bold font-mono">{audit.grade}</div>
                </div>
              </div>

              {audit.cspDirectives.length > 0 && (
                <div className="cyber-panel p-6">
                  <h3 className="text-base font-semibold text-white mb-3">CSP Directive Breakdown</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {audit.cspDirectives.map((d, i) => (
                      <div key={i} className="p-3 rounded bg-cyber-black border border-cyber-border">
                        <div className="font-mono text-xs text-cyber-primary font-semibold">{d.name}</div>
                        <div className="font-mono text-xs text-gray-300 mt-1 break-all">
                          {d.values.length > 0 ? d.values.join(' ') : '(none)'}
                        </div>
                        {d.warnings.map((w, wi) => (
                          <div key={wi} className="mt-2 text-xs text-cyber-warning flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>{w}</span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-white">Header Checks</h2>
                {audit.results.map((r, idx) => (
                  <div
                    key={idx}
                    className={`cyber-panel p-4 border-l-4 ${
                      r.valid
                        ? 'border-l-cyber-primary'
                        : r.present
                        ? 'border-l-cyber-warning'
                        : 'border-l-cyber-danger'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {r.valid ? (
                        <CheckCircle className="w-5 h-5 text-cyber-primary mt-0.5 flex-shrink-0" />
                      ) : r.present ? (
                        <AlertTriangle className="w-5 h-5 text-cyber-warning mt-0.5 flex-shrink-0" />
                      ) : (
                        <XCircle className="w-5 h-5 text-cyber-danger mt-0.5 flex-shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-mono font-semibold text-white">{r.name}</h3>
                          <span className="text-xs font-mono text-gray-500">+{r.weight} pts</span>
                        </div>
                        <p className="text-sm text-gray-400 mt-1">{r.desc}</p>
                        <div className="mt-2 font-mono text-xs bg-cyber-black p-2 rounded border border-cyber-border break-all">
                          <span className="text-gray-500">Current: </span>
                          <span className={r.valid ? 'text-cyber-primary' : 'text-cyber-danger'}>{r.value}</span>
                        </div>
                        {r.warnings.map((w, wi) => (
                          <p key={wi} className="mt-2 text-xs text-cyber-warning font-mono">
                            Warning: {w}
                          </p>
                        ))}
                        {!r.valid && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <Info className="w-4 h-4 text-cyber-secondary flex-shrink-0" />
                            <span className="text-xs text-cyber-secondary font-mono break-all">
                              Recommended: {r.fix}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(r.name, r.fix)}
                              className="p-1 hover:bg-cyber-border rounded"
                              title="Copy recommended header"
                            >
                              {copiedKey === r.name ? (
                                <CheckCircle className="w-3.5 h-3.5 text-cyber-primary" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-gray-400" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'csp' && (
        <div className="cyber-panel p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                ['defaultSrc', 'default-src'],
                ['scriptSrc', 'script-src'],
                ['styleSrc', 'style-src'],
                ['imgSrc', 'img-src'],
                ['connectSrc', 'connect-src'],
                ['frameAncestors', 'frame-ancestors'],
              ] as const
            ).map(([field, label]) => (
              <div key={field}>
                <label className="text-xs font-mono text-cyber-secondary mb-1 block">{label}</label>
                <input
                  type="text"
                  value={cspConfig[field]}
                  onChange={(e) => setCspConfig((prev) => ({ ...prev, [field]: e.target.value }))}
                  className="cyber-input"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={cspConfig.objectSrcNone}
                onChange={(e) => setCspConfig((prev) => ({ ...prev, objectSrcNone: e.target.checked }))}
                className="accent-[#00ff9d]"
              />
              Include <code className="font-mono text-cyber-primary">object-src &apos;none&apos;</code>
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={cspConfig.upgradeInsecureRequests}
                onChange={(e) =>
                  setCspConfig((prev) => ({ ...prev, upgradeInsecureRequests: e.target.checked }))
                }
                className="accent-[#00ff9d]"
              />
              Include <code className="font-mono text-cyber-primary">upgrade-insecure-requests</code>
            </label>
          </div>

          <div className="bg-cyber-black p-4 rounded border border-cyber-border space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-cyber-primary">GENERATED CONTENT-SECURITY-POLICY</span>
              <button
                type="button"
                onClick={() => handleCopy('csp-builder', `Content-Security-Policy: ${generatedCsp}`)}
                className="cyber-btn-secondary py-1.5 px-3 text-xs"
              >
                {copiedKey === 'csp-builder' ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                Copy Header
              </button>
            </div>
            <code className="block text-xs font-mono text-cyber-secondary break-all">{generatedCsp}</code>
            {generatedCspDirectives.some((d) => d.warnings.length > 0) && (
              <div className="pt-2 border-t border-cyber-border space-y-1">
                {generatedCspDirectives.flatMap((d) =>
                  d.warnings.map((w, i) => (
                    <p key={`${d.name}-${i}`} className="text-xs text-cyber-warning font-mono flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                      [{d.name}] {w}
                    </p>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'sri' && (
        <div className="cyber-panel p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-mono text-cyber-secondary mb-1 block">TAG TYPE</label>
              <select
                value={sriTagType}
                onChange={(e) => setSriTagType(e.target.value as 'script' | 'style')}
                className="cyber-input"
              >
                <option value="script">&lt;script&gt;</option>
                <option value="style">&lt;link rel=&quot;stylesheet&quot;&gt;</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-mono text-cyber-secondary mb-1 block">ALGORITHM</label>
              <select
                value={sriAlgo}
                onChange={(e) => setSriAlgo(e.target.value as 'SHA-256' | 'SHA-384' | 'SHA-512')}
                className="cyber-input"
              >
                <option value="SHA-256">SHA-256</option>
                <option value="SHA-384">SHA-384 (Recommended)</option>
                <option value="SHA-512">SHA-512</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-mono text-cyber-secondary mb-1 block">RESOURCE URL</label>
              <input
                type="url"
                value={sriSrcUrl}
                onChange={(e) => setSriSrcUrl(e.target.value)}
                className="cyber-input"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-mono text-cyber-secondary mb-1 block">
              ASSET CONTENT (JS / CSS PAYLOAD)
            </label>
            <textarea
              value={sriContent}
              onChange={(e) => setSriContent(e.target.value)}
              placeholder="Paste JavaScript or CSS file contents to compute Web Crypto SRI digest..."
              className="cyber-input h-32 resize-none"
            />
          </div>
          <button
            type="button"
            onClick={generateSri}
            disabled={!sriContent}
            className="cyber-btn w-full"
          >
            <KeyRound className="w-4 h-4" /> Compute SRI Integrity Tag
          </button>

          {sriHash && (
            <div className="bg-cyber-black p-4 rounded border border-cyber-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-cyber-primary">INTEGRITY HTML SNIPPET</span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      'sri-snippet',
                      sriTagType === 'script'
                        ? `<script src="${sriSrcUrl}" integrity="${sriHash}" crossorigin="anonymous"></script>`
                        : `<link rel="stylesheet" href="${sriSrcUrl}" integrity="${sriHash}" crossorigin="anonymous" />`
                    )
                  }
                  className="cyber-btn-secondary py-1 px-3 text-xs"
                >
                  {copiedKey === 'sri-snippet' ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy Tag
                </button>
              </div>
              <code className="block text-xs font-mono text-cyber-secondary break-all">
                {sriTagType === 'script'
                  ? `<script src="${sriSrcUrl}" integrity="${sriHash}" crossorigin="anonymous"></script>`
                  : `<link rel="stylesheet" href="${sriSrcUrl}" integrity="${sriHash}" crossorigin="anonymous" />`}
              </code>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
