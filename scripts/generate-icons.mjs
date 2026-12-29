/**
 * Generates MyEyes PWA PNG icons with zero external dependencies.
 * Uses Node's built-in zlib plus a small PNG/CRC32 encoder and analytic SDF drawing.
 */
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const OUT = join(process.cwd(), 'public', 'icons')
mkdirSync(OUT, { recursive: true })

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(bytes) {
  let c = 0xffffffff
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function encodePng(width, height, rgba) {
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0 // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const smooth = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}
const mix = (a, b, t) => a + (b - a) * t

function roundedRectSdf(x, y, halfSize, radius) {
  const qx = Math.abs(x) - (halfSize - radius)
  const qy = Math.abs(y) - (halfSize - radius)
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius
}

function render(size, { maskable = false } = {}) {
  const rgba = Buffer.alloc(size * size * 4)
  const scale = maskable ? 0.78 : 1 // keep eye inside maskable safe zone
  const corner = maskable ? 0 : 0.23
  const eyeW = 0.68 * scale
  const eyeH = 0.37 * scale
  const stroke = 0.062 * scale
  const pupilR = 0.145 * scale
  const innerR = 0.055 * scale
  const aa = 1.6 / size

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      // Normalized [-0.5, 0.5] with y down
      const x = (px + 0.5) / size - 0.5
      const y = (py + 0.5) / size - 0.5

      // Background gradient: #b38efc -> #9b72f8 -> #7954df (MyEyes Purple)
      const t = clamp((x + y + 1) / 2)
      const r = t < 0.6 ? mix(179, 155, t / 0.6) : mix(155, 121, (t - 0.6) / 0.4)
      const g = t < 0.6 ? mix(142, 114, t / 0.6) : mix(114, 84, (t - 0.6) / 0.4)
      const b = t < 0.6 ? mix(252, 248, t / 0.6) : mix(248, 223, (t - 0.6) / 0.4)

      const rectD = roundedRectSdf(x, y, 0.5, corner)
      const bgAlpha = corner > 0 ? 1 - smooth(-aa, aa, rectD) : 1

      let fgAlpha = 0
      let fgR = 255, fgG = 255, fgB = 255

      // Eye outline: two parabolic curves y = ±eyeH * (1 - (x/eyeW)^2)
      if (Math.abs(x) <= eyeW + stroke) {
        const u = clamp(x / eyeW, -1, 1)
        const curve = eyeH * (1 - u * u)
        const slope = (-2 * eyeH * u) / eyeW
        const inv = 1 / Math.sqrt(1 + slope * slope)
        const dTop = Math.abs(y - curve) * inv
        const dBot = Math.abs(y + curve) * inv
        const d = Math.min(dTop, dBot) - stroke / 2
        // Taper endpoints smoothly
        const endFade = 1 - smooth(eyeW - aa, eyeW + stroke * 0.3, Math.abs(x))
        fgAlpha = Math.max(fgAlpha, (1 - smooth(-aa, aa, d)) * endFade)
      }

      const pupilD = Math.hypot(x, y) - pupilR
      const pupilA = 1 - smooth(-aa, aa, pupilD)
      if (pupilA > fgAlpha) {
        fgAlpha = pupilA
        fgR = 255; fgG = 255; fgB = 255
      }

      const innerD = Math.hypot(x, y) - innerR
      const innerA = 1 - smooth(-aa, aa, innerD)
      if (innerA > 0) {
        fgAlpha = Math.max(fgAlpha, innerA)
        fgR = mix(255, 121, innerA); fgG = mix(255, 84, innerA); fgB = mix(255, 223, innerA)
      }

      const outA = bgAlpha
      const compR = mix(r, fgR, fgAlpha * outA)
      const compG = mix(g, fgG, fgAlpha * outA)
      const compB = mix(b, fgB, fgAlpha * outA)

      const i = (py * size + px) * 4
      rgba[i] = Math.round(clamp(compR, 0, 255))
      rgba[i + 1] = Math.round(clamp(compG, 0, 255))
      rgba[i + 2] = Math.round(clamp(compB, 0, 255))
      rgba[i + 3] = Math.round(outA * 255)
    }
  }
  return encodePng(size, size, rgba)
}

const assets = [
  ['apple-touch-icon.png', 180, {}],
  ['icon-192.png', 192, {}],
  ['icon-512.png', 512, {}],
  ['icon-maskable-512.png', 512, { maskable: true }],
]

for (const [name, size, opts] of assets) {
  const png = render(size, opts)
  writeFileSync(join(OUT, name), png)
  console.log(`${name}: ${size}x${size}, ${png.length} bytes`)
}
