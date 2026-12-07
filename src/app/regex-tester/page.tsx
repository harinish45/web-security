'use client';

import { useMemo, useState } from 'react';
import { FileCheck, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';

interface SecurityRegexRule {
  name: string;
  pattern: string;
  flags: string;
  description: string;
}

interface RegexResult {
  name: string;
  description: string;
  match: boolean;
  pattern: string;
  matches?: string[];
  error?: string;
}

const SECURITY_REGEXES: SecurityRegexRule[] = [
  {
    name: 'Email Validation',
    pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$',
    flags: '',
    description: 'Standard email format',
  },
  {
    name: 'Strong Password',
    pattern: '^(?=.*[A-Z])(?=.*[a-z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]{8,}$',
    flags: '',
    description: 'Min 8 chars, 1 upper, 1 lower, 1 number, 1 special',
  },
  {
    name: 'IPv4 Address',
    pattern: '^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$',
    flags: '',
    description: 'Valid IPv4 format',
  },
  {
    name: 'URL Validation',
    pattern: '^https?:\\/\\/(?:www\\.)?[-a-zA-Z0-9@:%._\\+~#=]{1,256}\\.[a-zA-Z0-9()]{1,6}\\b(?:[-a-zA-Z0-9()@:%_\\+.~#?&\\/=]*)$',
    flags: '',
    description: 'HTTP/HTTPS URL format',
  },
  {
    name: 'SQL Injection Pattern',
    pattern: '\\b(?:select|insert|update|delete|drop|union|exec|execute)\\b',
    flags: 'i',
    description: 'Detects common SQL keywords (case-insensitive)',
  },
  {
    name: 'XSS Pattern',
    pattern: '<script|javascript:|on\\w+\\s*=',
    flags: 'i',
    description: 'Detects common XSS vectors (case-insensitive)',
  },
];

export default function RegexTester() {
  const [testString, setTestString] = useState('');
  const [customRegex, setCustomRegex] = useState('');
  const [customFlags, setCustomFlags] = useState('gi');

  const results: RegexResult[] = useMemo(() => {
    if (!testString && !customRegex.trim()) return [];
    const findings: RegexResult[] = [];

    for (const rule of SECURITY_REGEXES) {
      try {
        const regex = new RegExp(rule.pattern, rule.flags);
        const isMatch = regex.test(testString);
        const matchList = isMatch ? testString.match(new RegExp(rule.pattern, `${rule.flags}g`)) : null;
        findings.push({
          name: rule.name,
          description: rule.description,
          match: isMatch,
          pattern: `/${rule.pattern}/${rule.flags}`,
          matches: matchList ? Array.from(matchList).slice(0, 5) : undefined,
        });
      } catch {
        // Guarded fallback
      }
    }

    if (customRegex.trim()) {
      try {
        const safeFlags = customFlags.replace(/[^gimsuy]/g, '');
        const pattern = new RegExp(customRegex, safeFlags);
        const isMatch = pattern.test(testString);
        const matchList = testString.match(pattern);
        findings.push({
          name: 'Custom Regex',
          description: 'User-defined pattern',
          match: isMatch,
          pattern: `/${customRegex}/${safeFlags}`,
          matches: matchList ? Array.from(matchList).slice(0, 10) : undefined,
        });
      } catch (err) {
        findings.push({
          name: 'Custom Regex',
          description: 'Invalid regular expression',
          match: false,
          pattern: customRegex,
          error: err instanceof Error ? err.message : 'Invalid regular expression',
        });
      }
    }

    return findings;
  }, [testString, customRegex, customFlags]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">Regex Tester</h1>
        <p className="text-gray-400">
          Test strings instantaneously against security signatures or custom ECMAScript regular expressions.
        </p>
      </div>

      <div className="cyber-panel p-6 space-y-4">
        <div>
          <label className="text-xs font-mono text-cyber-secondary mb-2 block">TEST STRING</label>
          <textarea
            value={testString}
            onChange={(e) => setTestString(e.target.value)}
            placeholder="Enter string to test in real time (e.g. SELECT * FROM users or <script>alert(1)</script>)..."
            className="cyber-input h-24 resize-none"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-3">
            <label className="text-xs font-mono text-cyber-secondary mb-2 block">CUSTOM REGEX (Optional)</label>
            <input
              type="text"
              value={customRegex}
              onChange={(e) => setCustomRegex(e.target.value)}
              placeholder="^[a-zA-Z0-9]+$"
              className="cyber-input"
            />
          </div>
          <div>
            <label className="text-xs font-mono text-cyber-secondary mb-2 block">FLAGS</label>
            <input
              type="text"
              value={customFlags}
              onChange={(e) => setCustomFlags(e.target.value)}
              placeholder="gi"
              className="cyber-input"
            />
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500 font-mono">
          <FileCheck className="w-3.5 h-3.5 text-cyber-primary" />
          <span>Evaluates automatically on keyup.</span>
        </div>
      </div>

      {results.length > 0 && (
        <div className="cyber-panel p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Results</h3>
          <div className="space-y-3">
            {results.map((result, idx) => (
              <div key={idx} className="p-4 rounded border border-cyber-border bg-cyber-black">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {result.match ? (
                      <CheckCircle className="w-4 h-4 text-cyber-primary" />
                    ) : (
                      <XCircle className="w-4 h-4 text-gray-500" />
                    )}
                    <span className="text-sm font-semibold text-white">{result.name}</span>
                  </div>
                  <span
                    className={`text-xs px-2 py-1 rounded font-mono ${
                      result.match ? 'bg-cyber-primary/20 text-cyber-primary' : 'bg-gray-800 text-gray-400'
                    }`}
                  >
                    {result.match ? 'MATCH' : 'NO MATCH'}
                  </span>
                </div>
                <p className="text-xs text-gray-400 mb-2">{result.description}</p>
                <code className="text-xs font-mono text-cyber-secondary block bg-cyber-panel p-2 rounded break-all">
                  {result.pattern}
                </code>
                {result.error && (
                  <div className="mt-2 flex items-center gap-2 text-cyber-danger text-xs">
                    <AlertTriangle className="w-4 h-4" />
                    <span>{result.error}</span>
                  </div>
                )}
                {result.matches && result.matches.length > 0 && (
                  <div className="mt-2 text-xs">
                    <span className="text-gray-400">Matches: </span>
                    <span className="text-cyber-primary font-mono">{result.matches.join(', ')}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
