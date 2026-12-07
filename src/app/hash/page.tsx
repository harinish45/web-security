'use client';

import { useEffect, useState } from 'react';
import { Hash, Copy, CheckCircle, Shield } from 'lucide-react';
import CryptoJS from 'crypto-js';
import { copyToClipboard } from '@/lib/utils';

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toSriBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export default function HashGenerator() {
  const [input, setInput] = useState('');
  const [hashes, setHashes] = useState<Record<string, { hex: string; sri?: string }>>({});
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const compute = async () => {
      if (!input) {
        setHashes({});
        return;
      }

      const data = new TextEncoder().encode(input);
      const [sha256Buf, sha384Buf, sha512Buf] = await Promise.all([
        crypto.subtle.digest('SHA-256', data),
        crypto.subtle.digest('SHA-384', data),
        crypto.subtle.digest('SHA-512', data),
      ]);

      if (cancelled) return;

      const md5 = CryptoJS.MD5(input).toString();
      const sha1 = CryptoJS.SHA1(input).toString();

      setHashes({
        MD5: { hex: md5 },
        'SHA-1': { hex: sha1 },
        'SHA-256': { hex: toHex(sha256Buf), sri: `sha256-${toSriBase64(sha256Buf)}` },
        'SHA-384': { hex: toHex(sha384Buf), sri: `sha384-${toSriBase64(sha384Buf)}` },
        'SHA-512': { hex: toHex(sha512Buf), sri: `sha512-${toSriBase64(sha512Buf)}` },
      });
    };

    compute();
    return () => {
      cancelled = true;
    };
  }, [input]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await copyToClipboard(value);
      setCopied(key);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">Hash Generator</h1>
        <p className="text-gray-400">
          Real-time cryptographic digests via Web Crypto API (SHA-256/384/512 + SRI) and CryptoJS (MD5/SHA-1).
        </p>
      </div>

      <div className="cyber-panel p-6">
        <div className="space-y-3">
          <label className="text-xs font-mono text-cyber-secondary block">INPUT STRING</label>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type or paste text to compute digests instantaneously..."
            className="cyber-input h-28 resize-none"
          />
          <div className="flex items-center gap-2 text-xs text-gray-500 font-mono">
            <Hash className="w-3.5 h-3.5 text-cyber-primary" />
            <span>Computed locally in real time as you type.</span>
          </div>
        </div>
      </div>

      {Object.keys(hashes).length > 0 && (
        <div className="space-y-4">
          {Object.entries(hashes).map(([algo, entry]) => (
            <div key={algo} className="cyber-panel p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-cyber-primary" />
                  <span className="text-sm font-semibold text-white font-mono">{algo}</span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded ${
                      algo === 'MD5' || algo === 'SHA-1'
                        ? 'bg-cyber-warning/20 text-cyber-warning'
                        : 'bg-cyber-primary/20 text-cyber-primary'
                    }`}
                  >
                    {algo === 'MD5' || algo === 'SHA-1' ? 'Legacy' : 'Secure'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(algo, entry.hex)}
                  className="p-2 hover:bg-cyber-border rounded transition-colors"
                  title="Copy hex digest"
                >
                  {copied === algo ? (
                    <CheckCircle className="w-4 h-4 text-cyber-primary" />
                  ) : (
                    <Copy className="w-4 h-4 text-gray-400" />
                  )}
                </button>
              </div>
              <code className="text-xs font-mono text-cyber-secondary block bg-cyber-black p-3 rounded border border-cyber-border break-all">
                {entry.hex}
              </code>
              {entry.sri && (
                <div className="flex items-center justify-between gap-2 bg-cyber-black/70 px-3 py-2 rounded border border-cyber-border/60">
                  <code className="text-[11px] font-mono text-gray-400 break-all">
                    SRI: {entry.sri}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(`${algo}-sri`, entry.sri || '')}
                    className="text-xs font-mono text-cyber-primary hover:underline flex-shrink-0"
                  >
                    {copied === `${algo}-sri` ? 'Copied' : 'Copy SRI'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="cyber-panel p-4 border-cyber-info/30 bg-cyber-info/5">
        <div className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-cyber-info flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-semibold text-cyber-info mb-1">Security Note</h4>
            <p className="text-xs text-gray-400">
              MD5 and SHA-1 are cryptographically broken and unsuitable for collision-resistant verification. Use SHA-256, SHA-384, or SHA-512 for integrity checks and SRI digests.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
