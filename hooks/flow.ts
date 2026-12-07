// Celestial energy: fractal noise bent by more fractal noise, so currents fold
// into smaller currents, with bright filaments running along them and stars
// behind. The costly part is drawn small and smoothed up; the stars stay sharp.
import {
  abs, buffer, clamp, exp, floor, fract, int, length, max, min, mix, mod, normalize, picture, range, shader, shapes,
  sin, size, smoothstep, time, unsigned, values, vec2, vec3, vec4,
} from 'claude-code/shader'

// level: how full the context window is (the app eases each change).
// seed: a number per chat, so each gets its own shooting stars.
const tide = values({ level: [0, 1], seed: [0, 1] })

// A whole-number point to a steady random number from 0 up to 1.
const word = (x: number, y: number) => {
  let h = int(int(x) * 0x27d4eb2d + int(y) * 0x165667b1)
  h = int((h ^ (h >>> 15)) * 0x2c1b3c6d)
  return int((h ^ (h >>> 12)) * 0x297a2d39)
}
const hash = (x: number, y: number) => unsigned(int((word(x, y) >>> 8) & 65535)) / 65536

// Each grid corner is a slope in a random direction, not a random height:
// heights alone leave square-edged patches.
const slope = (ix: number, iy: number, fx: number, fy: number) => {
  const h = word(ix, iy)
  const gx = unsigned(int((h >>> 8) & 1023)) / 511.5 - 1
  const gy = unsigned(int((h >>> 20) & 1023)) / 511.5 - 1
  return gx * fx + gy * fy
}

const noise = (v: vec2) => {
  const i = vec2(floor(v))
  const f = vec2(fract(v))
  const u = vec2(f * f * f * (f * (f * 6 - 15) + 10))
  const low = mix(slope(i.x, i.y, f.x, f.y), slope(i.x + 1, i.y, f.x - 1, f.y), u.x)
  const high = mix(slope(i.x, i.y + 1, f.x, f.y - 1), slope(i.x + 1, i.y + 1, f.x - 1, f.y - 1), u.x)
  return clamp(0.5 + 0.95 * mix(low, high, u.y), 0, 1)
}

// Each layer is turned and twice as fine as the one before: the fractal.
const turnFiner = (v: vec2) => vec2(1.6 * v.x + 1.2 * v.y + 7.3, -1.2 * v.x + 1.6 * v.y + 2.9)

const cloud = (start: vec2) => {
  let v = start
  let sum = 0
  let part = 0.5
  for (const _ of range(3)) {
    sum += part * noise(v)
    v = turnFiner(v)
    part *= 0.5
  }
  return sum / 0.875
}

// The same, creased where the noise crosses its middle: thin bright threads.
const threads = (start: vec2) => {
  let v = start
  let sum = 0
  let part = 0.5
  for (const _ of range(4)) {
    const crease = 1 - abs(2 * noise(v) - 1)
    sum += part * crease * crease
    v = turnFiner(v)
    part *= 0.5
  }
  return sum / 0.9375
}

const energy = buffer({ scale: 0.5, float: 16 }, p => {
  const t = time * 0.018
  const v = vec2((p.uv.x - 0.5) * (size.x / size.y) * 3, (p.uv.y - 0.5) * 3)

  // Bend the plane by fractal noise, then read more fractal noise through it.
  const q = vec2(cloud(vec2(v.x + t, v.y - 0.6 * t)), cloud(vec2(v.x + 5.2 - 0.7 * t, v.y + 1.3 + t)))
  const bent = vec2(v.x + 2.6 * q.x + 0.5 * t, v.y + 2.6 * q.y - 0.4 * t)
  const body = cloud(bent)
  const line = threads(vec2(bent.x * 1.1 + 1.8 * body, bent.y * 1.1 - 1.8 * body + 0.5 * t))

  const haze = smoothstep(0.22, 0.75, body)
  const glow = smoothstep(0.56, 0.97, line)
  const core = glow * glow * glow

  // Deep blue space, bright blue currents with green ones among them, icy blue
  // and mint where hottest. No violet: that means the context window alone.
  let c = vec3(0.012, 0.03, 0.1)
  const blue = vec3(mix(vec3(0.08, 0.2, 1), vec3(0.04, 0.62, 1), smoothstep(0.36, 0.64, q.x)))
  const current = vec3(mix(blue, vec3(0.04, 0.78, 0.4), smoothstep(0.5, 0.64, q.y)))
  const hot = vec3(mix(vec3(0.5, 0.85, 1), vec3(0.6, 1, 0.75), smoothstep(0.5, 0.64, q.y)))
  c = vec3(c + current * (0.6 * haze + 0.95 * glow * (0.35 + haze)))
  c = vec3(c + hot * (core * (0.5 + 0.6 * haze)))
  return vec4(c, haze)
})

