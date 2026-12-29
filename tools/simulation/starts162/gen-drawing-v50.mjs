// gen-drawing-v50.mjs: generate raw authored JSONL files for sop-llm-dataset/.../drawing-v50-189/authored/
// (1) same-again-register.jsonl (~1,600 2-turn pairs + ~550 conversational "too"/"as well" contrasts)
// (2) large-drawings-6to10.jsonl (~1,500 6-to-10 node+arrow single-message drawings)
// (3) question-delegation.jsonl (~800 non-board property/comparison/either_or/movement/currency/kb.other questions)
// Deterministic PRNG seed 20261250; zero eval cases read.
import {mkdirSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'

const root = resolve(import.meta.dirname, '../../..')
const outDir = resolve(root, '../sop-llm-dataset/datasets/common/simulation/batches/drawing-v50-189/authored')
mkdirSync(outDir, {recursive: true})

let seed = 20261250
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const pick = arr => arr[Math.floor(rand() * arr.length)]
const sample = (arr, n) => {
  const pool = [...arr]
  const out = []
  while (out.length < n && pool.length) {
    out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0])
  }
  return out
}

// Fresh everyday/workshop/infrastructure labels (avoiding reserved words and common eval fixture names).
const LABELS = [
  'Boiler', 'Chiller', 'Blower', 'Gasket', 'Nozzle', 'Rotor', 'Stator', 'Piston', 'Flange', 'Sieve',
  'Spool', 'Latch', 'Bracket', 'Casing', 'Turbine', 'Baffle', 'Impeller', 'Damper', 'Gantry', 'Trestle',
  'Conduit', 'Culvert', 'Spillway', 'Sluice', 'Weir', 'Cistern', 'Trough', 'Silo', 'Bin', 'Pallet',
  'Rack', 'Cradle', 'Winch', 'Pulley', 'Sheave', 'Hoist', 'Anchor', 'Rudder', 'Keel', 'Hull',
  'Mast', 'Boom', 'Spar', 'Hatch', 'Porthole', 'Bulkhead', 'Capstan', 'Bollard', 'Mooring', 'Jetty',
  'Beacon', 'Buoy', 'Chime', 'Gauge', 'Dial', 'Meter', 'Sensor', 'Probe', 'Relay', 'Fuse',
  'Coil', 'Choke', 'Diode', 'Switch', 'Socket', 'Header', 'Riser', 'Sump', 'Drain', 'Trap',
  'Screen', 'Filter', 'Heater', 'Cooler', 'Mixer', 'Agitator', 'Dryer', 'Press', 'Mill', 'Crusher',
  'Cutter', 'Shredder', 'Loader', 'Feeder', 'Hopper', 'Chute', 'Auger', 'Belt', 'Roller', 'Trolley',
  'Depot', 'Annex', 'Atrium', 'Pantry', 'Loft', 'Cellar', 'Porch', 'Alcove', 'Gallery', 'Courtyard',
  'Terrace', 'Landing', 'Arbor', 'Shed', 'Barn', 'Kennel', 'Aviary', 'Greenhouse', 'Orchard', 'Nursery'
]

const COLOURS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'teal', 'brown']
const SHAPES = ['circle', 'diamond', 'rounded', 'hexagon', 'cloud', 'document', 'star', 'triangle', 'database']
const SIZES = ['small', 'large', 'huge', 'tiny']

