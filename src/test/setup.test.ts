import { describe, it, expect } from 'vitest';
// Guards the global mocks in setup.ts. Since Vitest 4, a vi.fn() called with
// `new` needs a `function` implementation; an arrow function throws.
// See docs/solutions/vitest-constructor-mocks.md.
describe('global test setup', () => {
  it('provides an AudioContext that can be constructed', () => {
    const ctx = new AudioContext();
    expect(ctx.state).toBe('running');
    expect(typeof ctx.createBufferSource).toBe('function');
  });
});
