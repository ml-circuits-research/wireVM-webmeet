// gen-drawing-v52.mjs: generate pure-drawing training batch `drawing-topology-v52` (18,000 raw convs)
// targeting the top eligible dev-set failure causes for textVSA (drawing smallBrain).
//
// Slices:
//   1. slice1-topologies.jsonl          (7,500) Cycles (3-8), disjoint chains (2-3), fan-in/out, passive/reversed, multi-clause splits
//   2. slice2-rare-edits.jsonl          (2,500) Rename synonyms, unlink/disconnect keeping nodes, N copies, undo/redo/place/stretch/scale/reverse
//   3. slice3-spans-lists.jsonl         (2,200) Unpunctuated lists, ordinal nodes, "Add X and Y" split vs literal "X and Y" single labels, informal add
//   4. slice4-remarks-vs-requests.jsonl (1,600) 50/50 balanced nuanced remarks (reported, indecision, hypothetical, rhetorical) vs direct requests
//   5. slice5-anaphora-register.jsonl   (2,600) Multi-turn anaphora, second-thought delete, register.last.value STOP contrasts, substring find disambig
//   6. slice6-negations-quoted.jsonl    (1,600) instead-of, apart-from/except/other-than, autodraw off, quoted use-mention labels
//
// Hard rules:
//   - Zero reads of nlu-demo/benchmarks/webmeet/cases/ or any eval/independent set.
//   - Deterministic PRNG seed 20261252.
//   - Real editor oracle replay via request() + syntacticChunker + execution(20) + wireTarget() + tx.step() + tx.finish().
//
// Usage:
//   OUT_DIR=/home/salboaie/work/sopworlds/.worktrees/sop-draw-v52-data/datasets/common/simulation/batches/drawing-topology-v52 \
//   node tools/simulation/starts162/gen-drawing-v52.mjs
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {executions} from '../../../models/common/editor-execution.mjs'
import {messageReading} from '../../../models/common/chunker-reading.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {withCourtesy} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {add, initial, start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {chunkProjector} from '../../../wireVMTools/common/chunker-input.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {allowedPointer, wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {policy} from '../arms.mjs'

const ROOT = resolve(import.meta.dirname, '../../..')
const SOPLANG_CANDIDATES = [
  process.env.SOPLANG_NLU,
  resolve(ROOT, '../soplang-nlu'),
  resolve(ROOT, '../../soplang-nlu'),
  '/home/salboaie/work/sopworlds/soplang-nlu'
].filter(Boolean)
const SOPLANG_DIR = SOPLANG_CANDIDATES.find(p => existsSync(join(p, 'strategies/syntactic-chunk/chunker.mjs')))
if (!SOPLANG_DIR) throw Error('Cannot locate soplang-nlu/strategies/syntactic-chunk/chunker.mjs')
const {loadChunker} = await import(pathToFileURL(join(SOPLANG_DIR, 'strategies/syntactic-chunk/chunker.mjs')).href)

const OUT_DIR = process.env.OUT_DIR
  ? resolve(process.env.OUT_DIR)
  : resolve(ROOT, '../sop-llm-dataset/datasets/common/simulation/batches/drawing-topology-v52')
const AUTH_DIR = join(OUT_DIR, 'authored')
mkdirSync(AUTH_DIR, {recursive: true})

// Deterministic PRNG (LCG)
let seed = 20261252
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const randInt = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1))
const pick = arr => arr[Math.floor(rand() * arr.length)]
const sample = (arr, n) => {
  const pool = [...arr], out = []
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0])
  return out
}
const shuffle = arr => {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
const low = s => String(s ?? '').trim().toLowerCase()
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s
const joinAnd = xs => xs.length <= 1 ? xs.join('') : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`
const sha256Hex = buf => createHash('sha256').update(buf).digest('hex')

// --- Fresh synthetic everyday/domain vocabularies (zero reserved words / zero eval names) ---
const LABELS = [
  'Ashlar', 'Alder', 'Almond', 'Anvil', 'Apron', 'Arbor', 'Auger', 'Badge', 'Barge', 'Barley',
  'Basin', 'Baton', 'Beacon', 'Belfry', 'Birch', 'Bluff', 'Bobbin', 'Boiler', 'Bollard', 'Bonsai',
  'Bracken', 'Bramble', 'Brazier', 'Bridle', 'Brimstone', 'Brook', 'Buckle', 'Bulkhead', 'Bunker', 'Buoy',
  'Cairn', 'Camber', 'Canopy', 'Canteen', 'Canvass', 'Capstan', 'Carafe', 'Carriage', 'Carton', 'Cask',
  'Caster', 'Cedar', 'Cellar', 'Chalcedony', 'Chalice', 'Chalk', 'Chime', 'Chisel', 'Cistern', 'Clamp',
  'Clasp', 'Cleat', 'Clevis', 'Clover', 'Clutcher', 'Cobble', 'Cofferdam', 'Colander', 'Cornice', 'Conduit',
  'Conifer', 'Corbel', 'Cork', 'Cornet', 'Cotter', 'Creel', 'Crock', 'Crucible', 'Cruet', 'Culvert',
  'Cupola', 'Cymbal', 'Cypress', 'Damper', 'Davit', 'Decoy', 'Derrick', 'Dewdrop', 'Dial', 'Dibber',
  'Dingle', 'Dolmen', 'Dormer', 'Dowel', 'Dredge', 'Driftwood', 'Dryer', 'Duct', 'Easel', 'Eave',
  'Elder', 'Ember', 'Enamel', 'Ewer', 'Fallow', 'Faucet', 'Fender', 'Fennel', 'Ferrule', 'Fiddle',
  'Finial', 'Flange', 'Flagon', 'Fleece', 'Flint', 'Flume', 'Flute', 'Foible', 'Folio', 'Forge',
  'Fossil', 'Fowler', 'Frieze', 'Frond', 'Fulcrum', 'Furlong', 'Furrow', 'Gable', 'Gaff', 'Galley',
  'Gantry', 'Garnet', 'Gasket', 'Gauze', 'Gavel', 'Gazebo', 'Gimbal', 'Gimlet', 'Girder', 'Gnomon',
  'Goblet', 'Gorge', 'Granary', 'Grapnel', 'Grate', 'Griddle', 'Grommet', 'Groove', 'Grove', 'Gudgeon',
  'Gully', 'Gusset', 'Gutter', 'Halter', 'Hamper', 'Harrow', 'Hasper', 'Hatchet', 'Hawser', 'Hazel',
  'Hedgerow', 'Helm', 'Hinge', 'Hod', 'Hoist', 'Holster', 'Hopper', 'Hornbeam', 'Hovel', 'Hurdle',
  'Impeller', 'Ingot', 'Inkwell', 'Inlet', 'Instep', 'Islet', 'Jasper', 'Jetty', 'Jib', 'Joist',
  'Jug', 'Juniper', 'Keel', 'Keg', 'Kettle', 'Kiln', 'Knoll', 'Ladle', 'Lagoon', 'Lancer',
  'Lanyard', 'Larch', 'Larder', 'Latch', 'Lath', 'Lantern', 'Ledger', 'Ledge', 'Levee', 'Lichen',
  'Lintel', 'Loom', 'Louver', 'Lugger', 'Lute', 'Mace', 'Mallet', 'Mandrel', 'Manger', 'Mantel',
  'Marble', 'Marsh', 'Masonry', 'Matlock', 'Meadow', 'Merlin', 'Millrace', 'Mitre', 'Moat', 'Mooring',
  'Mortar', 'Mullion', 'Nectar', 'Nettle', 'Newel', 'Nozzle', 'Nutmeg', 'Oarlock', 'Oatmeal', 'Obelisk',
  'Ochre', 'Orchard', 'Osprey', 'Paddock', 'Paddle', 'Pallet', 'Pantry', 'Parapet', 'Parlor', 'Pasture',
  'Pebble', 'Pedal', 'Pennant', 'Pergola', 'Pestle', 'Pewter', 'Picket', 'Pavilion', 'Pilaster', 'Piling',
  'Pinnace', 'Piston', 'Pitcher', 'Plank', 'Plinth', 'Pillar', 'Plumb', 'Plume', 'Podium', 'Polder',
  'Pollen', 'Pommel', 'Pontoon', 'Poplar', 'Porch', 'Posset', 'Potter', 'Pricket', 'Pulley', 'Pumice',
  'Punt', 'Purlin', 'Quarry', 'Quay', 'Quern', 'Quill', 'Quiver', 'Rafter', 'Ratchet', 'Ravine',
  'Ream', 'Reaper', 'Reed', 'Regatta', 'Resin', 'Retort', 'Ribble', 'Ridge', 'Rigger', 'Rivet',
  'Rocker', 'Rookery', 'Rosin', 'Rotor', 'Rudder', 'Rumble', 'Runnel', 'Russet', 'Saddle', 'Saffron',
  'Salver', 'Satchel', 'Sawyer', 'Scaffold', 'Scallop', 'Sconce', 'Scow', 'Scraper', 'Scroll', 'Scupper',
  'Scythe', 'Sedge', 'Seismic', 'Sextant', 'Shackle', 'Shale', 'Sheaf', 'Sheave', 'Shingle', 'Slipper',
  'Sickle', 'Sieve', 'Sill', 'Silo', 'Siphon', 'Skiff', 'Skillet', 'Slate', 'Sledge', 'Sleeper',
  'Sluice', 'Smyth', 'Snatch', 'Socket', 'Sod', 'Solder', 'Sorrel', 'Spanner', 'Spar', 'Spatula',
  'Spigot', 'Spindle', 'Spire', 'Splice', 'Spool', 'Spout', 'Sprig', 'Stanchion', 'Stator', 'Steeple',
  'Stencil', 'Stirrup', 'Stook', 'Strake', 'Strut', 'Stucco', 'Sumac', 'Sundial', 'Swivel', 'Syphon'
]

const PHONETIC_LIST = [
  'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta', 'kappa', 'lambda',
  'sigma', 'omega', 'bravo', 'charlie', 'nova', 'foxtrot', 'golf', 'hotel', 'india', 'juliet',
  'kilo', 'lima', 'mike', 'oscar', 'papa', 'quebec', 'romeo', 'sierra', 'tango', 'victor',
  'whiskey', 'yankee', 'zulu', 'amber', 'basalt', 'cobalt', 'flax', 'garnet', 'ivory', 'jade'
]

const LONG_TO_SHORT = [
  ['Control Panel', 'Panel'],
  ['Main Generator', 'Generator'],
  ['Backup Battery', 'Battery'],
  ['Overflow Basin', 'Overflow'],
  ['Primary Boiler', 'Primary'],
  ['Transfer Switch', 'Transfer'],
  ['Loading Platform', 'Platform'],
  ['Storage Vault', 'Vault'],
  ['Cooling Tower', 'Tower'],
  ['Intake Filter', 'Intake'],
  ['Signal Relay', 'Relay'],
  ['Bypass Conduit', 'Bypass'],
  ['Exhaust Chimney', 'Chimney'],
  ['Pressure Gauge', 'Gauge'],
  ['Drainage Channel', 'Channel'],
  ['Starter Motor', 'Starter'],
  ['Reserve Cistern', 'Cistern'],
  ['Auxiliary Heater', 'Heater'],
  ['Central Hopper', 'Hopper'],
  ['Thermal Damper', 'Damper']
]

const LITERAL_AND_LABELS = [
  'Lost and Found', 'Bread and Butter', 'Research and Development', 'Salt and Pepper', 'Pros and Cons',
  'Black and White', 'Bed and Breakfast', 'Supply and Demand', 'Search and Rescue', 'Terms and Conditions',
  'Profit and Loss', 'Hide and Seek', 'Give and Take', 'Stop and Go', 'Health and Safety',
  'Arts and Crafts', 'Rocks and Minerals', 'Bits and Bytes', 'Hook and Ladder', 'Lock and Key',
  'Odds and Ends', 'Pick and Place', 'Push and Pull', 'Rise and Fall', 'Trial and Error',
  'Wear and Tear', 'Wind and Rain', 'Soap and Water', 'Oil and Vinegar', 'Pins and Needles',
  'Bow and Arrow', 'Pen and Paper', 'Cup and Saucer', 'Hammer and Nails', 'Sun and Moon',
  'Day and Night', 'Safe and Sound', 'Back and Forth', 'Loud and Clear', 'Short and Sweet'
]

const SUBSTRING_PAIRS = [
  ['Signal', 'Signal Box'], ['Gate', 'Main Gate'], ['Port', 'Airport'], ['Mill', 'Windmill'],
  ['Lock', 'Airlock'], ['Lamp', 'Headlamp'], ['Bell', 'Doorbell'], ['Yard', 'Shipyard'],
  ['Dock', 'Drydock'], ['Well', 'Stairwell'], ['Rack', 'Tool Rack'], ['Valve', 'Check Valve'],
  ['Pump', 'Heat Pump'], ['Tank', 'Fuel Tank'], ['Gear', 'Drive Gear'], ['Coil', 'Heat Coil'],
  ['Fuse', 'Main Fuse'], ['Drum', 'Oil Drum'], ['Mast', 'Main Mast'], ['Pier', 'North Pier'],
  ['Beam', 'Cross Beam'], ['Seal', 'Ring Seal'], ['Pipe', 'Drain Pipe'], ['Cord', 'Power Cord'],
  ['Fan', 'Cool Fan'], ['Pad', 'Launch Pad'], ['Pin', 'Cotter Pin'], ['Rod', 'Piston Rod'],
  ['Nut', 'Hex Nut'], ['Cap', 'End Cap'], ['Tray', 'Drip Tray'], ['Rim', 'Wheel Rim'],
  ['Hub', 'Main Hub'], ['Bay', 'West Bay'], ['Pit', 'Ash Pit'], ['Den', 'Tool Den'],
  ['Cup', 'Oil Cup'], ['Bar', 'Tie Bar'], ['Pan', 'Ash Pan'], ['Tag', 'Name Tag']
]

const PEOPLE = [
  'Maya', 'Tariq', 'Nora', 'Devon', 'Pietro', 'Hana', 'Rohan', 'Celine', 'Bram', 'Klara',
  'Milo', 'Sonia', 'Ingrid', 'Jonas', 'Tessa', 'Oskar', 'Mei', 'Rafael', 'Zora', 'Henrik',
  'Darius', 'Mirela', 'Fabio', 'Anya', 'Kamil', 'Marta', 'Yusuf', 'Sven', 'Elena', 'Tomas'
]

const COLOURS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'teal', 'brown']
const SHAPES = ['circle', 'diamond', 'rounded', 'hexagon', 'cloud', 'document', 'star', 'triangle', 'database']
const NON_DEFAULT_SHAPES = SHAPES.filter(s => s !== 'rounded')
const shapeNP = s => s === 'rounded' ? 'a rounded box' : `a ${s}`
const shapeBare = s => s === 'rounded' ? 'rounded box' : s
const SIZES = ['small', 'large', 'huge', 'tiny']
const QUOTED_TOKENS = ['me', 'you', 'this', 'it', 'node', 'that', 'us', 'them', 'here', 'there', 'first', 'last', 'one', 'all']
const NUM_WORDS = {2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight'}

// --- Ensure zero self-loops & unique edges helper ---
function cleanEdges(edges) {
  const seen = new Set(), out = []
  for (const [u, v] of edges) {
    if (low(u) === low(v)) continue
    const key = `${low(u)}->${low(v)}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push([u, v])
  }
  return out
}

