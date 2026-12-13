/** Двоичная куча (минимум по приоритету) для поиска путей. */
export class MinHeap<T> {
  private pr: number[] = [];
  private items: T[] = [];
  get size() { return this.items.length; }
  push(p: number, item: T) {
    this.pr.push(p); this.items.push(item);
    let i = this.items.length - 1;
    while (i > 0) {
      const par = (i - 1) >> 1;
      if (this.pr[par] <= this.pr[i]) break;
      this.swap(i, par); i = par;
    }
  }
  pop(): [number, T] | undefined {
    const n = this.items.length;
    if (!n) return undefined;
    const top: [number, T] = [this.pr[0], this.items[0]];
    const lp = this.pr.pop()!, li = this.items.pop()!;
    if (n > 1) {
      this.pr[0] = lp; this.items[0] = li;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < this.pr.length && this.pr[l] < this.pr[m]) m = l;
        if (r < this.pr.length && this.pr[r] < this.pr[m]) m = r;
        if (m === i) break;
        this.swap(i, m); i = m;
      }
    }
    return top;
  }
  private swap(a: number, b: number) {
    [this.pr[a], this.pr[b]] = [this.pr[b], this.pr[a]];
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
  }
}
