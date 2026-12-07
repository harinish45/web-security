export type VulnSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface ScanFinding {
  id: string;
  type: string;
  severity: VulnSeverity;
  match: string;
  rule: string;
  remediation: string;
}

interface VulnRule {
  id: string;
  name: string;
  severity: VulnSeverity;
  remediation: string;
  patterns: { label: string; regex: RegExp }[];
}

const VULN_RULES: VulnRule[] = [
  {
    id: 'sqli',
    name: 'SQL Injection',
    severity: 'critical',
    remediation: 'Use parameterized queries / prepared statements and strict input type validation.',
    patterns: [
      { label: 'Boolean tautology bypass', regex: /(?:'|")?\s*(?:or|and)\s+(?:'[^']*'|\d+)\s*=\s*(?:'[^']*'|\d+)/i },
      { label: 'UNION SELECT extraction', regex: /\bunion\s+(?:all\s+)?select\b/i },
      { label: 'Destructive DDL statement', regex: /\b(?:drop|truncate|alter)\s+(?:table|database)\b/i },
      { label: 'Time-based blind SQLi', regex: /\b(?:sleep|pg_sleep|waitfor\s+delay|benchmark)\s*\(/i },
      { label: 'SQL comment termination', regex: /['"]\s*(?:--|#|\/\*)/ },
    ],
  },
  {
    id: 'xss',
    name: 'Cross-Site Scripting (XSS)',
    severity: 'high',
    remediation: 'Apply context-aware output encoding, sanitize HTML with DOMPurify, and enforce a strict CSP.',
    patterns: [
      { label: 'Script tag injection', regex: /<\s*script\b[^>]*>/i },
      { label: 'Inline event handler', regex: /\bon(?:error|load|click|mouseover|focus|submit|input)\s*=/i },
      { label: 'JavaScript URI scheme', regex: /javascript\s*:/i },
      { label: 'SVG/Object active element', regex: /<\s*(?:svg|iframe|object|embed)\b[^>]*>/i },
    ],
  },
  {
    id: 'traversal',
    name: 'Path Traversal',
    severity: 'high',
    remediation: 'Normalize paths with path.resolve(), enforce base-directory jail checks, and reject ".." segments.',
    patterns: [
      { label: 'Directory traversal sequence', regex: /(?:\.\.[\/\\]){1,}/ },
      { label: 'URL-encoded traversal', regex: /(?:%2e%2e|%252e%252e)(?:%2f|%5c|\/|\\)/i },
      { label: 'Sensitive OS file probe', regex: /\/etc\/(?:passwd|shadow)|windows\\win\.ini/i },
    ],
  },
  {
    id: 'cmdi',
    name: 'Command Injection',
    severity: 'critical',
    remediation: 'Avoid shell execution; use spawn/execFile with an argument array and strict allow-lists.',
    patterns: [
      { label: 'Shell subcommand substitution', regex: /\$\([^)]+\)|`[^`]+`/ },
      { label: 'Chained OS command', regex: /(?:;|&&|\|\|?)\s*(?:cat|ls|id|whoami|uname|wget|curl|nc|bash|sh|powershell|cmd)\b/i },
    ],
  },
  {
    id: 'ssrf',
    name: 'Server-Side Request Forgery (SSRF)',
    severity: 'high',
    remediation: 'Allow-list permitted external domains, block RFC1918/loopback/metadata IPs, and disable redirects.',
    patterns: [
      { label: 'Cloud metadata endpoint', regex: /169\.254\.169\.254|metadata\.google\.internal/i },
      { label: 'Loopback / private target URI', regex: /https?:\/\/(?:127\.0\.0\.1|localhost|0\.0\.0\.0|\[::1\])/i },
      { label: 'Dangerous URI scheme', regex: /\b(?:file|gopher|dict):\/\//i },
    ],
  },
  {
    id: 'ssti',
    name: 'Server-Side Template Injection (SSTI)',
    severity: 'high',
    remediation: 'Never pass raw user input into template compilation; use logic-less templates or strict sandboxing.',
    patterns: [
      { label: 'Template expression probe', regex: /\{\{.*(?:constructor|__class__|__mro__|7\*7).*\}\}/i },
    ],
  },
];

export function scanForVulnerabilities(input: string): ScanFinding[] {
  if (!input.trim()) return [];
  const findings: ScanFinding[] = [];

  for (const rule of VULN_RULES) {
    for (const p of rule.patterns) {
      const matched = input.match(p.regex);
      if (matched) {
        findings.push({
          id: `${rule.id}-${p.label}`,
          type: rule.name,
          severity: rule.severity,
          match: matched[0],
          rule: p.label,
          remediation: rule.remediation,
        });
      }
    }
  }

  return findings;
}

export function buildScanMarkdownReport(input: string, findings: ScanFinding[]): string {
  const lines: string[] = [
    '# Vulnerability Pattern Scan Report',
    '',
    `- **Generated:** ${new Date().toISOString()}`,
    `- **Findings Count:** ${findings.length}`,
    '',
    '## Scanned Input',
    '```text',
    input,
    '```',
    '',
    '## Findings',
  ];

  if (findings.length === 0) {
    lines.push('No known vulnerability signatures detected.');
  } else {
    for (const f of findings) {
      lines.push(`### [${f.severity.toUpperCase()}] ${f.type} — ${f.rule}`);
      lines.push(`- **Matched Snippet:** \`${f.match}\``);
      lines.push(`- **Remediation:** ${f.remediation}`);
      lines.push('');
    }
  }

  return lines.join('\n');
}
