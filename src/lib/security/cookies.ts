export type CookieSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface CookieIssue {
  severity: CookieSeverity;
  msg: string;
}

export interface CookieFlags {
  secure: boolean;
  httponly: boolean;
  samesite: 'strict' | 'lax' | 'none' | 'missing';
  domain?: string;
  path?: string;
  maxAge?: string;
  expires?: string;
  partitioned: boolean;
}

export interface CookieAnalysis {
  name: string;
  value: string;
  flags: CookieFlags;
  issues: CookieIssue[];
  grade: 'SECURE' | 'WARN' | 'VULNERABLE';
}

const KNOWN_COOKIE_ATTRIBUTES = new Set([
  'secure',
  'httponly',
  'partitioned',
  'samesite',
  'domain',
  'path',
  'max-age',
  'expires',
  'priority',
]);

function parseSingleSetCookieLine(line: string): CookieAnalysis | null {
  const cleaned = line.replace(/^set-cookie:\s*/i, '').trim();
  if (!cleaned) return null;

  const segments = cleaned.split(';').map((s) => s.trim()).filter(Boolean);
  if (segments.length === 0) return null;

  const first = segments[0];
  const eqIdx = first.indexOf('=');
  const name = eqIdx >= 0 ? first.slice(0, eqIdx).trim() : first;
  const value = eqIdx >= 0 ? first.slice(eqIdx + 1).trim() : '';

  const flags: CookieFlags = {
    secure: false,
    httponly: false,
    samesite: 'missing',
    partitioned: false,
  };

  for (let i = 1; i < segments.length; i++) {
    const attr = segments[i];
    const attrEq = attr.indexOf('=');
    const attrName = (attrEq >= 0 ? attr.slice(0, attrEq) : attr).trim().toLowerCase();
    const attrVal = attrEq >= 0 ? attr.slice(attrEq + 1).trim() : '';

    if (attrName === 'secure') flags.secure = true;
    else if (attrName === 'httponly') flags.httponly = true;
    else if (attrName === 'partitioned') flags.partitioned = true;
    else if (attrName === 'samesite') {
      const lowerVal = attrVal.toLowerCase();
      if (lowerVal === 'strict' || lowerVal === 'lax' || lowerVal === 'none') {
        flags.samesite = lowerVal;
      }
    } else if (attrName === 'domain') flags.domain = attrVal;
    else if (attrName === 'path') flags.path = attrVal;
    else if (attrName === 'max-age') flags.maxAge = attrVal;
    else if (attrName === 'expires') flags.expires = attrVal;
  }

  const issues: CookieIssue[] = [];

  if (!flags.secure) {
    issues.push({
      severity: 'high',
      msg: 'Missing Secure flag. Cookie can be intercepted over unencrypted HTTP.',
    });
  }
  if (!flags.httponly) {
    issues.push({
      severity: 'high',
      msg: 'Missing HttpOnly flag. Cookie is readable via document.cookie in XSS attacks.',
    });
  }

  if (flags.samesite === 'missing') {
    issues.push({
      severity: 'medium',
      msg: 'SameSite attribute is omitted. Browsers default to Lax, but explicit Strict or Lax is recommended.',
    });
  } else if (flags.samesite === 'none' && !flags.secure) {
    issues.push({
      severity: 'critical',
      msg: 'SameSite=None requires the Secure flag; modern browsers will reject this cookie.',
    });
  } else if (flags.samesite === 'none') {
    issues.push({
      severity: 'medium',
      msg: 'SameSite=None permits cross-site transmission (CSRF surface if anti-CSRF tokens are missing).',
    });
  } else if (flags.samesite === 'lax') {
    issues.push({
      severity: 'low',
      msg: 'SameSite=Lax protects most requests, though Strict is stronger for sensitive session tokens.',
    });
  }

  if (name.startsWith('__Host-')) {
    if (!flags.secure || flags.domain || flags.path !== '/') {
      issues.push({
        severity: 'critical',
        msg: '__Host- prefix requires Secure, Path=/, and no Domain attribute.',
      });
    }
  } else if (name.startsWith('__Secure-') && !flags.secure) {
    issues.push({
      severity: 'critical',
      msg: '__Secure- prefix requires the Secure attribute.',
    });
  }

  if (flags.domain && flags.domain.startsWith('.')) {
    issues.push({
      severity: 'low',
      msg: `Leading dot on Domain (${flags.domain}) exposes cookie to all subdomains.`,
    });
  }

  const hasSevere = issues.some((i) => i.severity === 'critical' || i.severity === 'high');
  const hasMed = issues.some((i) => i.severity === 'medium');
  const grade: CookieAnalysis['grade'] = hasSevere ? 'VULNERABLE' : hasMed ? 'WARN' : 'SECURE';

  return { name, value, flags, issues, grade };
}

/**
 * Supports:
 * - Multiple Set-Cookie lines (one per line)
 * - Single Set-Cookie string with attributes (e.g. `sid=abc; Secure; HttpOnly; SameSite=Strict`)
 * - Raw Cookie request header pairs (`a=1; b=2; c=3`) when no Set-Cookie attributes are present
 */
export function analyzeCookies(rawInput: string): CookieAnalysis[] {
  const lines = rawInput
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  if (lines.length === 1) {
    const line = lines[0];
    const hasSetCookiePrefix = /^set-cookie:/i.test(line);
    const cleaned = line.replace(/^cookie:\s*/i, '');
    const parts = cleaned.split(';').map((p) => p.trim()).filter(Boolean);

    const hasKnownAttributes = parts.slice(1).some((part) => {
      const attrKey = part.split('=')[0].trim().toLowerCase();
      return KNOWN_COOKIE_ATTRIBUTES.has(attrKey);
    });

    if (!hasSetCookiePrefix && !hasKnownAttributes && parts.length > 1) {
      return parts
        .map((pair) => parseSingleSetCookieLine(pair))
        .filter((item): item is CookieAnalysis => item !== null);
    }
  }

  return lines
    .map((line) => parseSingleSetCookieLine(line))
    .filter((item): item is CookieAnalysis => item !== null);
}
