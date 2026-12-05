import { describe, it, expect } from 'vitest';
import { ESLint } from 'eslint';

// Enforces the IO boundaries from AGENTS.md: localStorage only in
// lib/storage.ts, audio only in lib/audio.ts. These tests lint code samples
// with the repo's real eslint.config.js, so a broken or loosened rule fails here.

const eslint = new ESLint();

async function ruleIdsFor(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.map((m) => m.ruleId ?? 'fatal');
}

const storageSamples = [
  "localStorage.getItem('x');",
  "window.localStorage.getItem('x');",
  "sessionStorage.setItem('x', '1');",
];

const audioSamples = ["new Audio('a.mp3');", 'new AudioContext();', 'new window.AudioContext();'];

describe('IO boundary lint rules', () => {
  it.each(storageSamples)('rejects %s outside lib/storage.ts', async (code) => {
    const ids = await ruleIdsFor(code, 'src/components/Example.tsx');
    expect(ids.some((id) => id.startsWith('no-restricted-'))).toBe(true);
  });

  it.each(storageSamples)('allows %s in lib/storage.ts', async (code) => {
    expect(await ruleIdsFor(code, 'src/lib/storage.ts')).toEqual([]);
  });

  it.each(audioSamples)('rejects %s outside lib/audio.ts', async (code) => {
    const ids = await ruleIdsFor(code, 'src/hooks/useExample.tsx');
    expect(ids).toContain('no-restricted-syntax');
  });

  it.each(audioSamples)('allows %s in lib/audio.ts', async (code) => {
    expect(await ruleIdsFor(code, 'src/lib/audio.ts')).toEqual([]);
  });

  it('allows tests to stub storage and audio', async () => {
    const code = 'localStorage.clear(); new AudioContext();';
    expect(await ruleIdsFor(code, 'src/lib/example.test.ts')).toEqual([]);
    expect(await ruleIdsFor(code, 'src/test/setup.ts')).toEqual([]);
  });
});