const SET_T1 = {
  colour: [
    (a, v) => `Make ${a} ${v}.`,
    (a, v) => `Colour ${a} ${v}.`,
    (a, v) => `Turn ${a} ${v}.`,
    (a, v) => `Paint ${a} ${v}.`,
    (a, v) => `Set ${a} to ${v}.`
  ],
  background: [
    (a, v) => `Give ${a} a ${v} background.`,
    (a, v) => `Fill ${a} with ${v}.`,
    (a, v) => `Set ${a}'s background to ${v}.`
  ],
  shape: [
    (a, v) => `Make ${a} a ${v}.`,
    (a, v) => `Turn ${a} into a ${v}.`,
    (a, v) => `Change ${a} to a ${v} shape.`
  ],
  size: [
    (a, v) => `Make ${a} ${v}.`,
    (a, v) => `Set ${a} size to ${v}.`,
    (a, v) => `Change ${a} to ${v}.`
  ]
}
const DEL_T1 = [
  a => `Remove ${a}.`,
  a => `Delete ${a}.`,
  a => `Drop ${a}.`,
  a => `Get rid of ${a}.`
]
const FOLLOW_SET = {
  colour: [
    b => `${b} too.`,
    b => `${b} as well.`,
    b => `Same for ${b}.`,
    b => `And ${b} as well.`,
    b => `Do ${b} too.`,
    b => `Give ${b} the same colour.`,
    b => `Same colour for ${b}.`,
    b => `Make ${b} the same.`
  ],
  background: [
    b => `${b} too.`,
    b => `${b} as well.`,
    b => `Same for ${b}.`,
    b => `Same fill for ${b}.`,
    b => `Give ${b} the same background.`
  ],
  shape: [
    b => `${b} too.`,
    b => `${b} as well.`,
    b => `Same for ${b}.`,
    b => `Give ${b} the same shape.`,
    b => `Same shape for ${b}.`,
    b => `And ${b} too.`
  ],
  size: [
    b => `${b} too.`,
    b => `${b} as well.`,
    b => `Same for ${b}.`,
    b => `Give ${b} the same size.`,
    b => `Same size for ${b}.`
  ]
}
const FOLLOW_DEL = [
  b => `${b} too.`,
  b => `${b} as well.`,
  b => `Same for ${b}.`,
  b => `And ${b} as well.`,
  b => `And ${b} too.`,
  b => `Do ${b} too.`,
  b => `Also ${b}.`,
  b => `${b}, ditto.`
]

const CONTRAST_TOO = [
  'I like it too.', 'Nice work as well.', 'Looks clean too.', 'Good point too.', 'That helps too.',
  'I agree as well.', 'Sounds good too.', 'I think so too.', 'Fair enough too.', 'Works for me too.',
  'That feels right as well.', 'I appreciate that too.', 'Good idea as well.', 'Makes sense too.',
  'Neat layout as well.', 'I prefer that too.', 'Looks sharp too.', 'Very helpful as well.',
  'Glad to hear that too.', 'Same here as well.', 'I noticed that too.', 'Pretty clear too.',
  'I love that too.', 'Smart choice as well.', 'Fine by me too.', 'Not bad at all too.'
]
const CONTRAST_EXTRAS = [
  '', ' Thanks.', ' Really.', ' Honestly.', ' Keep going.', ' Good stuff.', ' Much better.', ' Nice touch.'
]

// 1. same-again-register.jsonl
const sameRows = []
for (let i = 0; i < 1600; i++) {
  const mode = i % 10 < 3 ? 'colour' : i % 10 < 5 ? 'shape' : i % 10 < 6 ? 'background' : i % 10 < 8 ? 'size' : 'delete'
  const boardCount = 3 + (i % 3)
  const nodes = sample(LABELS, boardCount)
  const [a, b] = nodes
  const bgNodes = nodes.map(n => [n, mode === 'colour' ? 'grey' : pick(['grey', 'blue'])])
  if (mode === 'delete') {
    sameRows.push({
      id: `v50-sa-${i}`,
      kind: 'same-again-delete',
      board: bgNodes,
      t1: {say: pick(DEL_T1)(a), op: 'delete', target: a},
      t2: {say: pick(FOLLOW_DEL)(b), op: 'delete', target: b}
    })
  } else {
  const val = mode === 'colour' || mode === 'background' ? pick(COLOURS) : mode === 'shape' ? pick(SHAPES) : pick(SIZES)
    const initCol = mode === 'colour' || mode === 'background' ? 'grey' : pick(['grey', 'blue'])
    sameRows.push({
      id: `v50-sa-${i}`,
      kind: `same-again-${mode}`,
      board: nodes.map(n => [n, initCol]),
      t1: {say: pick(SET_T1[mode])(a, val), op: 'set', property: mode, target: a, value: val},
      t2: {say: pick(FOLLOW_SET[mode])(b), op: 'set', property: mode, target: b, value: val}
    })
  }
}
for (let i = 0; i < 550; i++) {
  const nodes = sample(LABELS, 2 + (i % 3))
  const [a] = nodes
  const withPrior = i % 2 === 0
  const val = pick(COLOURS)
  const baseSay = pick(CONTRAST_TOO) + pick(CONTRAST_EXTRAS)
  sameRows.push({
    id: `v50-sc-${i}`,
    kind: withPrior ? 'contrast-too-after-edit' : 'contrast-too-plain',
    board: nodes.map(n => [n, 'grey']),
    ...(withPrior ? {t1: {say: pick(SET_T1.colour)(a, val), op: 'set', property: 'colour', target: a, value: val}} : {}),
    contrast: {say: baseSay}
  })
}
writeFileSync(resolve(outDir, 'same-again-register.jsonl'), sameRows.map(r => JSON.stringify(r)).join('\n') + '\n')

