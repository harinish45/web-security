export interface HeaderCheckResult {
  name: string;
  desc: string;
  present: boolean;
  valid: boolean;
  value: string;
  fix: string;
  weight: number;
  warnings: string[];
}

export interface CspDirective {
  name: string;
  values: string[];
  warnings: string[];
}

export interface HeaderAuditSummary {
  results: HeaderCheckResult[];
  score: number;
  maxScore: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  cspDirectives: CspDirective[];
  parsedCount: number;
}

interface HeaderRule {
  name: string;
  desc: string;
  weight: number;
  fix: string;
  check: (val: string) => { valid: boolean; warnings: string[] };
}

const SECURITY_HEADER_RULES: HeaderRule[] = [
  {
    name: 'Strict-Transport-Security',
    desc: 'Enforces HTTPS connections and protects against SSL-stripping.',
    weight: 20,
    fix: 'Strict-Transport-Security: max-age=31536000; includeSubDomains; preload',
    check: (val) => {
      const warnings: string[] = [];
      const match = val.match(/max-age=(\d+)/i);
      const maxAge = match ? parseInt(match[1], 10) : 0;
      if (maxAge < 31536000) {
        warnings.push('max-age should be at least 31536000 (1 year).');
      }
      if (!/includesubdomains/i.test(val)) {
        warnings.push('Consider adding includeSubDomains.');
      }
      return { valid: maxAge >= 31536000, warnings };
    },
  },
  {
    name: 'Content-Security-Policy',
    desc: 'Mitigates XSS, clickjacking, and unauthorized script/data injection.',
    weight: 25,
    fix: "Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'",
    check: (val) => {
      const warnings: string[] = [];
      if (val.includes("'unsafe-inline'")) {
        warnings.push("Contains 'unsafe-inline', which weakens XSS protection.");
      }
      if (val.includes("'unsafe-eval'")) {
        warnings.push("Contains 'unsafe-eval', allowing dynamic code execution.");
      }
      if (/(^|\s)\*(\s|;|$)/.test(val)) {
        warnings.push('Wildcard (*) source allows arbitrary external origins.');
      }
      if (/\bhttp:\/\//i.test(val)) {
        warnings.push('Allows insecure http:// origins in CSP.');
      }
      const hasCoreDirective =
        /default-src/i.test(val) || /script-src/i.test(val) || /frame-ancestors/i.test(val);
      if (!hasCoreDirective) {
        warnings.push("Missing core directive such as default-src 'self' or frame-ancestors.");
      }
      const valid = hasCoreDirective && !val.includes("'unsafe-inline'") && !val.includes("'unsafe-eval'");
      return { valid, warnings };
    },
  },
  {
    name: 'X-Frame-Options',
    desc: 'Prevents clickjacking by controlling iframe embedding.',
    weight: 15,
    fix: 'X-Frame-Options: DENY',
    check: (val) => {
      const normalized = val.trim().toUpperCase();
      const valid = normalized === 'DENY' || normalized === 'SAMEORIGIN';
      return {
        valid,
        warnings: valid ? [] : ['Set to DENY or SAMEORIGIN.'],
      };
    },
  },
  {
    name: 'X-Content-Type-Options',
    desc: 'Prevents MIME-type sniffing attacks.',
    weight: 15,
    fix: 'X-Content-Type-Options: nosniff',
    check: (val) => {
      const valid = val.trim().toLowerCase() === 'nosniff';
      return {
        valid,
        warnings: valid ? [] : ['Value must be nosniff.'],
      };
    },
  },
  {
    name: 'Referrer-Policy',
    desc: 'Controls how much referrer information is sent across origins.',
    weight: 10,
    fix: 'Referrer-Policy: strict-origin-when-cross-origin',
    check: (val) => {
      const safe = [
        'no-referrer',
        'same-origin',
        'strict-origin',
        'strict-origin-when-cross-origin',
      ];
      const normalized = val.trim().toLowerCase();
      const valid = safe.includes(normalized);
      return {
        valid,
        warnings: valid ? [] : [`Use one of: ${safe.join(', ')}.`],
      };
    },
  },
  {
    name: 'Permissions-Policy',
    desc: 'Restricts browser capabilities like camera, microphone, and geolocation.',
    weight: 10,
    fix: 'Permissions-Policy: geolocation=(), camera=(), microphone=()',
    check: (val) => {
      const lower = val.toLowerCase();
      const valid =
        lower.includes('geolocation=()') ||
        lower.includes('camera=()') ||
        lower.includes('microphone=()') ||
        /\w+=\(/.test(lower);
      return {
        valid,
        warnings: valid ? [] : ['Specify feature restrictions such as geolocation=(), camera=().'],
      };
    },
  },
  {
    name: 'Cross-Origin-Opener-Policy',
    desc: 'Isolates browsing context to mitigate Spectre/cross-window leaks.',
    weight: 5,
    fix: 'Cross-Origin-Opener-Policy: same-origin',
    check: (val) => {
      const valid = ['same-origin', 'same-origin-allow-popups'].includes(val.trim().toLowerCase());
      return {
        valid,
        warnings: valid ? [] : ['Recommended: same-origin.'],
      };
    },
  },
];

export function parseCspDirectives(cspValue: string): CspDirective[] {
  if (!cspValue.trim()) return [];
  return cspValue
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const tokens = part.split(/\s+/);
      const name = tokens[0].toLowerCase();
      const values = tokens.slice(1);
      const warnings: string[] = [];
      if (values.includes("'unsafe-inline'")) {
        warnings.push("'unsafe-inline' permits inline script/style injection.");
      }
      if (values.includes("'unsafe-eval'")) {
        warnings.push("'unsafe-eval' permits eval()-style code execution.");
      }
      if (values.includes('*')) {
        warnings.push('Wildcard (*) allows loading resources from any host.');
      }
      if (values.some((v) => v.startsWith('http://'))) {
        warnings.push('Insecure http:// source detected.');
      }
      return { name, values, warnings };
    });
}

