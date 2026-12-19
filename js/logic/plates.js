import { roundTo2p5 } from './rounding.js'

export function plates(kg) {
  const load = Math.max(20, roundTo2p5(kg))
  let left = (load - 20) / 2
  const side = []
  for (const plate of [25, 20, 15, 10, 5, 2.5, 1.25]) {
    while (left >= plate) {
      side.push(plate)
      left -= plate
    }
  }
  return { load, remainder: +(kg - load).toFixed(3), side }
}