const sky = picture(p => {
  const e = vec4(energy.sample(p.uv))
  let c = vec3(e.rgb)

  // One possible star in each square, kept clear of the square's edges.
  const SQUARE = 44
  const g = vec2(floor(p.point / SQUARE))
  const pick = hash(g.x + 31, g.y + 17)
  if (pick > 0.5) {
    const at = vec2(
      (g.x + 0.15 + 0.7 * hash(g.x + 101, g.y)) * SQUARE,
      (g.y + 0.15 + 0.7 * hash(g.x, g.y + 211)) * SQUARE,
    )
    const away = length(vec2(p.point - at))
    const wide = 0.6 + 2.2 * (pick - 0.5)
    const shimmer = 0.75 + 0.25 * sin(time * (0.3 + 0.5 * pick) + pick * 90)
    const star = exp((-away * away) / (wide * wide)) * shimmer * (1 - 0.7 * e.a)
    c = vec3(c + vec3(0.8, 0.88, 1) * (star * 0.85))
  }

  // The violet band: a narrow, soft ribbon at the context level, with the blue and
  // green currents above and below it. The currents push its edges about and
  // show through it. It starts at the bottom edge and ends just inside the top.
  const level = tide.level
  const roll = 0.05 * level * (1 - level) * (sin(p.uv.x * 9 + time * 0.25) + 0.6 * sin(p.uv.x * 21 - time * 0.18))
  const bend = 0.22 * level * (1 - level) * (e.a - 0.5)
  const off = p.uv.y - (0.98 * level + roll + bend)
  const begun = smoothstep(0, 0.01, level)
  const heart = exp(off * off * -1100) * begun
  const halo = exp(off * off * -220) * begun
  const power = max(c.r, max(c.g, c.b))
  const violet = vec3(vec3(0.25, 0.03, 0.66) + vec3(0.5, 0.16, 1.3) * power)
  c = vec3(mix(c, violet, heart * 0.85) + vec3(0.11, 0.015, 0.3) * (halo * (0.25 + power)))

  // Calmer behind the chat column, full strength toward both sides.
  const side = smoothstep(0.12, 0.42, abs(p.uv.x - 0.5))
  c = vec3(c * mix(0.5, 1, side))
  // Roll the brightest parts off softly, and break up color banding.
  c = vec3(1 - exp(c * -1.25))
  const grain = (hash(floor(p.pixel.x), floor(p.pixel.y)) - 0.5) / 255
  return vec4(vec3(clamp(c + grain, 0, 1)), 1)
})

// ---------- the shooting star ----------

// Time is cut into turns. Most turns hold one star, at a random moment and place.
// The first turn always has one, 4 seconds after the scene starts.
const TURN = 20
const FLIGHT = 4
const LINGER = 2.4
const DUST = 190

// Each flight goes from just past one side of the window to just past the
// other: a random side, a random height at each end, and its own curve.
const OUTSIDE = 40
const flight = () => {
  const turnNo = floor(time / TURN)
  const pick = (n: number) => hash(turnNo * 8 + n, floor(tide.seed * 1023 + 0.5) + 77)
  const way = pick(2) < 0.5 ? -1 : 1
  const run = size.x + 2 * OUTSIDE
  const from = 0.25 + 0.65 * pick(4)
  const to = clamp(from + 0.9 * (pick(5) - 0.6), 0.15, 0.9)
  const bow = size.y * (0.08 + 0.16 * pick(6))
  return {
    on: turnNo < 0.5 || pick(0) < 0.7,
    age: time - turnNo * TURN - (turnNo < 0.5 ? 4 : 2 + pick(1) * (TURN - FLIGHT - LINGER - 2.2)),
    way,
    run,
    x: size.x * 0.5 - way * run * 0.5,
    y: size.y * from,
    // Below zero, it rises first.
    drop: size.y * (from - to) - bow,
    bow,
  }
}
// Window points to the -1 to 1 the shapes are placed in.
const toTarget = (x: number, y: number) => vec2((x / size.x) * 2 - 1, (y / size.y) * 2 - 1)
// A little calmer behind the chat column, but less than the rest of the scene.
const calmAt = (x: number) => mix(0.75, 1, smoothstep(0.12, 0.42, abs(x / size.x - 0.5)))

