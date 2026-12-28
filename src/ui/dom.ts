type Kid = Node | string | null | false;
/** Builds an element: h('button.slot.big', { title: 'x', onclick: f }, 'text'). */
export function h<K extends keyof HTMLElementTagNameMap>(spec: K | `${K}.${string}`, props: Record<string, unknown> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const [tag, ...cls] = spec.split('.'), e = document.createElement(tag) as HTMLElementTagNameMap[K]; if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) if (k === 'html') e.innerHTML = v as string; else if (k.startsWith('data-') || k.startsWith('aria-') || k === 'style') e.setAttribute(k, String(v)); else (e as unknown as Record<string, unknown>)[k] = v;
  for (const c of kids) if (c) e.append(c); return e;
}
/** Writes only when something changed, so the page is not laid out again for nothing. */
export const text = (e: HTMLElement, v: string | number): void => { const s = String(v); if (e.textContent !== s) e.textContent = s; };
export const flag = (e: HTMLElement, c: string, on: boolean): void => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
export const pic = (e: HTMLImageElement, src: string): void => { if (e.dataset.s !== src) { e.dataset.s = src; e.src = src; } };
export const cssVar = (e: HTMLElement, k: string, v: string): void => { if (e.style.getPropertyValue(k) !== v) e.style.setProperty(k, v); };
