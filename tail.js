// Follows a growing text file (Path of Exile 2 Client.txt) without locking it.
// Emits the last `tailLines` lines first, then new text as the game writes it.
const fs = require('fs');
const { EventEmitter } = require('events');

function follow(file, { tailLines = 4000, tailBytes = 4 * 1024 * 1024, interval = 1000 } = {}) {
  const ev = new EventEmitter();
  let pos = 0, timer = null, stopped = false, reading = false;

  const readRange = (start, end) => new Promise((res, rej) => {
    if (end <= start) return res('');
    fs.open(file, 'r', (e, fd) => {
      if (e) return rej(e);
      const buf = Buffer.alloc(end - start);
      fs.read(fd, buf, 0, buf.length, start, (e2, n) => {
        fs.close(fd, () => {});
        e2 ? rej(e2) : res(buf.subarray(0, n).toString('utf8'));
      });
    });
  });

  async function first() {
    const size = fs.statSync(file).size;
    const start = Math.max(0, size - tailBytes);
    let text = await readRange(start, size);
    if (start > 0) text = text.slice(text.indexOf('\n') + 1); // drop the partial first line
    const lines = text.split('\n');
    const keep = lines.slice(Math.max(0, lines.length - 1 - tailLines)).join('\n');
    pos = size;
    if (keep) ev.emit('data', keep);
  }

  async function tick() {
    if (stopped || reading) return;
    reading = true;
    try {
      const size = fs.statSync(file).size;
      if (size < pos) pos = 0;           // file was cleared or replaced: start over
      if (size > pos) { const t = await readRange(pos, size); pos = size; if (t) ev.emit('data', t); }
    } catch (e) { if (!stopped) { stop(); ev.emit('error', e); ev.emit('exit', 1); } }
    reading = false;
  }

  function stop() { stopped = true; clearInterval(timer); }

  first().then(() => { if (!stopped) timer = setInterval(tick, interval); })
    .catch(e => { ev.emit('error', e); ev.emit('exit', 1); });
  ev.stop = stop;
  return ev;
}
module.exports = { follow };