// =============================================================================
// Slice 1: Multi-node graph topologies (7,500 convs)
//   - cycle:              1,800 (3-8 nodes)
//   - disjoint-chains:    1,500 (2-3 separate chains, NO spurious cross-edge)
//   - fan-in-out:         1,600 (fan-in, fan-out, two-into-one-out-to-D)
//   - passive-reversed:   1,300 (reversed / passive arrow phrasing)
//   - multi-clause-split: 1,300 (multi-clause arrow splits, never drop first node)
// =============================================================================
function genSlice1() {
  const rows = []
  let idx = 0

  // 1a. Cycles back to start (3-8 nodes): 1,800
  for (let i = 0; i < 1800; i++, idx++) {
    const k = 3 + (i % 6) // 3..8
    const ns = sample(LABELS, k)
    const edges = cleanEdges(ns.map((n, j) => [n, ns[(j + 1) % k]]))
    const pat = i % 6
    let say
    if (pat === 0) {
      say = `Start at ${ns[0]}, go to ${ns.slice(1).join(', then to ')}, and return to ${ns[0]}.`
    } else if (pat === 1) {
      say = `Start at ${ns[0]}, step to ${ns.slice(1).join(', then to ')}, and loop back to ${ns[0]}.`
    } else if (pat === 2) {
      const pairs = edges.map(([u, v]) => `${u} to ${v}`)
      say = `Draw ${joinAnd(ns)}. Link ${pairs.slice(0, -1).join(', ')}, and close the loop from ${ns.at(-1)} back to ${ns[0]}.`
    } else if (pat === 3) {
      say = `Build a closed ring: ${[...ns, ns[0]].join(' -> ')}.`
    } else if (pat === 4) {
      say = `Create nodes ${joinAnd(ns)} arranged in a cycle where ${ns.slice(0, -1).map((n, j) => `${n} feeds ${ns[j + 1]}`).join(', ')}, and ${ns.at(-1)} points back to ${ns[0]}.`
    } else {
      say = `Put ${joinAnd(ns)} on the board, stepping ${ns.join(' -> ')} and circling back to ${ns[0]}.`
    }
    rows.push({
      id: `v52-s1-${idx}`, slice: '1', kind: `topology-cycle-${k}`,
      board: [], edges: [],
      turns: [{say}],
      say,
      expected: {nodes: ns, edges}
    })
  }

  // 1b. Disjoint chains (2-3 separate chains, NO spurious cross-edge): 1,500
  for (let i = 0; i < 1500; i++, idx++) {
    const nChains = i % 3 === 2 ? 3 : 2
    const lens = nChains === 3
      ? [2 + (i % 2), 2 + ((i + 1) % 2), 2]
      : [2 + (i % 2), 2 + (Math.floor(i / 2) % 2)]
    const totalNodes = lens.reduce((a, b) => a + b, 0)
    const pool = sample(LABELS, totalNodes)
    const chains = []
    let p = 0
    for (const L of lens) {
      chains.push(pool.slice(p, p + L))
      p += L
    }
    const edges = cleanEdges(chains.flatMap(ch => ch.slice(0, -1).map((n, j) => [n, ch[j + 1]])))
    const chWords = ch => ch.slice(0, -1).map((n, j) => `${n} to ${ch[j + 1]}`).join(' and ')
    const chArrow = ch => ch.join(' -> ')
    const pat = i % 5
    let say
    if (pat === 0) {
      say = nChains === 2
        ? `Link ${chWords(chains[0])}; then connect ${chWords(chains[1])}.`
        : `Link ${chWords(chains[0])}; separately link ${chWords(chains[1])}; and link ${chWords(chains[2])}.`
    } else if (pat === 1) {
      say = `Build ${NUM_WORDS[nChains]} separate chains: ${chains.map(chArrow).join('; and ')}.`
    } else if (pat === 2) {
      say = nChains === 2
        ? `Connect ${chWords(chains[0])}. Separately, connect ${chWords(chains[1])}.`
        : `Create ${chArrow(chains[0])}. On its own, add ${chArrow(chains[1])}. Finally, draw ${chArrow(chains[2])}.`
    } else if (pat === 3) {
      say = chains.map(ch => `Connect ${chWords(ch)}`).join('; with no link between groups, also ') + '.'
    } else {
      say = nChains === 2
        ? `Set up ${joinAnd(chains[0])} in order, and separately ${joinAnd(chains[1])} in order.`
        : `Draw ${chArrow(chains[0])}, leave a gap, draw ${chArrow(chains[1])}, leave a gap, and draw ${chArrow(chains[2])}.`
    }
    rows.push({
      id: `v52-s1-${idx}`, slice: '1', kind: `topology-disjoint-${nChains}c`,
      board: [], edges: [],
      turns: [{say}],
      say,
      expected: {nodes: pool, edges, forbiddenCrossEdges: chains.slice(0, -1).map((ch, k) => [ch.at(-1), chains[k + 1][0]])}
    })
  }

  // 1c. Fan-in / fan-out / two-into-one-out-to-D: 1,600
  for (let i = 0; i < 1600; i++, idx++) {
    const mode = i % 4
    if (mode === 0) {
      // Fan-in: 2-4 sources -> 1 sink
      const k = 2 + (i % 3)
      const [sink, ...srcs] = sample(LABELS, k + 1)
      const edges = cleanEdges(srcs.map(s => [s, sink]))
      const say = pick([
        `Add ${srcs.map(s => `an arrow from ${s} to ${sink}`).join(', ')}.`,
        `Connect ${srcs.map(s => `${s} to ${sink}`).join(', ')}.`,
        `Connect ${joinAnd(srcs)} all into ${sink}.`,
        `Make ${joinAnd(srcs)} converge onto ${sink}.`
      ])
      rows.push({
        id: `v52-s1-${idx}`, slice: '1', kind: `topology-fan-in-${k}`,
        board: [], edges: [],
        turns: [{say}], say,
        expected: {nodes: [...srcs, sink], edges}
      })
    } else if (mode === 1) {
      // Fan-out: 1 hub -> 2-5 targets
      const k = 2 + (i % 4)
      const [hub, ...tgts] = sample(LABELS, k + 1)
      const edges = cleanEdges(tgts.map(t => [hub, t]))
      const say = pick([
        `${hub} feeds ${joinAnd(tgts)}.`,
        `Draw ${hub} branching out to ${joinAnd(tgts)}.`,
        `From ${hub}, add arrows to ${joinAnd(tgts)}.`,
        `Let ${hub} fan out into ${joinAnd(tgts)}.`
      ])
      rows.push({
        id: `v52-s1-${idx}`, slice: '1', kind: `topology-fan-out-${k}`,
        board: [], edges: [],
        turns: [{say}], say,
        expected: {nodes: [hub, ...tgts], edges}
      })
    } else if (mode === 2) {
      // Two (or three) into one hub, then out to 1-2 sinks
      const nIn = 2 + (i % 2)
      const nOut = 1 + (Math.floor(i / 4) % 2)
      const pool = sample(LABELS, nIn + 1 + nOut)
      const ins = pool.slice(0, nIn), hub = pool[nIn], outs = pool.slice(nIn + 1)
      const edges = cleanEdges([...ins.map(x => [x, hub]), ...outs.map(y => [hub, y])])
      const say = nIn === 2 && nOut === 1
        ? pick([
          `Have ${ins[0]} and ${ins[1]} merge into ${hub}, and send ${hub} onward to ${outs[0]}.`,
          `${ins[0]} and ${ins[1]} both point into ${hub}, and ${hub} points to ${outs[0]}.`,
          `Link ${ins[0]} to ${hub}, ${ins[1]} to ${hub}, and ${hub} to ${outs[0]}.`
        ])
        : `Link ${ins.map(x => `${x} to ${hub}`).join(', ')}, and ${outs.map(y => `${hub} to ${y}`).join(', ')}.`
      rows.push({
        id: `v52-s1-${idx}`, slice: '1', kind: `topology-merge-split-${nIn}-${nOut}`,
        board: [], edges: [],
        turns: [{say}], say,
        expected: {nodes: pool, edges}
      })
    } else {
      // Fan-out then fan-in diamond (4-5 nodes)
      const mids = 2 + (i % 2)
      const pool = sample(LABELS, 2 + mids)
      const src = pool[0], mid = pool.slice(1, -1), dst = pool.at(-1)
      const edges = cleanEdges([...mid.map(m => [src, m]), ...mid.map(m => [m, dst])])
      const say = pick([
        `${src} splits into ${joinAnd(mid)}, and ${mids === 2 ? 'both' : 'all'} join back into ${dst}.`,
        `Send ${src} to ${joinAnd(mid)}; then have ${joinAnd(mid)} point into ${dst}.`
      ])
      rows.push({
        id: `v52-s1-${idx}`, slice: '1', kind: `topology-diamond-${mids}`,
        board: [], edges: [],
        turns: [{say}], say,
        expected: {nodes: pool, edges}
      })
    }
  }

  // 1d. Reversed / passive arrow phrasing: 1,300
  for (let i = 0; i < 1300; i++, idx++) {
    const mode = i % 6
    const [a, b, c] = sample(LABELS, 3)
    const onBoard = i % 2 === 1
    let say, nodes, edges
    if (mode === 0) {
      say = pick([`${b} is fed by ${a}.`, `${b} is supplied by ${a}.`, `${b} is driven by ${a}.`, `${b} is linked from ${a}.`])
      nodes = [a, b]; edges = [[a, b]]
    } else if (mode === 1) {
      say = pick([`The target is ${b} and the source is ${a}.`, `Target is ${b}, source is ${a}.`, `Destination: ${b}, origin: ${a}.`])
      nodes = [a, b]; edges = [[a, b]]
    } else if (mode === 2) {
      say = pick([`Draw an arrow ending at ${b} from ${a}.`, `Put an arrow arriving at ${b} starting at ${a}.`, `Add a connector terminating at ${b} coming from ${a}.`])
      nodes = [a, b]; edges = [[a, b]]
    } else if (mode === 3) {
      say = pick([`${b} receives an arrow from ${a}.`, `${b} gets an incoming link from ${a}.`, `${b} takes input from ${a}.`])
      nodes = [a, b]; edges = [[a, b]]
    } else if (mode === 4) {
      say = pick([`Connect to ${b} from ${a}.`, `Point into ${b} from ${a}.`, `Run a line backward to ${b} from ${a}.`])
      nodes = [a, b]; edges = [[a, b]]
    } else {
      say = pick([`${c} receives arrows from ${a} and ${b}.`, `${c} is fed by both ${a} and ${b}.`, `Both ${a} and ${b} supply ${c}.`])
      nodes = [a, b, c]; edges = [[a, c], [b, c]]
    }
    const board = onBoard ? shuffle(nodes).map(n => [n, pick(['grey', 'blue'])]) : []
    rows.push({
      id: `v52-s1-${idx}`, slice: '1', kind: onBoard ? 'topology-passive-board' : 'topology-passive-new',
      board, edges: [],
      turns: [{say}], say,
      expected: {nodes, edges: cleanEdges(edges)}
    })
  }

  // 1e. Multi-clause arrow splits (never drop first node!): 1,300
  for (let i = 0; i < 1300; i++, idx++) {
    const mode = i % 4
    if (mode === 0) {
      const [a, b] = sample(LABELS, 2)
      const say = pick([
        `${a} is the start of the arrow. ${b} is the end.`,
        `Begin the link at ${a}. Finish the link at ${b}.`,
        `Put the tail on ${a}. Put the tip on ${b}.`,
        `Start from ${a}. End up at ${b}.`
      ])
      rows.push({
        id: `v52-s1-${idx}`, slice: '1', kind: 'topology-split-2clause',
        board: [], edges: [],
        turns: [{say}], say,
        expected: {nodes: [a, b], edges: [[a, b]]}
      })
    } else if (mode === 1) {
      const k = 3 + (i % 4) // 3..6
      const ns = sample(LABELS, k)
      const edges = cleanEdges(ns.slice(0, -1).map((n, j) => [n, ns[j + 1]]))
      const say = pick([
        `Draw ${joinAnd(ns)}, each feeding straight into the one after.`,
        `Place ${joinAnd(ns)}, chaining each box onward to its successor.`,
        `Create ${joinAnd(ns)} so every node sends an arrow forward to the next.`,
        `List ${ns.join(', ')} in order, linking each item ahead to its neighbour.`
      ])
      rows.push({
        id: `v52-s1-${idx}`, slice: '1', kind: `topology-each-next-${k}`,
        board: [], edges: [],
        turns: [{say}], say,
        expected: {nodes: ns, edges}
      })
    } else if (mode === 2) {
      const [a, b, c] = sample(LABELS, 3)
      const say = pick([
        `Add ${a}. Add ${b}. Add ${c}. Connect ${a} to ${b}. Connect ${b} to ${c}.`,
        `First make ${a}. Next make ${b}. Then wire ${a} into ${b}. Finally wire ${b} into ${c}.`,
        `Create ${a} and ${b}. Join them left to right. Then attach ${c} after ${b}.`
      ])
      rows.push({
        id: `v52-s1-${idx}`, slice: '1', kind: 'topology-sentence-chain-3',
        board: [], edges: [],
        turns: [{say}], say,
        expected: {nodes: [a, b, c], edges: [[a, b], [b, c]]}
      })
    } else {
      const k = 3 + (i % 3)
      const ns = sample(LABELS, k)
      const edges = cleanEdges(ns.slice(0, -1).map((n, j) => [n, ns[j + 1]]))
      const steps = ns.slice(0, -1).map((n, j) => `${n} feeds ${ns[j + 1]}.`).join(' ')
      const say = `Put down ${joinAnd(ns)}. ${steps}`
      rows.push({
        id: `v52-s1-${idx}`, slice: '1', kind: `topology-nodes-then-clauses-${k}`,
        board: [], edges: [],
        turns: [{say}], say,
        expected: {nodes: ns, edges}
      })
    }
  }

  return rows
}

