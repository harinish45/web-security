'use client';

import { useState } from 'react';
import { CheckCircle, XCircle, AlertTriangle, Cookie, Info } from 'lucide-react';
import { analyzeCookies, type CookieAnalysis } from '@/lib/security/cookies';

export default function CookieAnalyzer() {
  const [cookieString, setCookieString] = useState('');
  const [analysis, setAnalysis] = useState<CookieAnalysis[]>([]);

  const handleAnalyze = () => {
    if (!cookieString.trim()) return;
    setAnalysis(analyzeCookies(cookieString));
  };

  const loadExample = () => {
    const sample = [
      'Set-Cookie: __Host-session_id=abc123xyz; Secure; HttpOnly; SameSite=Strict; Path=/',
      'Set-Cookie: auth_token=secret123; Path=/; Domain=.example.com; SameSite=None',
    ].join('\n');
    setCookieString(sample);
    setAnalysis(analyzeCookies(sample));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">Cookie Security Analyzer</h1>
        <p className="text-gray-400">
          Inspect <code className="font-mono text-cyber-secondary">Set-Cookie</code> directives for Secure, HttpOnly, SameSite, and prefix compliance.
        </p>
      </div>

      <div className="cyber-panel p-6">
        <div className="flex justify-between items-center mb-4">
          <label className="text-sm font-semibold text-cyber-primary">
            Set-Cookie Header(s) — one per line
          </label>
          <button
            type="button"
            onClick={loadExample}
            className="text-xs text-cyber-secondary hover:underline font-mono"
          >
            Load Example
          </button>
        </div>
        <textarea
          value={cookieString}
          onChange={(e) => setCookieString(e.target.value)}
          placeholder="Set-Cookie: session_id=abc123; Secure; HttpOnly; SameSite=Strict; Path=/"
          className="cyber-input h-32 resize-none"
        />
        <button type="button" onClick={handleAnalyze} className="cyber-btn mt-4 w-full">
          Analyze Cookies
        </button>
      </div>

      {analysis.length > 0 && (
        <div className="space-y-4">
          {analysis.map((cookie, idx) => (
            <div key={idx} className="cyber-panel p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <Cookie className="w-5 h-5 text-cyber-primary flex-shrink-0" />
                  <h3 className="text-lg font-semibold text-white font-mono truncate">{cookie.name}</h3>
                  <span className="text-xs text-gray-500 font-mono truncate max-w-xs">
                    {cookie.value ? `= ${cookie.value}` : '(empty value)'}
                  </span>
                </div>
                <span
                  className={`text-xs font-mono px-2.5 py-1 rounded border ${
                    cookie.grade === 'SECURE'
                      ? 'border-cyber-primary text-cyber-primary bg-cyber-primary/10'
                      : cookie.grade === 'WARN'
                      ? 'border-cyber-warning text-cyber-warning bg-cyber-warning/10'
                      : 'border-cyber-danger text-cyber-danger bg-cyber-danger/10'
                  }`}
                >
                  {cookie.grade}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div
                  className={`p-3 rounded border flex items-center gap-2 ${
                    cookie.flags.secure
                      ? 'bg-cyber-primary/10 border-cyber-primary text-cyber-primary'
                      : 'bg-cyber-danger/10 border-cyber-danger text-cyber-danger'
                  }`}
                >
                  {cookie.flags.secure ? (
                    <CheckCircle className="w-4 h-4" />
                  ) : (
                    <XCircle className="w-4 h-4" />
                  )}
                  <span className="text-sm font-semibold">Secure</span>
                </div>
                <div
                  className={`p-3 rounded border flex items-center gap-2 ${
                    cookie.flags.httponly
                      ? 'bg-cyber-primary/10 border-cyber-primary text-cyber-primary'
                      : 'bg-cyber-danger/10 border-cyber-danger text-cyber-danger'
                  }`}
                >
                  {cookie.flags.httponly ? (
                    <CheckCircle className="w-4 h-4" />
                  ) : (
                    <XCircle className="w-4 h-4" />
                  )}
                  <span className="text-sm font-semibold">HttpOnly</span>
                </div>
                <div
                  className={`p-3 rounded border flex items-center gap-2 ${
                    cookie.flags.samesite === 'strict'
                      ? 'bg-cyber-primary/10 border-cyber-primary text-cyber-primary'
                      : cookie.flags.samesite === 'lax'
                      ? 'bg-cyber-warning/10 border-cyber-warning text-cyber-warning'
                      : 'bg-cyber-danger/10 border-cyber-danger text-cyber-danger'
                  }`}
                >
                  <Info className="w-4 h-4" />
                  <span className="text-sm font-semibold">
                    SameSite: {cookie.flags.samesite.toUpperCase()}
                  </span>
                </div>
              </div>

              {(cookie.flags.domain || cookie.flags.path || cookie.flags.maxAge || cookie.flags.expires) && (
                <div className="flex flex-wrap gap-2 mb-4 text-xs font-mono text-gray-400">
                  {cookie.flags.path && (
                    <span className="px-2 py-1 rounded bg-cyber-black border border-cyber-border">
                      Path={cookie.flags.path}
                    </span>
                  )}
                  {cookie.flags.domain && (
                    <span className="px-2 py-1 rounded bg-cyber-black border border-cyber-border">
                      Domain={cookie.flags.domain}
                    </span>
                  )}
                  {cookie.flags.maxAge && (
                    <span className="px-2 py-1 rounded bg-cyber-black border border-cyber-border">
                      Max-Age={cookie.flags.maxAge}
                    </span>
                  )}
                  {cookie.flags.expires && (
                    <span className="px-2 py-1 rounded bg-cyber-black border border-cyber-border">
                      Expires={cookie.flags.expires}
                    </span>
                  )}
                </div>
              )}

              {cookie.issues.length > 0 ? (
                <div className="space-y-2">
                  <h4 className="text-sm font-semibold text-cyber-warning mb-2">Security Findings:</h4>
                  {cookie.issues.map((issue, i) => (
                    <div
                      key={i}
                      className={`p-3 rounded border flex items-start gap-2 ${
                        issue.severity === 'critical'
                          ? 'severity-critical'
                          : issue.severity === 'high'
                          ? 'severity-high'
                          : issue.severity === 'medium'
                          ? 'severity-medium'
                          : 'severity-low'
                      }`}
                    >
                      <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      <span className="text-sm font-mono">{issue.msg}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-cyber-primary bg-cyber-primary/10 p-3 rounded border border-cyber-primary/30">
                  <CheckCircle className="w-4 h-4" />
                  <span className="text-sm">
                    Cookie is properly configured with all recommended security flags.
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
