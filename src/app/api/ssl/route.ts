import { NextRequest, NextResponse } from 'next/server';
import tls from 'node:tls';
import { normalizeDomainInput } from '@/lib/security/ssrf';

export const dynamic = 'force-dynamic';

interface LiveTlsInfo {
  subject: string;
  issuer: string;
  validFrom: string;
  validTo: string;
  serialNumber: string;
  fingerprint256: string;
  protocol: string | null;
  cipher: string | null;
  authorized: boolean;
  subjectAltNames: string[];
}

function inspectLiveTls(domain: string): Promise<LiveTlsInfo> {
  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      {
        host: domain,
        port: 443,
        servername: domain,
        rejectUnauthorized: false,
        timeout: 5000,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate(false);
          if (!cert || Object.keys(cert).length === 0) {
            socket.destroy();
            reject(new Error('No peer certificate returned'));
            return;
          }

          const subjectCN =
            typeof cert.subject?.CN === 'string'
              ? cert.subject.CN
              : Array.isArray(cert.subject?.CN)
              ? cert.subject.CN[0]
              : domain;

          const issuerName =
            (typeof cert.issuer?.O === 'string' ? cert.issuer.O : undefined) ||
            (typeof cert.issuer?.CN === 'string' ? cert.issuer.CN : undefined) ||
            'Unknown Issuer';

          const sanRaw = typeof cert.subjectaltname === 'string' ? cert.subjectaltname : '';
          const subjectAltNames = sanRaw
            .split(',')
            .map((s) => s.trim().replace(/^DNS:/i, ''))
            .filter(Boolean)
            .slice(0, 12);

          const cipherInfo = socket.getCipher();

          const info: LiveTlsInfo = {
            subject: subjectCN,
            issuer: issuerName,
            validFrom: cert.valid_from,
            validTo: cert.valid_to,
            serialNumber: cert.serialNumber || 'N/A',
            fingerprint256: cert.fingerprint256 || 'N/A',
            protocol: socket.getProtocol() || null,
            cipher: cipherInfo?.name || null,
            authorized: socket.authorized,
            subjectAltNames,
          };

          socket.end();
          resolve(info);
        } catch (err) {
          socket.destroy();
          reject(err);
        }
      }
    );

    socket.on('timeout', () => {
      socket.destroy();
      reject(new Error('TLS handshake timed out'));
    });

    socket.on('error', (err) => {
      socket.destroy();
      reject(err);
    });
  });
}

export async function GET(request: NextRequest) {
  const rawDomain = request.nextUrl.searchParams.get('domain') || '';
  const domain = normalizeDomainInput(rawDomain);

  if (!domain) {
    return NextResponse.json(
      { error: 'Enter a valid public domain name (e.g. example.com).' },
      { status: 400 }
    );
  }

  let liveCert: LiveTlsInfo | null = null;
  let liveError: string | null = null;

  try {
    liveCert = await inspectLiveTls(domain);
  } catch (err) {
    liveError = err instanceof Error ? err.message : 'TLS inspection failed';
  }

  let ctLogs: Array<{
    id: number;
    name_value: string;
    issuer_name: string;
    not_before: string;
    not_after: string;
    serial_number: string;
  }> = [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const ctRes = await fetch(`https://crt.sh/?q=${encodeURIComponent(domain)}&output=json`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);
    if (ctRes.ok) {
      const data = (await ctRes.json()) as Array<{
        id: number;
        name_value: string;
        issuer_name: string;
        not_before: string;
        not_after: string;
        serial_number: string;
      }>;
      const unique = Array.from(new Map(data.map((item) => [item.id, item])).values());
      ctLogs = unique.slice(0, 5);
    }
  } catch {
    // crt.sh can occasionally rate-limit or time out; live TLS check still succeeds
  }

  if (!liveCert && ctLogs.length === 0) {
    return NextResponse.json(
      { error: liveError || 'Could not retrieve TLS certificate or CT log data for this domain.' },
      { status: 502 }
    );
  }

  return NextResponse.json({
    domain,
    liveCert,
    ctLogs,
  });
}
