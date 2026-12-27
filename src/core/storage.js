const KEY = 'tan-nguyet-save-v1';
/** localStorage may be missing or throw inside a sandboxed frame, so every call is guarded. */
export class SaveStore {
  load() { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } }
  hero(id) { return this.load()[id] ?? null; }
  save(id, data) { try { localStorage.setItem(KEY, JSON.stringify({ ...this.load(), [id]: data, last: id })); } catch { /* playing without saves */ } }
}
