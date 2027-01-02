// Payload generators for embedded media. Everything here is deterministic, tiny and
// harmless: files are opened manually only (nothing auto-plays), tones are quiet and
// short, and any alternating imagery stays under three changes per second.

// 16-bit PCM mono WAV, quiet sine tone.
export function wavTone({seconds = 0.5, freq = 440, rate = 8000, level = 0.18} = {}) {
  const n = Math.round(seconds * rate)
  const pcm = Buffer.alloc(n * 2)
  for (let i = 0; i < n; i++) {
    const v = Math.round(Math.sin(2 * Math.PI * freq * i / rate) * level * 32767)
    pcm.writeInt16LE(v, i * 2)
  }
  return riffWave(pcm, rate, 1, 16)
}

// White-noise-ish bed (deterministic LCG), very low level — used for the audio with a
// transcript cases where content matters more than melody.
export function wavBed({seconds = 0.6, rate = 8000, level = 0.06, seed = 7} = {}) {
  const n = Math.round(seconds * rate)
  const pcm = Buffer.alloc(n * 2)
  let s = seed
  for (let i = 0; i < n; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    pcm.writeInt16LE(Math.round(((s / 0x7fffffff) * 2 - 1) * level * 32767), i * 2)
  }
  return riffWave(pcm, rate, 1, 16)
}

function riffWave(pcm, rate, channels, bits) {
  const blockAlign = channels * bits / 8
  const byteRate = rate * blockAlign
  const head = Buffer.alloc(44)
  head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVE', 8)
  head.write('fmt ', 12); head.writeUInt32LE(16, 16)
  head.writeUInt16LE(1, 20); head.writeUInt16LE(channels, 22); head.writeUInt32LE(rate, 24)
  head.writeUInt32LE(byteRate, 28); head.writeUInt16LE(blockAlign, 32); head.writeUInt16LE(bits, 34)
  head.write('data', 36); head.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([head, pcm])
}

// Minimal uncompressed AVI (BI_RGB DIB frames, 8x8 pixels) that alternates between two
// muted colours at 2 frames per second. Deliberately: 8x8 px area (tiny even when a
// viewer scales it), 2 Hz (below the ~3/s risk threshold), desaturated mid tones. The
// file does not auto-play; a user must activate the annotation's poster.
export function aviAlternation({frames = 8, size = 8, fps = 2, a = [96, 108, 112], b = [140, 146, 148]} = {}) {
  const rowBytes = size * 3
  const padded = (rowBytes + 3) & ~3
  const frameBytes = padded * size
  const frame = rgb => {
    const buf = Buffer.alloc(frameBytes)
    for (let k = 0; k < size * size; k++) { // DIB stores BGR per pixel
      const off = k * 3 + Math.floor(k / size) * (padded - rowBytes)
      buf[off] = rgb[2]; buf[off + 1] = rgb[1]; buf[off + 2] = rgb[0]
    }
    return buf
  }
  const chunk = (fourcc, body) => {
    const pad = body.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)
    const h = Buffer.alloc(8)
    h.write(fourcc, 0); h.writeUInt32LE(body.length, 4)
    return Buffer.concat([h, body, pad])
  }
  const list = (fourcc, body) => {
    const pad = body.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)
    const h = Buffer.alloc(12)
    h.write('LIST', 0); h.writeUInt32LE(4 + body.length, 4); h.write(fourcc, 8)
    return Buffer.concat([h, body, pad])
  }
  const framesB = []
  for (let i = 0; i < frames; i++) framesB.push(frame(i % 2 ? a : b))
  const avih = Buffer.alloc(56)
  avih.writeUInt32LE(Math.round(1e6 / fps), 0) // us per frame
  avih.writeUInt32LE(frameBytes * fps, 4) // max bytes/sec
  avih.writeUInt32LE(0, 8) // flags
  avih.writeUInt32LE(frames, 16) // total frames
  avih.writeUInt32LE(0, 20) // initial frames
  avih.writeUInt32LE(1, 24) // streams
  avih.writeUInt32LE(frameBytes, 28) // suggested buffer
  avih.writeInt32LE(size, 32); avih.writeInt32LE(size, 36) // width, height
  const strh = Buffer.alloc(56) // AVISTREAMHEADER
  strh.write('vids', 0); strh.write('DIB ', 4) // type, uncompressed handler
  strh.writeUInt32LE(1, 20) // scale
  strh.writeUInt32LE(fps, 24) // rate -> fps/1
  strh.writeUInt32LE(0, 28) // start
  strh.writeUInt32LE(frames, 32) // length
  strh.writeUInt32LE(frameBytes, 36) // suggested buffer size
  strh.writeUInt32LE(0xffffffff, 40) // quality: default
  strh.writeUInt32LE(0, 44) // sample size
  strh.writeInt16LE(0, 48); strh.writeInt16LE(0, 50) // rcFrame left, top
  strh.writeInt16LE(size, 52); strh.writeInt16LE(size, 54) // rcFrame w, h
  const strf = Buffer.alloc(40) // BITMAPINFOHEADER, bottom-up rows
  strf.writeUInt32LE(40, 0)
  strf.writeInt32LE(size, 4); strf.writeInt32LE(size, 8)
  strf.writeUInt16LE(1, 12) // planes
  strf.writeUInt16LE(24, 14) // bit count
  strf.writeUInt32LE(0, 16) // BI_RGB
  strf.writeUInt32LE(frameBytes, 20) // size image
  const strl = list('strl', Buffer.concat([chunk('strh', strh), chunk('strf', strf)]))
  const hdrl = list('hdrl', Buffer.concat([chunk('avih', avih), strl]))
  const movi = list('movi', Buffer.concat(framesB.map(f => chunk('00db', f))))
  const body = Buffer.concat([Buffer.from('AVI '), hdrl, movi])
  return Buffer.concat([Buffer.from('RIFF'), u32(body.length), body])
}
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n, 0); return b }
