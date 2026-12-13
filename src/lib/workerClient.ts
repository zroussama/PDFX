import type { WorkerRequest, WorkerResponse } from '../workers/pdf.worker';

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;
export type WorkerRequestPayload = DistributiveOmit<WorkerRequest, 'id'>;

class PdfWorkerClient {
  private worker: Worker | null = null;
  private pending = new Map<
    string,
    {
      resolve: (res: Extract<WorkerResponse, { ok: true }>) => void;
      reject: (err: Error) => void;
    }
  >();

  private getWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(
        new URL('../workers/pdf.worker.ts', import.meta.url),
        { type: 'module' },
      );
      this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const msg = event.data;
        const entry = this.pending.get(msg.id);
        if (!entry) return;
        this.pending.delete(msg.id);
        if (msg.ok) {
          entry.resolve(msg);
        } else {
          entry.reject(new Error(msg.error));
        }
      };
      this.worker.onerror = (event) => {
        const err = new Error(event.message || 'Web Worker encountered a fatal error.');
        for (const entry of this.pending.values()) {
          entry.reject(err);
        }
        this.pending.clear();
      };
    }
    return this.worker;
  }

  public execute(
    request: WorkerRequestPayload,
  ): Promise<Extract<WorkerResponse, { ok: true }>> {
    const id = crypto.randomUUID();
    const payload = { ...request, id } as WorkerRequest;
    const worker = this.getWorker();

    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      worker.postMessage(payload);
    });
  }
}

export const pdfWorkerClient = new PdfWorkerClient();
