export interface ObjectiveDef {
  id: string;
  title: string;
  hint: string;
}

interface Entry {
  def: ObjectiveDef;
  done: boolean;
}

/**
 * Objectives — an ordered objective list with a "current" pointer.
 */
export class Objectives {
  private entries: Entry[] = [];
  private idx = 0;

  set(defs: ObjectiveDef[]): void {
    this.entries = defs.map((d) => ({ def: d, done: false }));
    this.idx = 0;
  }

  completeCurrent(): void {
    if (this.idx < this.entries.length && !this.entries[this.idx].done) {
      this.entries[this.idx].done = true;
      this.idx += 1;
    }
  }

  get current(): ObjectiveDef | null {
    return this.idx < this.entries.length ? this.entries[this.idx].def : null;
  }

  get allDone(): boolean {
    return this.idx >= this.entries.length;
  }

  list(): { title: string; done: boolean }[] {
    return this.entries.map((e) => ({ title: e.def.title, done: e.done }));
  }
}