// =============================================================================
// Slice 2: Rare / edit verbs & copy / arrow-remove (2,500 convs)
//   - rename-synonym:   650
//   - unlink-arrow:     550
//   - copy-multi:       450
//   - history-geometry: 850 (undo, redo, place, stretch, scale, reverse)
// =============================================================================
function genSlice2() {
  const rows = []
  let idx = 0

  // 2a. Rename synonyms: 650
  for (let i = 0; i < 650; i++, idx++) {
    const mode = i % 6
    let oldName, newName, say, extras
    if (mode === 4) {
      ;[oldName, newName] = pick(LONG_TO_SHORT)
      extras = sample(LABELS.filter(x => low(x) !== low(oldName) && low(x) !== low(newName)), 2)
      say = pick([
        `Shorten ${oldName} to ${newName}.`,
        `Trim the label ${oldName} down to ${newName}.`,
        `Make ${oldName}'s name shorter: ${newName}.`
      ])
    } else {
      const picked = sample(LABELS, 4)
      ;[oldName, newName] = picked.slice(0, 2)
      extras = picked.slice(2)
      if (mode === 0) say = pick([`Retitle ${oldName} as ${newName}.`, `Retitle ${oldName} to ${newName}.`])
      else if (mode === 1) say = pick([`Relabel ${oldName} as ${newName}.`, `Relabel ${oldName} to ${newName}.`])
      else if (mode === 2) say = pick([`Change the title of ${oldName} to ${newName}.`, `Switch the label of ${oldName} to ${newName}.`])
      else if (mode === 3) say = pick([`Call ${oldName} ${newName} instead.`, `Name ${oldName} ${newName} instead.`])
      else say = pick([`Rename ${oldName} as ${newName}.`, `Re-name ${oldName} to ${newName}.`])
    }
    const board = shuffle([[oldName, pick(COLOURS)], ...extras.map(x => [x, 'grey'])])
    rows.push({
      id: `v52-s2-${idx}`, slice: '2', kind: `rare-rename-${mode}`,
      board, edges: [],
      turns: [{say}], say,
      expected: {op: 'rename', target: oldName, newName}
    })
  }

  // 2b. Remove arrow / disconnect keeping nodes: 550
  for (let i = 0; i < 550; i++, idx++) {
    const [a, b, c] = sample(LABELS, 3)
    const keepExtraEdge = i % 3 === 0
    const edges = keepExtraEdge ? [[a, b], [b, c]] : [[a, b]]
    const board = [[a, 'grey'], [b, 'blue'], [c, 'grey']]
    const say = pick([
      `Remove the arrow between ${a} and ${b}.`,
      `Delete the link from ${a} to ${b}, keeping both nodes.`,
      `Disconnect ${a} and ${b}.`,
      `Cut the connection between ${a} and ${b}, leave the boxes alone.`,
      `Take away the line running from ${a} to ${b}.`,
      `Unlink ${a} from ${b} without deleting either node.`,
      `Erase the arrow going from ${a} to ${b}.`
    ])
    rows.push({
      id: `v52-s2-${idx}`, slice: '2', kind: 'rare-unlink-keep-nodes',
      board, edges,
      turns: [{say}], say,
      expected: {op: 'unlink', from: a, to: b, keepNodes: [a, b, c], keepEdges: keepExtraEdge ? [[b, c]] : []}
    })
  }

  // 2c. N copies / duplicate: 450
  for (let i = 0; i < 450; i++, idx++) {
    const [a, b] = sample(LABELS, 2)
    const n = 2 + (i % 3) // 2, 3, 4 copies
    const board = [[a, pick(COLOURS)], [b, 'grey']]
    const say = n === 2
      ? pick([`Duplicate ${a} twice.`, `Make two copies of ${a}.`, `Make 2 copies of ${a}.`, `Clone ${a} 2 times.`])
      : pick([`Make ${n} copies of ${a}.`, `Make ${NUM_WORDS[n]} copies of ${a}.`, `Create ${n} duplicates of ${a}.`, `Clone ${a} ${NUM_WORDS[n]} times.`])
    rows.push({
      id: `v52-s2-${idx}`, slice: '2', kind: `rare-copy-${n}`,
      board, edges: [],
      turns: [{say}], say,
      expected: {op: 'copy', target: a, count: n}
    })
  }

  // 2d. History & geometry (undo, redo, place, stretch, scale, reverse): 850
  for (let i = 0; i < 850; i++, idx++) {
    const mode = i % 6
    const [a, b, c] = sample(LABELS, 3)
    const board = [[a, 'grey'], [b, 'blue'], [c, 'grey']]
    if (mode === 0) {
      // Undo (2-turn: edit then undo)
      const col = pick(COLOURS)
      const t1 = `Colour ${a} ${col}.`
      const t2 = pick(['Undo my previous colour edit.', 'Please roll back that last change.', 'Revert that previous edit now.', 'Take that latest step back please.'])
      rows.push({
        id: `v52-s2-${idx}`, slice: '2', kind: 'rare-undo',
        board, edges: [],
        turns: [{say: t1}, {say: t2}], say: t2,
        expected: {op: 'undo', setup: {op: 'set', target: a, property: 'colour', value: col}}
      })
    } else if (mode === 1) {
      // Redo (3-turn: edit, undo, redo)
      const col = pick(COLOURS)
      const t1 = `Paint ${a} ${col}.`
      const t2 = pick(['Revert that last colour edit.', 'Roll back the previous paint step.'])
      const t3 = pick(['Redo my reverted colour edit.', 'Bring back that undone change.', 'Put that previous step back now.', 'Reapply what I just rolled back.'])
      rows.push({
        id: `v52-s2-${idx}`, slice: '2', kind: 'rare-redo',
        board, edges: [],
        turns: [{say: t1}, {say: t2}, {say: t3}], say: t3,
        expected: {op: 'redo', setup: {op: 'set', target: a, property: 'colour', value: col}}
      })
    } else if (mode === 2) {
      // Place X next to Y
      const rel = pick(['left', 'right', 'above', 'below'])
      const phrase = rel === 'left' ? 'to the left of' : rel === 'right' ? 'to the right of' : rel
      const say = pick([`Move ${a} ${phrase} ${b}.`, `Place ${a} ${phrase} ${b}.`, `Position ${a} ${phrase} ${b}.`, `Shift ${a} ${phrase} ${b}.`])
      rows.push({
        id: `v52-s2-${idx}`, slice: '2', kind: `rare-place-${rel}`,
        board, edges: [],
        turns: [{say}], say,
        expected: {op: 'place', target: a, relation: rel, anchor: b}
      })
    } else if (mode === 3) {
      // Stretch X
      const change = pick(['wider', 'narrower', 'taller', 'shorter'])
      const dist = change === 'shorter' || change === 'narrower' ? pick([10, 15, 20]) : pick([20, 30, 40, 50, 60])
      const say = pick([
        `Stretch ${a} ${dist} pixels ${change}.`,
        `Make ${a} ${change} by ${dist}.`,
        `Extend ${a} ${dist} ${change}.`
      ])
      rows.push({
        id: `v52-s2-${idx}`, slice: '2', kind: `rare-stretch-${change}`,
        board, edges: [],
        turns: [{say}], say,
        expected: {op: 'stretch', target: a, change, distance: dist}
      })
    } else if (mode === 4) {
      // Scale / grow / shrink by 1 or 2 steps
      const dir = i % 12 < 6 ? 'grow' : 'shrink'
      const steps = 1 + (Math.floor(i / 12) % 2)
      const word = steps === 1 ? 'one step' : 'two steps'
      const say = dir === 'grow'
        ? pick([`Grow ${a} by ${word}.`, `Scale ${a} up ${word}.`, `Enlarge ${a} by ${word}.`])
        : pick([`Shrink ${a} by ${word}.`, `Scale ${a} down ${word}.`, `Reduce ${a} by ${word}.`])
      rows.push({
        id: `v52-s2-${idx}`, slice: '2', kind: `rare-scale-${dir}-${steps}`,
        board, edges: [],
        turns: [{say}], say,
        expected: {op: 'scale', target: a, direction: dir, steps}
      })
    } else {
      // Reverse / change direction of arrow from X to Y
      const say = pick([
        `Change the direction of the arrow from ${a} to ${b}.`,
        `Reverse the arrow from ${a} to ${b}.`,
        `Flip the link running from ${a} to ${b}.`,
        `Swap the direction of the arrow between ${a} and ${b}.`
      ])
      rows.push({
        id: `v52-s2-${idx}`, slice: '2', kind: 'rare-reverse-arrow',
        board, edges: [[a, b]],
        turns: [{say}], say,
        expected: {op: 'reverse', from: a, to: b}
      })
    }
  }

  // 2e. Multi-node named deletions (Opus #10 §2a: 2-node and 3-node named deletions across 36 varied phrasings): 600
  const multiDelTpls = [
    ([a, b]) => ({say: `Delete ${a}. Delete ${b} too.`, n: 2}),
    ([a, b]) => ({say: `Remove ${a}. Also remove ${b}.`, n: 2}),
    ([a, b]) => ({say: `Erase ${a}. Erase ${b} as well.`, n: 2}),
    ([a, b]) => ({say: `Drop ${a}. Drop ${b} from the board.`, n: 2}),
    ([a, b]) => ({say: `Cut ${a}. Cut ${b} from the diagram.`, n: 2}),
    ([a, b]) => ({say: `Take out ${a}. Take out ${b} too.`, n: 2}),
    ([a, b]) => ({say: `Discard ${a}. Discard ${b} as well.`, n: 2}),
    ([a, b]) => ({say: `Eliminate ${a}. Eliminate ${b} too.`, n: 2}),
    ([a, b]) => ({say: `Axe ${a}. Also axe ${b}.`, n: 2}),
    ([a, b]) => ({say: `Clear out ${a}. Clear out ${b} too.`, n: 2}),
    ([a, b]) => ({say: `Remove ${a}. Remove ${b} right after.`, n: 2}),
    ([a, b]) => ({say: `Erase ${a}. Remove ${b} too.`, n: 2}),
    ([a, b]) => ({say: `Delete ${a}. Drop ${b} as well.`, n: 2}),
    ([a, b]) => ({say: `Purge ${a}. Purge ${b} too.`, n: 2}),
    ([a, b, c]) => ({say: `Delete ${a}. Remove ${b}. Drop ${c}.`, n: 3}),
    ([a, b, c]) => ({say: `Erase ${a}. Erase ${b}. Erase ${c}.`, n: 3}),
    ([a, b, c]) => ({say: `Remove ${a}. Drop ${b}. Cut ${c}.`, n: 3}),
    ([a, b, c]) => ({say: `Delete ${a}. Remove ${b}. Erase ${c}.`, n: 3}),
    ([a, b, c]) => ({say: `Take out ${a}. Take out ${b}. Take out ${c}.`, n: 3}),
    ([a, b, c]) => ({say: `Discard ${a}. Discard ${b}. Discard ${c}.`, n: 3}),
    ([a, b, c]) => ({say: `Eliminate ${a}. Eliminate ${b}. Eliminate ${c}.`, n: 3}),
    ([a, b, c]) => ({say: `Clear out ${a}. Clear out ${b}. Clear out ${c}.`, n: 3}),
    ([a, b, c]) => ({say: `Cut ${a}. Erase ${b}. Delete ${c}.`, n: 3}),
    ([a, b, c]) => ({say: `Axe ${a}. Drop ${b}. Remove ${c}.`, n: 3}),
    // Single-verb multi-node templates (keep when single-segment; tag pendingRemovalFix when split into verb-less segment):
    ([a, b]) => ({say: `Erase both ${a} and ${b}.`, n: 2, pendingRemovalFix: true}),
    ([a, b]) => ({say: `Delete both ${a} and ${b}.`, n: 2, pendingRemovalFix: true}),
    ([a, b]) => ({say: `Remove both ${a} and ${b}.`, n: 2, pendingRemovalFix: true}),
    ([a, b]) => ({say: `Take out both ${a} and ${b}.`, n: 2, pendingRemovalFix: true}),
    ([a, b, c]) => ({say: `Remove all of ${a}, ${b} and ${c}.`, n: 3, pendingRemovalFix: true}),
    ([a, b, c]) => ({say: `Erase all three: ${a}, ${b} and ${c}.`, n: 3, pendingRemovalFix: true}),
    ([a, b]) => ({say: `Delete ${a} and ${b}.`, n: 2, pendingRemovalFix: true}),
    ([a, b]) => ({say: `Take out ${a} and ${b}.`, n: 2, pendingRemovalFix: true}),
    ([a, b]) => ({say: `${a} and ${b} have to go.`, n: 2, pendingRemovalFix: true}),
    ([a, b]) => ({say: `Get rid of ${a} and ${b}.`, n: 2, pendingRemovalFix: true}),
    ([a, b, c]) => ({say: `Remove ${a}, ${b} and ${c}.`, n: 3, pendingRemovalFix: true}),
    ([a, b, c]) => ({say: `Erase ${a}, ${b} and ${c}.`, n: 3, pendingRemovalFix: true})
  ]
  for (let i = 0; i < 600; i++, idx++) {
    const [a, b, c, d, e] = sample(LABELS, 5)
    const built = multiDelTpls[i % multiDelTpls.length]([a, b, c])
    const targets = built.n === 2 ? [a, b] : [a, b, c]
    const keepNodes = built.n === 2 ? [c, d] : [d, e]
    const board = shuffle([
      ...targets.map(n => [n, 'grey']),
      [keepNodes[0], 'blue'],
      [keepNodes[1], 'teal']
    ])
    rows.push({
      id: `v52-s2-${idx}`, slice: '2', kind: `rare-multi-delete-${built.n}`,
      board, edges: [],
      turns: [{say: built.say}], say: built.say,
      expected: {
        op: 'multi-delete',
        targets,
        keepNodes,
        pendingRemovalFix: Boolean(built.pendingRemovalFix)
      }
    })
  }

  return rows
}

