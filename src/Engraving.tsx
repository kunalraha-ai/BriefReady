import { memo, useId } from 'react'

// The prints share an ink, a paper and the same set of engraving tools.
// Deterministic marks keep the same positions when the cards re-render.
const palette = [
  { ink: '#e5eef9', paper: '#10141a', glow: '#414c59', dark: '#080a0e' },
  { ink: '#bce2ed', paper: '#0c161c', glow: '#294b58', dark: '#070d11' },
  { ink: '#c6d2fc', paper: '#0e111f', glow: '#323e62', dark: '#080b14' },
  { ink: '#cbe7ff', paper: '#09121c', glow: '#254967', dark: '#060b11' },
]

function marks(count: number, seed: number, draw: (index: number, random: () => number) => string) {
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  return Array.from({ length: count }, (_, i) => draw(i, random)).join('')
}

const n = (v: number) => Math.round(v * 10) / 10
type Point = [number, number]

// Interpolate along a ridge, breaking the regular edges of the silhouette.
function ridge(points: Point[], amount = 1, seed = 24) {
  return (
    points
      .map(([x, y], i) => {
        if (i === 0) return `M${x} ${y}`
        const [a, b] = points[i - 1]
        const steps = Math.ceil(Math.hypot(x - a, y - b) / 1.25)
        return marks(steps, seed + i, (k, r) => {
          const t = (k + 1) / steps
          return `L${n(a + t * (x - a))} ${n(b + t * (y - b) + (t === 1 ? 0 : amount * (2 * r() - 1)))}`
        })
      })
      .join('') + 'V125H-1Z'
  )
}

const dust = marks(380, 215, (_, r) => `M${n(r() * 45)} ${n(r() * 41)}h.1`)
const stars = marks(105, 312, (_, r) => `M${n(r() * 360)} ${n(r() * 66)}h${n(0.05 + 0.43 * r())}`)
const wisps = marks(52, 212, (_, r) => `M${n(371 * r())} ${n(29 + 46 * r())}h-${n(4 + 55 * r())}`)
const birds = (
  <path
    strokeWidth=".85"
    fill="none"
    d="M0 3q3 0 4 2 2-3 5-3m3-4q2.3 0 3.5 1.5Q17-3 20-3m-2 11q2-.5 3.2 1Q22 7 25 6"
  />
)
const shade = marks(70, 211, (i, r) => `M${n(i * 6 + r() * 5)} ${n(80 + r() * 35)}l-11 12`)

