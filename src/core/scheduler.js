/** Game-time timers: they pause with the game and vanish with the zone. */
export class Scheduler {
  #tasks = [];
  after(delay, fn) { this.#tasks.push({ t: delay, fn, every: 0, left: 1 }); }
  repeat(every, count, fn, delay = 0) { this.#tasks.push({ t: delay, fn, every, left: count, i: 0 }); }
  update(dt) {
    const due = this.#tasks;
    this.#tasks = [];
    for (const task of due) {
      task.t -= dt;
      while (task.t <= 0 && task.left > 0) { task.left--; task.fn(task.i ?? 0); task.i = (task.i ?? 0) + 1; task.t += task.every; if (!task.every) break; }
      if (task.left > 0) this.#tasks.push(task);
    }
  }
  clear() { this.#tasks = []; }
}
