import { make } from './make';
const at = self as unknown as { onmessage: (e: MessageEvent) => void; postMessage(m: unknown, t: Transferable[]): void };
at.onmessage = (e: MessageEvent<string>) => { const o = make(e.data); at.postMessage({ key: e.data, ...o }, [o.d.buffer as ArrayBuffer]); };
