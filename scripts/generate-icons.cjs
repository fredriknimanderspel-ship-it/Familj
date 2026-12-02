// Generates PWA/home-screen icons from src/assets/crest.png into public/.
// Pure Node (zlib only) — no external deps. Run: node scripts/generate-icons.js
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const ROOT = path.join(__dirname, '..')
const SRC = path.join(ROOT, 'src/assets/crest.png')

// ── PNG decode (8-bit, non-interlaced, RGB/RGBA/gray) ────────────
function decodePng(buf) {
  let pos = 8
  let w, h, bitdepth, ctype, interlace
  const idat = []
  while (pos < buf.length) {
    const ln = buf.readUInt32BE(pos)
    const typ = buf.toString('ascii', pos + 4, pos + 8)
    const chunk = buf.subarray(pos + 8, pos + 8 + ln)
    if (typ === 'IHDR') {
      w = chunk.readUInt32BE(0); h = chunk.readUInt32BE(4)
      bitdepth = chunk[8]; ctype = chunk[9]; interlace = chunk[12]
    } else if (typ === 'IDAT') idat.push(chunk)
    pos += 12 + ln
  }
  if (bitdepth !== 8 || interlace !== 0) throw new Error(`unsupported PNG: depth=${bitdepth} interlace=${interlace}`)
  const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[ctype]
  const stride = w * ch
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const out = Buffer.alloc(h * stride)
  let prev = Buffer.alloc(stride)
  let i = 0
  for (let y = 0; y < h; y++) {
    const f = raw[i++]
    const line = Buffer.from(raw.subarray(i, i + stride)); i += stride
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? line[x - ch] : 0
      const b = prev[x]
      const c = x >= ch ? prev[x - ch] : 0
      if (f === 1) line[x] = (line[x] + a) & 255
      else if (f === 2) line[x] = (line[x] + b) & 255
      else if (f === 3) line[x] = (line[x] + ((a + b) >> 1)) & 255
      else if (f === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
        line[x] = (line[x] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255
      }
    }
    line.copy(out, y * stride)
    prev = line
  }
  return { w, h, ch, data: out }
}

// ── PNG encode (8-bit RGB, filter 0) ─────────────────────────────
const CRC_TABLE = (() => {
  const t = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c
  }
  return t
})()
function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, 'ascii')
  data.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
  return out
}
function encodePng(w, h, rgb) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  const stride = w * 3
  const raw = Buffer.alloc(h * (stride + 1))
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// ── pixel helpers (RGB) ──────────────────────────────────────────
const px = (img, x, y) => {
  const o = (y * img.w + x) * img.ch
  return [img.data[o], img.data[o + 1], img.data[o + 2], img.ch === 4 ? img.data[o + 3] : 255]
}
function toRgb(img) {
  if (img.ch === 3) return { w: img.w, h: img.h, data: img.data }
  const out = Buffer.alloc(img.w * img.h * 3)
  for (let i = 0, j = 0; i < img.w * img.h; i++, j += 3) {
    const o = i * img.ch
    out[j] = img.data[o]; out[j + 1] = img.data[o + 1]; out[j + 2] = img.data[o + 2]
  }
  return { w: img.w, h: img.h, data: out }
}

// bilinear resize of RGB image
function resize(img, nw, nh) {
  const out = Buffer.alloc(nw * nh * 3)
  const sx = img.w / nw, sy = img.h / nh
  for (let y = 0; y < nh; y++) {
    const gy = (y + 0.5) * sy - 0.5
    const y0 = Math.max(0, Math.floor(gy)), y1 = Math.min(img.h - 1, y0 + 1)
    const fy = Math.min(1, Math.max(0, gy - y0))
    for (let x = 0; x < nw; x++) {
      const gx = (x + 0.5) * sx - 0.5
      const x0 = Math.max(0, Math.floor(gx)), x1 = Math.min(img.w - 1, x0 + 1)
      const fx = Math.min(1, Math.max(0, gx - x0))
      const o = (y * nw + x) * 3
      for (let c = 0; c < 3; c++) {
        const p00 = img.data[(y0 * img.w + x0) * 3 + c]
        const p10 = img.data[(y0 * img.w + x1) * 3 + c]
        const p01 = img.data[(y1 * img.w + x0) * 3 + c]
        const p11 = img.data[(y1 * img.w + x1) * 3 + c]
        out[o + c] = Math.round(
          p00 * (1 - fx) * (1 - fy) + p10 * fx * (1 - fy) + p01 * (1 - fx) * fy + p11 * fx * fy,
        )
      }
    }
  }
  return { w: nw, h: nh, data: out }
}

// ── main ─────────────────────────────────────────────────────────
const src = toRgb(decodePng(fs.readFileSync(SRC)))
console.log(`source: ${src.w}x${src.h}`)

// Sample the crest's background purple (patch near top-center, inside the gold frame)
function patchAvg(x0, y0, size) {
  let sr = 0, sg = 0, sb = 0, n = 0
  for (let y = y0; y < y0 + size; y++)
    for (let x = x0; x < x0 + size; x++) {
      const o = (y * src.w + x) * 3
      sr += src.data[o]; sg += src.data[o + 1]; sb += src.data[o + 2]; n++
    }
  return [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)]
}
const corner = px(src, 3, 3)
const bg = patchAvg(Math.floor(src.w * 0.5) - 20, Math.floor(src.h * 0.06), 40)
console.log('corner pixel:', corner, '-> bg purple:', bg, '#' + bg.map((v) => v.toString(16).padStart(2, '0')).join(''))

// Replace near-black corner pixels (outside the rounded frame) with bg purple
const clean = { w: src.w, h: src.h, data: Buffer.from(src.data) }
for (let i = 0; i < src.w * src.h; i++) {
  const o = i * 3
  const r = clean.data[o], g = clean.data[o + 1], b = clean.data[o + 2]
  if (r < 30 && g < 30 && b < 30) {
    clean.data[o] = bg[0]; clean.data[o + 1] = bg[1]; clean.data[o + 2] = bg[2]
  }
}

// Compose a size x size opaque icon: bg canvas + centered crest with padding
function makeIcon(size, padFraction) {
  const inner = Math.round(size * (1 - 2 * padFraction))
  const art = resize(clean, inner, inner)
  const canvas = Buffer.alloc(size * size * 3)
  for (let i = 0; i < size * size; i++) {
    canvas[i * 3] = bg[0]; canvas[i * 3 + 1] = bg[1]; canvas[i * 3 + 2] = bg[2]
  }
  const off = Math.floor((size - inner) / 2)
  for (let y = 0; y < inner; y++)
    art.data.copy(canvas, ((y + off) * size + off) * 3, y * inner * 3, (y + 1) * inner * 3)
  return encodePng(size, size, canvas)
}

const pub = path.join(ROOT, 'public')
const targets = [
  ['apple-touch-icon.png', 180, 0.14], // iOS rounds corners itself; keep padding
  ['icon-192x192.png', 192, 0.12],
  ['icon-512x512.png', 512, 0.12],
  ['favicon-32x32.png', 32, 0.08],
]
for (const [name, size, pad] of targets) {
  fs.writeFileSync(path.join(pub, name), makeIcon(size, pad))
  console.log('wrote public/' + name, size + 'x' + size)
}
console.log('THEME_COLOR=#' + bg.map((v) => v.toString(16).padStart(2, '0')).join(''))
