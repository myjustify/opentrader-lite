/**
 * 指标计算客户端：一个小的 worker 池 + 超时看门狗。
 * 用户脚本写出死循环时，超时直接 terminate 该 worker 并换新的，主线程不受影响。
 */
import IndicatorWorker from './worker?worker';
import type { CalcOk, CalcRequest, CalcResponse } from './protocol';

interface Slot {
  worker: Worker;
  busy: number;
}

interface Pending {
  resolve: (v: CalcOk) => void;
  reject: (e: Error) => void;
  slot: Slot;
  timer: number;
}

export class IndicatorClient {
  private slots: Slot[] = [];
  private pending = new Map<number, Pending>();
  private seq = 1;

  constructor(private size = 2, private timeoutMs = 15000) {
    const n = Math.max(1, Math.min(size, (navigator.hardwareConcurrency || 4) - 1));
    for (let i = 0; i < n; i++) this.slots.push(this.spawn());
  }

  private spawn(): Slot {
    const worker = new IndicatorWorker();
    const slot: Slot = { worker, busy: 0 };
    worker.onmessage = (e: MessageEvent<CalcResponse>) => {
      const res = e.data;
      const p = this.pending.get(res.id);
      if (!p) return;
      window.clearTimeout(p.timer);
      this.pending.delete(res.id);
      p.slot.busy = Math.max(0, p.slot.busy - 1);
      if (res.ok) p.resolve(res);
      else p.reject(new Error(res.error));
    };
    worker.onerror = (e) => {
      // worker 级错误：所有挂在这个 slot 上的请求都失败，换一个新的
      for (const [id, p] of this.pending) {
        if (p.slot !== slot) continue;
        window.clearTimeout(p.timer);
        this.pending.delete(id);
        p.reject(new Error(e.message || 'worker 异常'));
      }
      const i = this.slots.indexOf(slot);
      if (i >= 0) this.slots[i] = this.spawn();
    };
    return slot;
  }

  calc(req: Omit<CalcRequest, 'id'>, timeoutMs = this.timeoutMs): Promise<CalcOk> {
    const slot = this.slots.reduce((a, b) => (a.busy <= b.busy ? a : b), this.slots[0]);
    const id = this.seq++;
    slot.busy++;
    return new Promise<CalcOk>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.pending.delete(id);
        this.kill(slot, new Error('计算超时，已终止该计算进程（脚本可能有死循环）'));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, slot, timer });
      slot.worker.postMessage({ ...req, id });
    });
  }

  private kill(slot: Slot, reason: Error) {
    for (const [id, p] of [...this.pending]) {
      if (p.slot !== slot) continue;
      window.clearTimeout(p.timer);
      this.pending.delete(id);
      p.reject(reason);
    }
    try {
      slot.worker.terminate();
    } catch {
      /* noop */
    }
    const i = this.slots.indexOf(slot);
    if (i >= 0) this.slots[i] = this.spawn();
  }

  destroy() {
    for (const s of this.slots) {
      try {
        s.worker.terminate();
      } catch {
        /* noop */
      }
    }
    this.slots = [];
    this.pending.clear();
  }
}
