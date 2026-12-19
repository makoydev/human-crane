// Round the ratio in milligrams, with half a step added before integer division.
function scaled(kg, thousandths, step) {
  const units = Math.round(kg * 1000) * thousandths
  return Math.floor((units + step * 500000) / (step * 1000000)) * step
}
export const roundTo2p5 = kg => scaled(kg, 1000, 2.5)
export const backOff = (kg, relief = false) => scaled(kg, relief ? 875 : 900, 2.5)
export const painCut = (kg, bar) => scaled(kg, 900, bar ? 2.5 : 1)