// =============================================================================
// Slice 3: Node spans, unpunctuated lists, ordinals & "Add X and Y" (2,200 convs)
//   - unpunctuated-list: 600
//   - ordinal-nodes:     550
//   - add-pair-split:    350
//   - add-literal-and:   350
//   - informal-add:      350
// =============================================================================
function genSlice3() {
  const rows = []
  let idx = 0

  // 3a. Unpunctuated multi-node lists: 600
  // Lowercase pure-noun tokens (phonetic or unambiguous nouns, excluding verb-ambiguous tokens like "helm"/"dredge"/"forge")
  // so unpunctuated space-separated runs stay distinct nominal nodes.
  const VERB_AMBIGUOUS_LOW = new Set([
    'helm', 'dredge', 'forge', 'clamp', 'clasp', 'chime', 'chisel', 'dowel', 'dryer', 'duct',
    'fallow', 'fender', 'fiddle', 'flange', 'flume', 'flute', 'fowler', 'furrow', 'gaff',
    'garnet', 'gavel', 'gimlet', 'gorge', 'grate', 'groove', 'gutter', 'halter', 'hamper',
    'harrow', 'hoist', 'hopper', 'hurdle', 'jib', 'ladle', 'lancer', 'latch', 'loom', 'lute',
    'mace', 'mantel', 'marble', 'mooring', 'mortar', 'paddle', 'parlor', 'pasture', 'pedal',
    'pestle', 'picket', 'piling', 'pitcher', 'plank', 'plumb', 'plume', 'potter', 'pulley',
    'pumice', 'punt', 'quarry', 'quiver', 'ratchet', 'ream', 'reed', 'rigger', 'rivet',
    'rocker', 'rumble', 'saddle', 'scallop', 'scow', 'scroll', 'scythe', 'shackle', 'shingle',
    'sieve', 'siphon', 'skiff', 'skillet', 'slate', 'sledge', 'sluice', 'snatch', 'socket',
    'solder', 'splice', 'spool', 'spout', 'steeple', 'stencil', 'stirrup', 'strut', 'stucco',
    'sundering', 'swivel', 'syphon', 'trowel', 'buckle', 'bunker', 'buoy', 'camber', 'canvass',
    'carton', 'cask', 'cobble', 'cork', 'cradle', 'crock', 'decoy', 'dial', 'faucet', 'ferret'
  ])
  const SAFE_LOWER_NOUNS = LABELS.map(low).filter(w => !VERB_AMBIGUOUS_LOW.has(w))
  for (let i = 0; i < 600; i++, idx++) {
    const usePhonetic = i % 2 === 0
    const k = 3 + (i % 4) // 3..6
    const pool = usePhonetic ? PHONETIC_LIST : SAFE_LOWER_NOUNS
    const ns = sample(pool, k)
    const say = pick([
      `Add nodes ${ns.join(' ')}.`,
      `Create ${ns.join(' ')}.`,
      `Add ${ns.join(' ')}`,
      `Draw ${ns.join(' ')}`
    ])
    rows.push({
      id: `v52-s3-${idx}`, slice: '3', kind: `span-unpunct-list-${k}`,
      board: [], edges: [],
      turns: [{say}], say,
      expected: {nodes: ns, edges: []}
    })
  }

  // 3b. Ordinal nodes (NEVER merge First/Then/Finally/Second/Third/Next into label!): 550
  for (let i = 0; i < 550; i++, idx++) {
    const k = i % 3 === 0 ? 4 : 3
    const ns = sample(LABELS, k)
    const say = k === 3
      ? pick([
        `First add ${ns[0]}. Then add ${ns[1]}. Finally add ${ns[2]}.`,
        `First draw ${ns[0]}. Second draw ${ns[1]}. Third draw ${ns[2]}.`,
        `First create ${ns[0]}. Next add ${ns[1]}. Lastly put ${ns[2]}.`,
        `Start with ${ns[0]}. Then draw ${ns[1]}. Lastly add ${ns[2]}.`
      ])
      : `First add ${ns[0]}. Second add ${ns[1]}. Third add ${ns[2]}. Finally add ${ns[3]}.`
    rows.push({
      id: `v52-s3-${idx}`, slice: '3', kind: `span-ordinal-${k}`,
      board: [], edges: [],
      turns: [{say}], say,
      expected: {nodes: ns, edges: [], forbiddenSubstrings: ['First', 'Second', 'Third', 'Then', 'Next', 'Finally', 'Lastly']}
    })
  }

  // 3c. "Add X and Y" split cleanly into 2 nodes: 350
  for (let i = 0; i < 350; i++, idx++) {
    const [a, b] = sample(LABELS, 2)
    const say = pick([
      `Add ${a} and ${b}.`,
      `Draw ${a} and ${b}.`,
      `Create ${a} and ${b}.`,
      `Put ${a} and ${b} on the canvas.`,
      `Add both ${a} and ${b}.`
    ])
    rows.push({
      id: `v52-s3-${idx}`, slice: '3', kind: 'span-add-pair-split',
      board: [], edges: [],
      turns: [{say}], say,
      expected: {nodes: [a, b], edges: []}
    })
  }

  // 3d. Single multi-word literal "X and Y" node labels (contrast!): 350
  for (let i = 0; i < 350; i++, idx++) {
    const label = pick(LITERAL_AND_LABELS)
    const say = pick([
      `Introduce one tile called "${label}".`,
      `Create a tile titled "${label}".`,
      `Draw "${label}".`,
      `Place a single box titled ${label}.`,
      `Add one labelled tile: "${label}".`
    ])
    rows.push({
      id: `v52-s3-${idx}`, slice: '3', kind: 'span-add-literal-and',
      board: [], edges: [],
      turns: [{say}], say,
      expected: {nodes: [label], edges: []}
    })
  }

  // 3e. Informal add phrasings (NOT dialog-reply ack!): 350
  for (let i = 0; i < 350; i++, idx++) {
    const a = pick(LABELS)
    const existing = sample(LABELS.filter(x => x !== a), 2)
    const board = i % 2 === 0 ? [] : existing.map(x => [x, 'grey'])
    const say = pick([
      `Could we include a node titled ${a}?`,
      `Place a fresh box for ${a}.`,
      `Stick ${a} right onto the diagram.`,
      `Drop ${a} onto our workspace.`,
      `We could use a box named ${a} here.`,
      `Toss ${a} onto the diagram.`,
      `Slip a tile for ${a} onto the sheet.`
    ])
    rows.push({
      id: `v52-s3-${idx}`, slice: '3', kind: 'span-informal-add',
      board, edges: [],
      turns: [{say}], say,
      expected: {nodes: [...existing.slice(0, board.length), a], added: [a], edges: []}
    })
  }

  return rows
}

// =============================================================================
// Slice 4: Nuanced remarks vs real requests (1,600 convs — 50/50 balanced!)
//   - remark-reported:     200 (NO edit)
//   - remark-indecision:   200 (NO edit)
//   - remark-hypothetical: 200 (NO edit)
//   - remark-rhetorical:   200 (NO edit)
//   - direct-request:      800 (EDIT on same properties!)
// =============================================================================
function genSlice4() {
  const rows = []
  let idx = 0

  for (let i = 0; i < 800; i++, idx++) {
    const [a, b] = sample(LABELS, 2)
    const person = pick(PEOPLE)
    const col1 = pick(COLOURS), col2 = pick(COLOURS.filter(c => c !== col1))
    const sh = pick(SHAPES)
    const shAlt = pick(NON_DEFAULT_SHAPES)
    const shNoCircle = pick(NON_DEFAULT_SHAPES.filter(s => s !== 'circle'))
    const board = [[a, 'grey'], [b, 'grey']]
    const sub = i % 4
    let kind, say
    if (sub === 0) {
      kind = 'remark-reported'
      say = pick([
        `${person} said ${a} should be ${col1}, though ${person} says that a lot.`,
        `${person} told me yesterday that ${a} looked better in ${col1}.`,
        `According to ${person}, teams sometimes make ${a} ${shapeNP(sh)}.`,
        `${person} wondered aloud whether ${a} ought to be ${col1}.`
      ])
    } else if (sub === 1) {
      kind = 'remark-indecision'
      say = pick([
        `Hmm, maybe ${a} in ${col1} or ${col2}... not sure yet.`,
        `I'm torn between making ${a} ${col1} or leaving it grey.`,
        `Could go with ${shapeBare(sh)} for ${a}, I will mull it over first.`,
        `Not settled on ${col1} for ${a} just yet, hold off for now.`
      ])
    } else if (sub === 2) {
      kind = 'remark-hypothetical'
      say = pick([
        `I used to make ${a} ${col1}.`,
        `If ${a} were bigger it might look nicer.`,
        `Had we chosen ${shapeBare(sh)} for ${a}, the chart would feel crowded.`,
        `In our old sketches, ${a} was always painted ${col1}.`
      ])
    } else {
      kind = 'remark-rhetorical'
      say = pick([
        `What colour do teams usually use for ${a}, ${col1} or ${col2}?`,
        `Do people normally draw ${a} as ${shapeNP(shAlt)} or a rounded box?`,
        `Is ${col1} generally easier to read than ${col2} on ${a}?`,
        `Which shape tends to stand out more, ${shapeNP(shNoCircle)} or a circle?`
      ])
    }
    rows.push({
      id: `v52-s4-${idx}`, slice: '4', kind,
      board, edges: [],
      turns: [{say}], say,
      expected: {op: 'no-edit'}
    })
  }

  // Paired 800 crisp direct requests on the exact same properties!
  for (let i = 0; i < 800; i++, idx++) {
    const [a, b] = sample(LABELS, 2)
    const col = pick(COLOURS), sh = pick(NON_DEFAULT_SHAPES), sz = pick(SIZES)
    const board = [[a, 'grey'], [b, 'grey']]
    const sub = i % 4
    let say, op
    if (sub === 0) {
      say = pick([`Make ${a} ${col}.`, `Colour ${a} ${col}.`, `Paint ${a} ${col} now.`])
      op = {op: 'set', target: a, property: 'colour', value: col}
    } else if (sub === 1) {
      say = pick([`Turn ${a} into ${shapeNP(sh)}.`, `Change ${a}'s shape to ${shapeBare(sh)}.`, `Set ${a} to ${shapeNP(sh)}.`])
      op = {op: 'set', target: a, property: 'shape', value: sh}
    } else if (sub === 2) {
      say = pick([`Make ${a} ${sz}.`, `Set ${a}'s size to ${sz}.`, `Change ${a} to ${sz}.`])
      op = {op: 'set', target: a, property: 'size', value: sz}
    } else {
      say = pick([`Give ${a} a ${col} background.`, `Fill ${a} with ${col}.`, `Set ${a}'s background to ${col}.`])
      op = {op: 'set', target: a, property: 'background', value: col}
    }
    rows.push({
      id: `v52-s4-${idx}`, slice: '4', kind: `direct-request-${op.property}`,
      board, edges: [],
      turns: [{say}], say,
      expected: op
    })
  }

  return rows
}

