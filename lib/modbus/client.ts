// Minimal Modbus TCP client (FC03/FC04). Self-contained: only depends on node:net.
import net from 'node:net';

export class ModbusTcp {
  private sock = new net.Socket();
  private tid = 0;
  private buf = Buffer.alloc(0);
  private pending: { tid: number; resolve: (b: Buffer) => void; reject: (e: Error) => void; timer: NodeJS.Timeout } | null = null;

  constructor(private host: string, private port: number, private unit: number, private timeoutMs = 1500) {}

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.sock.destroy(); reject(new Error('connect timeout')); }, this.timeoutMs);
      this.sock.once('error', (e) => { clearTimeout(timer); this.fail(e); reject(e); });
      this.sock.connect(this.port, this.host, () => { clearTimeout(timer); resolve(); });
      this.sock.on('data', (d: Buffer) => this.onData(d));
      this.sock.on('close', () => this.fail(new Error('socket closed')));
    });
  }

  private fail(e: Error) {
    if (this.pending) { clearTimeout(this.pending.timer); this.pending.reject(e); this.pending = null; }
  }

  private onData(d: Buffer) {
    this.buf = Buffer.concat([this.buf, d]);
    while (this.buf.length >= 7) {
      const len = this.buf.readUInt16BE(4); // bytes after the 6-byte MBAP prefix
      if (this.buf.length < 6 + len) return;
      const frame = this.buf.subarray(0, 6 + len);
      this.buf = this.buf.subarray(6 + len);
      const p = this.pending;
      if (p && frame.readUInt16BE(0) === p.tid) {
        clearTimeout(p.timer);
        this.pending = null;
        p.resolve(frame);
      }
    }
  }

  /** Read `qty` 16-bit registers, returns raw big-endian bytes (qty*2). */
  read(fc: 3 | 4, addr: number, qty: number): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      this.tid = (this.tid + 1) & 0xffff;
      const tid = this.tid;
      const req = Buffer.alloc(12);
      req.writeUInt16BE(tid, 0);
      req.writeUInt16BE(0, 2);
      req.writeUInt16BE(6, 4);
      req.writeUInt8(this.unit, 6);
      req.writeUInt8(fc, 7);
      req.writeUInt16BE(addr, 8);
      req.writeUInt16BE(qty, 10);
      const timer = setTimeout(() => { this.pending = null; reject(new Error('read timeout')); }, this.timeoutMs);
      this.pending = {
        tid, timer, reject,
        resolve: (f) => {
          const rfc = f.readUInt8(7);
          if (rfc & 0x80) return reject(new Error(`modbus exception ${f.readUInt8(8)}`));
          const n = f.readUInt8(8);
          if (n !== qty * 2) return reject(new Error('bad byte count'));
          resolve(f.subarray(9, 9 + n));
        },
      };
      this.sock.write(req);
    });
  }

  close() { this.sock.destroy(); }
}

export function decode(bytes: Buffer, type: 'f32' | 'u16' | 'i16' | 'u32', wordSwap = false): number {
  if (type === 'u16') return bytes.readUInt16BE(0);
  if (type === 'i16') return bytes.readInt16BE(0);
  const b = wordSwap ? Buffer.from([bytes[2], bytes[3], bytes[0], bytes[1]]) : bytes;
  return type === 'f32' ? b.readFloatBE(0) : b.readUInt32BE(0);
}

export const regCount = (type: string) => (type === 'f32' || type === 'u32' ? 2 : 1);