// 2. large-drawings-6to10.jsonl (~1,500 rows with 6 to 10 nodes + arrows)
const NUM_WORD = {6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten'}
const joinAnd = arr => arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ', and ' + arr.at(-1)
const largeRows = []
for (let i = 0; i < 1500; i++) {
  const k = 6 + (i % 5) // 6, 7, 8, 9, 10
  const nodes = sample(LABELS, k)
  const pat = i % 6
  let say, edges = [], style = null, kind = ''
  if (pat === 0) {
    // Arrow sign chain: "A -> B -> C -> D -> E -> F"
    kind = `large-chain-sign-${k}`
    say = pick([
      nodes.join(' -> '),
      `Draw ${nodes.join(' -> ')}.`,
      `Build ${nodes.join(' -> ')}.`
    ])
    for (let j = 0; j < k - 1; j++) edges.push([nodes[j], nodes[j + 1]])
  } else if (pat === 1) {
    // Natural language pipeline chain
    kind = `large-chain-nl-${k}`
    const mid = nodes.slice(1, -1).join(', ')
    say = pick([
      `Connect ${nodes.join(' to ')}.`,
      `Draw a pipeline from ${nodes[0]} through ${mid} to ${nodes.at(-1)}.`,
      `Link ${nodes[0]} to ${nodes.slice(1).join(', then to ')}.`
    ])
    for (let j = 0; j < k - 1; j++) edges.push([nodes[j], nodes[j + 1]])
  } else if (pat === 2) {
    // Nodes-then-arrows multi-sentence
    kind = `large-nodes-then-arrows-${k}`
    for (let j = 0; j < k - 1; j++) edges.push([nodes[j], nodes[j + 1]])
    const links = edges.map(([u, v]) => `${u} to ${v}`)
    say = `Create ${NUM_WORD[k]} boxes: ${joinAnd(nodes)}. Link ${joinAnd(links)}.`
  } else if (pat === 3) {
    // Fan-out / fan-in hub
    const hub = nodes[0], spokes = nodes.slice(1)
    if (i % 12 < 6) {
      kind = `large-hub-out-${k}`
      say = pick([
        `Draw a hub ${hub} leading to ${joinAnd(spokes)}.`,
        `Connect ${hub} to ${joinAnd(spokes)}.`,
        `Add ${hub} with arrows to ${joinAnd(spokes)}.`
      ])
      for (const s of spokes) edges.push([hub, s])
    } else {
      kind = `large-hub-in-${k}`
      say = pick([
        `${joinAnd(spokes)} all feed into ${hub}.`,
        `Connect ${joinAnd(spokes)} into ${hub}.`
      ])
      for (const s of spokes) edges.push([s, hub])
    }
  } else if (pat === 4) {
    // Cycle of k nodes (6-8) or DAG diamond-chain (9-10)
    if (k <= 8) {
      kind = `large-cycle-${k}`
      say = `Build a cycle: ${[...nodes, nodes[0]].join(' -> ')}.`
      for (let j = 0; j < k; j++) edges.push([nodes[j], nodes[(j + 1) % k]])
    } else {
      kind = `large-dag-${k}`
      const src = nodes[0], dst = nodes.at(-1), mid = nodes.slice(1, -1)
      const upper = mid.slice(0, Math.floor(mid.length / 2))
      const lower = mid.slice(Math.floor(mid.length / 2))
      edges.push([src, upper[0]], [src, lower[0]])
      for (let j = 0; j < upper.length - 1; j++) edges.push([upper[j], upper[j + 1]])
      for (let j = 0; j < lower.length - 1; j++) edges.push([lower[j], lower[j + 1]])
      edges.push([upper.at(-1), dst], [lower.at(-1), dst])
      say = `Draw ${src} -> ${upper.join(' -> ')} -> ${dst} and ${src} -> ${lower.join(' -> ')} -> ${dst}.`
    }
  } else {
    // Styled 6-8 nodes + chain
    const ks = Math.min(k, 8)
    const ns = nodes.slice(0, ks)
    const col = pick(COLOURS), sh = pick(['circle', 'diamond', 'rounded', 'hexagon'])
    kind = `large-styled-${ks}`
    style = {colour: col, shape: sh}
    for (let j = 0; j < ks - 1; j++) edges.push([ns[j], ns[j + 1]])
    say = pick([
      `Add ${NUM_WORD[ks]} ${col} ${sh}s: ${ns.join(' -> ')}.`,
      `Create ${NUM_WORD[ks]} ${col} ${sh} nodes ${joinAnd(ns)} connected in a chain.`
    ])
  }
  largeRows.push({
    id: `v50-lg-${i}`,
    kind,
    say,
    nodes: pat === 5 ? nodes.slice(0, Math.min(k, 8)) : nodes,
    edges,
    ...(style ? {style} : {})
  })
}
writeFileSync(resolve(outDir, 'large-drawings-6to10.jsonl'), largeRows.map(r => JSON.stringify(r)).join('\n') + '\n')

// 3. question-delegation.jsonl (~800 non-board questions on 2-5 node boards)
const MATERIALS = ['brass', 'oak', 'copper', 'granite', 'steel', 'linen', 'porcelain', 'clay', 'cedar', 'iron']
const OBJECTS = ['teapot', 'lantern', 'bench', 'compass', 'cabinet', 'chalice', 'clock', 'statue', 'vase', 'chest']
const CITIES = ['Oslo', 'Lisbon', 'Prague', 'Bern', 'Tallinn', 'Porto', 'Ghent', 'Turin', 'Graz', 'Cork', 'Lyon', 'Basel']
const COUNTRIES = ['Japan', 'Denmark', 'Poland', 'Thailand', 'Chile', 'Morocco', 'Canada', 'Brazil', 'Sweden', 'Egypt', 'Kenya', 'Vietnam']
const PEOPLE = ['Milo', 'Nora', 'Tariq', 'Klara', 'Bram', 'Sonia', 'Pietro', 'Ingrid', 'Jonas', 'Hana']
const ROOMS = ['shed', 'attic', 'cellar', 'pantry', 'study', 'garage', 'porch', 'hall']

const Q_BUILDERS = [
  () => { const o = pick(OBJECTS), m = pick(MATERIALS); return `The ${o} is made of ${m}. What is the ${o} made of?` },
  () => { const o = pick(OBJECTS), m = pick(MATERIALS); return `The ${o} is made of ${m}. Is the ${o} made of glass?` },
  () => { const a = pick(OBJECTS), b = pick(OBJECTS.filter(x => x !== a)); return `Is ${a} heavier than ${b}?` },
  () => { const a = pick(PEOPLE), b = pick(PEOPLE.filter(x => x !== a)); return `${a} is taller than ${b}. Who is taller?` },
  () => { const p = pick(PEOPLE), c1 = pick(CITIES), c2 = pick(CITIES.filter(x => x !== c1)); return `${p} traveled to either ${c1} or ${c2}, and not to ${c1}. Did ${p} travel to ${c2}?` },
  () => { const p = pick(PEOPLE), r1 = pick(ROOMS), r2 = pick(ROOMS.filter(x => x !== r1)); return `${p} starts in the ${r1}. ${p} walks to the ${r2}. Where is ${p} now?` },
  () => { const c = pick(COUNTRIES); return pick([`What currency does ${c} use?`, `What is the currency of ${c}?`, `What language do people speak in ${c}?`, `What is ${c}'s national anthem?`]) },
  () => { const c = pick(COUNTRIES); return `Who is the current president of ${c}?` },
  () => `Some teachers are singers. All singers are artists. Are some teachers artists?`,
  () => { const x = pick(['penguins', 'ostriches', 'pigs', 'whales', 'salmon', 'turtles']); return `Can ${x} fly?` },
  () => { const a = 12 + Math.floor(rand() * 50), b = 5 + Math.floor(rand() * 30); return `What is ${a} plus ${b}?` },
  () => { const c = pick(COUNTRIES); return `What is the capital of ${c}?` }
]
const qRows = []
for (let i = 0; i < 800; i++) {
  const nodes = sample(LABELS, 2 + (i % 4))
  const say = Q_BUILDERS[i % Q_BUILDERS.length]()
  qRows.push({
    id: `v50-qd-${i}`,
    kind: 'non-board-question-delegation',
    board: nodes.map(n => [n, pick(['grey', 'blue'])]),
    say
  })
}
writeFileSync(resolve(outDir, 'question-delegation.jsonl'), qRows.map(r => JSON.stringify(r)).join('\n') + '\n')

console.log(JSON.stringify({
  outDir,
  sameAgain: sameRows.length,
  largeDrawings: largeRows.length,
  questionDelegation: qRows.length
}))
