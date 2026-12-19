// Draws the animated line-figure demos as inline SVG.
import { demos, warmupDemos } from '../logic/demos.js'
import { animation, view } from '../logic/figure.js'
import { esc } from './shared.js'

const loops = new Map()
const loopFor = demo => loops.get(demo) ?? loops.set(demo, animation(demo)).get(demo)

// `still` is for people who have asked their device to reduce motion: it shows the far
// end of the movement and nothing moves.
function drawing(demo, name, still) {
  const { layers, keyTimes, duration, turn } = loopFor(demo)
  const { width, height, ground } = view
  const floor = `<path class="floor" d="M4 ${ground + 2.5}H${width - 4}"/>`
  const paths = layers.map(({ kind, values }) => {
    const moves = !still && values.some(value => value !== values[0])
    const motion = `<animate attributeName="d" dur="${duration}s" repeatCount="indefinite"
      calcMode="linear" keyTimes="${keyTimes.join(';')}" values="${values.join(';')}"/>`
    // Seen from the front, the second arm and leg are as near as the first.
    const style = kind === 'far' && demo.front ? 'body' : kind
    return `<path class="${style}" d="${values[still ? turn : 0]}">${moves ? motion : ''}</path>`
  })
  return `<svg class="figure" viewBox="0 0 ${width} ${height}" role="img"
    aria-label="${esc(name)}, ${still ? 'illustration' : 'animated demonstration'}">
    ${demo.floor === false ? '' : floor}
    <path class="prop" d="${demo.props ?? ''}"/>
    ${paths.join('')}
  </svg>`
}

export const exerciseFigure = (id, name, still) => drawing(demos[id], name, still)
export const warmupFigure = (step, name, still) => drawing(warmupDemos[step], name, still)