export function computeGrade(score: number): HeaderAuditSummary['grade'] {
  if (score >= 95) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  if (score >= 35) return 'D';
  return 'F';
}

export function analyzeHeaders(rawInput: string): HeaderAuditSummary {
  const lines = rawInput.split(/\r?\n/).filter((l) => l.includes(':'));
  const headers: Record<string, string> = {};

  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const val = line.slice(colonIdx + 1).trim();
    if (key && val) {
      headers[key] = headers[key] ? `${headers[key]}; ${val}` : val;
    }
  }

  let score = 0;
  const maxScore = SECURITY_HEADER_RULES.reduce((acc, r) => acc + r.weight, 0);

  const results: HeaderCheckResult[] = SECURITY_HEADER_RULES.map((rule) => {
    const val = headers[rule.name.toLowerCase()];
    const present = Boolean(val);
    if (!present) {
      return {
        name: rule.name,
        desc: rule.desc,
        present: false,
        valid: false,
        value: 'Missing',
        fix: rule.fix,
        weight: rule.weight,
        warnings: [],
      };
    }

    const evaluation = rule.check(val);
    if (evaluation.valid) {
      score += rule.weight;
    } else {
      score += Math.floor(rule.weight * 0.4);
    }

    return {
      name: rule.name,
      desc: rule.desc,
      present: true,
      valid: evaluation.valid,
      value: val,
      fix: rule.fix,
      weight: rule.weight,
      warnings: evaluation.warnings,
    };
  });

  const cspRaw = headers['content-security-policy'] || '';
  const cspDirectives = parseCspDirectives(cspRaw);

  return {
    results,
    score,
    maxScore,
    grade: computeGrade(score),
    cspDirectives,
    parsedCount: Object.keys(headers).length,
  };
}

export interface CspBuilderConfig {
  defaultSrc: string;
  scriptSrc: string;
  styleSrc: string;
  imgSrc: string;
  connectSrc: string;
  frameAncestors: string;
  objectSrcNone: boolean;
  upgradeInsecureRequests: boolean;
}

export function buildCspPolicy(config: CspBuilderConfig): string {
  const directives: string[] = [];
  if (config.defaultSrc.trim()) directives.push(`default-src ${config.defaultSrc.trim()}`);
  if (config.scriptSrc.trim()) directives.push(`script-src ${config.scriptSrc.trim()}`);
  if (config.styleSrc.trim()) directives.push(`style-src ${config.styleSrc.trim()}`);
  if (config.imgSrc.trim()) directives.push(`img-src ${config.imgSrc.trim()}`);
  if (config.connectSrc.trim()) directives.push(`connect-src ${config.connectSrc.trim()}`);
  if (config.frameAncestors.trim()) directives.push(`frame-ancestors ${config.frameAncestors.trim()}`);
  if (config.objectSrcNone) directives.push("object-src 'none'");
  if (config.upgradeInsecureRequests) directives.push('upgrade-insecure-requests');
  return directives.join('; ');
}
