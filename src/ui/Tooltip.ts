import { h } from './dom';
/** One floating note, shared by everything that needs explaining. */
export class Tooltip {
  private readonly el = h('div.tip'); private over: HTMLElement | null = null; private make: (() => string) | null = null; private next = 0;
  constructor(root: HTMLElement) { root.append(this.el); }
  on(e: HTMLElement, make: () => string): void { e.addEventListener('mouseenter', () => { this.over = e; this.make = make; this.show(); }); e.addEventListener('mouseleave', () => { if (this.over === e) this.hide(); }); e.addEventListener('focus', () => { if (e.matches(':focus-visible')) { this.over = e; this.make = make; this.show(); } }); e.addEventListener('blur', () => this.hide()); }
  hide(): void { this.over = null; this.el.classList.remove('on'); }
  update(now: number): void { if (!this.over) return; if (!this.over.isConnected) { this.hide(); return; } if (now > this.next) { this.next = now + 0.5; this.show(); } }
  private show(): void {
    const t = this.make?.(); if (!t || !this.over) { this.hide(); return; } if (this.el.innerHTML !== t) this.el.innerHTML = t; this.el.classList.add('on');
    const r = this.over.getBoundingClientRect(), b = this.el.getBoundingClientRect(), up = r.top - b.height - 10; this.el.style.left = `${Math.round(Math.max(8, Math.min(innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2)))}px`; this.el.style.top = `${Math.round(up > 8 ? up : Math.min(innerHeight - b.height - 8, r.bottom + 10))}px`;
  }
}
