// Modbus TCP จำลองสำหรับทดสอบ driver: ตอบ float32 = (addr/2)*10 + 1.5 ทุก unit/FC03/FC04
import net from 'node:net';
const port = Number(process.env.PORT ?? 5020);
net.createServer((s) => {
  s.on('data', (d) => {
    const fc = d[7], addr = d.readUInt16BE(8), qty = d.readUInt16BE(10);
    const body = Buffer.alloc(qty * 2);
    for (let i = 0; i + 1 < qty; i += 2) body.writeFloatBE(((addr + i) / 2) * 10 + 1.5, i * 2);
    const res = Buffer.alloc(9 + body.length);
    d.copy(res, 0, 0, 4); res.writeUInt16BE(3 + body.length, 4); res[6] = d[6]; res[7] = fc; res[8] = body.length; body.copy(res, 9);
    s.write(res);
  });
  s.on('error', () => {});
}).listen(port, () => console.log('mock modbus on', port));
