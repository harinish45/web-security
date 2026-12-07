export interface CorsPolicyInput {
  testOrigin: string;
  allowOrigin: string;
  allowCredentials: boolean;
  allowMethods: string;
  allowHeaders: string;
  varyHeader: string;
}

export interface CorsFinding {
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  title: string;
  detail: string;
}

export function analyzeCorsPolicy(policy: CorsPolicyInput): CorsFinding[] {
  const findings: CorsFinding[] = [];
  const allowOrigin = policy.allowOrigin.trim();
  const testOrigin = policy.testOrigin.trim();

  if (!allowOrigin) {
    findings.push({
      severity: 'info',
      title: 'No Access-Control-Allow-Origin Header',
      detail: 'Cross-origin reads are blocked by browser Same-Origin Policy.',
    });
    return findings;
  }

  if (allowOrigin === '*' && policy.allowCredentials) {
    findings.push({
      severity: 'critical',
      title: 'Wildcard Origin Combined with Credentials',
      detail: 'Access-Control-Allow-Origin: * with Access-Control-Allow-Credentials: true is invalid per Fetch spec and signals a severe policy error.',
    });
  } else if (allowOrigin === '*') {
    findings.push({
      severity: 'medium',
      title: 'Wildcard Access-Control-Allow-Origin (*)',
      detail: 'Any website can read unauthenticated responses from this endpoint. Avoid for private or internal data.',
    });
  }

  if (allowOrigin.toLowerCase() === 'null') {
    findings.push({
      severity: 'high',
      title: 'Null Origin Trusted',
      detail: 'Sandboxed iframes and file:// contexts send Origin: null, which attackers can exploit to bypass origin checks.',
    });
  }

  if (testOrigin && allowOrigin === testOrigin && testOrigin.includes('evil')) {
    findings.push({
      severity: policy.allowCredentials ? 'critical' : 'high',
      title: 'Arbitrary Origin Reflection Detected',
      detail: `Server reflected untrusted origin "${testOrigin}"${policy.allowCredentials ? ' with credentials enabled' : ''}.`,
    });
  }

  if (allowOrigin !== '*' && !policy.varyHeader.toLowerCase().includes('origin')) {
    findings.push({
      severity: 'low',
      title: 'Missing Vary: Origin Header',
      detail: 'Dynamic ACAO responses without Vary: Origin can cause cache poisoning across CDN/proxy layers.',
    });
  }

  const methods = policy.allowMethods.toUpperCase();
  if (methods.includes('DELETE') || methods.includes('PUT') || methods.includes('*')) {
    findings.push({
      severity: 'low',
      title: 'Mutating Methods Permitted',
      detail: `Allowed methods include state-changing verbs (${policy.allowMethods}). Verify authorization checks on all endpoints.`,
    });
  }

  if (findings.length === 0) {
    findings.push({
      severity: 'info',
      title: 'Scoped Origin Policy',
      detail: `Policy restricts access to ${allowOrigin} with Vary: Origin present.`,
    });
  }

  return findings;
}
