'use client';

import { useState } from 'react';
import { Search, AlertTriangle, CheckCircle, Shield, Download } from 'lucide-react';
import {
  buildScanMarkdownReport,
  scanForVulnerabilities,
  type ScanFinding,
} from '@/lib/security/scanner';

export default function VulnScanner() {
  const [input, setInput] = useState('');
  const [results, setResults] = useState<ScanFinding[]>([]);
  const [scanned, setScanned] = useState(false);

  const handleScan = () => {
    if (!input.trim()) return;
    setResults(scanForVulnerabilities(input));
    setScanned(true);
  };

  const loadExample = (type: 'sqli' | 'xss' | 'traversal' | 'cmdi') => {
    let sample = '';
    if (type === 'sqli') sample = "admin' OR '1'='1' --";
    if (type === 'xss') sample = '<img src=x onerror=alert(document.cookie)>';
    if (type === 'traversal') sample = '../../../etc/passwd';
    if (type === 'cmdi') sample = 'host=example.com; cat /etc/passwd';
    setInput(sample);
    setResults(scanForVulnerabilities(sample));
    setScanned(true);
  };

  const exportMarkdown = () => {
    const md = buildScanMarkdownReport(input, results);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'vulnerability-scan-report.md';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">Vulnerability Pattern Scanner</h1>
        <p className="text-gray-400">
          Detect SQLi, XSS, Path Traversal, Command Injection, SSRF, and SSTI signatures with remediation guidance.
        </p>
      </div>

      <div className="cyber-panel p-6">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="text-xs text-gray-500 py-1">Load example:</span>
          <button
            type="button"
            onClick={() => loadExample('sqli')}
            className="text-xs px-3 py-1 rounded bg-cyber-danger/20 text-cyber-danger hover:bg-cyber-danger/30 transition-colors"
          >
            SQLi
          </button>
          <button
            type="button"
            onClick={() => loadExample('xss')}
            className="text-xs px-3 py-1 rounded bg-cyber-warning/20 text-cyber-warning hover:bg-cyber-warning/30 transition-colors"
          >
            XSS
          </button>
          <button
            type="button"
            onClick={() => loadExample('traversal')}
            className="text-xs px-3 py-1 rounded bg-cyber-info/20 text-cyber-info hover:bg-cyber-info/30 transition-colors"
          >
            Path Traversal
          </button>
          <button
            type="button"
            onClick={() => loadExample('cmdi')}
            className="text-xs px-3 py-1 rounded bg-orange-500/20 text-orange-400 hover:bg-orange-500/30 transition-colors"
          >
            Command Injection
          </button>
        </div>

        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Enter payload, query parameter, or request snippet to scan..."
          className="cyber-input h-32 resize-none mb-4"
        />
        <button type="button" onClick={handleScan} disabled={!input.trim()} className="cyber-btn w-full">
          <Search className="w-4 h-4" /> Scan Input
        </button>
      </div>

      {scanned && (
        <div className="cyber-panel p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-cyber-primary" /> Scan Results ({results.length})
            </h3>
            <button
              type="button"
              onClick={exportMarkdown}
              className="cyber-btn-secondary py-1.5 px-3 text-xs"
            >
              <Download className="w-3.5 h-3.5" /> Export Markdown Report
            </button>
          </div>

          {results.length === 0 ? (
            <div className="flex items-center gap-3 text-cyber-primary bg-cyber-primary/10 p-4 rounded border border-cyber-primary/30">
              <CheckCircle className="w-5 h-5 flex-shrink-0" />
              <span className="text-sm">No known vulnerability patterns detected in the input.</span>
            </div>
          ) : (
            <div className="space-y-3">
              {results.map((result) => {
                const colorClass =
                  result.severity === 'critical'
                    ? 'severity-critical'
                    : result.severity === 'high'
                    ? 'severity-high'
                    : 'severity-medium';
                return (
                  <div key={result.id} className={`p-4 rounded border flex items-start gap-3 ${colorClass}`}>
                    <AlertTriangle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-semibold text-sm">{result.type}</h4>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded border border-current">
                          {result.severity}
                        </span>
                        <span className="text-xs opacity-80">— {result.rule}</span>
                      </div>
                      <p className="text-xs font-mono mt-1.5 break-all">
                        Matched: <span className="font-bold">{result.match}</span>
                      </p>
                      <p className="text-xs text-gray-300 mt-1.5">
                        Remediation: {result.remediation}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
