import { describe, expect, it } from 'vitest';
import { ALIAS, SOUNDS } from '../src/audio/soundbook';
import { render } from '../src/audio/synth';
describe('sound', () => {
  it('every sound renders to clean, audible samples', () => { for (const [id, s] of Object.entries(SOUNDS)) { const d = render(s.make!(), s.seconds!); let peak = 0, sum = 0; for (const x of d) { peak = Math.max(peak, Math.abs(x)); sum += x * x; } expect(Number.isFinite(sum), id).toBe(true); expect(peak, id).toBeGreaterThan(0.5); expect(Math.abs(d[d.length - 1]), id).toBeLessThan(0.02); expect(Math.sqrt(sum / d.length), `${id} is nearly silent`).toBeGreaterThan(0.015); } });
  it('aliases point at real sounds', () => { for (const a of Object.values(ALIAS)) expect(SOUNDS[a], a).toBeDefined(); });
});
