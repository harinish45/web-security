'use client';

import { useMemo, useState } from 'react';
import { RefreshCw, Copy, CheckCircle, ArrowLeftRight } from 'lucide-react';
import {
  base64Decode,
  base64Encode,
  copyToClipboard,
  hexDecode,
  hexEncode,
  htmlDecode,
  htmlEncode,
  rot13,
  urlDecode,
  urlEncode,
} from '@/lib/utils';

type CodecFormat = 'base64' | 'url' | 'hex' | 'html' | 'rot13';

export default function EncoderDecoder() {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');
  const [format, setFormat] = useState<CodecFormat>('base64');
  const [copied, setCopied] = useState(false);

  const { output, error } = useMemo(() => {
    if (!input) return { output: '', error: '' };
    try {
      let result = '';
      if (mode === 'encode') {
        switch (format) {
          case 'base64':
            result = base64Encode(input);
            break;
          case 'url':
            result = urlEncode(input);
            break;
          case 'hex':
            result = hexEncode(input);
            break;
          case 'html':
            result = htmlEncode(input);
            break;
          case 'rot13':
            result = rot13(input);
            break;
        }
      } else {
        switch (format) {
          case 'base64':
            result = base64Decode(input);
            break;
          case 'url':
            result = urlDecode(input);
            break;
          case 'hex':
            result = hexDecode(input);
            break;
          case 'html':
            result = htmlDecode(input);
            break;
          case 'rot13':
            result = rot13(input);
            break;
        }
      }
      return { output: result, error: '' };
    } catch (err) {
      return {
        output: '',
        error: err instanceof Error ? err.message : 'Invalid input for selected format.',
      };
    }
  }, [input, mode, format]);

  const handleCopy = async () => {
    if (!output) return;
    try {
      await copyToClipboard(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleSwap = () => {
    if (!output) return;
    setInput(output);
    setMode((prev) => (prev === 'encode' ? 'decode' : 'encode'));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">Encoder / Decoder</h1>
        <p className="text-gray-400">
          Real-time UTF-8 safe multi-format conversion with instant keyup preview.
        </p>
      </div>

      <div className="cyber-panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex bg-cyber-black rounded-lg p-1 border border-cyber-border">
              <button
                type="button"
                onClick={() => setMode('encode')}
                className={`px-4 py-2 rounded text-sm font-semibold transition-colors ${
                  mode === 'encode'
                    ? 'bg-cyber-primary text-cyber-black'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Encode
              </button>
              <button
                type="button"
                onClick={() => setMode('decode')}
                className={`px-4 py-2 rounded text-sm font-semibold transition-colors ${
                  mode === 'decode'
                    ? 'bg-cyber-primary text-cyber-black'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Decode
              </button>
            </div>

            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as CodecFormat)}
              className="cyber-input w-auto bg-cyber-black"
              aria-label="Encoding format"
            >
              <option value="base64">Base64 (UTF-8)</option>
              <option value="url">URL Encode</option>
              <option value="hex">Hexadecimal</option>
              <option value="html">HTML Entities</option>
              <option value="rot13">ROT13</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            disabled={!output}
            className="cyber-btn-secondary py-2 px-3 text-xs"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" /> Swap Input/Output
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <label className="text-xs font-mono text-cyber-secondary mb-2 block">INPUT</label>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type or paste text for instant conversion..."
              className="cyber-input h-48 resize-none"
            />
          </div>
          <div className="relative">
            <label className="text-xs font-mono text-cyber-secondary mb-2 block">OUTPUT</label>
            <textarea
              value={error ? `Error: ${error}` : output}
              readOnly
              className={`cyber-input h-48 resize-none bg-cyber-black/50 ${
                error ? 'text-cyber-danger border-cyber-danger' : ''
              }`}
            />
            <button
              type="button"
              onClick={handleCopy}
              disabled={!output}
              className="absolute top-8 right-2 p-2 hover:bg-cyber-border rounded transition-colors disabled:opacity-40"
              title="Copy to clipboard"
            >
              {copied ? (
                <CheckCircle className="w-4 h-4 text-cyber-primary" />
              ) : (
                <Copy className="w-4 h-4 text-gray-400" />
              )}
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs text-gray-500 font-mono">
          <RefreshCw className="w-3.5 h-3.5 text-cyber-primary" />
          <span>Updates automatically as you type — zero network calls.</span>
        </div>
      </div>
    </div>
  );
}
