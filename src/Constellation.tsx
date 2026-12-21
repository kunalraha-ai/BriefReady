import { useEffect, useRef } from 'react'
import portrait from './assets/apollo.webp'

/* Irregular constellations keep the reading area and the statue's face clear. */
type Glyph = [string, number, number, number, number, number]
const wide: Glyph[] = [
  ['Δ', 6.1, 26, 36, 0.48, -12],
  ['Ψ', 20, 15, 23, 0.4, 14],
  ['β', 32, 17, 30, 0.47, 15],
  ['Σ', 11, 52, 48, 0.49, -14],
  ['Γ', 21, 36, 36, 0.47, -14],
  ['α', 4, 69, 29, 0.31, 18],
  ['Φ', 21, 74, 36, 0.55, 16],
  ['Λ', 76, 77, 41, 0.52, -10],
  ['ξ', 35, 88, 28, 0.38, 19],
  ['Ω', 13, 84, 30, 0.44, -10],
  ['π', 88, 84, 26, 0.3, 16],
  ['Θ', 84.3, 15.6, 36, 0.5, 15],
  ['Ω', 93.8, 30, 48, 0.67, -14],
  ['δ', 94.2, 69, 32, 0.48, 12],
  ['μ', 86, 54, 28, 0.56, -17],
  ['λ', 68, 14, 24, 0.48, 11],
  ['Σ', 76, 41, 23, 0.46, -18],
  ['φ', 58, 94, 27, 0.37, 12],
  ['Τ', 98, 48, 23, 0.27, 12],
  ['ζ', 22, 58, 17, 0.29, -8],
  ['χ', 78, 64, 16, 0.34, 18],
]
const narrow: Glyph[] = [
  ['Ω', 10, 20, 30, 0.57, -13],
  ['λ', 30, 12, 15, 0.43, 15],
  ['Ψ', 84, 15, 24, 0.52, 12],
  ['Σ', 92, 34, 22, 0.48, 9],
  ['Φ', 8, 62, 24, 0.45, -15],
  ['α', 87, 77, 24, 0.48, 14],
  ['Δ', 12, 80, 24, 0.47, 21],
  ['Γ', 93, 56, 19, 0.4, -17],
  ['ξ', 32, 88, 19, 0.36, 12],
  ['π', 72, 88, 21, 0.37, -14],
]
function Orbital() {
  return (
    <div className="orbital">
      <svg viewBox="0 0 800 800" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="wire" x1="0" x2="1" y1="0" y2=".8">
            <stop offset="0" stopColor="#86a4cd" stopOpacity=".18" />
            <stop offset=".35" stopColor="#c0d8ff" stopOpacity=".86" />
            <stop offset=".64" stopColor="#789ece" stopOpacity=".22" />
            <stop offset="1" stopColor="#82a3e2" stopOpacity=".64" />
          </linearGradient>
          <clipPath id="edge">
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M0 0H800V800H0Z M240 170L190 240 240 413 290 490 285 560 240 584 183 601 179 632 198 672 305 745 522 643 605 316 579 202 445 98Z"
            />
          </clipPath>
          <path id="star" d="M0 -14 Q1.3 -1.3 11 0 Q1.3 1.3 0 14 Q-1.3 1.3 -11 0 Q-1.3 -1.3 0 -14" />
        </defs>
        <g stroke="url(#wire)">
          <circle cx="400" cy="400" r="352" strokeWidth=".9" />
          <circle cx="400" cy="400" r="326" strokeWidth=".75" />
          <circle cx="400" cy="400" r="318" strokeWidth=".65" strokeDasharray="2 6" />
          <g clipPath="url(#edge)">
            <ellipse cx="400" cy="400" rx="399" ry="206" transform="rotate(-29 400 400)" strokeWidth=".8" />
            <ellipse
              cx="400"
              cy="400"
              rx="390"
              ry="222"
              transform="rotate(-30 400 400)"
              strokeWidth=".6"
              opacity=".55"
            />
          </g>
        </g>
        <g className="axis" stroke="#b3d1ff" strokeWidth=".85">
          {Array.from({ length: 144 }, (_, n) => (
            <path
              key={n}
              d={n % 6 === 0 ? 'M400 41v14' : 'M400 45v6'}
              opacity={n % 6 === 0 ? 0.76 : 0.4}
              transform={'rotate(' + n * 2.5 + ' 400 400)'}
            />
          ))}
        </g>
        <g fill="#e0eeff">
          <use href="#star" x="80.97" y="251.2" />
          <use href="#star" x="692" y="597" />
          <use href="#star" x="225" y="705" transform="rotate(13 225 705)" />
          <circle cx="134" cy="630.5" r="3.5" />
          <circle cx="595.4" cy="107.3" r="3" />
          <circle cx="86.2" cy="488" r="3.2" />
          <circle cx="742" cy="317" r="3.4" />
        </g>
      </svg>
    </div>
  )
}
export function Constellation({ paused }: { paused: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const elapsed = useRef(0)
  useEffect(() => {
    const c = canvas.current!
    const ctx = c.getContext('2d')!
    let width = 0,
      height = 0,
      dpr = 1,
      active = true,
      frame = 0,
      last = 0,
      offsetX = 0,
      offsetY = 0,
      targetX = 0,
      targetY = 0
    const random = (n: number) => {
      const a = Math.sin(2039 * n + 5) * 37433.1
      return a - Math.floor(a)
    }
    const dust = Array.from({ length: 350 }, (_, i) => ({
      x: random(i + 41),
      y: random(i + 1901),
      size: random(i + 501) ** 4 * 1.5 + 0.36,
      speed: random(i + 320) * 3 + 0.8,
      phase: i * 2.1,
    }))
    const draw = (time: number) => {
      if (!paused && last) elapsed.current += Math.min(60, time - last) / 1000
      last = time
      const t = elapsed.current,
        small = width <= 760,
        s = small ? 1 : Math.min(1.22, Math.max(0.72, width / 1440))
      offsetX += (targetX - offsetX) * 0.044
      offsetY += (targetY - offsetY) * 0.044
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = '#b8d5ff'
      for (let i = 0; i < (small ? 150 : dust.length); i++) {
        const d = dust[i]
        const x = d.x * width + Math.sin(t * 0.24 + d.phase) * 8 + offsetX * d.speed
        const y = ((d.y * height + height - ((t * d.speed) % height)) % height) + offsetY * d.speed
        const dim = x > width * 0.28 && x < width * 0.72 && y > height * 0.24 && y < height * 0.8
        ctx.globalAlpha = (dim ? 0.22 : 0.68) * (0.64 + Math.sin(t * d.speed * 0.34 + d.phase) * 0.33)
        ctx.beginPath()
        ctx.arc(x, y, d.size * s * 0.8, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ;(small ? narrow : wide).forEach(([letter, x, y, size, a, r], i) => {
        const u = t * (0.26 + 0.15 * random(i)) + i * 11.234
        const depth = size / 12
        ctx.save()
        ctx.translate(
          (x * width) / 100 + Math.sin(u * 0.76) * depth * 3 + offsetX * depth,
          (y * height) / 100 + Math.cos(u) * depth * 5 + offsetY * depth,
        )
        ctx.rotate(((r + Math.sin(u * 0.69) * 8) * Math.PI) / 180)
        ctx.font = size * s + 'px "Times New Roman",serif'
        ctx.fillStyle = '#b2cfff'
        ctx.globalAlpha = a * (0.89 + 0.11 * Math.sin(u * 1.4))
        ctx.shadowBlur = 9
        ctx.shadowColor = '#528cf72e'
        ctx.fillText(letter, 0, 0)
        ctx.restore()
      })
    }
    function tick(time: number) {
      if (!active || paused) return
      if (!last || time - last >= 30) draw(time)
      frame = requestAnimationFrame(tick)
    }
    const observe = new ResizeObserver(() => {
      width = c.clientWidth
      height = c.clientHeight
      dpr = Math.min(devicePixelRatio || 1, 2)
      c.width = width * dpr
      c.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      draw(performance.now())
    })
    const intersect = new IntersectionObserver(([e]) => {
      active = e.isIntersecting
      cancelAnimationFrame(frame)
      if (active && !paused) {
        last = 0
        frame = requestAnimationFrame(tick)
      }
    })
    function move(e: PointerEvent) {
      targetX = (e.clientX / window.innerWidth - 0.5) * 7
      targetY = (e.clientY / window.innerHeight - 0.5) * 6
    }
    observe.observe(c)
    intersect.observe(c)
    if (!paused) window.addEventListener('pointermove', move, { passive: true })
    return () => {
      window.removeEventListener('pointermove', move)
      observe.disconnect()
      intersect.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [paused])
  return (
    <div className="sky" aria-hidden="true">
      <Orbital />
      <div className="statue">
        <img src={portrait} alt="" width="1254" height="1254" fetchPriority="high" />
      </div>
      <canvas ref={canvas} />
    </div>
  )
}