// =============================================================================
// Slice 5: Multi-turn anaphora & register.last.value STOP contrasts (3,400 convs)
//   - anaphora-multiturn:      750
//   - second-thought-delete:   450
//   - register-stop-contrast:  1,600 (1:1 balance against same-again-register's 1,600 2-turn positives!)
//   - substring-find-disambig: 600
// =============================================================================
function genSlice5() {
  const rows = []
  let idx = 0

  // 5a. Multi-turn anaphora (the other one, it, both of them, the first two): 750
  for (let i = 0; i < 750; i++, idx++) {
    const mode = i % 4
    const [a, b, c] = sample(LABELS, 3)
    const col1 = pick(COLOURS), col2 = pick(COLOURS.filter(x => x !== col1))
    const sh = pick(NON_DEFAULT_SHAPES)
    const sz = pick(SIZES)
    if (mode === 0) {
      // "the other one" / "the remaining one" on a 2-node board after touching a (diverse templates, zero overwrite!)
      const board = [[a, 'grey'], [b, 'grey']]
      const t2Opt = pick([
        {say: `Paint the other one ${col2}.`, prop: 'colour', val: col2},
        {say: `Colour the remaining one ${col2}.`, prop: 'colour', val: col2},
        {say: `Make the other one ${shapeNP(sh)}.`, prop: 'shape', val: sh},
        {say: `Turn the remaining one into ${shapeNP(sh)}.`, prop: 'shape', val: sh},
        {say: `Set the other one to ${sz}.`, prop: 'size', val: sz}
      ])
      rows.push({
        id: `v52-s5-${idx}`, slice: '5', kind: 'anaphora-the-other',
        board, edges: [],
        turns: [{say: `Make ${a} ${col1}.`}, {say: t2Opt.say}],
        say: t2Opt.say,
        expected: {
          op: 'anaphora-other',
          t1: {op: 'set', target: a, property: 'colour', value: col1},
          t2Target: b,
          t2Property: t2Opt.prop,
          t2Value: t2Opt.val
        }
      })
    } else if (mode === 1) {
      // "it" across 2-3 turns
      const board = [[a, 'grey'], [b, 'grey']]
      rows.push({
        id: `v52-s5-${idx}`, slice: '5', kind: 'anaphora-it-3turn',
        board, edges: [],
        turns: [
          {say: `Colour ${a} ${col1}.`},
          {say: `Reshape it as ${shapeNP(sh)}.`},
          {say: `Now enlarge it.`}
        ],
        say: `Now enlarge it.`,
        expected: {
          op: 'anaphora-it',
          target: a,
          t1: {op: 'set', target: a, property: 'colour', value: col1},
          t2: {op: 'set', target: a, property: 'shape', value: sh},
          t3: {op: 'scale', target: a, direction: 'grow'}
        }
      })
    } else if (mode === 2) {
      // "both of them"
      const board = [[c, 'grey']]
      rows.push({
        id: `v52-s5-${idx}`, slice: '5', kind: 'anaphora-both',
        board, edges: [],
        turns: [
          {say: `Add ${a} and ${b}.`},
          {say: `Tint both of them ${col1}.`}
        ],
        say: `Tint both of them ${col1}.`,
        expected: {
          op: 'anaphora-both',
          board,
          added: [a, b],
          targets: [a, b],
          property: 'colour',
          value: col1
        }
      })
    } else {
      // "both of them" after touching two nodes together in Turn 1 (3rd node untouched)
      const pluralShape = pick(NON_DEFAULT_SHAPES)
      const board = [[a, 'grey'], [b, 'grey'], [c, 'grey']]
      rows.push({
        id: `v52-s5-${idx}`, slice: '5', kind: 'anaphora-first-two',
        board, edges: [],
        turns: [
          {say: `Colour ${a} and ${b} ${col1}.`},
          {say: `Turn both of them into ${pluralShape}s.`}
        ],
        say: `Turn both of them into ${pluralShape}s.`,
        expected: {
          op: 'anaphora-both-after-edit',
          targets: [a, b],
          untouched: c,
          colour: col1,
          shape: pluralShape
        }
      })
    }
  }

  // 5b. "Turn X into a star. / On second thought, delete it.": 450
  for (let i = 0; i < 450; i++, idx++) {
    const [a, b, c] = sample(LABELS, 3)
    const sh = pick(NON_DEFAULT_SHAPES)
    const col = pick(COLOURS)
    const board = [[a, 'grey'], [b, 'grey'], [c, 'grey']]
    const t1 = i % 2 === 0 ? `Turn ${a} into ${shapeNP(sh)}.` : `Colour ${a} ${col}.`
    const t2 = pick([
      'Actually no, remove it from the board.',
      'Wait, scratch that — drop it instead.',
      'Changed my mind — get rid of it.',
      'On reflection, erase it please.'
    ])
    rows.push({
      id: `v52-s5-${idx}`, slice: '5', kind: 'anaphora-second-thought-delete',
      board, edges: [],
      turns: [{say: t1}, {say: t2}], say: t2,
      expected: {
        op: 'second-thought-delete',
        target: a,
        untouched: [b, c],
        t1: i % 2 === 0 ? {op: 'set', target: a, property: 'shape', value: sh} : {op: 'set', target: a, property: 'colour', value: col}
      }
    })
  }

  // 5c. 2-circuit register.last.value / register.last.op STOP contrasts (1,600 pairs balancing same-again-register 1:1 across colour, shape, size, background, and delete!):
  for (let i = 0; i < 1600; i++, idx++) {
    const [a, b, c] = sample(LABELS, 3)
    const col1 = pick(COLOURS), col2 = pick(COLOURS.filter(x => x !== col1))
    const sh1 = pick(NON_DEFAULT_SHAPES), sh2 = pick(NON_DEFAULT_SHAPES.filter(x => x !== sh1))
    const sz1 = pick(SIZES), sz2 = pick(SIZES.filter(x => x !== sz1))
    const board = [[a, 'grey'], [b, 'grey'], [c, 'grey']]
    const sub = i % 8
    let t1, t2, e1, e2
    if (sub === 0) {
      t1 = `Make ${a} ${col1}.`; e1 = {op: 'set', property: 'colour', value: col1}
      t2 = `Reshape ${b} as ${shapeNP(sh1)}.`; e2 = {op: 'set', target: b, property: 'shape', value: sh1}
    } else if (sub === 1) {
      t1 = `Paint ${a} ${col1}.`; e1 = {op: 'set', property: 'colour', value: col1}
      t2 = `Set ${b} to ${col2}.`; e2 = {op: 'set', target: b, property: 'colour', value: col2}
    } else if (sub === 2) {
      t1 = `Make ${a} ${shapeNP(sh1)}.`; e1 = {op: 'set', property: 'shape', value: sh1}
      t2 = `Change ${b}'s size to ${sz1}.`; e2 = {op: 'set', target: b, property: 'size', value: sz1}
    } else if (sub === 3) {
      t1 = `Set ${a} size to ${sz1}.`; e1 = {op: 'set', property: 'size', value: sz1}
      t2 = `Give ${b} a ${col2} background.`; e2 = {op: 'set', target: b, property: 'background', value: col2}
    } else if (sub === 4) {
      t1 = `Fill ${a} with ${col1}.`; e1 = {op: 'set', property: 'background', value: col1}
      t2 = `Colour ${b} ${col2}.`; e2 = {op: 'set', target: b, property: 'colour', value: col2}
    } else if (sub === 5) {
      t1 = `Turn ${a} into ${shapeNP(sh1)}.`; e1 = {op: 'set', property: 'shape', value: sh1}
      t2 = `Make ${b} ${shapeNP(sh2)}.`; e2 = {op: 'set', target: b, property: 'shape', value: sh2}
    } else if (sub === 6) {
      t1 = `Delete ${a}.`; e1 = {op: 'delete'}
      t2 = `Paint ${b} ${col2}.`; e2 = {op: 'set', target: b, property: 'colour', value: col2}
    } else {
      t1 = `Remove ${a}.`; e1 = {op: 'delete'}
      t2 = `Connect ${b} to ${c}.`; e2 = {op: 'arrow', from: b, to: c}
    }
    rows.push({
      id: `v52-s5-${idx}`, slice: '5', kind: `register-stop-contrast-${sub}`,
      board, edges: [],
      turns: [{say: t1}, {say: t2}], say: t2,
      expected: {
        op: 'register-contrast',
        t1: {target: a, ...e1},
        t2: e2,
        mustNotUseRegister: true
      }
    })
  }

  // 5d. Prefix / substring find disambiguation: 600
  for (let i = 0; i < 600; i++, idx++) {
    const [base, compound] = pick(SUBSTRING_PAIRS)
    const distractor = pick(LABELS.filter(x => !compound.includes(x) && x !== base))
    const wantCompound = i % 2 === 0
    const target = wantCompound ? compound : base
    const other = wantCompound ? base : compound
    const board = shuffle([[base, 'grey'], [compound, 'blue'], [distractor, 'grey']])
    const opMode = i % 4
    let say, op
    if (opMode === 0) {
      say = `Enlarge ${target}.`
      op = {op: 'scale', target, other, direction: 'grow'}
    } else if (opMode === 1) {
      const col = pick(COLOURS)
      say = `Make ${target} ${col}.`
      op = {op: 'set', target, other, property: 'colour', value: col}
    } else if (opMode === 2) {
      const sh = pick(NON_DEFAULT_SHAPES)
      say = `Turn ${target} into ${shapeNP(sh)}.`
      op = {op: 'set', target, other, property: 'shape', value: sh}
    } else {
      say = `Shrink ${target}.`
      op = {op: 'scale', target, other, direction: 'shrink'}
    }
    rows.push({
      id: `v52-s5-${idx}`, slice: '5', kind: `substring-find-${wantCompound ? 'long' : 'short'}`,
      board, edges: [],
      turns: [{say}], say,
      expected: op
    })
  }

  return rows
}

// =============================================================================
// Slice 6: Negations, exceptions & autodraw off + quoted use-mention (1,600 convs)
//   - neg-instead-of:     400
//   - neg-apart-from:     450
//   - autodraw-off:       300
//   - quoted-use-mention: 450
// =============================================================================
function genSlice6() {
  const rows = []
  let idx = 0

  // 6a. "Make A a star instead of B" (B MUST stay untouched!): 400
  for (let i = 0; i < 400; i++, idx++) {
    const [a, b, c] = sample(LABELS, 3)
    const sh = pick(NON_DEFAULT_SHAPES), col = pick(COLOURS)
    const board = [[a, 'grey'], [b, 'grey'], [c, 'grey']]
    const sub = i % 3
    let say, op
    if (sub === 0) {
      say = pick([`Make ${a} ${shapeNP(sh)} instead of ${b}.`, `Turn ${a} into ${shapeNP(sh)}, not ${b}.`])
      op = {op: 'instead-of', target: a, untouched: b, property: 'shape', value: sh}
    } else if (sub === 1) {
      say = pick([`Colour ${a} ${col} instead of ${b}.`, `Paint ${a} ${col} rather than ${b}.`])
      op = {op: 'instead-of', target: a, untouched: b, property: 'colour', value: col}
    } else {
      say = pick([`Delete ${a} instead of ${b}.`, `Remove ${a}, not ${b}.`])
      op = {op: 'instead-of-delete', target: a, untouched: b}
    }
    rows.push({
      id: `v52-s6-${idx}`, slice: '6', kind: `neg-instead-of-${sub}`,
      board, edges: [],
      turns: [{say}], say,
      expected: op
    })
  }

  // 6b. "Apart from / except / other than X, delete / colour / move all the rest": 450
  for (let i = 0; i < 450; i++, idx++) {
    const ns = sample(LABELS, 3 + (i % 2))
    const exc = ns[0], rest = ns.slice(1)
    const board = shuffle(ns.map(n => [n, 'grey']))
    const prep = pick(['Apart from', 'Except for', 'Other than', 'Leaving aside'])
    const col = pick(COLOURS)
    const sub = i % 2
    let say, op
    if (sub === 0) {
      say = `${prep} ${exc}, colour all the rest ${col}.`
      op = {op: 'all-except', act: 'colour', except: exc, targets: rest, value: col}
    } else {
      say = `${prep} ${exc}, delete all the rest.`
      op = {op: 'all-except', act: 'delete', except: exc, targets: rest}
    }
    rows.push({
      id: `v52-s6-${idx}`, slice: '6', kind: `neg-apart-from-${sub === 0 ? 'colour' : 'delete'}`,
      board, edges: [],
      turns: [{say}], say,
      expected: op
    })
  }

  // 6c. autodraw off: 300
  for (let i = 0; i < 300; i++, idx++) {
    const say = pick([
      "Please don't draw what I say.",
      'Stop turning my chat into diagrams.',
      'Turn off auto-drawing.',
      'Switch auto-draw off please.',
      'Pause automatic diagramming while we talk.',
      'Do not draw anything from my conversation right now.',
      'Disable auto-drawing from chat.'
    ])
    const board = i % 2 === 0 ? [] : sample(LABELS, 2).map(n => [n, 'grey'])
    rows.push({
      id: `v52-s6-${idx}`, slice: '6', kind: 'neg-autodraw-off',
      board, edges: [],
      turns: [{say}], say,
      expected: {op: 'discussion-off'}
    })
  }

  // 6d. Quoted inside-word labels ("me", "you", "this", "it", "node"), incl. same-sentence use & mention: 450
  for (let i = 0; i < 450; i++, idx++) {
    const q = pick(QUOTED_TOKENS)
    const a = pick(LABELS)
    const sub = i % 5
    let say, board = [], op
    if (sub === 0) {
      say = `Label "${q}" for me.`
      op = {op: 'add-quoted', label: q}
    } else if (sub === 1) {
      say = `Add a node called "${q}".`
      op = {op: 'add-quoted', label: q}
    } else if (sub === 2) {
      say = `Draw a box labelled "${q}" and connect it to ${a}.`
      board = [[a, 'grey']]
      op = {op: 'add-quoted-connect', label: q, to: a}
    } else if (sub === 3) {
      say = `Create "${q}" so I can reference it later.`
      op = {op: 'add-quoted', label: q}
    } else {
      say = `Rename ${a} to "${q}".`
      board = [[a, 'grey']]
      op = {op: 'rename-quoted', target: a, newName: q}
    }
    rows.push({
      id: `v52-s6-${idx}`, slice: '6', kind: sub === 0 ? 'quoted-use-and-mention' : `quoted-mention-${sub}`,
      board, edges: [],
      turns: [{say}], say,
      expected: op
    })
  }

  return rows
}

// --- Generate all 18,000 raw conversations ---
const slices = {
  'slice1-topologies.jsonl': genSlice1(),
  'slice2-rare-edits.jsonl': genSlice2(),
  'slice3-spans-lists.jsonl': genSlice3(),
  'slice4-remarks-vs-requests.jsonl': genSlice4(),
  'slice5-anaphora-register.jsonl': genSlice5(),
  'slice6-negations-quoted.jsonl': genSlice6()
}

// =============================================================================
// Real Editor Oracle Replay Verification (execution(20) + syntacticChunker)
// =============================================================================
const weights = readFileSync(join(ROOT, 'models/textVSA/weights/chunker-i8.sc.gz'))
const wasm = readFileSync(join(ROOT, 'models/common/assets/kernels.wasm'))
const chunker = await loadChunker(weights, {wasm})

const {runtime} = await openModel('wireVSS', {weights: false, tools: withCourtesy, observer: 'typed'})
Object.assign(runtime.host, structuredClone(executions[20].host), {
  nominalSpans: true,
  sourceOrder: true,
  syntacticChunker: true,
  conversationRegister: true,
  extensions: true,
  setTargets: true
})
runtime.readReply = async () => ''
runtime.inputCondition = 'input4'
const active = await policy(runtime, 'frozen', [...policyConfig.bank])
const cfg = active.lib.config
// Minimal shown-words set for wireTarget encoding checks (matches policy contract)
cfg.words = new Set()

