'use client';

import { useState } from 'react';
import {
  CheckCircle,
  XCircle,
  AlertTriangle,
  Copy,
  Shield,
  ShieldAlert,
  Key,
  Search,
} from 'lucide-react';
import { copyToClipboard } from '@/lib/utils';
import {
  analyzeJwtToken,
  findWeakJwtSecret,
  verifyHmacJwtSignature,
  type DecodedJwt,
  type JwtVulnerability,
} from '@/lib/security/jwt';

export default function JWTAnalyzer() {
  const [token, setToken] = useState('');
  const [secretInput, setSecretInput] = useState('');
  const [decoded, setDecoded] = useState<DecodedJwt | null>(null);
  const [vulnerabilities, setVulnerabilities] = useState<JwtVulnerability[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [sigStatus, setSigStatus] = useState<string | null>(null);
  const [weakSecretFound, setWeakSecretFound] = useState<string | null>(null);
  const [copiedSig, setCopiedSig] = useState(false);

  const handleAnalyze = async () => {
    setErrorMsg('');
    setSigStatus(null);
    setWeakSecretFound(null);

    const res = analyzeJwtToken(token);
    if (!res.ok) {
      setDecoded(null);
      setVulnerabilities([]);
      setErrorMsg(res.error);
      return;
    }

    setDecoded(res.decoded);
    const vulns = [...res.vulnerabilities];
    const alg = typeof res.decoded.header.alg === 'string' ? res.decoded.header.alg : '';

    if (alg.toUpperCase().startsWith('HS') && res.decoded.signature) {
      const weak = await findWeakJwtSecret(res.decoded.signingInput, res.decoded.signature, alg);
      if (weak) {
        setWeakSecretFound(weak);
        vulns.unshift({
          severity: 'critical',
          msg: `Weak HMAC secret cracked locally: "${weak}". Token signatures can be forged.`,
        });
      }

      if (secretInput.trim()) {
        const valid = await verifyHmacJwtSignature(
          res.decoded.signingInput,
          res.decoded.signature,
          alg,
          secretInput
        );
        setSigStatus(valid ? 'VALID_SIGNATURE' : 'INVALID_SIGNATURE');
      }
    }

    setVulnerabilities(vulns);
  };

  const loadExample = () => {
    const sample =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    setToken(sample);
    setSecretInput('your-256-bit-secret');
    setErrorMsg('');
  };

  const handleCopySig = async (sig: string) => {
    try {
      await copyToClipboard(sig);
      setCopiedSig(true);
      setTimeout(() => setCopiedSig(false), 1800);
    } catch {
      // Ignore
    }
  };

  const formatTimestamp = (val: unknown) => {
    if (typeof val !== 'number') return null;
    return new Date(val * 1000).toUTCString();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">JWT Analyzer</h1>
        <p className="text-gray-400">
          100% client-side JSON Web Token inspection, claim timing audit, and local HMAC weak-secret verification.
        </p>
      </div>

      <div className="cyber-panel p-6 space-y-4">
        <div className="flex justify-between items-center">
          <label className="text-sm font-semibold text-cyber-primary">JWT Token</label>
          <button
            type="button"
            onClick={loadExample}
            className="text-xs text-cyber-secondary hover:underline font-mono"
          >
            Load Example
          </button>
        </div>
        <textarea
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
          className="cyber-input h-32 resize-none"
        />

        <div>
          <label className="text-xs font-mono text-cyber-secondary mb-1.5 block">
            OPTIONAL HMAC SECRET TO VERIFY SIGNATURE (HS256/HS384/HS512)
          </label>
          <div className="relative">
            <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={secretInput}
              onChange={(e) => setSecretInput(e.target.value)}
              placeholder="Enter secret to verify HMAC signature locally..."
              className="cyber-input pl-9"
            />
          </div>
        </div>

        <button type="button" onClick={handleAnalyze} className="cyber-btn w-full">
          <Search className="w-4 h-4" /> Analyze Token
        </button>

        {errorMsg && (
          <div className="p-3 rounded border border-cyber-danger bg-cyber-danger/10 text-cyber-danger text-xs font-mono flex items-center gap-2">
            <XCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {decoded && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="cyber-panel p-6">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-cyber-primary" /> Decoded Token
            </h3>
            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-mono text-cyber-secondary mb-2">HEADER</h4>
                <pre className="bg-cyber-black p-3 rounded border border-cyber-border text-xs font-mono text-cyber-primary overflow-x-auto">
                  {JSON.stringify(decoded.header, null, 2)}
                </pre>
              </div>
              <div>
                <h4 className="text-xs font-mono text-cyber-secondary mb-2">PAYLOAD</h4>
                <pre className="bg-cyber-black p-3 rounded border border-cyber-border text-xs font-mono text-cyber-primary overflow-x-auto">
                  {JSON.stringify(decoded.payload, null, 2)}
                </pre>
                {(decoded.payload.iat !== undefined ||
                  decoded.payload.exp !== undefined ||
                  decoded.payload.nbf !== undefined) && (
                  <div className="mt-2 p-2.5 rounded bg-cyber-black border border-cyber-border text-xs font-mono text-gray-400 space-y-1">
                    {decoded.payload.iat !== undefined && (
                      <div>iat: {formatTimestamp(decoded.payload.iat) ?? String(decoded.payload.iat)}</div>
                    )}
                    {decoded.payload.nbf !== undefined && (
                      <div>nbf: {formatTimestamp(decoded.payload.nbf) ?? String(decoded.payload.nbf)}</div>
                    )}
                    {decoded.payload.exp !== undefined && (
                      <div>exp: {formatTimestamp(decoded.payload.exp) ?? String(decoded.payload.exp)}</div>
                    )}
                  </div>
                )}
              </div>
              <div>
                <h4 className="text-xs font-mono text-cyber-secondary mb-2">SIGNATURE</h4>
                <div className="flex items-center gap-2">
                  <code className="bg-cyber-black p-2 rounded border border-cyber-border text-xs font-mono text-gray-400 flex-1 truncate">
                    {decoded.signature || '(empty)'}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopySig(decoded.signature)}
                    className="p-2 hover:bg-cyber-border rounded transition-colors"
                    title="Copy signature"
                  >
                    {copiedSig ? (
                      <CheckCircle className="w-4 h-4 text-cyber-primary" />
                    ) : (
                      <Copy className="w-4 h-4 text-gray-400" />
                    )}
                  </button>
                </div>
                {sigStatus && (
                  <div
                    className={`mt-2 text-xs font-mono px-2.5 py-1.5 rounded border ${
                      sigStatus === 'VALID_SIGNATURE'
                        ? 'border-cyber-primary text-cyber-primary bg-cyber-primary/10'
                        : 'border-cyber-danger text-cyber-danger bg-cyber-danger/10'
                    }`}
                  >
                    {sigStatus === 'VALID_SIGNATURE'
                      ? 'Signature verified against provided HMAC secret.'
                      : 'Signature does NOT match the provided HMAC secret.'}
                  </div>
                )}
                {weakSecretFound && (
                  <div className="mt-2 text-xs font-mono px-2.5 py-1.5 rounded border border-cyber-danger text-cyber-danger bg-cyber-danger/10">
                    Weak dictionary secret matched: {weakSecretFound}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="cyber-panel p-6">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-cyber-danger" /> Vulnerability Assessment
            </h3>
            {vulnerabilities.length === 0 ? (
              <div className="flex items-center gap-3 text-cyber-primary bg-cyber-primary/10 p-4 rounded border border-cyber-primary/30">
                <CheckCircle className="w-5 h-5 flex-shrink-0" />
                <span className="text-sm">
                  No obvious vulnerabilities detected. Token claims and header appear well-configured.
                </span>
              </div>
            ) : (
              <div className="space-y-3">
                {vulnerabilities.map((vuln, idx) => {
                  const colorClass =
                    vuln.severity === 'critical'
                      ? 'severity-critical'
                      : vuln.severity === 'high'
                      ? 'severity-high'
                      : vuln.severity === 'medium'
                      ? 'severity-medium'
                      : 'severity-low';
                  return (
                    <div key={idx} className={`p-3 rounded border flex items-start gap-3 ${colorClass}`}>
                      {vuln.severity === 'critical' || vuln.severity === 'high' ? (
                        <XCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                      ) : (
                        <AlertTriangle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                      )}
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider font-bold block mb-0.5">
                          {vuln.severity}
                        </span>
                        <span className="text-sm font-mono">{vuln.msg}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
