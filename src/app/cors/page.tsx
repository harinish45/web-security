'use client';

import { useState } from 'react';
import { Globe, AlertTriangle, CheckCircle, XCircle, Info, Loader2, ShieldAlert } from 'lucide-react';
import { analyzeCorsPolicy } from '@/lib/security/cors';
import { getSeverityClass } from '@/lib/utils';

interface LiveCorsResult {
  success: boolean;
  status?: number;
  statusText?: string;
  headers?: {
    allowOrigin: string | null;
    allowMethods: string | null;
    allowHeaders: string | null;
    allowCredentials: string | null;
    exposeHeaders: string | null;
  };
  error?: string;
}

export default function CORSTester() {
  const [mode, setMode] = useState<'simulator' | 'live'>('simulator');

  // Simulator / Policy Playground state
  const [simOrigin, setSimOrigin] = useState('https://evil.com');
  const [simMethod, setSimMethod] = useState('PUT');
  const [simAllowOrigin, setSimAllowOrigin] = useState('https://evil.com');
  const [simAllowCredentials, setSimAllowCredentials] = useState(true);
  const [simAllowMethods, setSimAllowMethods] = useState('GET, POST, PUT, DELETE');
  const [simAllowHeaders, setSimAllowHeaders] = useState('Content-Type, Authorization');
  const [simVary, setSimVary] = useState('');

  // Live probe state
  const [targetUrl, setTargetUrl] = useState('');
  const [method, setMethod] = useState('GET');
  const [triggerPreflight, setTriggerPreflight] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LiveCorsResult | null>(null);
  const [urlError, setUrlError] = useState('');

  const simFindings = analyzeCorsPolicy({
    testOrigin: simOrigin,
    allowOrigin: simAllowOrigin,
    allowCredentials: simAllowCredentials,
    allowMethods: simAllowMethods,
    allowHeaders: simAllowHeaders,
    varyHeader: simVary,
  });

  const testLiveCORS = async () => {
    setUrlError('');
    setResult(null);
    let parsed: URL;
    try {
      parsed = new URL(targetUrl.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setUrlError('Only http:// and https:// URLs are supported.');
        return;
      }
    } catch {
      setUrlError('Please enter a valid target URL including https://');
      return;
    }

    setLoading(true);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const headers: Record<string, string> = {};
      if (triggerPreflight) {
        headers['X-Security-Probe'] = 'preflight-check';
      }

      const response = await fetch(parsed.toString(), {
        method,
        mode: 'cors',
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      setResult({
        success: true,
        status: response.status,
        statusText: response.statusText,
        headers: {
          allowOrigin: response.headers.get('access-control-allow-origin'),
          allowMethods: response.headers.get('access-control-allow-methods'),
          allowHeaders: response.headers.get('access-control-allow-headers'),
          allowCredentials: response.headers.get('access-control-allow-credentials'),
          exposeHeaders: response.headers.get('access-control-expose-headers'),
        },
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.name === 'AbortError'
            ? 'Request timed out (5s).'
            : err.message
          : 'CORS request blocked by browser policy.';
      setResult({ success: false, error: msg });
    } finally {
      setLoading(false);
    }
  };

  const loadLiveExample = () => {
    setTargetUrl('https://httpbin.org/get');
    setMethod('GET');
    setUrlError('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">CORS Tester &amp; Preflight Playground</h1>
        <p className="text-gray-400">
          Simulate CORS preflight handshakes and audit response header policies locally, or run a live browser CORS probe.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-cyber-border pb-3">
        <button
          type="button"
          onClick={() => setMode('simulator')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors ${
            mode === 'simulator'
              ? 'bg-cyber-primary text-cyber-black'
              : 'bg-cyber-panel text-gray-400 hover:text-white border border-cyber-border'
          }`}
        >
          <ShieldAlert className="w-4 h-4" /> Preflight &amp; Policy Simulator
        </button>
        <button
          type="button"
          onClick={() => setMode('live')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors ${
            mode === 'live'
              ? 'bg-cyber-primary text-cyber-black'
              : 'bg-cyber-panel text-gray-400 hover:text-white border border-cyber-border'
          }`}
        >
          <Globe className="w-4 h-4" /> Live Browser CORS Probe
        </button>
      </div>

      {mode === 'simulator' && (
        <div className="space-y-6">
          <div className="cyber-panel p-6 space-y-4">
            <div className="flex flex-wrap gap-2 justify-between items-center">
              <span className="text-sm font-semibold text-cyber-primary">Simulated Preflight &amp; Response Headers</span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSimOrigin('https://evil.com');
                    setSimAllowOrigin('https://evil.com');
                    setSimAllowCredentials(true);
                    setSimVary('');
                  }}
                  className="text-xs px-2.5 py-1 rounded bg-cyber-danger/20 text-cyber-danger font-mono"
                >
                  Origin Reflection
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSimOrigin('https://app.example.com');
                    setSimAllowOrigin('*');
                    setSimAllowCredentials(true);
                    setSimVary('');
                  }}
                  className="text-xs px-2.5 py-1 rounded bg-cyber-warning/20 text-cyber-warning font-mono"
                >
                  Wildcard + Creds
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSimOrigin('https://app.example.com');
                    setSimAllowOrigin('https://app.example.com');
                    setSimAllowCredentials(true);
                    setSimAllowMethods('GET, POST');
                    setSimVary('Origin');
                  }}
                  className="text-xs px-2.5 py-1 rounded bg-cyber-primary/20 text-cyber-primary font-mono"
                >
                  Hardened Policy
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="text-xs text-gray-400 mb-1 block font-mono">Simulated Request Origin</label>
                <input
                  type="text"
                  value={simOrigin}
                  onChange={(e) => setSimOrigin(e.target.value)}
                  className="cyber-input"
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block font-mono">Requested Method</label>
                <select value={simMethod} onChange={(e) => setSimMethod(e.target.value)} className="cyber-input">
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                  <option value="PUT">PUT (Triggers Preflight)</option>
                  <option value="DELETE">DELETE (Triggers Preflight)</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block font-mono">Access-Control-Allow-Origin</label>
                <input
                  type="text"
                  value={simAllowOrigin}
                  onChange={(e) => setSimAllowOrigin(e.target.value)}
                  className="cyber-input"
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block font-mono">Access-Control-Allow-Methods</label>
                <input
                  type="text"
                  value={simAllowMethods}
                  onChange={(e) => setSimAllowMethods(e.target.value)}
                  className="cyber-input"
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block font-mono">Access-Control-Allow-Headers</label>
                <input
                  type="text"
                  value={simAllowHeaders}
                  onChange={(e) => setSimAllowHeaders(e.target.value)}
                  className="cyber-input"
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block font-mono">Vary Header</label>
                <input
                  type="text"
                  value={simVary}
                  onChange={(e) => setSimVary(e.target.value)}
                  placeholder="Origin"
                  className="cyber-input"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={simAllowCredentials}
                onChange={(e) => setSimAllowCredentials(e.target.checked)}
                className="accent-[#00ff9d]"
              />
              Access-Control-Allow-Credentials: true
            </label>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="cyber-panel p-6">
              <h3 className="text-base font-semibold text-white mb-3">Simulated OPTIONS Preflight Exchange</h3>
              <pre className="bg-cyber-black p-4 rounded border border-cyber-border text-xs font-mono text-cyber-secondary overflow-x-auto leading-relaxed">
{`OPTIONS /api/resource HTTP/1.1
Origin: ${simOrigin || 'https://evil.com'}
Access-Control-Request-Method: ${simMethod}
Access-Control-Request-Headers: ${simAllowHeaders}

--- SERVER RESPONSE ---
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: ${simAllowOrigin || '(none)'}
Access-Control-Allow-Methods: ${simAllowMethods}
Access-Control-Allow-Headers: ${simAllowHeaders}
Access-Control-Allow-Credentials: ${String(simAllowCredentials)}${simVary ? `\nVary: ${simVary}` : ''}`}
              </pre>
            </div>

            <div className="cyber-panel p-6 space-y-3">
              <h3 className="text-base font-semibold text-white">Policy Findings</h3>
              {simFindings.map((f, idx) => (
                <div key={idx} className={`p-3 rounded border ${getSeverityClass(f.severity)}`}>
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>{f.title}</span>
                  </div>
                  <p className="text-xs font-mono mt-1 opacity-90">{f.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {mode === 'live' && (
        <div className="space-y-6">
          <div className="cyber-panel p-6 space-y-4">
            <div className="flex justify-between items-center">
              <label className="text-sm font-semibold text-cyber-primary">Live Browser Probe</label>
              <button
                type="button"
                onClick={loadLiveExample}
                className="text-xs text-cyber-secondary hover:underline font-mono"
              >
                Load Example
              </button>
            </div>

            <div className="p-3 rounded bg-cyber-info/10 border border-cyber-info/30 text-xs text-gray-300 flex items-start gap-2">
              <Info className="w-4 h-4 text-cyber-info flex-shrink-0 mt-0.5" />
              <span>
                Browsers automatically set the <code className="font-mono text-cyber-secondary">Origin</code> header to the current app origin and only expose response headers permitted by <code className="font-mono text-cyber-secondary">Access-Control-Expose-Headers</code>.
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="text-xs text-gray-400 mb-1 block">Target URL</label>
                <input
                  type="url"
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  placeholder="https://httpbin.org/get"
                  className="cyber-input"
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Method</label>
                <select value={method} onChange={(e) => setMethod(e.target.value)} className="cyber-input">
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                  <option value="DELETE">DELETE</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={triggerPreflight}
                onChange={(e) => setTriggerPreflight(e.target.checked)}
                className="accent-[#00ff9d]"
              />
              Add custom <code className="font-mono text-cyber-primary">X-Security-Probe</code> header to force a preflight OPTIONS check
            </label>

            {urlError && (
              <div className="p-3 rounded border border-cyber-danger bg-cyber-danger/10 text-cyber-danger text-xs font-mono">
                {urlError}
              </div>
            )}

            <button
              type="button"
              onClick={testLiveCORS}
              disabled={loading || !targetUrl.trim()}
              className="cyber-btn w-full"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
              Run Live Browser CORS Probe
            </button>
          </div>

          {result && (
            <div className="cyber-panel p-6">
              <h3 className="text-lg font-semibold text-white mb-4">Probe Result</h3>
              {result.success && result.headers ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-cyber-primary">
                    <CheckCircle className="w-5 h-5" />
                    <span className="font-semibold">
                      Cross-origin response readable by browser (Status: {result.status})
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {Object.entries(result.headers).map(([key, value]) => (
                      <div key={key} className="p-3 rounded bg-cyber-black border border-cyber-border">
                        <div className="text-xs text-gray-500 font-mono mb-1 uppercase">
                          {key.replace(/([A-Z])/g, ' $1').trim()}
                        </div>
                        <div className={`text-sm font-mono break-all ${value ? 'text-cyber-secondary' : 'text-gray-600'}`}>
                          {value || 'Not Exposed / Not Set'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3 text-cyber-danger">
                  <XCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block">Cross-Origin Request Blocked or Failed</span>
                    <span className="text-sm font-mono text-gray-400">{result.error}</span>
                    <p className="text-xs text-gray-500 mt-2">
                      Expected when the target does not return matching Access-Control-Allow-Origin headers.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