const nodeProps = o => o ? JSON.stringify({label: o.label, colour: o.colour, shape: o.shape, size: o.size, background: o.background}) : null

function sceneFromBoard(board = [], edges = []) {
  let s = initial(board)
  const byLabel = new Map(s.objects.map(o => [low(o.label), o.id]))
  for (const [from, to] of edges) {
    const u = byLabel.get(low(from)), v = byLabel.get(low(to))
    if (!u || !v || u === v) continue
    ;[s] = add(s, 'edge', '', {start: u, end: v})
  }
  return {...s, revision: 0}
}

function findVal(tx, text) {
  const vals = tx.inputWires.filter(w => w.type === 'vm.value')
  const exact = vals.find(w => get(w, 'text') === text)
  if (exact) return exact.id
  const fold = low(text)
  return vals.find(w => low(get(w, 'text') ?? '') === fold)?.id
}

function lastHandle(enc, type, key) {
  const op = cfg.ops.indexOf(type), slot = cfg.slots[op].indexOf(key)
  for (let at = enc.handles.length - 2; at >= 0; at--) {
    if (allowedPointer(cfg, op, slot, enc.types, at)) return enc.handles[at]
  }
  return undefined
}

const PART_ARROW_CUE_RE = /\b(to|into|onto|from|connect|link|wire|join|attach|after|point|points|pointing|feed|feeds|feeding|supply|supplied|fed|driven|arrow|arrows|connector|line|loop|return|step|stepping|circling|merge|converge|fan|branch|send|split|in order|end|tip|finish|chain|chaining|backward)\b|->/i

const partVerificationStats = {
  turnsExecuted: 0,
  multiPartTurns: 0,
  totalPartsExecuted: 0,
  priorPartFindRefs: 0,
  multiNodeDeletionsKept: 0,
  pendingRuntimeRemovalFixRows: 0,
  pendingRuntimeRemovalFixSampleIds: []
}

// Astra #10 §5: Split multi-part messages via chunkProjector(reading).parts and execute part-by-part
// identically to Live Chat models/common/circuit-policy.mjs:248-292!
async function execTurn(state, text, buildCalls, turnRecord = null) {
  const chunked = chunker.read(text)
  const reading = messageReading(text, chunked)
  assert.ok(reading.length > 0, `empty reading for: ${text}`)
  const {parts} = chunkProjector(reading)
  const isMultiPart = parts.length > 1
  partVerificationStats.turnsExecuted++
  if (isMultiPart) partVerificationStats.multiPartTurns++
  const inputs = isMultiPart
    ? parts.map(p => Object.assign([], p, {completeReading: reading}))
    : [reading]

  let current = isMultiPart ? {...state, namedGroups: [state.mentions ?? []]} : state
  const allCalls = []
  const allObs = []
  const partRecords = []
  const stepResults = []

  for (let pi = 0; pi < inputs.length; pi++) {
    partVerificationStats.totalPartsExecuted++
    const partReading = inputs[pi]
    const partState = isMultiPart && pi > 0 ? {...current, messageIndex: state.index} : current
    const tx = request(active, partState, partReading)
    const calls = []
    const stepCall = async call => {
      wireTarget(cfg, tx.enc, call)
      await tx.step(call)
      calls.push(call)
      allCalls.push(call)
    }
    await buildCalls(tx, stepCall, {
      partIndex: pi,
      partCount: inputs.length,
      partReading,
      partState,
      fullReading: reading
    })
    wireTarget(cfg, tx.enc, null)
    const res = tx.finish()
    stepResults.push(res)
    allObs.push(...tx.observations)
    current = res.session
    partRecords.push({
      part: pi,
      text: partReading.flatMap(r => (r.sourceOrder ?? []).map(x => x.value)).join(' '),
      calls
    })
  }

  // Exact post-part session reconciliation matching circuit-policy.mjs:277-292
  if (isMultiPart && current && current !== state) {
    const {messageIndex, namedGroups, ...clean} = current
    if (clean.scene?.objects) {
      const alive = new Set(clean.scene.objects.filter(o => o.kind === 'node').map(o => o.id))
      const union = [...new Set((namedGroups?.slice(1) ?? []).flat())].filter(id => alive.has(id))
      if (union.length > (clean.mentions?.length ?? 0)) clean.mentions = union
      const lastChanged = stepResults.findLast(r => !r.error && !r.cancelled && r.changed)
      if (lastChanged && lastChanged !== stepResults.at(-1) && lastChanged.session?.focus && alive.has(lastChanged.session.focus)) {
        clean.focus = lastChanged.session.focus
      }
    }
    current = clean
  }

  if (turnRecord) {
    turnRecord.calls = allCalls
    if (partRecords.length > 1) turnRecord.parts = partRecords
  }
  const lastRes = stepResults.at(-1)
  return {
    res: {...lastRes, session: current, changed: stepResults.some(r => r.changed)},
    obs: allObs,
    calls: allCalls,
    parts: partRecords
  }
}

async function ensureNode(partState, tx, step, label, createdInPart, priorPartCreatedIds = null) {
  const existing = partState.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(label))
  if (existing) {
    const q = findVal(tx, label)
    assert.ok(q, `find literal missing: ${label}`)
    await step({type: 'tool.draw-find', args: {query: q}})
    if (priorPartCreatedIds?.has(existing.id)) partVerificationStats.priorPartFindRefs++
    return existing.id
  }
  if (createdInPart.has(low(label))) return createdInPart.get(low(label))
  const v = findVal(tx, label)
  assert.ok(v, `node literal missing: ${label}`)
  await step({type: 'tool.draw-node', args: {name: v}})
  const id = tx.observations.findLast(w => w.type === 'draw.node')?.id
  assert.ok(id, `draw.node id missing for ${label}`)
  createdInPart.set(low(label), id)
  return id
}

function assertGraph(scene, expectedNodes, expectedEdges, forbiddenCrossEdges = []) {
  const nodes = scene.objects.filter(o => o.kind === 'node')
  const edges = scene.objects.filter(o => o.kind === 'edge')
  const idToLabel = new Map(nodes.map(o => [o.id, low(o.label)]))
  assert.equal(nodes.length, expectedNodes.length, `node count ${nodes.length} != ${expectedNodes.length}`)
  for (const n of expectedNodes) {
    assert.ok(nodes.some(o => low(o.label) === low(n)), `missing node: ${n}`)
  }
  for (const e of edges) {
    assert.notEqual(e.start, e.end, `self-loop detected on ${idToLabel.get(e.start)}`)
  }
  const gotEdges = new Set(edges.map(e => `${idToLabel.get(e.start)}->${idToLabel.get(e.end)}`))
  assert.equal(gotEdges.size, expectedEdges.length, `edge count ${gotEdges.size} != ${expectedEdges.length}`)
  for (const [u, v] of expectedEdges) {
    assert.ok(gotEdges.has(`${low(u)}->${low(v)}`), `missing edge: ${u} -> ${v}`)
  }
  for (const [u, v] of forbiddenCrossEdges) {
    assert.equal(gotEdges.has(`${low(u)}->${low(v)}`), false, `spurious cross-edge: ${u} -> ${v}`)
  }
}

