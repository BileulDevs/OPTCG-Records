// Geometry of the 3D card viewer (CardViewer3D): the card's paper edge and the sleeve's
// layers, as plain styles. No Vue: built once, tested on their own.

/** Thickness of the card in pixels, and how many slices draw its edge. */
export const CARD_THICKNESS = 5
const SLICE_COUNT = 10
/**
 * A sleeve as a stack, back to front, in px from the middle: the printed back sheet, thin,
 * lined with silver inside; the card, as thick as a bare one; the clear front sheet.
 */
export const SLEEVE_Z = {
  back: -4,
  lining: -3.4,
  cardBack: -3,
  cardFront: 2,
  front: 3.6,
  glare: 4.1,
}
/** The card sits 2.5% inside the sleeve on every side (same ratio, so the same shape). */
export const CARD_INSET = '2.5%'

export const atDepth = (z: number) => ({ transform: `translateZ(${z}px)` })

/** Slices of card stock from z0 to z1, a touch darker toward the middle like a real card. */
function cardStock(z0: number, z1: number, extra: object = {}) {
  return Array.from({ length: SLICE_COUNT - 1 }, (_, i) => {
    const t = (i + 1) / SLICE_COUNT
    const z = z0 + t * (z1 - z0)
    const shade = Math.round(205 - 40 * Math.sin(t * Math.PI))
    return {
      key: `card${z}`,
      class: 'card-corners',
      style: {
        ...atDepth(z),
        backgroundColor: `rgb(${shade} ${shade - 4} ${shade - 12})`,
        ...extra,
      },
    }
  })
}

/** The edge of a card, drawn as slices between the faces; in a sleeve, the card inset. */
export function cardEdgeSlices(inSleeve: boolean) {
  return inSleeve
    ? cardStock(SLEEVE_Z.cardBack, SLEEVE_Z.cardFront, { inset: CARD_INSET })
    : cardStock(-CARD_THICKNESS / 2, CARD_THICKNESS / 2)
}

/**
 * The clear front sheet is flat over the card, then curls down over this many px to the
 * edge, where it is welded to the back: a rounded pillow, not two parallel plates. Kept
 * under the card's own margin (2.5%, about 7.5px on a phone) so it never cuts the card.
 */
const RIM = 7
/** Flat strips drawing each curl; more is smoother. */
const RIM_STEPS = 6

/**
 * The curl as a quarter ellipse, edge to flat: each strip starts `run` px in from the edge
 * at `rise` px above the back sheet, is `length` px wide and climbs at `angle` degrees.
 * Steep at the weld, flat where it meets the front sheet.
 */
export const RIM_STRIPS = (() => {
  const height = SLEEVE_Z.front - SLEEVE_Z.back
  const point = (i: number) => {
    const theta = ((i / RIM_STEPS) * Math.PI) / 2
    return { x: RIM * (1 - Math.cos(theta)), z: height * Math.sin(theta) }
  }
  return Array.from({ length: RIM_STEPS }, (_, i) => {
    const a = point(i)
    const b = point(i + 1)
    const angle = (Math.atan2(b.z - a.z, b.x - a.x) * 180) / Math.PI
    return {
      run: a.x,
      rise: a.z,
      length: Math.hypot(b.x - a.x, b.z - a.z),
      angle,
    }
  })
})()

/**
 * The strips of the four sides. Each side's strips stop where the next side's begin
 * (inset by their run), so the corners are not drawn twice. The plastic catches more light
 * where it is steep, as a real sleeve's edge does.
 */
export const SLEEVE_RIM = RIM_STRIPS.flatMap(
  ({ run, rise, length, angle }, i) => {
    const z = SLEEVE_Z.back + rise
    const background = `rgb(255 255 255 / ${(0.1 + 0.3 * Math.sin((angle * Math.PI) / 180)).toFixed(3)})`
    const along = `${run}px`
    const sides = [
      {
        side: 'left',
        box: { left: along, top: along, bottom: along, width: `${length}px` },
        origin: 'left center',
        turn: `rotateY(${-angle}deg)`,
      },
      {
        side: 'right',
        box: { right: along, top: along, bottom: along, width: `${length}px` },
        origin: 'right center',
        turn: `rotateY(${angle}deg)`,
      },
      {
        side: 'top',
        box: { top: along, left: along, right: along, height: `${length}px` },
        origin: 'center top',
        turn: `rotateX(${angle}deg)`,
      },
      {
        side: 'bottom',
        box: {
          bottom: along,
          left: along,
          right: along,
          height: `${length}px`,
        },
        origin: 'center bottom',
        turn: `rotateX(${-angle}deg)`,
      },
    ]
    return sides.map(({ side, box, origin, turn }) => ({
      key: `${side}${i}`,
      style: {
        ...box,
        transformOrigin: origin,
        transform: `translateZ(${z}px) ${turn}`,
        background,
      },
    }))
  },
)
export const RIM_INSET = `${RIM}px`
