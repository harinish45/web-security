import { describe, expect, it } from 'vitest';
import {
  base64Decode,
  base64Encode,
  hexDecode,
  hexEncode,
  htmlDecode,
  htmlEncode,
  rot13,
} from '@/lib/utils';
import { analyzeHeaders, buildCspPolicy, parseCspDirectives } from '@/lib/security/headers';
import { analyzeCookies } from '@/lib/security/cookies';
import { analyzeJwtToken, findWeakJwtSecret, verifyHmacJwtSignature } from '@/lib/security/jwt';
import { buildScanMarkdownReport, scanForVulnerabilities } from '@/lib/security/scanner';
import { analyzeCorsPolicy } from '@/lib/security/cors';
import { normalizeDomainInput, validatePublicHttpUrl } from '@/lib/security/ssrf';

describe('Encoding & Utility helpers', () => {
  it('round-trips UTF-8 Base64 strings safely', () => {
    const sample = 'Security 🛡️ <script>alert("hi")</script>';
    expect(base64Decode(base64Encode(sample))).toBe(sample);
  });

  it('encodes and decodes hex with spaces and validates invalid hex', () => {
    expect(hexEncode('ABC')).toBe('414243');
    expect(hexDecode('41 42 43')).toBe('ABC');
    expect(() => hexDecode('xyz')).toThrow();
  });

  it('encodes and decodes HTML entities without DOM injection', () => {
    const raw = `<img src="x" onerror='alert(1)'> & test`;
    const encoded = htmlEncode(raw);
    expect(encoded).toContain('&lt;img');
    expect(htmlDecode(encoded)).toBe(raw);
    expect(htmlDecode('&#x27;&#39;')).toBe("''");
  });

  it('applies ROT13 symmetrically', () => {
    expect(rot13(rot13('HelloWorld123'))).toBe('HelloWorld123');
  });
});

describe('HTTP Security Header Analyzer', () => {
  it('grades strong headers A+ and detects Permissions-Policy geolocation=()', () => {
    const raw = [
      'Strict-Transport-Security: max-age=31536000; includeSubDomains; preload',
      "Content-Security-Policy: default-src 'self'; script-src 'self'; frame-ancestors 'none'",
      'X-Frame-Options: DENY',
      'X-Content-Type-Options: nosniff',
      'Referrer-Policy: strict-origin-when-cross-origin',
      'Permissions-Policy: geolocation=(), camera=(), microphone=()',
      'Cross-Origin-Opener-Policy: same-origin',
    ].join('\n');

    const audit = analyzeHeaders(raw);
    expect(audit.grade).toBe('A+');
    expect(audit.score).toBe(audit.maxScore);
    expect(audit.results.every((r) => r.valid)).toBe(true);
  });

  it('flags unsafe-inline in CSP directive breakdown', () => {
    const directives = parseCspDirectives("default-src 'self'; script-src 'self' 'unsafe-inline'");
    expect(directives).toHaveLength(2);
    expect(directives[1].warnings.length).toBeGreaterThan(0);
  });

  it('builds valid CSP strings', () => {
    const csp = buildCspPolicy({
      defaultSrc: "'self'",
      scriptSrc: "'self'",
      styleSrc: "'self'",
      imgSrc: "'self' data:",
      connectSrc: "'self'",
      frameAncestors: "'none'",
      objectSrcNone: true,
      upgradeInsecureRequests: true,
    });
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain('upgrade-insecure-requests');
  });
});

describe('Cookie Security Analyzer', () => {
  it('parses a single Set-Cookie header with attributes as one cookie (regression test)', () => {
    const res = analyzeCookies('Set-Cookie: __Host-sid=abc123; Secure; HttpOnly; SameSite=Strict; Path=/');
    expect(res).toHaveLength(1);
    expect(res[0].name).toBe('__Host-sid');
    expect(res[0].flags.secure).toBe(true);
    expect(res[0].flags.httponly).toBe(true);
    expect(res[0].flags.samesite).toBe('strict');
    expect(res[0].issues).toHaveLength(0);
    expect(res[0].grade).toBe('SECURE');
  });

  it('detects SameSite=None without Secure and __Host- violations', () => {
    const res = analyzeCookies('__Host-auth=token=123; Domain=.example.com; SameSite=None');
    expect(res).toHaveLength(1);
    expect(res[0].value).toBe('token=123');
    expect(res[0].grade).toBe('VULNERABLE');
    expect(res[0].issues.some((i) => i.severity === 'critical')).toBe(true);
  });
});

describe('JWT Analyzer & HMAC Verification', () => {
  const sampleJwt =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

  it('decodes JWT and flags missing exp claim', () => {
    const res = analyzeJwtToken(sampleJwt);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.decoded.header.alg).toBe('HS256');
      expect(res.vulnerabilities.some((v) => v.msg.includes('exp'))).toBe(true);
    }
  });

  it('verifies HS256 signature and cracks weak default secret locally', async () => {
    const res = analyzeJwtToken(sampleJwt);
    expect(res.ok).toBe(true);
    if (res.ok) {
      const valid = await verifyHmacJwtSignature(
        res.decoded.signingInput,
        res.decoded.signature,
        'HS256',
        'your-256-bit-secret'
      );
      expect(valid).toBe(true);
      const cracked = await findWeakJwtSecret(
        res.decoded.signingInput,
        res.decoded.signature,
        'HS256'
      );
      expect(cracked).toBe('your-256-bit-secret');
    }
  });

  it('rejects malformed JWT cleanly without throwing', () => {
    const res = analyzeJwtToken('not-a-jwt');
    expect(res.ok).toBe(false);
  });
});

describe('Vulnerability Pattern Scanner & SSRF Guards', () => {
  it('detects SQLi, XSS, and Traversal without false-positiving benign query text', () => {
    expect(scanForVulnerabilities("admin' OR '1'='1' --").some((f) => f.type.includes('SQL'))).toBe(true);
    expect(scanForVulnerabilities('<img src=x onerror=alert(1)>').some((f) => f.type.includes('XSS'))).toBe(true);
    expect(scanForVulnerabilities('../../../etc/passwd').some((f) => f.type.includes('Traversal'))).toBe(true);
    expect(scanForVulnerabilities('price=$25&currency=USD')).toHaveLength(0);
  });

  it('generates markdown report', () => {
    const findings = scanForVulnerabilities('../../../etc/passwd');
    const md = buildScanMarkdownReport('../../../etc/passwd', findings);
    expect(md).toContain('# Vulnerability Pattern Scan Report');
    expect(md).toContain('Path Traversal');
  });

  it('detects CORS wildcard+credentials and origin reflection', () => {
    const findings = analyzeCorsPolicy({
      testOrigin: 'https://evil.com',
      allowOrigin: 'https://evil.com',
      allowCredentials: true,
      allowMethods: 'GET, DELETE',
      allowHeaders: 'Content-Type',
      varyHeader: '',
    });
    expect(findings.some((f) => f.severity === 'critical')).toBe(true);
  });

  it('blocks private/loopback/metadata SSRF targets and validates domain names', () => {
    expect(validatePublicHttpUrl('http://169.254.169.254/latest/meta-data/').ok).toBe(false);
    expect(validatePublicHttpUrl('http://127.0.0.1:3000').ok).toBe(false);
    expect(validatePublicHttpUrl('https://example.com').ok).toBe(true);
    expect(normalizeDomainInput('https://Example.com/path:443')).toBe('example.com');
    expect(normalizeDomainInput('localhost')).toBeNull();
  });
});
