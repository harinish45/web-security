import { base64UrlDecode } from '@/lib/utils';

export type JwtSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface JwtVulnerability {
  severity: JwtSeverity;
  msg: string;
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  signingInput: string;
}

export interface JwtAnalysisResult {
  ok: true;
  decoded: DecodedJwt;
  vulnerabilities: JwtVulnerability[];
}

export interface JwtAnalysisError {
  ok: false;
  error: string;
}

export const COMMON_WEAK_SECRETS = [
  'secret',
  'password',
  '123456',
  'your-256-bit-secret',
  'jwt_secret',
  'mysecret',
  'changeme',
  'admin',
  'test',
  'qwerty',
  'supersecret',
  'default',
];

export function analyzeJwtToken(rawToken: string, nowMs: number = Date.now()): JwtAnalysisResult | JwtAnalysisError {
  const trimmed = rawToken.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please paste a JWT token to analyze.' };
  }

  const parts = trimmed.split('.');
  if (parts.length !== 3) {
    return { ok: false, error: 'Invalid JWT format. A JWT must contain exactly 3 dot-separated segments.' };
  }

  try {
    const header = JSON.parse(base64UrlDecode(parts[0])) as Record<string, unknown>;
    const payload = JSON.parse(base64UrlDecode(parts[1])) as Record<string, unknown>;
    const signature = parts[2];

    const vulnerabilities: JwtVulnerability[] = [];
    const alg = typeof header.alg === 'string' ? header.alg : '';

    if (alg.toLowerCase() === 'none' || alg === '') {
      vulnerabilities.push({
        severity: 'critical',
        msg: 'Algorithm is "none" or missing. Signature verification can be bypassed completely.',
      });
    }

    if (!signature && alg.toLowerCase() !== 'none') {
      vulnerabilities.push({
        severity: 'critical',
        msg: 'Signature segment is empty even though an algorithm is declared.',
      });
    }

    if (typeof header.kid === 'string' && (header.kid.includes('..') || /['";]/.test(header.kid))) {
      vulnerabilities.push({
        severity: 'high',
        msg: 'Suspicious "kid" header value detected (potential path traversal or SQLi vector).',
      });
    }

    if (typeof header.jku === 'string' || typeof header.x5u === 'string') {
      vulnerabilities.push({
        severity: 'medium',
        msg: 'Remote key URL header (jku/x5u) present. Ensure strict allow-listing to prevent SSRF/key spoofing.',
      });
    }

    if (alg.startsWith('HS') && typeof payload.iss === 'string' && payload.iss.toLowerCase().includes('public')) {
      vulnerabilities.push({
        severity: 'high',
        msg: 'HMAC algorithm used with a potentially public issuer. Verify the signing secret is high-entropy.',
      });
    }

    if (typeof payload.exp === 'number') {
      const expMs = payload.exp * 1000;
      if (expMs < nowMs) {
        vulnerabilities.push({
          severity: 'medium',
          msg: `Token expired on ${new Date(expMs).toUTCString()}.`,
        });
      } else {
        const daysLeft = (expMs - nowMs) / (1000 * 60 * 60 * 24);
        if (daysLeft > 30) {
          vulnerabilities.push({
            severity: 'low',
            msg: `Token has a long lifetime (${Math.floor(daysLeft)} days remaining).`,
          });
        }
      }
    } else {
      vulnerabilities.push({
        severity: 'medium',
        msg: 'Missing expiration ("exp") claim. Token remains valid indefinitely unless revoked.',
      });
    }

    if (typeof payload.nbf === 'number' && payload.nbf * 1000 > nowMs) {
      vulnerabilities.push({
        severity: 'low',
        msg: `Token is not yet active (nbf: ${new Date(payload.nbf * 1000).toUTCString()}).`,
      });
    }

    if (payload.iat === undefined) {
      vulnerabilities.push({
        severity: 'low',
        msg: 'Missing "iat" (issued at) claim.',
      });
    }

    const sensitiveKeys = ['password', 'secret', 'credit_card', 'ssn', 'api_key', 'private_key'];
    const payloadKeys = Object.keys(payload).map((k) => k.toLowerCase());
    const foundSensitive = sensitiveKeys.filter((k) => payloadKeys.some((pk) => pk.includes(k)));
    if (foundSensitive.length > 0) {
      vulnerabilities.push({
        severity: 'high',
        msg: `Sensitive fields exposed in unencrypted JWT payload: ${foundSensitive.join(', ')}.`,
      });
    }

    return {
      ok: true,
      decoded: {
        header,
        payload,
        signature,
        signingInput: `${parts[0]}.${parts[1]}`,
      },
      vulnerabilities,
    };
  } catch {
    return {
      ok: false,
      error: 'Failed to decode JWT. Verify that header and payload are valid Base64URL-encoded JSON.',
    };
  }
}

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

const HMAC_HASH_MAP: Record<string, string> = {
  HS256: 'SHA-256',
  HS384: 'SHA-384',
  HS512: 'SHA-512',
};

export async function verifyHmacJwtSignature(
  signingInput: string,
  signature: string,
  alg: string,
  secret: string
): Promise<boolean> {
  const hashName = HMAC_HASH_MAP[alg.toUpperCase()];
  if (!hashName || typeof crypto === 'undefined' || !crypto.subtle) {
    return false;
  }

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: { name: hashName } },
    false,
    ['sign']
  );

  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(signingInput));
  const expectedSig = bufferToBase64Url(mac);
  return expectedSig === signature.replace(/=+$/g, '');
}

export async function findWeakJwtSecret(
  signingInput: string,
  signature: string,
  alg: string
): Promise<string | null> {
  if (!(alg.toUpperCase() in HMAC_HASH_MAP)) return null;
  for (const candidate of COMMON_WEAK_SECRETS) {
    const matched = await verifyHmacJwtSignature(signingInput, signature, alg, candidate);
    if (matched) return candidate;
  }
  return null;
}