// The streak: a ribbon along the path, widest at the head.
const streak = shapes(
  { count: 34, cover: 0.03, draw: 'strip', blend: 'over' },
  v => {
    const f = flight()
    const gone = f.age / FLIGHT
    if (!f.on || f.age < 0 || gone > 1.3) {
      return { hide: true }
    }
    const back = floor(v / 2) / 16
    const edge = mod(v, 2) * 2 - 1
    const s = clamp(gone - back * 0.16, 0, 1)
    const along = vec2(normalize(vec2(f.way * f.run, -f.drop - 2 * f.bow * s)))
    const half = (0.8 + 4 * (1 - back)) * edge
    const x = f.x + f.way * f.run * s - along.y * half
    const y = f.y - f.drop * s - f.bow * s * s + along.x * half
    const shine = smoothstep(0, 0.03, gone) * (1 - smoothstep(1, 1.3, gone)) * calmAt(x)
    return { at: toTarget(x, y), a: vec4(edge, back, shine, 0) }
  },
  spot => {
    const tail = 1 - spot.a.y
    const lit = exp(spot.a.x * spot.a.x * -5) * tail * tail * spot.a.z
    // Painted over, not added: gold added to blue washes out to white.
    return vec4(vec3(mix(vec3(1, 0.7, 0.28), vec3(1, 0.92, 0.7), tail)) * lit, lit)
  },
)

// The dust: four-pointed sparkles shed along the path. Each drifts out, sinks,
// twinkles slowly and fades. Number 0 is the bright head.
const dust = shapes(
  { count: 4, instances: DUST, cover: 0.04, draw: 'strip', blend: 'over' },
  (v, n) => {
    const f = flight()
    const r = (k: number) => hash(n * 8 + k, floor(time / TURN) + 401)
    const head = n < 0.5
    const s = head ? clamp(f.age / FLIGHT, 0, 1) : (n - r(0)) / DUST
    const age = head ? f.age : f.age - s * FLIGHT
    const life = head ? FLIGHT * 1.15 : 0.9 + 1.4 * r(1)
    if (!f.on || age < 0 || age > life) {
      return { hide: true }
    }
    const spread = head ? 0 : 1 - exp(age * -2)
    const x = f.x + f.way * f.run * s + (r(2) - 0.5) * 58 * spread
    const y = f.y - f.drop * s - f.bow * s * s + (r(3) - 0.5) * 50 * spread - (head ? 0 : 8 * age * age)
    const half = head ? 20 : 3.4 + 4 * r(4) * r(4)
    const left = 1 - age / life
    const twinkle = 0.65 + 0.35 * sin(age * 8 + r(5) * 6.3)
    const shine = head
      ? smoothstep(0, 0.2, age) * smoothstep(0, 0.1, left)
      : smoothstep(0, 0.1, age) * smoothstep(0, 0.7, left) * twinkle * 1.8
    const across = mod(v, 2) * 2 - 1
    const up = floor(v / 2) * 2 - 1
    return {
      at: toTarget(x + across * half, y + up * half),
      a: vec4(across, up, shine * calmAt(x), head ? 1 : r(6)),
    }
  },
  spot => {
    const x = abs(spot.a.x)
    const y = abs(spot.a.y)
    const away = length(vec2(x, y))
    const rays = exp(x * -20 - y * 3) + exp(y * -20 - x * 3)
    const lit = (exp(away * away * -9) + 0.7 * rays) * clamp(1 - away, 0, 1) * spot.a.z * 2
    const solid = min(lit, 1)
    const gold = vec3(mix(vec3(1, 0.7, 0.22), vec3(1, 0.82, 0.4), spot.a.w))
    // Every one has a pure white middle, however faint it is.
    return vec4(vec3(mix(gold, vec3(1), 1 - smoothstep(0.06, 0.34, away))) * solid, solid)
  },
)

export default shader({ fps: 30, passes: [energy, sky, streak, dust] })