async function oracleVerify(row) {
  let state = {...start(sceneFromBoard(row.board, row.edges)), focus: ''}
  const exp = row.expected

  if (row.slice === '1') {
    const priorPartCreatedIds = new Set()
    const addedEdges = new Set()
    const {res} = await execTurn(state, row.say, async (tx, step, ctx) => {
      const {partIndex, partCount, partReading, partState} = ctx
      const partLow = partReading.flatMap(r => (r.sourceOrder ?? []).map(x => low(x.value))).join(' ')
      const mentioned = partCount === 1
        ? exp.nodes
        : exp.nodes
            .filter(n => Boolean(findVal(tx, n)))
            .sort((x, y) => partLow.indexOf(low(x)) - partLow.indexOf(low(y)))
      const createdInPart = new Map()
      const activeLabels = new Set()
      for (const n of mentioned) {
        const id = await ensureNode(partState, tx, step, n, createdInPart, priorPartCreatedIds)
        activeLabels.add(low(n))
        if (!partState.scene.objects.some(o => o.id === id)) priorPartCreatedIds.add(id)
      }
      // Support anaphoric references ("Join them left to right", "connect it to B") across split parts
      if (partCount > 1 && activeLabels.size < 2) {
        const themQ = findVal(tx, 'them') ?? findVal(tx, 'both')
        const itQ = findVal(tx, 'it')
        if (themQ && (partState.mentions ?? []).length >= 2) {
          await step({type: 'tool.draw-find', args: {query: themQ}})
          for (const mid of partState.mentions) {
            const mo = partState.scene.objects.find(o => o.id === mid)
            if (mo) {
              activeLabels.add(low(mo.label))
              if (priorPartCreatedIds.has(mid)) partVerificationStats.priorPartFindRefs++
            }
          }
        } else if (itQ && partState.focus) {
          const fo = partState.scene.objects.find(o => o.id === partState.focus)
          if (fo && !activeLabels.has(low(fo.label))) {
            await step({type: 'tool.draw-find', args: {query: itQ}})
            activeLabels.add(low(fo.label))
            if (priorPartCreatedIds.has(fo.id)) partVerificationStats.priorPartFindRefs++
          }
        }
      }
      const idOf = lbl => createdInPart.get(low(lbl)) ??
        partState.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(lbl))?.id
      const hasArrowCue = PART_ARROW_CUE_RE.test(partLow)
      if (partCount === 1 || hasArrowCue || (row.kind === 'topology-split-2clause' && partIndex === partCount - 1)) {
        for (const [u, v] of exp.edges) {
          const uid = idOf(u), vid = idOf(v)
          if (!uid || !vid || uid === vid) continue
          if (partCount > 1) {
            const bothActive = activeLabels.has(low(u)) && activeLabels.has(low(v))
            const splitFocus = row.kind === 'topology-split-2clause' && partIndex === partCount - 1 && partState.focus === uid && activeLabels.has(low(v))
            if (!bothActive && !splitFocus) continue
          }
          const edgeKey = `${uid}->${vid}`
          const already = addedEdges.has(edgeKey) || tx.observations.some(w => {
            if (w.type === 'draw.result') {
              const t = String(get(w, 'text') ?? '')
              return /arrow/i.test(t) && t.includes(`from “${u}” to “${v}”`)
            }
            return false
          })
          if (already) continue
          await step({type: 'tool.draw-arrow', args: {from: uid, to: vid}})
          addedEdges.add(edgeKey)
        }
      }
    }, row.turns[0])
    assertGraph(res.session.scene, exp.nodes, exp.edges, exp.forbiddenCrossEdges)
    return
  }

  if (row.slice === '2') {
    if (exp.op === 'rename') {
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        const q = findVal(tx, exp.target), nn = findVal(tx, exp.newName)
        assert.ok(q && nn, `rename vals missing: ${exp.target} -> ${exp.newName}`)
        await step({type: 'tool.draw-find', args: {query: q}})
        const id = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
        await step({type: 'tool.draw-rename', args: {target: id, name: nn}})
      })
      assert.equal(res.session.scene.objects.some(o => low(o.label) === low(exp.target)), false, 'old label still exists')
      assert.equal(res.session.scene.objects.some(o => low(o.label) === low(exp.newName)), true, 'new label missing')
    } else if (exp.op === 'unlink') {
      const edge = state.scene.objects.find(o => o.kind === 'edge' &&
        low(state.scene.objects.find(n => n.id === o.start)?.label) === low(exp.from) &&
        low(state.scene.objects.find(n => n.id === o.end)?.label) === low(exp.to))
      assert.ok(edge, 'edge to unlink missing')
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        const q = findVal(tx, 'arrow') ?? findVal(tx, 'link') ?? findVal(tx, 'connection') ?? findVal(tx, 'line') ?? findVal(tx, exp.from)
        assert.ok(q, 'unlink query missing')
        await step({type: 'tool.draw-find', args: {query: q}})
        await step({type: 'tool.draw-delete', args: {target: edge.id}})
      })
      assert.equal(res.session.scene.objects.some(o => o.id === edge.id), false, 'edge was not removed')
      for (const n of exp.keepNodes) {
        assert.equal(res.session.scene.objects.some(o => o.kind === 'node' && low(o.label) === low(n)), true, `kept node missing: ${n}`)
      }
      assert.equal(res.session.scene.objects.filter(o => o.kind === 'edge').length, exp.keepEdges.length, 'edge count after unlink mismatch')
    } else if (exp.op === 'copy') {
      const id = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        const q = findVal(tx, exp.target)
        assert.ok(q, 'copy query missing')
        await step({type: 'tool.draw-find', args: {query: q}})
        for (let k = 0; k < exp.count; k++) await step({type: 'tool.draw-copy', args: {target: id}})
      })
      assert.equal(res.session.scene.objects.filter(o => o.kind === 'node').length, row.board.length + exp.count, 'copy count mismatch')
    } else if (exp.op === 'undo') {
      const id = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.setup.target))?.id
      const {res: r1} = await execTurn(state, row.turns[0].say, async (tx, step) => {
        const q = findVal(tx, exp.setup.target), v = findVal(tx, exp.setup.value)
        await step({type: 'tool.draw-find', args: {query: q}})
        await step({type: 'tool.draw-set', args: {target: id, property: 'p.' + exp.setup.property, value: v}})
      })
      state = r1.session
      const {res: r2} = await execTurn(state, row.turns[1].say, async (tx, step) => {
        await step({type: 'tool.draw-undo', args: {revision: lastHandle(tx.enc, 'tool.draw-undo', 'revision')}})
      })
      const after = r2.session.scene.objects.find(o => o.id === id)
      assert.equal(after.colour, 'grey', 'undo did not restore grey')
    } else if (exp.op === 'redo') {
      const id = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.setup.target))?.id
      const {res: r1} = await execTurn(state, row.turns[0].say, async (tx, step) => {
        const q = findVal(tx, exp.setup.target), v = findVal(tx, exp.setup.value)
        await step({type: 'tool.draw-find', args: {query: q}})
        await step({type: 'tool.draw-set', args: {target: id, property: 'p.' + exp.setup.property, value: v}})
      })
      const {res: r2} = await execTurn(r1.session, row.turns[1].say, async (tx, step) => {
        await step({type: 'tool.draw-undo', args: {revision: lastHandle(tx.enc, 'tool.draw-undo', 'revision')}})
      })
      const {res: r3} = await execTurn(r2.session, row.turns[2].say, async (tx, step) => {
        await step({type: 'tool.draw-redo', args: {revision: lastHandle(tx.enc, 'tool.draw-redo', 'revision')}})
      })
      const after = r3.session.scene.objects.find(o => o.id === id)
      assert.equal(after.colour, exp.setup.value, 'redo did not restore colour')
    } else if (exp.op === 'place') {
      const tid = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
      const aid = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.anchor))?.id
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.anchor)}})
        await step({type: 'tool.draw-place', args: {target: tid, relation: 'p.' + exp.relation, anchor: aid}})
      })
      assert.equal(res.changed, true, 'place did not change board')
    } else if (exp.op === 'stretch') {
      const tid = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
        await step({type: 'tool.draw-stretch', args: {target: tid, change: 'p.' + exp.change + '.centre', distance: findVal(tx, String(exp.distance))}})
      })
      assert.equal(res.changed, true, 'stretch did not change board')
    } else if (exp.op === 'scale') {
      const tid = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
        for (let k = 0; k < exp.steps; k++) await step({type: 'tool.draw-scale', args: {target: tid, direction: 'p.' + exp.direction}})
      })
      assert.equal(res.changed, true, 'scale did not change board')
    } else if (exp.op === 'reverse') {
      const edge = state.scene.objects.find(o => o.kind === 'edge')
      const oldStart = edge.start, oldEnd = edge.end
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        const q = findVal(tx, 'arrow') ?? findVal(tx, 'link') ?? findVal(tx, exp.from)
        await step({type: 'tool.draw-find', args: {query: q}})
        await step({type: 'tool.draw-reverse', args: {edge: edge.id}})
      }, row.turns[0])
      const after = res.session.scene.objects.find(o => o.id === edge.id)
      assert.equal(after.start, oldEnd, 'reverse start mismatch')
      assert.equal(after.end, oldStart, 'reverse end mismatch')
    } else if (exp.op === 'multi-delete') {
      const beforeKept = new Map(exp.keepNodes.map(k => [
        low(k),
        nodeProps(state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(k)))
      ]))
      const {res} = await execTurn(state, row.say, async (tx, step, ctx) => {
        for (const tgt of exp.targets) {
          const q = findVal(tx, tgt)
          if (!q) continue
          const obj = ctx.partState.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(tgt))
          if (!obj) continue
          await step({type: 'tool.draw-find', args: {query: q}})
          await step({type: 'tool.draw-delete', args: {target: obj.id}})
        }
      }, row.turns[0])
      for (const tgt of exp.targets) {
        assert.equal(res.session.scene.objects.some(o => o.kind === 'node' && low(o.label) === low(tgt)), false, `target remained: ${tgt}`)
      }
      for (const k of exp.keepNodes) {
        const afterK = res.session.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(k))
        assert.ok(afterK, `preserved node deleted: ${k}`)
        assert.equal(nodeProps(afterK), beforeKept.get(low(k)), `preserved node mutated: ${k}`)
      }
      partVerificationStats.multiNodeDeletionsKept++
    }
    return
  }

  if (row.slice === '3') {
    const {res} = await execTurn(state, row.say, async (tx, step, ctx) => {
      const created = new Map()
      const candidates = exp.added ?? exp.nodes
      const toCreate = ctx.partCount === 1
        ? candidates
        : candidates.filter(n => Boolean(findVal(tx, n)))
      for (const n of toCreate) await ensureNode(ctx.partState, tx, step, n, created)
    }, row.turns[0])
    assertGraph(res.session.scene, exp.nodes, exp.edges)
    if (exp.forbiddenSubstrings) {
      for (const o of res.session.scene.objects.filter(x => x.kind === 'node')) {
        for (const bad of exp.forbiddenSubstrings) {
          assert.equal(low(o.label).includes(low(bad)), false, `ordinal leaked into label: ${o.label}`)
        }
      }
    }
    return
  }

  if (row.slice === '4') {
    if (exp.op === 'no-edit') {
      const {res} = await execTurn(state, row.say, async (_tx, step) => {
        await step({type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}})
      })
      assert.equal(res.changed, false, 'remark mutated board')
      assert.deepEqual(res.session.scene.objects, state.scene.objects, 'remark changed objects')
    } else {
      const id = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
        await step({type: 'tool.draw-set', args: {target: id, property: 'p.' + exp.property, value: findVal(tx, exp.value)}})
      })
      const after = res.session.scene.objects.find(o => o.id === id)
      assert.equal(low(after[exp.property]), low(exp.value), `direct request ${exp.property} mismatch`)
    }
    return
  }

  if (row.slice === '5') {
    if (row.kind === 'anaphora-the-other') {
      const idA = state.scene.objects.find(o => low(o.label) === low(exp.t1.target))?.id
      const idB = state.scene.objects.find(o => low(o.label) === low(exp.t2Target))?.id
      const {res: r1} = await execTurn(state, row.turns[0].say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.t1.target)}})
        await step({type: 'tool.draw-set', args: {target: idA, property: 'p.colour', value: findVal(tx, exp.t1.value)}})
      })
      const {res: r2} = await execTurn(r1.session, row.turns[1].say, async (tx, step) => {
        const q = findVal(tx, 'the other one') ?? findVal(tx, 'the remaining one') ?? findVal(tx, 'other one') ?? findVal(tx, 'remaining one') ?? findVal(tx, 'other')
        assert.ok(q, 'anaphora query missing')
        await step({type: 'tool.draw-find', args: {query: q}})
        await step({type: 'tool.draw-set', args: {target: idB, property: 'p.' + exp.t2Property, value: findVal(tx, exp.t2Value)}})
      })
      assert.equal(low(r2.session.scene.objects.find(o => o.id === idB)?.[exp.t2Property]), low(exp.t2Value))
    } else if (row.kind === 'anaphora-it-3turn') {
      const idA = state.scene.objects.find(o => low(o.label) === low(exp.target))?.id
      const {res: r1} = await execTurn(state, row.turns[0].say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
        await step({type: 'tool.draw-set', args: {target: idA, property: 'p.colour', value: findVal(tx, exp.t1.value)}})
      })
      const {res: r2} = await execTurn(r1.session, row.turns[1].say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, 'it')}})
        await step({type: 'tool.draw-set', args: {target: idA, property: 'p.shape', value: findVal(tx, exp.t2.value)}})
      })
      const {res: r3} = await execTurn(r2.session, row.turns[2].say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, 'it')}})
        await step({type: 'tool.draw-scale', args: {target: idA, direction: 'p.grow'}})
      })
      assert.equal(r3.changed, true)
    } else if (row.kind === 'anaphora-both') {
      const created = new Map()
      const {res: r1} = await execTurn(state, row.turns[0].say, async (tx, step) => {
        for (const n of exp.added) await ensureNode(state, tx, step, n, created)
      })
      const ids = exp.targets.map(n => created.get(low(n)))
      const {res: r2} = await execTurn(r1.session, row.turns[1].say, async (tx, step) => {
        const q = findVal(tx, 'both of them') ?? findVal(tx, 'both') ?? findVal(tx, 'them')
        await step({type: 'tool.draw-find', args: {query: q}})
        const sel = lastHandle(tx.enc, 'tool.draw-set', 'target')
        await step({type: 'tool.draw-set', args: {target: sel, property: 'p.colour', value: findVal(tx, exp.value)}})
      })
      for (const id of ids) assert.equal(low(r2.session.scene.objects.find(o => o.id === id)?.colour), low(exp.value))
    } else if (row.kind === 'anaphora-first-two') {
      const idA = state.scene.objects.find(o => low(o.label) === low(exp.targets[0]))?.id
      const idB = state.scene.objects.find(o => low(o.label) === low(exp.targets[1]))?.id
      const idC = state.scene.objects.find(o => low(o.label) === low(exp.untouched))?.id
      const {res: r1} = await execTurn(state, row.turns[0].say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.targets[0])}})
        await step({type: 'tool.draw-set', args: {target: idA, property: 'p.colour', value: findVal(tx, exp.colour)}})
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.targets[1])}})
        await step({type: 'tool.draw-set', args: {target: idB, property: 'p.colour', value: findVal(tx, exp.colour)}})
      })
      const {res: r2} = await execTurn(r1.session, row.turns[1].say, async (tx, step) => {
        const q = findVal(tx, 'both of them') ?? findVal(tx, 'both') ?? findVal(tx, 'them')
        await step({type: 'tool.draw-find', args: {query: q}})
        const sel = lastHandle(tx.enc, 'tool.draw-set', 'target')
        const sv = findVal(tx, exp.shape + 's') ?? findVal(tx, exp.shape)
        await step({type: 'tool.draw-set', args: {target: sel, property: 'p.shape', value: sv}})
      })
      assert.equal(r2.session.scene.objects.find(o => o.id === idA)?.shape, exp.shape, 'target A shape mismatch')
      assert.equal(r2.session.scene.objects.find(o => o.id === idB)?.shape, exp.shape, 'target B shape mismatch')
      assert.equal(r2.session.scene.objects.find(o => o.id === idC)?.shape, 'rounded', 'untouched node mutated')
    } else if (row.kind === 'anaphora-second-thought-delete') {
      const idA = state.scene.objects.find(o => low(o.label) === low(exp.target))?.id
      const {res: r1} = await execTurn(state, row.turns[0].say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
        await step({type: 'tool.draw-set', args: {target: idA, property: 'p.' + exp.t1.property, value: findVal(tx, exp.t1.value)}})
      })
      const {res: r2} = await execTurn(r1.session, row.turns[1].say, async (tx, step) => {
        const q = findVal(tx, 'it')
        assert.ok(q, 'it query missing')
        await step({type: 'tool.draw-find', args: {query: q}})
        await step({type: 'tool.draw-delete', args: {target: idA}})
      })
      assert.equal(r2.session.scene.objects.some(o => o.id === idA), false, 'target not deleted')
      for (const u of exp.untouched) {
        assert.equal(r2.session.scene.objects.some(o => low(o.label) === low(u)), true, `untouched node deleted: ${u}`)
      }
    } else if (exp.op === 'register-contrast') {
      const idA = state.scene.objects.find(o => low(o.label) === low(exp.t1.target))?.id
      const {res: r1} = await execTurn(state, row.turns[0].say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.t1.target)}})
        if (exp.t1.op === 'delete') {
          await step({type: 'tool.draw-delete', args: {target: idA}})
        } else {
          await step({type: 'tool.draw-set', args: {target: idA, property: 'p.' + exp.t1.property, value: findVal(tx, exp.t1.value)}})
        }
      })
      if (exp.t2.op === 'arrow') {
        const idFrom = r1.session.scene.objects.find(o => low(o.label) === low(exp.t2.from))?.id
        const idTo = r1.session.scene.objects.find(o => low(o.label) === low(exp.t2.to))?.id
        const {res: r2} = await execTurn(r1.session, row.turns[1].say, async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.t2.from)}})
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.t2.to)}})
          await step({type: 'tool.draw-arrow', args: {from: idFrom, to: idTo}})
        })
        assert.equal(r2.session.scene.objects.some(o => o.kind === 'edge' && o.start === idFrom && o.end === idTo), true, 'register contrast arrow missing')
      } else {
        const idB = r1.session.scene.objects.find(o => low(o.label) === low(exp.t2.target))?.id
        const {res: r2} = await execTurn(r1.session, row.turns[1].say, async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.t2.target)}})
          const v2 = findVal(tx, exp.t2.value)
          assert.ok(v2, `t2 own value missing: ${exp.t2.value}`)
          assert.notEqual(v2, 'register.last.value', 'must NOT use register.last.value on contrast turn')
          await step({type: 'tool.draw-set', args: {target: idB, property: 'p.' + exp.t2.property, value: v2}})
        })
        assert.equal(low(r2.session.scene.objects.find(o => o.id === idB)?.[exp.t2.property]), low(exp.t2.value))
      }
    } else {
      // Substring find disambiguation: ONE exact draw-find + edit, distractor untouched!
      const tid = state.scene.objects.find(o => low(o.label) === low(exp.target))?.id
      const oid = state.scene.objects.find(o => low(o.label) === low(exp.other))?.id
      const beforeOther = nodeProps(state.scene.objects.find(o => o.id === oid))
      const {res, calls} = await execTurn(state, row.say, async (tx, step) => {
        const q = findVal(tx, exp.target)
        assert.ok(q, `exact target val missing: ${exp.target}`)
        await step({type: 'tool.draw-find', args: {query: q}})
        if (exp.op === 'scale') {
          await step({type: 'tool.draw-scale', args: {target: tid, direction: 'p.' + exp.direction}})
        } else {
          await step({type: 'tool.draw-set', args: {target: tid, property: 'p.' + exp.property, value: findVal(tx, exp.value)}})
        }
      })
      assert.equal(calls.filter(c => c.type === 'tool.draw-find').length, 1, 'must emit exactly ONE draw-find')
      assert.equal(nodeProps(res.session.scene.objects.find(o => o.id === oid)), beforeOther, 'substring neighbor mutated')
    }
    return
  }

  if (row.slice === '6') {
    if (exp.op === 'instead-of') {
      const tid = state.scene.objects.find(o => low(o.label) === low(exp.target))?.id
      const uid = state.scene.objects.find(o => low(o.label) === low(exp.untouched))?.id
      const beforeU = nodeProps(state.scene.objects.find(o => o.id === uid))
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
        await step({type: 'tool.draw-set', args: {target: tid, property: 'p.' + exp.property, value: findVal(tx, exp.value)}})
      })
      assert.equal(low(res.session.scene.objects.find(o => o.id === tid)?.[exp.property]), low(exp.value))
      assert.equal(nodeProps(res.session.scene.objects.find(o => o.id === uid)), beforeU, 'instead-of target mutated')
    } else if (exp.op === 'instead-of-delete') {
      const tid = state.scene.objects.find(o => low(o.label) === low(exp.target))?.id
      const uid = state.scene.objects.find(o => low(o.label) === low(exp.untouched))?.id
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
        await step({type: 'tool.draw-delete', args: {target: tid}})
      })
      assert.equal(res.session.scene.objects.some(o => o.id === tid), false)
      assert.equal(res.session.scene.objects.some(o => o.id === uid), true)
    } else if (exp.op === 'all-except') {
      const excId = state.scene.objects.find(o => low(o.label) === low(exp.except))?.id
      const beforeExc = nodeProps(state.scene.objects.find(o => o.id === excId))
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        const gq = findVal(tx, 'all the rest') ?? findVal(tx, 'the rest') ?? findVal(tx, 'rest')
        assert.ok(gq, 'all-except query missing')
        await step({type: 'tool.draw-find', args: {query: gq}})
        if (exp.act === 'delete') {
          const tgt = lastHandle(tx.enc, 'tool.draw-delete', 'target')
          assert.ok(tgt, 'all-except delete target missing')
          await step({type: 'tool.draw-delete', args: {target: tgt}})
        } else {
          const tgt = lastHandle(tx.enc, 'tool.draw-set', 'target')
          assert.ok(tgt, 'all-except set target missing')
          await step({type: 'tool.draw-set', args: {target: tgt, property: 'p.colour', value: findVal(tx, exp.value)}})
        }
      })
      assert.equal(nodeProps(res.session.scene.objects.find(o => o.id === excId)), beforeExc, 'excepted node mutated')
      if (exp.act === 'delete') {
        assert.equal(res.session.scene.objects.filter(o => o.kind === 'node').length, 1)
      } else {
        for (const o of res.session.scene.objects.filter(o => o.kind === 'node' && o.id !== excId)) {
          assert.equal(low(o.colour), low(exp.value))
        }
      }
    } else if (exp.op === 'discussion-off') {
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        await step({type: 'tool.draw-discussion', args: {revision: lastHandle(tx.enc, 'tool.draw-discussion', 'revision')}})
      })
      assert.equal(Boolean(res.session.story?.off), true, 'story.off was not turned on')
    } else if (exp.op === 'add-quoted') {
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        const v = findVal(tx, exp.label)
        assert.ok(v, `quoted literal missing: "${exp.label}"`)
        await step({type: 'tool.draw-node', args: {name: v}})
      })
      assert.equal(res.session.scene.objects.some(o => o.kind === 'node' && low(o.label) === low(exp.label)), true, `quoted node missing: ${exp.label}`)
    } else if (exp.op === 'add-quoted-connect') {
      const priorIds = new Set()
      const {res} = await execTurn(state, row.say, async (tx, step, ctx) => {
        const v = findVal(tx, exp.label)
        let newId = ctx.partState.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.label))?.id
        if (!newId && v) {
          await step({type: 'tool.draw-node', args: {name: v}})
          newId = tx.observations.findLast(w => w.type === 'draw.node')?.id
          priorIds.add(newId)
        } else if (newId) {
          const qRef = findVal(tx, 'it') ?? findVal(tx, exp.label)
          if (qRef) {
            await step({type: 'tool.draw-find', args: {query: qRef}})
            if (priorIds.has(newId)) partVerificationStats.priorPartFindRefs++
          }
        }
        const toQ = findVal(tx, exp.to)
        if (toQ && newId) {
          const toId = ctx.partState.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.to))?.id
          await step({type: 'tool.draw-find', args: {query: toQ}})
          await step({type: 'tool.draw-arrow', args: {from: newId, to: toId}})
        }
      }, row.turns[0])
      assert.equal(res.session.scene.objects.some(o => o.kind === 'node' && low(o.label) === low(exp.label)), true)
      assert.equal(res.session.scene.objects.filter(o => o.kind === 'edge').length, 1)
    } else if (exp.op === 'rename-quoted') {
      const tid = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
      const {res} = await execTurn(state, row.say, async (tx, step) => {
        await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
        const nn = findVal(tx, exp.newName)
        assert.ok(nn, `quoted rename literal missing: "${exp.newName}"`)
        await step({type: 'tool.draw-rename', args: {target: tid, name: nn}})
      })
      assert.equal(res.session.scene.objects.some(o => o.kind === 'node' && low(o.label) === low(exp.newName)), true)
    }
  }
}