type InkProps = { hatch: string; dark: string }
function Cypress({ x, y, h }: { x: number; y: number; h: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${h / 40})`}>
      <path strokeWidth="1.3" d="M0 0v-17" />
      <path d="M0-40C-1-34-6-9-1-6Q6-5 1-32Z" strokeWidth=".45" />
      <path
        d={marks(
          26,
          x,
          (i, r) => `M${n(-0.14 * i * (0.5 + r() * 0.5))} ${n(-38 + i * 1.23)}l${n(1.5 * r())} -2`,
        )}
      />
      <path stroke="none" d="M.3-35Q5-11 .7-6L.3-15L-1-13L0-23L-1-19Z" />
    </g>
  )
}

function Temple({ hatch, dark }: InkProps) {
  const bay = ridge([
    [-1, 61],
    [24, 55],
    [51, 64],
    [91, 53],
    [131, 64],
    [222, 64],
    [245, 59],
    [267, 46],
    [276, 49],
    [303, 38],
    [333, 54],
    [361, 40],
  ])
  const cliff = ridge(
    [
      [-1, 113],
      [59, 108],
      [92, 89],
      [119, 83],
      [204, 83],
      [236, 79],
      [249, 88],
      [275, 86],
      [295, 101],
      [361, 111],
    ],
    1.8,
  )
  return (
    <>
      <circle cx="79" cy="38" r="14" fill="none" strokeWidth=".7" opacity=".85" />
      <path d="M37 42H70M54 45H113M84 34h24M23 31h32M77 49h41" strokeWidth=".55" opacity=".58" />
      <g transform="translate(112,27)">{birds}</g>
      <path d={bay} strokeOpacity=".55" strokeWidth=".4" />
      <path d={bay} fill={hatch} opacity=".24" stroke="none" />
      <path
        d={ridge([
          [-1, 65],
          [12, 54],
          [30, 57],
          [52, 70],
          [71, 68],
          [92, 75],
          [113, 73],
          [201, 73],
          [251, 74],
          [268, 63],
          [296, 62],
          [327, 48],
          [343, 51],
          [361, 45],
        ])}
        strokeOpacity=".65"
      />
      <path d="M-1 79H361V120H-1Z" strokeWidth=".45" />
      <path
        d={marks(90, 77, (_, r) => `M${n(r() * 360)} ${n(80 + r() * 32)}h${n(1 + r() * 30)}`)}
        opacity=".53"
      />
      <path d="M72 79h14m-21 2h15m-10 2h21m-18 2h10m-14 2h5m4 2h9m-23 2h15m-5 3h7" strokeWidth=".8" />
      <g strokeWidth=".6">
        <Cypress x={96} y={92} h={33} />
        <Cypress x={104} y={90} h={45} />
        <Cypress x={242} y={85} h={26} />
        <Cypress x={250} y={87} h={39} />
        <Cypress x={262} y={90} h={28} />
      </g>
      <path d={cliff} />
      <path d={cliff} fill={hatch} opacity=".45" stroke="none" />
      <g fill={dark}>
        {/* Side colonnade, fluted shafts and stepped stylobate */}
        <path d="M113 45L156 37H224V80L151 84L113 79Z" />
        {Array.from({ length: 8 }, (_, i) => (
          <g
            key={i}
            transform={`translate(${n(114 + i * 3.68 + i * i * 0.17)},${n(51 - 0.77 * i)}) scale(${n(0.54 + 0.04 * i)},${n(0.75 + 0.031 * i)})`}
          >
            <path d="M-3 0h6L2 3l.8 32h-5.6L-2 3Z" />
            <path d="M-1 4l-.4 30M-2 2h4" />
          </g>
        ))}
        <path d="M110 45L151 26L192 20L149 38Z" fill={hatch} />
        <path d="M110 45L150 37V45L111 51ZM111 47L150 40M113 49L150 43M115 44L153 26M126 42L164 24M138 39L180 22" />
        <path d="M149 38H234V46H149Z" />
        <path d="M149 37H234M150 40H233M150 44.8H233" strokeWidth="1.1" />
        <path d={marks(15, 10, (i) => `M${151 + 5.7 * i} 41v3`)} strokeWidth="2" />
        <path d="M145 37L191.5 19L238 37ZM151 36L191.5 21L232 36Z" strokeWidth=".95" />
        <path d="M155 35L191.5 22L228 35Z" fill={hatch} strokeWidth=".5" />
        <path
          d="M156 35L169 33L174 30L177 32L184 30L188 26L192 29L195 25L197 30L201 31L205 29L211 33L223 35Z"
          strokeWidth=".5"
        />
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i} transform={`translate(${n(152 + i * 11.28)},46)`}>
            <path d="M-3.7 0h7.4L2 3l.8 31h-5.6L-2 3Z" strokeWidth=".7" />
            <path d="M-2 2h4M-2.6 1h5.2M-1 3l-.4 30M.3 3l.3 30" strokeWidth=".75" />
          </g>
        ))}
        <path d="M108 80L146 84H237V80H146L108 77ZM106 80L145 85H239V87H145L106 82Z" strokeWidth=".85" />
        <path d="M146 82h90" />
      </g>
      <path
        d={ridge(
          [
            [-1, 80],
            [22, 83],
            [30, 92],
            [37, 88],
            [61, 103],
            [82, 97],
            [95, 90],
            [111, 96],
            [125, 91],
            [132, 98],
            [151, 95],
            [161, 92],
            [173, 100],
            [195, 93],
            [216, 96],
            [228, 89],
            [246, 94],
            [266, 91],
            [280, 95],
            [301, 79],
            [317, 83],
            [340, 76],
            [361, 78],
          ],
          1.5,
        )}
      />
      <path d={shade} opacity=".25" />
      <g strokeWidth=".55">
        <Cypress x={31} y={94} h={53} />
        <Cypress x={40} y={96} h={39} />
        <Cypress x={314} y={88} h={62} />
        <Cypress x={325} y={91} h={45} />
      </g>
      <path
        d={ridge(
          [
            [-1, 79],
            [26, 91],
            [46, 92],
            [70, 109],
            [89, 108],
            [108, 103],
            [142, 114],
            [152, 108],
            [178, 114],
            [206, 104],
            [225, 107],
            [247, 99],
            [264, 105],
            [285, 97],
            [306, 86],
            [350, 83],
            [361, 77],
          ],
          2,
        )}
        strokeOpacity=".51"
      />
    </>
  )
}

function Coffee({ dark }: { dark: string }) {
  // Each leaf is etched on both sides of its midrib.
  const leaves = [
    [55, 100, -48, 0.97],
    [54, 101, -115, 0.93],
    [55, 100, -185, 1.1],
    [31, 75, -28, 1.15],
    [30, 73, -142, 0.91],
    [30, 70, -90, 1.15],
    [77, 110, -29, 1.03],
    [88, 116, 169, 1.3],
    [28, 118, -155, 1.15],
  ]
  return (
    <g strokeWidth=".65" fill={dark}>
      <path d="M91 123Q37 99 22 55" strokeWidth="2.8" />
      {leaves.map(([x, y, a, s], i) => (
        <g key={i} transform={`translate(${x},${y}) rotate(${a}) scale(${s})`}>
          <path d="M0 0Q5-11 17-8Q28-6 34 1Q29 0 22 3T9 4Q5 5 0 0Z" strokeWidth=".9" />
          <path
            d="M0 0Q13-6 32 .5M4-1L9-7M8-2L13-8M12-3L17-7M17-2L21-6M21-2L24-4M4 0L10 4M8-1L15 4M13-2L19 3M17-2L23 2M22-1L26 1"
            strokeWidth=".48"
          />
        </g>
      ))}
      {[
        [19, 79],
        [26, 80],
        [24, 86],
        [32, 85],
        [47, 96],
        [54, 95],
        [49, 103],
        [57, 102],
        [43, 101],
        [64, 108],
        [70, 104],
      ].map(([x, y]) => (
        <g key={x} transform={`translate(${x},${y})`}>
          <circle r="4" strokeWidth=".9" />
          <path d="M-2.5 0Q-2-2 -1-2.3" strokeWidth="1.3" />
        </g>
      ))}
    </g>
  )
}

function Terraces({ hatch, dark }: InkProps) {
  const hill = ridge(
    [
      [-1, 47],
      [20, 39],
      [38, 46],
      [53, 42],
      [62, 43],
      [83, 28],
      [101, 31],
      [121, 20],
      [155, 49],
      [170, 58],
      [182, 56],
      [204, 67],
      [239, 67],
      [279, 43],
      [294, 48],
      [317, 30],
      [323, 32],
      [341, 22],
      [361, 36],
    ],
    1.1,
  )
  return (
    <>
      <circle cx="211" cy="44" r="22" strokeWidth=".9" fill="#d8f3fd" />
      <circle cx="211" cy="44" r="25" strokeWidth=".5" fill="none" />
      <g transform="translate(211,44)" opacity=".8">
        <path
          d={marks(87, 62, (i, r) => {
            const a = (Math.PI * 2 * i) / 87
            const len = i % 3 ? 3 + r() * 5 : 12 + r() * 4
            return `M${n(27 * Math.cos(a))} ${n(27 * Math.sin(a))}l${n(len * Math.cos(a))} ${n(len * Math.sin(a))}`
          })}
        />
      </g>
      <g transform="translate(146 21)">{birds}</g>
      <path stroke={dark} strokeWidth="1" d="M189 48H211m-20 2h40m-5-5h6m-33 8h30m-36 3h36" opacity=".8" />
      <path d={hill} />
      <path d={hill} fill={hatch} opacity=".45" stroke="none" />
      <path
        d="M65 62L84 29L81 42L96 37L94 42L121 20L111 37L120 32L109 45L123 36L133 40L133 36L172 61L127 70ZM318 31L307 48L325 36L341 22L331 42L356 33L340 67L297 61Z"
        strokeOpacity=".54"
      />
      <path
        d={ridge([
          [-1, 47],
          [20, 41],
          [41, 52],
          [56, 47],
          [96, 60],
          [133, 46],
          [153, 53],
          [181, 51],
          [222, 65],
          [262, 51],
          [273, 53],
          [310, 39],
          [319, 42],
          [354, 32],
          [361, 38],
        ])}
        strokeWidth=".65"
      />
      <path
        d={ridge([
          [-1, 38],
          [35, 54],
          [72, 50],
          [100, 59],
          [141, 61],
          [199, 75],
          [221, 69],
          [242, 73],
          [276, 56],
          [312, 53],
          [336, 42],
          [361, 45],
        ])}
      />
      {/* Rows following the terrain on alternating sides of the valley */}
      <path d="M-3 43Q45 45 78 58T160 72Q180 71 215 85L215 122H-3Z" strokeWidth="1" />
      <path
        d={marks(
          13,
          23,
          (i) =>
            `M-1 ${47 + i * 5}Q40 ${47 + i * 4} 78 ${61 + i * 3.1}T160 ${74 + i * 2.3}Q180 ${73 + i * 2.3} 215 ${87 + i * 2.5}`,
        )}
        opacity=".77"
      />
      <path d="M361 46Q321 54 305 61T253 66Q218 66 133 93L130 121H361Z" strokeWidth=".86" />
      {Array.from({ length: 11 }, (_, i) => (
        <path
          key={i}
          d={`M361 ${49 + i * 4}Q321 ${57 + i * 4} 305 ${64 + i * 4}Q290 ${69 + i * 4} 253 ${69 + i * 3}Q218 ${68 + i * 3} 130 ${95 + i * 2}`}
          strokeWidth={i % 2 ? 1.1 : 0.45}
          fill="none"
        />
      ))}
      <g transform="translate(262,66)">
        <Cypress x={-17} y={1} h={14} />
        <Cypress x={-14} y={1} h={21} />
        <Cypress x={17} y={1} h={17} />
        <Cypress x={21} y={0} h={24} />
        <Cypress x={26} y={1} h={13} />
        <path d="M-9-1v-7l6-6h11l6 6v8ZM-3-14l7 6v7M4-8h10M-4-1v-5h2v5M7-4v-2M11-4v-2" strokeWidth=".85" />
      </g>
      <path d="M-2 61Q30 82 105 78C159 73 183 98 247 99L256 122H-2Z" strokeWidth=".86" />
      <path
        d={marks(
          10,
          11,
          (i) =>
            `M-2 ${63 + i * 7}Q30 ${86 + i * 6} 105 ${81 + i * 4}C159 ${76 + i * 4} 183 ${101 + i * 3} 247 ${102 + i * 4}`,
        )}
        fill="none"
        strokeWidth=".85"
      />
      <path d="M361 63Q315 75 302 85Q282 95 242 87Q209 78 139 121H361Z" strokeWidth=".8" />
      <path
        d={marks(
          16,
          22,
          (i) =>
            `M361 ${67 + i * 6}Q315 ${79 + i * 4} 302 ${89 + i * 3}Q282 ${99 + i * 3} 242 ${90 + i * 3}Q209 ${81 + i * 2.8} ${144 + i * 4.5} 124`,
        )}
        fill="none"
        strokeWidth=".9"
      />
      <path
        d={ridge(
          [
            [-1, 104],
            [33, 95],
            [68, 111],
            [84, 113],
            [119, 123],
            [255, 123],
            [279, 106],
            [296, 110],
            [343, 83],
            [357, 84],
            [361, 82],
          ],
          1.6,
        )}
      />
      <Coffee dark={dark} />
    </>
  )
}

function pines(count: number, start: number, end: number, base: number, slope: number, h: number) {
  return marks(count, start * 3, (i, r) => {
    const x = start + ((end - start) * i) / count
    const y = base + (i / count) * slope
    const height = h * (0.45 + 0.5 * r() + 0.33 * Math.sin(i * 1.3))
    return `M${n(x)} ${n(y - height)}l${n(-0.2 * height)} ${n(height + 2)}h${n(0.4 * height)}Z`
  })
}

function Fir({ x, y, h }: { x: number; y: number; h: number }) {
  const branches = marks(12, x, (i, r) => {
    const length = (i + 1) * 0.7 + r() * 3
    const start = -49 + i * 3.6
    return `M0 ${n(start)}l${n(-length)} ${n(length * 0.72 + 1)}l${n(length * 0.85)} ${n(-length * 0.18)}l${n(length * 1.22)} ${n(length * 0.12)}L0 ${n(start)}`
  })
  return (
    <g transform={`translate(${x} ${y}) scale(${h / 50})`}>
      <path strokeWidth="1.2" d="M0-50V0" />
      <path d={branches} strokeWidth=".56" />
    </g>
  )
}

function Alpine({ hatch, dark }: InkProps) {
  const summit = ridge([
    [-1, 69],
    [21, 61],
    [42, 46],
    [50, 50],
    [63, 41],
    [81, 59],
    [94, 55],
    [107, 63],
    [116, 54],
    [122, 56],
    [139, 35],
    [145, 44],
    [153, 46],
    [158, 54],
    [180, 34],
    [187, 31],
    [198, 17],
    [203, 15],
    [219, 33],
    [225, 31],
    [230, 40],
    [237, 44],
    [246, 53],
    [260, 38],
    [265, 43],
    [270, 43],
    [279, 56],
    [293, 46],
    [304, 52],
    [317, 42],
    [335, 63],
    [361, 54],
  ])
  const facets =
    'M0 74L42 46L30 65L63 41L58 58L66 51L77 68ZM97 74L116 54L113 63L139 35L129 58L141 50L132 67L152 46L151 62ZM138 79L180 34L187 31L203 15L191 45L181 50L188 48L162 77L179 51L168 61L174 50ZM203 15L219 33L214 34L226 48L218 44L235 70L211 48L206 29L208 41L202 35ZM237 69L260 38L259 51L265 43L270 44L262 56L268 51L263 62L294 46L289 54L317 42L300 66L316 53L306 67Z'
  return (
    <>
      <path d="M99 16A15 15 0 1 0 115 37A16 16 0 0 1 99 16" fill="#dce7ff" />
      <g strokeWidth=".65" opacity=".95">
        <path d="M275 24l51-19M284 30l26-10M236 15l18-7M23 35L69 19M43 19l19-6" />
        <path d="M275 24l15-5.6M23 35l10-3.5M284 30l5-2" strokeWidth="1.2" />
        <path
          d={marks(26, 45, (_, r) => {
            const x = n(r() * 360),
              y = n(r() * 60),
              l = n(0.5 + r() * 1.4)
            return `M${x} ${n(y - l)}v${n(l * 2)}m${-l} ${-l}h${n(l * 2)}`
          })}
        />
      </g>
      <path
        d={ridge(
          [
            [-1, 45],
            [19, 39],
            [39, 51],
            [59, 35],
            [88, 51],
            [99, 46],
            [104, 48],
            [137, 30],
            [155, 47],
            [164, 36],
            [194, 56],
            [239, 54],
            [259, 29],
            [272, 44],
            [292, 32],
            [307, 46],
            [338, 29],
            [361, 41],
          ],
          1.6,
        )}
        fillOpacity=".68"
        strokeOpacity=".65"
      />
      <path d={summit} strokeWidth="1" />
      <path d={facets} fill={hatch} strokeOpacity=".52" />
      <path
        d="M57 48L63 41L63 53L66 47L75 59L63 44L55 60ZM125 54L139 35L135 48L138 43L132 49L125 61L129 50ZM151 62L180 34L187 31L198 17L203 15L216 30L208 25L214 35L207 29L210 44L203 24L201 35L198 29L193 42L195 29L184 49L187 38L177 46L181 40L163 57L169 49ZM246 55L260 38L258 47L255 44ZM276 52L293 46L303 51L291 48L281 56Z"
        fill="#c1cff7"
        strokeWidth=".38"
      />
      <path
        d="M45 52l-5 8m4-4 3-3m84 7 7-11-4 9 13-13-6 9m26-8 12-12M188 49l-14 18 12-10-8 13 20-30-10 23 11-14-9 23M205 41l10 18-10-12 7 14M225 36l5 8m7 10 6 4m-5-2-8 14m55-13 10-5"
        fill="none"
      />
      <path
        d={ridge(
          [
            [-1, 55],
            [25, 65],
            [62, 54],
            [94, 68],
            [111, 63],
            [126, 69],
            [146, 65],
            [165, 75],
            [222, 73],
            [246, 61],
            [260, 65],
            [292, 54],
            [320, 63],
            [343, 48],
            [361, 52],
          ],
          1.8,
        )}
      />
      <path
        d={pines(92, 0, 159, 59, 21, 6) + pines(96, 360, 197, 53, 26, 7)}
        strokeWidth=".36"
        strokeOpacity=".72"
      />
      <path d="M0 60L159 78H196L361 55V125H-1Z" stroke="none" />
      <path d="M14 79H345V120H14Z" strokeWidth=".8" />
      <path
        d={marks(124, 41, (_, r) => `M${n(70 + r() * 211)} ${n(80 + r() * 40)}h${n(1 + r() * 21)}`)}
        opacity=".5"
        strokeWidth=".45"
      />
      <path
        d="M181 81h14m-8 2h18m-29 2h34m-38 3h19m11-1h12m-33 3h27m-18 3h11m-25 2h24m-12 2h18m-28 2h9m7 0h17m-18 3h7m-24 3h26"
        opacity=".78"
      />
      <path
        d={pines(46, 0, 124, 63, 28, 18) + pines(41, 360, 236, 65, 26, 20)}
        strokeWidth=".48"
        strokeOpacity=".65"
      />
      <path d="M0 58L140 91L66 97L121 104H0ZM361 59L216 91L288 94L231 103H361Z" fill={dark} />
      {[
        [1, 90, 62],
        [17, 88, 38],
        [33, 93, 45],
        [51, 99, 30],
        [70, 108, 50],
        [91, 109, 31],
        [112, 112, 23],
        [242, 109, 19],
        [258, 109, 26],
        [273, 103, 42],
        [296, 103, 30],
        [307, 106, 47],
        [327, 103, 64],
        [345, 87, 45],
        [356, 89, 61],
      ].map(([x, y, h]) => (
        <Fir key={x} x={x} y={y} h={h} />
      ))}
      <path
        d={ridge(
          [
            [-1, 73],
            [36, 91],
            [54, 98],
            [96, 102],
            [119, 110],
            [150, 115],
            [192, 124],
            [206, 119],
            [260, 101],
            [289, 96],
            [330, 87],
            [361, 70],
          ],
          1.4,
        )}
        strokeOpacity=".63"
      />
    </>
  )
}

function Harbor({ hatch, dark }: InkProps) {
  const headland = ridge(
    [
      [-1, 40],
      [36, 28],
      [88, 47],
      [119, 45],
      [133, 53],
      [156, 54],
      [182, 67],
      [231, 67],
      [286, 35],
      [309, 40],
      [333, 28],
      [361, 31],
    ],
    0.8,
  )
  return (
    <>
      <circle cx="192" cy="39" r="19" fill="#cbe7ff" />
      <circle cx="192" cy="39" r="22" fill="none" opacity=".6" />
      <path d="M173 45h18m-14 4h35m-20 3h20" stroke={dark} />
      <g transform="translate(131 24)">{birds}</g>
      <g transform="translate(273 18) scale(.7)">{birds}</g>
      <path d={headland} />
      <path d={headland} fill={hatch} opacity=".43" />
      <path
        d={ridge([
          [-1, 32],
          [61, 54],
          [97, 45],
          [123, 56],
          [137, 57],
          [161, 70],
          [240, 70],
          [286, 52],
          [307, 51],
          [333, 37],
          [361, 25],
        ])}
      />
      <path d="M0 68H361V121H0Z" />
      <path
        d={marks(150, 56, (_, r) => `M${n(331 * r())} ${n(69 + 50 * r())}h${n(3 + 34 * r())}`)}
        opacity=".55"
      />
      <path
        d={marks(35, 81, (i, r) => `M${n(173 + 26 * r())} ${n(69 + i * 1.2)}h${n(7 + 16 * r())}`)}
        strokeWidth=".84"
      />
      <path d="M360 44L297 60L275 74L338 76L300 91L361 90Z" />
      <Cypress x={322} y={62} h={43} />
      <Cypress x={312} y={64} h={29} />
      <Cypress x={339} y={60} h={38} />
      <path
        d={ridge(
          [
            [-1, 42],
            [15, 39],
            [45, 62],
            [92, 63],
            [144, 86],
            [97, 88],
            [171, 119],
            [246, 124],
            [293, 97],
            [315, 91],
            [329, 81],
            [361, 74],
          ],
          1.4,
        )}
      />
      <path d={shade} opacity=".3" />
      <g transform="translate(246 80)" strokeWidth=".86">
        <path d="M-23-6L19-4L25-7Q23 4-15 1ZM-15-3L16-2M0-44V-5M0-44l8 2-8 2Z" />
        <path d="M-2-39Q-8-21-22-10L-2-8Z" fill="#cbe7ff" />
        <path d="M3-37Q16-25 16-9L3-8Z" fill={hatch} />
        <path d="M-20 4H9M-9 6h23M-2 9h10" />
      </g>
      <Cypress x={24} y={77} h={55} />
      <Cypress x={37} y={83} h={39} />
      <path d="M-1 85L130 96L171 111H-1ZM0 111H171v10M1 115H164M90 112v9" />
      <g transform="translate(85 11)" strokeWidth=".92">
        <path
          d="M-12 9C-36-5-36 29-22 38L-18 34C-30 25-30 2-11 14ZM12 9C36-5 36 29 22 38L18 34C30 25 30 2 11 14Z"
          fill={hatch}
        />
        <path d="M-14 5Q-5 19-17 27C-43 40-8 75-7 82L-13 87Q0 90 13 87L7 82C8 75 43 40 17 27Q5 19 14 5Z" />
        <path d="M-16 2Q0-1 16 2V5Q0 8-16 5ZM-15 3Q0 6 15 3M-10 17Q0 19 10 17M-11 20Q0 22 11 20M-13 23Q0 25 13 23M-18 28Q0 31 18 28M-24 35Q0 38 24 35M-25 38Q0 41 25 38M-25 49Q0 52 25 49M-24 52Q0 55 24 52M-7 82Q0 84 7 82" />
        <path
          d={marks(
            6,
            0,
            (i) => `M${-24 + 8 * i} ${n(41 - Math.pow(i - 2.5, 2) * 0.18)}v6h6v-4h-3v2h1m-4-4h8v6`,
          )}
          strokeWidth=".77"
          fill="none"
        />
        <path
          d={marks(13, 0, (i) => `M${n((i - 6) * 3.8)} 54Q${n((i - 6) * 3)} 65 ${n((i - 6) * 1.2)} 80`)}
          fill="none"
        />
      </g>
    </>
  )
}

const drawings = [memo(Temple), memo(Terraces), memo(Alpine), memo(Harbor)]

export function Engraving({ icon }: { icon: number }) {
  const id = useId()
  const scene = Math.abs(Math.trunc(icon)) % drawings.length || 0
  const { ink, paper, dark, glow } = palette[scene]
  const Drawing = drawings[scene]
  return (
    <svg
      aria-hidden="true"
      style={{ display: 'block', width: '100%', height: '100%' }}
      viewBox="0 0 360 120"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id={id + 'sky'} cx={['23%', '59%', '35%', '53%'][scene]} cy="53%" r="72%">
          <stop stopColor={glow} />
          <stop offset="1" stopColor={paper} />
        </radialGradient>
        <pattern id={id + 'grain'} width="45" height="41" patternUnits="userSpaceOnUse">
          <path stroke={ink} strokeWidth=".65" strokeLinecap="round" d={dust} />
        </pattern>
        <pattern
          id={id + 'hatch'}
          width="2.2"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(34)"
        >
          <path d="M1 0V4" strokeWidth=".7" stroke={ink} />
        </pattern>
      </defs>
      <rect width="360" height="120" fill={`url(#${id}sky)`} />
      <g stroke={ink} strokeWidth=".55" strokeLinejoin="round" strokeLinecap="round" fill={dark}>
        <path d={stars} opacity=".73" />
        <path d={wisps} opacity=".2" strokeWidth=".4" />
        <Drawing dark={dark} hatch={`url(#${id}hatch)`} />
      </g>
      <rect width="360" height="120" opacity=".11" fill={`url(#${id}grain)`} />
    </svg>
  )
}
