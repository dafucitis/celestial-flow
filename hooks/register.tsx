import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs } from 'claude-code'

// Celestial energy flow. The moving picture is ./flow.ts, played on the GPU.
// A narrow violet band rises from the bottom as the context window fills, to the
// top when full. STILL shows alone where the shader cannot play (or under reduced
// motion). It never changes and has no band: changing only the shader's
// values is what keeps the shader running.

const SCENE = 'celestial-flow'
const W = 1600
const H = 1000

const filled = atom({ plugin: 'celestial-flow', key: 'filled' } as const, 0)

// Picks this chat's own run of shooting stars. Set once per load, never while
// drawing, so the stars do not jump.
let seed = 0

const LOOK: ThemeSetArgs = {
  backdrop: { scene: SCENE, glass: { blur: 4, tint: '#0a0a24', opacity: 0.35 } },
  overrideColorScheme: 'dark',
}

function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rnd = seeded(20261129)

// Lines traced through a field of big swirls carrying smaller ones.
function stream(): string {
  let x = -100 + rnd() * (W + 200)
  let y = rnd() * H
  let d = `M${x.toFixed(0)},${y.toFixed(0)}`
  for (let i = 0; i < 34; i++) {
    let angle = 0
    let finer = 1
    for (let layer = 0; layer < 3; layer++) {
      angle += (1.7 * Math.sin(x * 0.0032 * finer + layer * 2) * Math.cos(y * 0.0041 * finer - layer)) / finer
      finer *= 2
    }
    x += Math.cos(angle) * 22
    y += Math.sin(angle) * 22
    d += `L${x.toFixed(0)},${y.toFixed(0)}`
  }
  return d
}

const INKS = ['#2f6bff', '#22b8ff', '#2fd68a', '#9fe4ff']
const STREAMS = Array.from({ length: 110 }, (_, i) => {
  const width = (0.6 + rnd() * 2).toFixed(1)
  const faint = (0.12 + rnd() * 0.3).toFixed(2)
  return `<path d="${stream()}" stroke="${INKS[i % INKS.length]}" stroke-width="${width}" opacity="${faint}"/>`
}).join('')

const STARS = Array.from({ length: 150 }, () => {
  const x = (rnd() * W).toFixed(0)
  const y = (rnd() * H).toFixed(0)
  return `<circle cx="${x}" cy="${y}" r="${(0.5 + rnd() * 1.1).toFixed(1)}" opacity="${(0.3 + rnd() * 0.6).toFixed(2)}"/>`
}).join('')

const cloud = (id: string, color: string) =>
  `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity=".5"/>` +
  `<stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`

const STILL =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">` +
  `<defs>${cloud('cf-blue', '#1f4fe0')}${cloud('cf-azure', '#0f86cc')}${cloud('cf-green', '#1c9a66')}</defs>` +
  `<rect width="${W}" height="${H}" fill="#060818"/>` +
  `<ellipse cx="260" cy="320" rx="620" ry="430" fill="url(#cf-blue)"/>` +
  `<ellipse cx="1340" cy="640" rx="640" ry="460" fill="url(#cf-azure)"/>` +
  `<ellipse cx="1250" cy="180" rx="430" ry="280" fill="url(#cf-green)"/>` +
  `<g fill="#dfe8ff">${STARS}</g>` +
  `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${STREAMS}</g>` +
  `</svg>`

async function record($: EngineInterface, percent: number | undefined) {
  if (percent !== undefined) {
    const now = Math.max(0, Math.min(100, Math.round(percent)))
    await update($, filled, () => now)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    seed = (Math.floor(await $.clock.now()) % 1024) / 1023
    const set = await $.theme.set(LOOK)
    if (!set.isDrawn) {
      $.ui.status(`celestial flow: ${set.reason}`)
    }
    const { context } = await $.session.usage()
    await record($, context.percent)

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('context')) {
      await record($, e.context.percent)
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== SCENE) {
      return next(e)
    }
    const { Shader, Svg } = $.ui.resolve(e)
    const level = (await read($, filled)) / 100

    return (
      <Shader module="./flow.ts" values={{ level, seed }}>
        <Svg source={STILL} alt="Currents of blue and green light flowing through a field of stars" />
      </Shader>
    )
  })
}