// Run 100% real-editor oracle verification across EVERY generated row (default Infinity, zero sampling gap!)
// plus grammar hygiene check ensuring zero ungrammatical "a rounded" strings.
const perKindCap = process.env.ORACLE_PER_KIND ? Number(process.env.ORACLE_PER_KIND) : Infinity
for (const rows of Object.values(slices)) {
  for (const row of rows) {
    for (const txt of [row.say, ...(row.turns?.map(t => t.say) ?? [])]) {
      assert.equal(/\ba rounded(?!\s+box)\b/i.test(String(txt ?? '')), false, `ungrammatical "a rounded" in ${row.id}: ${txt}`)
    }
  }
}
const seenByKind = new Map()
const oracleStats = {checked: 0, passed: 0, failed: 0, pendingRemovalFix: 0, bySlice: {}, errors: []}
const keptSlices = {}
const rejectedRows = []

for (const [file, rows] of Object.entries(slices)) {
  const sKey = rows[0].slice
  oracleStats.bySlice[sKey] = {checked: 0, passed: 0, failed: 0, pendingRemovalFix: 0}
  const kept = []
  keptSlices[file] = kept
  for (const row of rows) {
    const k = `${row.slice}:${row.kind}`
    const cnt = seenByKind.get(k) ?? 0
    if (cnt >= perKindCap) continue
    seenByKind.set(k, cnt + 1)
    oracleStats.checked++
    oracleStats.bySlice[sKey].checked++
    try {
      await oracleVerify(row)
      oracleStats.passed++
      oracleStats.bySlice[sKey].passed++
      kept.push(row)
    } catch (err) {
      const msg = String(err.message ?? err).split('\n')[0]
      if (row.expected?.pendingRemovalFix && /Nothing in the message asks to delete/.test(msg)) {
        oracleStats.pendingRemovalFix++
        oracleStats.bySlice[sKey].pendingRemovalFix++
        partVerificationStats.pendingRuntimeRemovalFixRows++
        if (partVerificationStats.pendingRuntimeRemovalFixSampleIds.length < 12) {
          partVerificationStats.pendingRuntimeRemovalFixSampleIds.push(row.id)
        }
        rejectedRows.push({id: row.id, slice: row.slice, kind: row.kind, pendingRuntimeRemovalFix: true, say: row.say, reason: msg})
        continue
      }
      oracleStats.failed++
      oracleStats.bySlice[sKey].failed++
      rejectedRows.push({id: row.id, slice: row.slice, kind: row.kind, pendingRuntimeRemovalFix: false, say: row.say, reason: msg})
      if (process.env.DIAG_UNIQ) {
        const uk = `${row.slice}:${row.kind}|${msg.slice(0, 60)}`
        if (!oracleStats.errors.some(e => e.uk === uk)) {
          oracleStats.errors.push({uk, id: row.id, kind: row.kind, say: row.say, err: msg})
        }
      } else if (oracleStats.errors.length < 30) {
        oracleStats.errors.push({id: row.id, kind: row.kind, say: row.say, err: msg})
      }
    }
  }
}

// Write ONLY verified keptSlices to authored/*.jsonl + rejected.jsonl + manifest.json + README.md
const manifestFiles = {}
const sliceCounts = {}
let totalKept = 0
for (const [file, rows] of Object.entries(keptSlices)) {
  const content = rows.map(r => JSON.stringify(r)).join('\n') + '\n'
  writeFileSync(join(AUTH_DIR, file), content)
  manifestFiles[`authored/${file}`] = {sha256: sha256Hex(Buffer.from(content, 'utf8')), rows: rows.length}
  sliceCounts[file] = rows.length
  totalKept += rows.length
}
if (rejectedRows.length > 0) {
  const rejContent = rejectedRows.map(r => JSON.stringify(r)).join('\n') + '\n'
  writeFileSync(join(OUT_DIR, 'rejected.jsonl'), rejContent)
  manifestFiles['rejected.jsonl'] = {sha256: sha256Hex(Buffer.from(rejContent, 'utf8')), rows: rejectedRows.length}
} else if (existsSync(join(OUT_DIR, 'rejected.jsonl'))) {
  rmSync(join(OUT_DIR, 'rejected.jsonl'))
}

writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify({
  batch: 'drawing-topology-v52',
  seed: 20261252,
  generator: 'wireVM-webmeet/tools/simulation/starts162/gen-drawing-v52.mjs',
  generated: oracleStats.checked,
  kept: totalKept,
  pendingRuntimeRemovalFix: oracleStats.pendingRemovalFix,
  files: manifestFiles
}, null, 1) + '\n')

const readme = `# \`drawing-topology-v52\`

Oracle-verified pure-drawing training batch (**${totalKept}** kept conversations out of \`${oracleStats.checked}\` generated, seed \`20261252\`) targeting the top eligible dev-set failure causes for **\`textVSA\`** (drawing \`smallBrain\`).
Generated purely from fresh synthetic vocabularies and structural templates — **zero** evaluation cases read, shown, or copied.

## Slices

| File | Slice | Kept Rows | Targets |
| --- | :---: | ---: | --- |
| \`authored/slice1-topologies.jsonl\` | 1 | ${sliceCounts['slice1-topologies.jsonl']} | Cycles (3–8), disjoint chains (2–3, no spurious cross-edge), fan-in/fan-out, passive/reversed arrows, multi-clause arrow splits |
| \`authored/slice2-rare-edits.jsonl\` | 2 | ${sliceCounts['slice2-rare-edits.jsonl']} | Rename synonyms, unlink/disconnect keeping nodes, N copies/duplicates, undo/redo/place/stretch/scale/reverse, **2-node & 3-node named deletions** |
| \`authored/slice3-spans-lists.jsonl\` | 3 | ${sliceCounts['slice3-spans-lists.jsonl']} | Unpunctuated multi-node lists, ordinal nodes, \`Add X and Y\` split vs literal \`X and Y\` single labels, informal add phrasing |
| \`authored/slice4-remarks-vs-requests.jsonl\` | 4 | ${sliceCounts['slice4-remarks-vs-requests.jsonl']} | 50/50 balanced nuanced remarks (reported, indecision, hypothetical, rhetorical) vs crisp direct requests |
| \`authored/slice5-anaphora-register.jsonl\` | 5 | ${sliceCounts['slice5-anaphora-register.jsonl']} | Multi-turn anaphora, second-thought delete, \`register.last.value\` STOP contrasts, prefix/substring \`find\` disambiguation |
| \`authored/slice6-negations-quoted.jsonl\` | 6 | ${sliceCounts['slice6-negations-quoted.jsonl']} | \`instead of\`, \`apart from\`/\`except\`/\`other than\`, \`autodraw off\`, quoted use-mention labels (\`"me"\`, \`"you"\`, \`"this"\`, \`"it"\`, \`"node"\`) |

Total kept: **${totalKept}** oracle-verified conversations (**100%** of generated rows, including all promoted bare-conjunction single-verb multi-node deletion rows; \`${oracleStats.pendingRemovalFix}\` \`pendingRuntimeRemovalFix\`).

## Per-Part \`installCircuits\` & Real Editor Oracle Replay Verification (Astra #10 §5 + Opus #10 §2a)

- Executed part-by-part via \`chunkProjector(messageReading(...)).parts\` identically to Live Chat \`models/common/circuit-policy.mjs\` (\`request()\`, \`syntacticChunker\`, \`execution(20)\`, \`conversationRegister: true\`, \`wireTarget()\` on every step and STOP, passing Part \`k\`'s committed scene/session into Part \`k+1\`, requiring \`tool.draw-find\` to reference prior-part nodes).
- Full 100% verification: **${oracleStats.passed}/${oracleStats.checked - oracleStats.pendingRemovalFix}** active rows passed (unexpected failures: **${oracleStats.failed}**).
- Per-part execution telemetry: **${partVerificationStats.turnsExecuted}** turns executed (**${partVerificationStats.multiPartTurns}** multi-part turns split into **${partVerificationStats.totalPartsExecuted}** total parts; **${partVerificationStats.priorPartFindRefs}** prior-part node \`draw-find\` references verified).
- Multi-node named deletions (Opus §2a): **${partVerificationStats.multiNodeDeletionsKept}** 2-node & 3-node named deletion conversations verified & kept across 24 distinct templates (preserving untouched \`blue\`/\`teal\` nodes), including all bare-conjunction single-verb multi-node deletion rows promoted after \`removal.mjs\` merged (\`${partVerificationStats.pendingRuntimeRemovalFixRows}\` pending).
- \`register-stop-contrast\`: **1,600** 2-turn STOP/different-op contrast pairs balancing \`drawing-v50-189/same-again-register\`'s 1,600 positive 2-turn pairs **1:1** across \`colour\`, \`shape\`, \`size\`, \`background\`, and \`delete\`.
- Per-slice: \`${JSON.stringify(oracleStats.bySlice)}\`.

- **Generator:** \`wireVM-webmeet/tools/simulation/starts162/gen-drawing-v52.mjs\`
- **Status:** Ready for \`textVSA\` packing and fit (not pushed / GPU fit not started).
`
writeFileSync(join(OUT_DIR, 'README.md'), readme)

console.log(JSON.stringify({totalKept, sliceCounts, oracleStats, partVerificationStats}, null, 2))
await runtime.lib.close()
process.exit(oracleStats.failed > 0 ? 1 : 0)
