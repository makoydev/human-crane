import { deflateSync, crc32 } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const logo = [
  [6, 3],
  [35, 3],
  [31, 10],
  [11, 10],
  [10, 13],
  [28, 13],
  [24, 20],
  [0, 20],
]
const shapes = [logo, logo.map(([x, y]) => [35 - x, 36 - y])]
const save = (ext, data) => writeFileSync(new URL('../icons/icon' + ext, import.meta.url), data)
save(
  '.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-7 -7 50 50"><rect x="-7" y="-7" width="50" height="50" rx="11" fill="#0b7a64"/>${shapes.map(p => `<polygon points="${p.join(' ')}" fill="#ffffff"/>`).join('')}</svg>`,
)
function int(value) {
  const buf = Buffer.alloc(4)
  buf.writeUInt32BE(value)
  return buf
}
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data])
  return Buffer.concat([int(data.length), body, int(crc32(body))])
}
function inside(points, x, y) {
  let on = false
  for (const [i, [a, b]] of points.entries()) {
    const [c, d] = points.at(i - 1)
    if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b)) on = !on
  }
  return on
}
for (const n of [180, 192, 512]) {
  const pixels = Buffer.alloc((n * 3 + 1) * n)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const mark = shapes.some(p => inside(p, (x * 50) / n - 7, (y * 50) / n - 7))
      pixels.set(mark ? [255, 255, 255] : [11, 122, 100], (3 * n + 1) * y + 1 + x * 3)
    }
  save(
    '-' + n + '.png',
    Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', Buffer.concat([int(n), int(n), Buffer.from([8, 2, 0, 0, 0])])),
      chunk('IDAT', deflateSync(pixels)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  )
}
