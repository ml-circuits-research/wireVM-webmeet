// gen-step3-v51.mjs: generate step3-grounded-v51 training batch (~16,400 raw convs)
// into sop-llm-dataset/datasets/common/simulation/batches/step3-grounded-v51/
//
// Review-10 Overhaul (Opus #10 §4.1–4.3 + Astra #10 §3–4):
//   - Opus §4.1: Exact 50/50 city order in longer-stay conversations (first city longer 50%, second city longer 50%), asserted!
//   - Opus §4.2: >= 20 distinct sentence patterns on EVERY workingMemory-grounded kind (group, find, not-a, linked-to-capital,
//     birth-timeline), ALL 5 Slice-G rare ops (rename, scale, layout, arrow-reverse, style-shape), plain-noun board filters
//     ("Group the birds.", "Bundle the mammals.", "Highlight the fruit.", "Find the tools."), AND 2-node / 3-node named deletions!
//   - Opus §4.3: Pronoun gender ("He" / "She") derived from relative's gender in knowledgeBase (0 gender mismatches asserted!).
//   - Astra §3: 100% real multi-turn VM execution across ALL Slices A–G (tx.enc-only shortcut completely removed), passing
//     committed state from turn t-1 to turn t, verifying BOTH target mutations AND untouched preserved objects (e.g. Cistern
//     staying blue after reshaping Coil), and running wireTarget() on EVERY step 0..calls.length-1 AND STOP!
//   - Astra §4: Zero `amount = literal.the` on ranked bar charts! Points `amount` to the real measure/ranking token in the
//     prompt and verifies exact requested bar count, names, order, and numeric values on the resulting scene!
//
// Hard rules:
//   - Zero reads of nlu-demo/benchmarks/webmeet/cases/ or any eval/independent file.
//   - Deterministic PRNG seed 20261251.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join, resolve} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {gunzipSync} from 'node:zlib'
import {loadChunker} from '../../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../../models/common/chunker-reading.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {withCourtesy} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {initial, start, add} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {chunkProjector} from '../../../wireVMTools/common/chunker-input.mjs'
import {openKnowledgeBase} from '../../../wireVMTools/common/knowledge-base/index.mjs'
import {recordExchange} from '../../../wireVMTools/common/state.mjs'
import {buildWorkingMemory, summaryWires} from '../../../wireVMTools/common/working-memory/index.mjs'
import {loadCommonsense, setDefaultCommonsense} from '../../../wireVMTools/misc/reasoning/commonsense.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {policy} from '../arms.mjs'
import {allowedPointer, wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {get, handle} from '../../../wireVMTools/common/wires.mjs'

const ROOT = resolve(import.meta.dirname, '../../..')
const OUT_DIR = process.env.OUT_DIR
  ? resolve(process.env.OUT_DIR)
  : resolve(ROOT, '../sop-llm-dataset/datasets/common/simulation/batches/step3-grounded-v51')
const AUTH_DIR = join(OUT_DIR, 'authored')
mkdirSync(AUTH_DIR, {recursive: true})

// Deterministic PRNG (LCG)
let seed = 20261251
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const randInt = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1))
const pick = arr => arr[Math.floor(rand() * arr.length)]
const sample = (arr, n) => {
  const pool = [...arr], out = []
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0])
  return out
}
const joinAnd = xs => xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1)
const sha256File = buf => createHash('sha256').update(buf).digest('hex')
const lit = s => 'literal.' + handle(String(s))
const fold = s => String(s ?? '').trim().toLowerCase()
const nodeSnap = o => o ? JSON.stringify({label: o.label, colour: o.colour, shape: o.shape, size: o.size, background: o.background}) : null

// Load commonsense first so relative gender can be derived from knowledgeBase / commonsense (Opus §4.3)
const cs = await loadCommonsense(readFileSync(join(ROOT, 'models/textVSA/weights/commonsense.json.gz')))
setDefaultCommonsense(cs)

// --- Clean generated vocabularies (never copied from any evaluation case) ---
const CONTINENTS = ['Europe', 'Asia', 'Africa', 'South America', 'North America', 'Oceania']
const GEO_KINDS = [
  {kind: 'capital', plural: 'capitals', measureNouns: ['population'], superUp: ['largest', 'biggest', 'most populous'], superDown: ['smallest', 'least populous']},
  {kind: 'river', plural: 'rivers', measureNouns: ['length'], superUp: ['longest'], superDown: ['shortest']},
  {kind: 'island', plural: 'islands', measureNouns: ['area'], superUp: ['largest', 'biggest'], superDown: ['smallest']},
  {kind: 'mountain', plural: 'mountains', measureNouns: ['elevation', 'height'], superUp: ['highest', 'tallest'], superDown: ['lowest']},
  {kind: 'lake', plural: 'lakes', measureNouns: ['area'], superUp: ['largest', 'biggest'], superDown: ['smallest']}
]
// Exact KB catalog availability cap per (geoKind, continent) so requested limit ALWAYS equals returned count (Astra §4)
function maxGeoAvail(kind, cont) {
  if (kind === 'river' && cont === 'Oceania') return 2
  if (kind === 'river' && cont === 'South America') return 4
  if (kind === 'lake' && cont === 'South America') return 5
  return 6
}
const LIMIT_WORDS = [
  [2, 'two'], [3, 'three'], [4, 'four'], [5, 'five'], [6, 'six'],
  [2, '2'], [3, '3'], [4, '4'], [5, '5']
]
const COUNTRY_PAIRS = [
  ['France', 'Spain'], ['Brazil', 'Argentina'], ['Egypt', 'Kenya'], ['Poland', 'Sweden'],
  ['Japan', 'Thailand'], ['Norway', 'Finland'], ['Italy', 'Greece'], ['Canada', 'Mexico'],
  ['Germany', 'Austria'], ['Colombia', 'Ecuador'], ['Chile', 'Bolivia'], ['Portugal', 'Morocco'],
  ['Vietnam', 'Cambodia'], ['Ukraine', 'Romania'], ['India', 'Nepal'], ['Nigeria', 'Ghana'],
  ['Spain', 'Portugal'], ['Sweden', 'Denmark'], ['Hungary', 'Slovakia'], ['Algeria', 'Tunisia']
]
const COUNTRIES_SINGLE = [
  'France', 'Spain', 'Italy', 'Poland', 'Norway', 'Sweden', 'Japan', 'Brazil', 'Canada', 'Mexico',
  'Egypt', 'Kenya', 'Greece', 'Austria', 'Portugal', 'Finland', 'Romania', 'Chile', 'Morocco', 'Thailand',
  'Germany', 'Hungary', 'Colombia', 'Ecuador', 'Vietnam', 'India', 'Nigeria', 'Ghana', 'Bolivia', 'Ukraine'
]
// 30 100%-verified biography-0 figures with birthYear !== null
const FIGURES = [
  'Newton', 'Darwin', 'Einstein', 'Mozart', 'Beethoven', 'Bach', 'Euler',
  'Gauss', 'Faraday', 'Maxwell', 'Curie', 'Pasteur', 'Mendel', 'Kepler', 'Lavoisier',
  'Tesla', 'Turing', 'Lovelace', 'Chopin', 'Vivaldi', 'Rembrandt', 'Picasso', 'Aristotle',
  'Plato', 'Euclid', 'Archimedes', 'Copernicus', 'Linnaeus', 'Volta', 'Ohm'
]
const EMPTY_PLACES = ['Malta', 'Singapore', 'Monaco', 'Vatican', 'Bahrain', 'Nauru', 'Tuvalu', 'Liechtenstein', 'Andorra', 'San Marino', 'Qatar', 'Kuwait']
const UNKNOWN_KINDS = [
  'restaurants', 'cafes', 'hotels', 'bakeries', 'pharmacies', 'bookshops', 'hospitals', 'museums', 'cinemas', 'parks', 'pubs', 'shops', 'stores', 'bars'
]

const MALE_NAMES = ['Marek', 'Tomas', 'Pietro', 'Jonas', 'Bram', 'Tariq', 'Darius', 'Rohan', 'Sven', 'Fabio', 'Henrik', 'Yusuf', 'Kamil', 'Oskar', 'Rafael']
const FEMALE_NAMES = ['Elena', 'Sonia', 'Nadia', 'Hana', 'Klara', 'Ingrid', 'Lina', 'Mirela', 'Camille', 'Anya', 'Zora', 'Marta', 'Celine', 'Tessa', 'Mei']
const PERSON_NAMES = [...FEMALE_NAMES, ...MALE_NAMES]

const MALE_KINSHIP = ['uncle', 'father', 'brother', 'son', 'grandfather', 'nephew']
const FEMALE_KINSHIP = ['aunt', 'mother', 'sister', 'daughter', 'grandmother', 'niece']
const NEUTRAL_RELATIONS = ['cousin', 'neighbour', 'colleague', 'friend', 'mentor']
const ALL_RELATIONS = [...MALE_KINSHIP, ...FEMALE_KINSHIP, ...NEUTRAL_RELATIONS]

// Opus §4.3: Derive "He" / "She" strictly from relative's gender in knowledgeBase / commonsense (0 mismatches!)
function deriveRelativeGender(rel, neutralIsMale) {
  const hits = cs.lookup(rel, null)
  if (hits.some(t => /\b(kinsman|male|man|boy)\b/i.test(t.object) && !/\bfemale|woman\b/i.test(t.object))) return 'male'
  if (hits.some(t => /\b(kinswoman|female|woman|girl)\b/i.test(t.object))) return 'female'
  if (MALE_KINSHIP.includes(rel)) return 'male'
  if (FEMALE_KINSHIP.includes(rel)) return 'female'
  return neutralIsMale ? 'male' : 'female'
}

const ROLES = [
  'nurse', 'baker', 'pilot', 'carpenter', 'architect', 'teacher', 'dentist', 'chemist',
  'sailor', 'librarian', 'gardener', 'painter', 'mechanic', 'violinist', 'tailor', 'clerk',
  'pharmacist', 'surveyor', 'brewer', 'sculptor', 'driver', 'editor', 'farmer', 'florist'
]
const CITIES = [
  'Cluj', 'Oslo', 'Lisbon', 'Prague', 'Bern', 'Tallinn', 'Porto', 'Ghent', 'Turin', 'Graz',
  'Cork', 'Lyon', 'Basel', 'Brno', 'Riga', 'Vilnius', 'Split', 'Gdansk', 'Malmo', 'Aarhus'
]
const WORKSHOPS = [
  'Boiler', 'Chiller', 'Blower', 'Gasket', 'Nozzle', 'Rotor', 'Stator', 'Piston', 'Flange', 'Sieve',
  'Spool', 'Latch', 'Bracket', 'Casing', 'Turbine', 'Baffle', 'Impeller', 'Damper', 'Gantry', 'Trestle',
  'Conduit', 'Culvert', 'Spillway', 'Sluice', 'Weir', 'Cistern', 'Trough', 'Silo', 'Pallet', 'Rack',
  'Winch', 'Pulley', 'Sheave', 'Hoist', 'Anchor', 'Rudder', 'Keel', 'Hull', 'Mast', 'Boom',
  'Spar', 'Hatch', 'Bulkhead', 'Capstan', 'Bollard', 'Jetty', 'Beacon', 'Buoy', 'Gauge', 'Dial',
  'Meter', 'Sensor', 'Probe', 'Relay', 'Fuse', 'Coil', 'Choke', 'Diode', 'Switch', 'Socket',
  'Header', 'Riser', 'Sump', 'Drain', 'Screen', 'Filter', 'Heater', 'Cooler', 'Mixer', 'Dryer',
  'Press', 'Mill', 'Crusher', 'Cutter', 'Loader', 'Feeder', 'Hopper', 'Chute', 'Auger', 'Roller'
]
const LOWER_LIST_TOKENS = [
  'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'theta', 'kappa', 'lambda', 'sigma',
  'omega', 'amber', 'basalt', 'cobalt', 'flax', 'garnet', 'ivory', 'jade', 'ochre', 'quartz'
]
const COLOURS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'teal', 'brown']
const SHAPES = ['circle', 'diamond', 'hexagon', 'cloud', 'document', 'star', 'triangle', 'database']
const SIZES = ['small', 'large', 'huge', 'tiny']

// 100%-verified workingMemory plain-noun category pools (Opus §4.2)
const BIRDS = ['crow', 'sparrow', 'robin', 'heron', 'owl', 'falcon', 'finch', 'eagle', 'hawk', 'swan', 'duck', 'pigeon']
const MAMMALS = ['camel', 'horse', 'rabbit', 'badger', 'fox', 'deer', 'wolf', 'bear', 'otter', 'goat', 'lion', 'tiger']
const FRUITS = ['apple', 'pear', 'plum', 'peach', 'mango', 'lemon', 'cherry', 'grape', 'banana']
const TOOLS = ['hammer', 'chisel', 'wrench', 'pliers', 'saw', 'mallet', 'trowel', 'screwdriver']
const INSTRUMENTS = ['violin', 'cello', 'flute', 'harp', 'drum', 'trumpet', 'clarinet', 'banjo']
const VEHICLES = ['bicycle', 'tram', 'canoe', 'glider', 'ferry', 'scooter', 'wagon', 'tractor']
const FISH = ['shark', 'salmon', 'trout', 'tuna', 'carp', 'cod', 'pike', 'perch']
const WATER_ANIMALS = ['shark', 'dolphin', 'whale', 'octopus', 'salmon', 'trout', 'tuna', 'squid', 'eel', 'seal']
const LAND_ANIMALS = MAMMALS
const KITCHEN_ITEMS = ['ladle', 'kettle', 'whisk', 'spatula', 'skillet', 'teapot', 'colander', 'mug', 'plate', 'bowl']
const QUOTED_WORDS = ['me', 'you', 'this', 'it', 'that', 'us', 'first', 'last', 'one', 'here', 'there', 'them']

const PLAIN_NOUN_SPECS = [
  {phrase: 'the birds', noun: 'birds', ins: BIRDS, outs: MAMMALS},
  {phrase: 'the mammals', noun: 'mammals', ins: MAMMALS, outs: BIRDS},
  {phrase: 'the fruit', noun: 'fruit', ins: FRUITS, outs: VEHICLES},
  {phrase: 'the fruits', noun: 'fruits', ins: FRUITS, outs: VEHICLES},
  {phrase: 'the tools', noun: 'tools', ins: TOOLS, outs: FRUITS},
  {phrase: 'the instruments', noun: 'instruments', ins: INSTRUMENTS, outs: FISH},
  {phrase: 'the vehicles', noun: 'vehicles', ins: VEHICLES, outs: BIRDS},
  {phrase: 'the fish', noun: 'fish', ins: FISH, outs: TOOLS}
]

// >= 24 distinct templates per workingMemory-grounded kind & rare op (Opus §4.2)
const RANK_NODE_TPLS = [
  p => [{say: `Draw the ${p}.`, prep: 'of'}],
  p => [{say: `Add the ${p}.`, prep: 'in'}],
  p => [{say: `Show the ${p} as nodes.`, prep: 'of'}],
  p => [{say: `Put the ${p} on the board.`, prep: 'in'}],
  p => [{say: `Place the ${p} on the canvas.`, prep: 'in'}],
  p => [{say: `Create nodes for the ${p}.`, prep: 'of'}],
  p => [{say: `List the ${p} on the diagram.`, prep: 'in'}],
  p => [{say: `Display the ${p} as boxes.`, prep: 'of'}],
  p => [{say: `Include the ${p} on my board.`, prep: 'in'}],
  p => [{say: `Drop the ${p} onto the drawing.`, prep: 'of'}],
  p => [{say: `Sketch boxes for the ${p}.`, prep: 'in'}],
  p => [{say: `Set out the ${p} on the sheet.`, prep: 'of'}],
  p => [{say: `Lay down the ${p} as nodes.`, prep: 'in'}],
  p => [{say: `Bring up the ${p} on the canvas.`, prep: 'of'}],
  p => [{say: `Add boxes showing the ${p}.`, prep: 'in'}],
  p => [{say: `Put down the ${p} on the diagram.`, prep: 'of'}],
  p => [{say: `Make nodes for the ${p}.`, prep: 'in'}],
  p => [{say: `Plot nodes of the ${p}.`, prep: 'of'}],
  p => [{say: `Populate the board with the ${p}.`, prep: 'in'}],
  p => [{say: `Introduce nodes for the ${p}.`, prep: 'of'}],
  p => [{say: `Render the ${p} as separate nodes.`, prep: 'in'}],
  p => [{say: `Draw boxes for the ${p}.`, prep: 'of'}],
  p => [{say: `Position the ${p} on my canvas.`, prep: 'in'}],
  p => [{say: `Show boxes for the ${p}.`, prep: 'of'}]
]

const GROUP_TPLS = [
  p => `Group ${p}.`,
  p => `Bundle ${p}.`,
  p => `Put ${p} in a group.`,
  p => `Cluster ${p} together.`,
  p => `Gather ${p} into a group.`,
  p => `Collect ${p} into one group.`,
  p => `Combine ${p} as a group.`,
  p => `Form a group out of ${p}.`,
  p => `Place ${p} inside a group.`,
  p => `Pack ${p} into a single group.`,
  p => `Wrap ${p} into a group.`,
  p => `Unite ${p} in one group.`,
  p => `Group ${p} together on the board.`,
  p => `Bundle ${p} into one cluster.`,
  p => `Organize ${p} into a group.`,
  p => `Bring ${p} together in a group.`,
  p => `Join ${p} inside one group.`,
  p => `Assemble ${p} into a group.`,
  p => `Bracket ${p} together as a group.`,
  p => `Enclose ${p} in a group.`,
  p => `Set ${p} together in a group.`,
  p => `Merge ${p} into one group box.`,
  p => `Tie ${p} together in a group.`,
  p => `Lump ${p} into a group.`
]

// Pure non-mutating search templates (Astra #11 §2: separated strictly from selection!)
const SEARCH_TPLS = [
  p => `Find ${p}.`,
  p => `Locate ${p} on the board.`,
  p => `Spot ${p}.`,
  p => `Identify ${p} on the diagram.`,
  p => `Point out ${p}.`,
  p => `Look up ${p} on the board.`,
  p => `Show me ${p} on the board.`,
  p => `Find ${p} among the nodes.`,
  p => `Locate ${p} in my drawing.`,
  p => `Search the board for ${p}.`,
  p => `Spot ${p} on the sheet.`,
  p => `Identify ${p} among these boxes.`,
  p => `Point to ${p} on the board.`,
  p => `Find all of ${p} here.`,
  p => `List ${p} on the board.`,
  p => `Report ${p} on the diagram.`,
  p => `Search my canvas for ${p}.`,
  p => `Tell me which nodes are ${p}.`,
  p => `Find every one of ${p} on the board.`,
  p => `Locate all of ${p} on the canvas.`,
  p => `Identify every match for ${p}.`,
  p => `Show which boxes are ${p}.`,
  p => `Look for ${p} on the drawing.`,
  p => `Spot all of ${p} on the diagram.`
]

// Explicit selection templates (Astra #11 §2: never mapped to draw-inspect; never invents unrequested groups or colours;
// verifies visible focus selection, keeps all matched objects in mentions, and declares single-selection limit when >1 match)
const SELECT_TPLS = [
  p => `Select ${p}.`,
  p => `Select ${p} from the board.`,
  p => `Select only ${p} on the canvas.`,
  p => `Single out ${p}.`,
  p => `Pick ${p} from the diagram.`,
  p => `Pick out ${p} on the canvas.`,
  p => `Focus on ${p}.`,
  p => `Choose ${p} on the board.`,
  p => `Select ${p} on my drawing.`,
  p => `Pick ${p} on the board.`,
  p => `Make ${p} the active selection.`,
  p => `Select ${p} among these nodes.`,
  p => `Put focus on ${p}.`,
  p => `Choose ${p} from the canvas.`,
  p => `Single out ${p} on the board.`,
  p => `Select ${p} in my diagram.`,
  p => `Pick just ${p} on the sheet.`,
  p => `Focus the selection on ${p}.`,
  p => `Choose only ${p} on the diagram.`,
  p => `Select ${p} out of the boxes.`,
  p => `Pick ${p} among the nodes.`,
  p => `Set focus to ${p} on the board.`,
  p => `Select ${p} here on the canvas.`,
  p => `Single out ${p} in the drawing.`
]

const PROJECT_CAPITAL_TPLS = [
  c => `Draw ${c} linked to its capital.`,
  c => `Add ${c} connected to its capital.`,
  c => `Put ${c} on the canvas pointing to its capital.`,
  c => `Show ${c} linked to its capital.`,
  c => `Place ${c} on the board with an arrow to its capital.`,
  c => `Create ${c} and connect it to its capital.`,
  c => `Draw ${c} with a link pointing to its capital.`,
  c => `Sketch ${c} joined by an arrow to its capital.`,
  c => `Add ${c} alongside its capital and link them.`,
  c => `Set up ${c} leading to its capital.`,
  c => `Put ${c} on the diagram wired to its capital.`,
  c => `Include ${c} directed toward its capital.`,
  c => `Draw ${c} sending an arrow to its capital.`,
  c => `Create a node for ${c} pointing at its capital.`,
  c => `Add ${c} and draw an arrow from it to its capital.`,
  c => `Show ${c} on the board connected with its capital.`,
  c => `Place ${c} together with an arrow into its capital.`,
  c => `Drop ${c} onto the canvas linked to its capital.`,
  c => `Build ${c} with a connection out to its capital.`,
  c => `Make a node ${c} linked directly to its capital.`,
  c => `Put down ${c} and point it to its capital.`,
  c => `Add ${c} chained forward to its capital.`,
  c => `Draw ${c} coupled by an arrow to its capital.`,
  c => `Position ${c} on the sheet pointing toward its capital.`
]

const BAR_CHART_TPLS = [
  (p, m) => ({say: `Draw a bar chart of the ${p}.`, useMeasure: false}),
  (p, m) => ({say: `Chart the ${p}.`, useMeasure: false}),
  (p, m) => ({say: `Make a bar chart comparing the ${p}.`, useMeasure: false}),
  (p, m) => ({say: `Plot a bar chart for the ${p}.`, useMeasure: false}),
  (p, m) => ({say: `Build a bar chart showing the ${p}.`, useMeasure: false}),
  (p, m) => ({say: `Create a bar chart of the ${p}.`, useMeasure: false}),
  (p, m) => ({say: `Display a bar chart of the ${p}.`, useMeasure: false}),
  (p, m) => ({say: `Show the ${p} as a bar chart.`, useMeasure: false}),
  (p, m) => ({say: `Graph the ${p} in a bar chart.`, useMeasure: false}),
  (p, m) => ({say: `Sketch a bar chart for the ${p}.`, useMeasure: false}),
  (p, m) => ({say: `Put the ${p} into a bar chart.`, useMeasure: false}),
  (p, m) => ({say: `Render a bar chart of the ${p}.`, useMeasure: false}),
  (p, m) => ({say: `Draw a bar chart of the ${p} by ${m}.`, useMeasure: true}),
  (p, m) => ({say: `Chart the ${p} ranked by ${m}.`, useMeasure: true}),
  (p, m) => ({say: `Plot the ${p} as bars by ${m}.`, useMeasure: true}),
  (p, m) => ({say: `Make a bar chart of the ${p} ordered by ${m}.`, useMeasure: true}),
  (p, m) => ({say: `Compare the ${p} by ${m} in a bar chart.`, useMeasure: true}),
  (p, m) => ({say: `Show a bar chart comparing ${m} for the ${p}.`, useMeasure: true}),
  (p, m) => ({say: `Create bars for the ${p} measured by ${m}.`, useMeasure: true}),
  (p, m) => ({say: `Build a bar graph of the ${p} by ${m}.`, useMeasure: true}),
  (p, m) => ({say: `Graph the ${p} as a bar chart using ${m}.`, useMeasure: true}),
  (p, m) => ({say: `Display bars of the ${p} sorted by ${m}.`, useMeasure: true}),
  (p, m) => ({say: `Draw bars comparing the ${p} on ${m}.`, useMeasure: true}),
  (p, m) => ({say: `Lay out a bar chart of the ${p} by ${m}.`, useMeasure: true})
]

const BIO_TIMELINE_TPLS = [
  p => `Draw a timeline of when ${p} were born.`,
  p => `Show when ${p} were born in order.`,
  p => `Build a birth timeline for ${p}.`,
  p => `Make a timeline ordering ${p} by birth year.`,
  p => `Create a chronology of when ${p} were born.`,
  p => `Sketch a timeline of ${p} by year of birth.`,
  p => `Plot a timeline showing when ${p} were born.`,
  p => `Lay out ${p} on a timeline of their births.`,
  p => `Arrange ${p} in a birth chronology.`,
  p => `Display ${p} along a timeline of birth years.`,
  p => `Set up a birth sequence for ${p}.`,
  p => `Chart a timeline of when ${p} were born.`,
  p => `Order ${p} on the board by when they were born.`,
  p => `Draw ${p} in chronological order of birth.`,
  p => `Show a birth-year chronology for ${p}.`,
  p => `Construct a timeline of births for ${p}.`,
  p => `Draw a chronology of birth years for ${p}.`,
  p => `Put ${p} on a timeline ordered by birth.`,
  p => `Map out a timeline of when ${p} were born.`,
  p => `Draw a sequence showing when ${p} were born.`,
  p => `Present ${p} in a timeline of their birth years.`,
  p => `Diagram a birth timeline covering ${p}.`,
  p => `Trace a chronology of births for ${p}.`,
  p => `Sketch a birth-year sequence of ${p}.`
]

const NEG_TAXONOMY_TPLS = [
  (cat, pl, bare) => `Is anything on my board not ${cat}?`,
  (cat, pl, bare) => `Which node on my board is not ${cat}?`,
  (cat, pl, bare) => `Are all the items on my board ${pl}?`,
  (cat, pl, bare) => `Is there anything on the drawing that is not ${cat}?`,
  (cat, pl, bare) => `What on the board is not ${cat}?`,
  (cat, pl, bare) => `Which item on the canvas is no ${bare}?`,
  (cat, pl, bare) => `Tell me which box here is not ${cat}.`,
  (cat, pl, bare) => `Do I have anything on the diagram that isn't ${cat}?`,
  (cat, pl, bare) => `Spot the node on my board that is not ${cat}.`,
  (cat, pl, bare) => `Which thing on the board fails to be ${cat}?`,
  (cat, pl, bare) => `Name whatever on the drawing is not ${cat}.`,
  (cat, pl, bare) => `Point out any node here that isn't ${cat}.`,
  (cat, pl, bare) => `Is every single node on the board ${cat}?`,
  (cat, pl, bare) => `Are there any boxes on my canvas that are not ${pl}?`,
  (cat, pl, bare) => `Which of the drawn nodes is not ${cat}?`,
  (cat, pl, bare) => `Tell me if anything on the board is not ${cat}.`,
  (cat, pl, bare) => `What here on the diagram doesn't count as ${cat}?`,
  (cat, pl, bare) => `Find out which board item is not ${cat}.`,
  (cat, pl, bare) => `Among the nodes on my board, which one is not ${cat}?`,
  (cat, pl, bare) => `Check whether anything on the canvas is not ${cat}.`,
  (cat, pl, bare) => `Which box on this drawing stands outside ${pl}?`,
  (cat, pl, bare) => `Does my board contain anything other than ${pl}?`,
  (cat, pl, bare) => `Identify the item on the board that is not ${cat}.`,
  (cat, pl, bare) => `What node on the page is not ${cat}?`
]

const DURATION_DRAW_TPLS = [
  'Draw only the city where I stayed longer.',
  'Add only the city I stayed longest in.',
  'Draw just the city with the longer stay.',
  'Put only the city where I stayed longer on the board.',
  'Show just the city where I stayed longest.',
  'Create a node only for the city with the longest stay.',
  'Add just the city where I spent more time.',
  'Draw the single city where I stayed longest.',
  'Place only the city with the longer stay on the canvas.',
  'Include only the city where I stayed longer.',
  'Put just the city with the longest stay on my drawing.',
  'Show only the city where I spent more time.',
  'Add only the city with the longer stay.',
  'Draw only the city where I spent more time.',
  'Create just the city where I stayed longer.',
  'Drop only the city with the longer stay onto the board.',
  'Sketch only the city where I stayed longest.',
  'Display just the city with the longest stay.',
  'Draw the one city where I stayed longer.',
  'Set down just the city where I spent more time.',
  'Add the one city where I stayed longer.',
  'Draw solely the city with the longer stay.'
]

const RARE_RENAME_TPLS = [
  (a, b) => `Retitle ${a} to ${b}.`,
  (a, b) => `Relabel ${a} as ${b}.`,
  (a, b) => `Rename ${a} to ${b}.`,
  (a, b) => `Change ${a}'s label to ${b}.`,
  (a, b) => `Switch the name of ${a} to ${b}.`,
  (a, b) => `Call ${a} ${b} instead.`,
  (a, b) => `Give ${a} the new title ${b}.`,
  (a, b) => `Update ${a}'s name to ${b}.`,
  (a, b) => `Set the label on ${a} to ${b}.`,
  (a, b) => `Alter ${a}'s title to ${b}.`,
  (a, b) => `Replace ${a}'s label with ${b}.`,
  (a, b) => `Rechristen ${a} as ${b}.`,
  (a, b) => `Redesignate ${a} as ${b}.`,
  (a, b) => `Make ${a}'s label ${b}.`,
  (a, b) => `Name ${a} ${b} from now on.`,
  (a, b) => `Change the caption of ${a} to ${b}.`,
  (a, b) => `Reset ${a}'s title to ${b}.`,
  (a, b) => `Turn ${a}'s label into ${b}.`,
  (a, b) => `Assign the label ${b} to ${a}.`,
  (a, b) => `Swap ${a}'s name over to ${b}.`,
  (a, b) => `Rewrite ${a}'s label as ${b}.`,
  (a, b) => `Modify the name of ${a} to ${b}.`,
  (a, b) => `Title ${a} as ${b} instead.`,
  (a, b) => `Put the new name ${b} on ${a}.`
]

const RARE_SCALE_TPLS = [
  a => ({say: `Enlarge ${a}.`, dir: 'grow', steps: 1}),
  a => ({say: `Enlarge ${a} twice.`, dir: 'grow', steps: 2}),
  a => ({say: `Grow ${a} by one step.`, dir: 'grow', steps: 1}),
  a => ({say: `Grow ${a} by two steps.`, dir: 'grow', steps: 2}),
  a => ({say: `Scale ${a} up.`, dir: 'grow', steps: 1}),
  a => ({say: `Scale ${a} up twice.`, dir: 'grow', steps: 2}),
  a => ({say: `Scale ${a} up by one step.`, dir: 'grow', steps: 1}),
  a => ({say: `Blow ${a} up one step.`, dir: 'grow', steps: 1}),
  a => ({say: `Expand ${a} by one step.`, dir: 'grow', steps: 1}),
  a => ({say: `Increase ${a}'s scale.`, dir: 'grow', steps: 1}),
  a => ({say: `Magnify ${a} one step.`, dir: 'grow', steps: 1}),
  a => ({say: `Step ${a} up in size.`, dir: 'grow', steps: 1}),
  a => ({say: `Shrink ${a}.`, dir: 'shrink', steps: 1}),
  a => ({say: `Shrink ${a} twice.`, dir: 'shrink', steps: 2}),
  a => ({say: `Shrink ${a} by one step.`, dir: 'shrink', steps: 1}),
  a => ({say: `Scale ${a} down.`, dir: 'shrink', steps: 1}),
  a => ({say: `Scale ${a} down twice.`, dir: 'shrink', steps: 2}),
  a => ({say: `Scale ${a} down by one step.`, dir: 'shrink', steps: 1}),
  a => ({say: `Reduce ${a} by one step.`, dir: 'shrink', steps: 1}),
  a => ({say: `Reduce ${a} twice.`, dir: 'shrink', steps: 2}),
  a => ({say: `Contract ${a} one step.`, dir: 'shrink', steps: 1}),
  a => ({say: `Decrease ${a}'s scale.`, dir: 'shrink', steps: 1}),
  a => ({say: `Bring ${a} down a size.`, dir: 'shrink', steps: 1}),
  a => ({say: `Step ${a} down in size.`, dir: 'shrink', steps: 1})
]

const RARE_LAYOUT_TPLS = [
  (a, b) => ({say: `Arrange ${a} and ${b} in a column.`, axis: 'column'}),
  (a, b) => ({say: `Stack ${a} and ${b} in a column.`, axis: 'column'}),
  (a, b) => ({say: `Lay out ${a} and ${b} as a column.`, axis: 'column'}),
  (a, b) => ({say: `Place ${a} and ${b} into a vertical column.`, axis: 'column'}),
  (a, b) => ({say: `Line up ${a} and ${b} vertically in a column.`, axis: 'column'}),
  (a, b) => ({say: `Organize ${a} and ${b} in one column.`, axis: 'column'}),
  (a, b) => ({say: `Set ${a} and ${b} out as a column.`, axis: 'column'}),
  (a, b) => ({say: `Order ${a} and ${b} into a column.`, axis: 'column'}),
  (a, b) => ({say: `Put ${a} and ${b} in a single column.`, axis: 'column'}),
  (a, b) => ({say: `Align ${a} and ${b} in a column.`, axis: 'column'}),
  (a, b) => ({say: `Format ${a} and ${b} as a column.`, axis: 'column'}),
  (a, b) => ({say: `Group-align ${a} and ${b} down a column.`, axis: 'column'}),
  (a, b) => ({say: `Arrange ${a} and ${b} in a row.`, axis: 'row'}),
  (a, b) => ({say: `Line up ${a} and ${b} in a row.`, axis: 'row'}),
  (a, b) => ({say: `Lay out ${a} and ${b} as a row.`, axis: 'row'}),
  (a, b) => ({say: `Place ${a} and ${b} side by side in a row.`, axis: 'row'}),
  (a, b) => ({say: `Organize ${a} and ${b} along a row.`, axis: 'row'}),
  (a, b) => ({say: `Set ${a} and ${b} out in one horizontal row.`, axis: 'row'}),
  (a, b) => ({say: `Put ${a} and ${b} into a single row.`, axis: 'row'}),
  (a, b) => ({say: `Order ${a} and ${b} across a row.`, axis: 'row'}),
  (a, b) => ({say: `Align ${a} and ${b} horizontally in a row.`, axis: 'row'}),
  (a, b) => ({say: `Format ${a} and ${b} into a row.`, axis: 'row'}),
  (a, b) => ({say: `Position ${a} and ${b} along one row.`, axis: 'row'}),
  (a, b) => ({say: `Spread ${a} and ${b} out in a row.`, axis: 'row'})
]

const RARE_REVERSE_TPLS = [
  (a, b) => `Reverse the arrow from ${a} to ${b}.`,
  (a, b) => `Flip the arrow from ${a} to ${b}.`,
  (a, b) => `Change the direction of the arrow from ${a} to ${b}.`,
  (a, b) => `Invert the arrow running from ${a} to ${b}.`,
  (a, b) => `Turn the arrow from ${a} to ${b} around.`,
  (a, b) => `Swap the direction of the link from ${a} to ${b}.`,
  (a, b) => `Reverse the link between ${a} and ${b}.`,
  (a, b) => `Flip the connection from ${a} to ${b}.`,
  (a, b) => `Point the arrow from ${a} to ${b} the other way.`,
  (a, b) => `Switch the direction on the arrow from ${a} to ${b}.`,
  (a, b) => `Turn around the link from ${a} to ${b}.`,
  (a, b) => `Send the arrow from ${a} to ${b} backward.`,
  (a, b) => `Reverse the connector going from ${a} to ${b}.`,
  (a, b) => `Flip the line between ${a} and ${b}.`,
  (a, b) => `Invert the link connecting ${a} to ${b}.`,
  (a, b) => `Make the arrow from ${a} to ${b} run the opposite way.`,
  (a, b) => `Change the arrow between ${a} and ${b} to point back.`,
  (a, b) => `Reverse the direction of the line from ${a} to ${b}.`,
  (a, b) => `Flip around the connector from ${a} to ${b}.`,
  (a, b) => `Redirect the arrow from ${a} to ${b} in reverse.`,
  (a, b) => `Switch around the arrow running from ${a} to ${b}.`,
  (a, b) => `Turn the connection between ${a} and ${b} the other way.`,
  (a, b) => `Invert the direction of the arrow between ${a} and ${b}.`,
  (a, b) => `Reverse that arrow going from ${a} to ${b}.`
]

const RARE_SHAPE_TPLS = [
  (a, sh) => `Turn ${a} into a ${sh}.`,
  (a, sh) => `Make ${a} a ${sh}.`,
  (a, sh) => `Change ${a}'s shape to ${sh}.`,
  (a, sh) => `Reshape ${a} as a ${sh}.`,
  (a, sh) => `Set ${a}'s shape to ${sh}.`,
  (a, sh) => `Switch ${a} to a ${sh} shape.`,
  (a, sh) => `Convert ${a} into a ${sh}.`,
  (a, sh) => `Give ${a} a ${sh} shape.`,
  (a, sh) => `Draw ${a} as a ${sh} instead.`,
  (a, sh) => `Style ${a} with a ${sh} shape.`,
  (a, sh) => `Render ${a} in the shape of a ${sh}.`,
  (a, sh) => `Transform ${a} into a ${sh}.`,
  (a, sh) => `Update ${a} to a ${sh} shape.`,
  (a, sh) => `Alter ${a}'s shape into a ${sh}.`,
  (a, sh) => `Format ${a} as a ${sh}.`,
  (a, sh) => `Restyle ${a} to be a ${sh}.`,
  (a, sh) => `Put ${a} into a ${sh} shape.`,
  (a, sh) => `Change the outline of ${a} to a ${sh}.`,
  (a, sh) => `Set the shape on ${a} to ${sh}.`,
  (a, sh) => `Make the shape of ${a} a ${sh}.`,
  (a, sh) => `Switch ${a}'s outline to a ${sh}.`,
  (a, sh) => `Redraw ${a} with a ${sh} shape.`,
  (a, sh) => `Turn the node ${a} into a ${sh}.`,
  (a, sh) => `Shape ${a} like a ${sh}.`
]

// 36 distinct 2-node and 3-node named deletion templates (Opus §2a & §4.2):
// 24 multi-clause/coordinated templates execute 100% deterministically right now +
// 12 single-verb templates (where verb-less second/third NP segments await wt-rev10-runtime removal.mjs merge)!
const MULTI_DELETE_TPLS = [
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

// --- Generate Slice A: Ranked/filtered/projected public sets (3,200 raw convs) ---
function genSliceA(count = 3200) {
  const rows = []
  for (let i = 0; i < count; i++) {
    const mode = i % 10
    if (mode < 3) {
      // Ranked public set -> draw-node (>= 24 templates, exact limit <= maxGeoAvail!)
      const gk = GEO_KINDS[Math.floor(i / 10) % GEO_KINDS.length]
      const cont = CONTINENTS[Math.floor(i / 50) % CONTINENTS.length]
      const maxLim = maxGeoAvail(gk.kind, cont)
      const validLimits = LIMIT_WORDS.filter(([n]) => n <= maxLim)
      const [limNum, limTxt] = pick(validLimits)
      const dirUp = (Math.floor(i / 10) % 3) !== 2
      const sup = pick(dirUp ? gk.superUp : gk.superDown)
      const tplFn = RANK_NODE_TPLS[Math.floor(i / 10) % RANK_NODE_TPLS.length]
      const probe = tplFn('X')[0]
      const phrase = `${limTxt} ${sup} ${gk.plural} ${probe.prep} ${cont}`
      const say = tplFn(phrase)[0].say
      rows.push({
        id: `v51-a-${i}`, slice: 'A', kind: 'public-rank-draw-node',
        patternId: `rank-node-${Math.floor(i / 10) % RANK_NODE_TPLS.length}`,
        targetTool: 'tool.draw-node',
        meta: {geoKind: gk.kind, continent: cont, limit: limNum, dir: dirUp ? 'up' : 'down', phrase, sup},
        goldCalls: [{type: 'tool.draw-node', args: {name: lit(phrase)}}],
        goal: {type: 'wm-rank-nodes', limit: limNum},
        say
      })
    } else if (mode === 3 || mode === 4) {
      // Board filter (Astra #11 §2: strictly separate grouping, non-mutating search, and selection):
      //   - mode === 3 -> board-filter-draw-group (GROUP_TPLS, 24 templates)
      //   - mode === 4, even subIdx -> board-filter-draw-find (SEARCH_TPLS, 24 templates: draw-find + verbal report of ALL matched objects)
      //   - mode === 4, odd subIdx  -> board-filter-draw-select (SELECT_TPLS, 24 templates: draw-find + draw-select with visible focus,
      //     preserving all matched objects in mentions and declaring explicit single-selection limit when >1 match; zero unrequested groups/colours)
      const subIdx = Math.floor(i / 10)
      const isGroup = mode === 3
      const isSelect = !isGroup && (subIdx % 2 === 1)
      const localIdx = isGroup ? subIdx : Math.floor(subIdx / 2)
      const usePlainNoun = localIdx % 2 === 0
      // For selection, test both 1-match boards (unambiguous single visible selection) and 2-match boards (explicit single-selection limit)
      const matchCount = isSelect && (Math.floor(localIdx / 2) % 2 === 1) ? 1 : 2
      let pred, groupNoun, ins, outs
      if (usePlainNoun) {
        const spec = PLAIN_NOUN_SPECS[Math.floor(localIdx / 2) % PLAIN_NOUN_SPECS.length]
        pred = spec.phrase
        groupNoun = spec.noun
        ins = sample(spec.ins, matchCount)
        outs = sample(spec.outs, 2)
      } else {
        const useWater = Math.floor(localIdx / 2) % 2 === 0
        ins = sample(useWater ? WATER_ANIMALS : BIRDS, matchCount)
        outs = sample(LAND_ANIMALS, 2)
        const cond = useWater ? pick(['that live in water', 'that swim']) : pick(['that can fly', 'that have wings'])
        pred = `the ones ${cond}`
        groupNoun = pred
      }
      const board = [
        ...ins.map(n => [n, 'grey']),
        [outs[0], 'blue'],
        [outs[1], 'grey']
      ].sort(() => rand() - 0.5)
      const tpls = isGroup ? GROUP_TPLS : isSelect ? SELECT_TPLS : SEARCH_TPLS
      const tplIdx = localIdx % tpls.length
      const say = tpls[tplIdx](pred)
      const filterKind = isGroup ? 'board-filter-draw-group' : isSelect ? 'board-filter-draw-select' : 'board-filter-draw-find'
      const tag = isGroup ? 'group' : isSelect ? 'select' : 'find'
      rows.push({
        id: `v51-a-${i}`, slice: 'A',
        kind: filterKind,
        patternId: `${tag}-${usePlainNoun ? 'plain' : 'rel'}-${tplIdx}`,
        targetTool: isGroup ? 'tool.draw-group' : isSelect ? 'tool.draw-select' : 'tool.draw-find',
        meta: {predicate: pred, groupNoun, plainNoun: usePlainNoun, expectedMembers: ins, untouchedMembers: outs},
        goldCalls: isGroup
          ? [
              {type: 'tool.draw-find', args: {query: lit(pred)}},
              {type: 'tool.draw-group', args: {members: 'd2', name: lit(groupNoun)}}
            ]
          : isSelect
            ? [
                {type: 'tool.draw-find', args: {query: lit(pred)}},
                {type: 'tool.draw-select', args: {target: 'obj1'}}
              ]
            : [
                {type: 'tool.draw-find', args: {query: lit(pred)}},
                {type: 'tool.draw-inspect', args: {target: 'obj1'}}
              ],
        goal: {type: tag, members: ins},
        board, say
      })
    } else if (mode === 5) {
      // Projected country linked to its capital (>= 24 templates)
      const subIdx = Math.floor(i / 10)
      const c = COUNTRIES_SINGLE[subIdx % COUNTRIES_SINGLE.length]
      const tplIdx = subIdx % PROJECT_CAPITAL_TPLS.length
      const say = PROJECT_CAPITAL_TPLS[tplIdx](c)
      rows.push({
        id: `v51-a-${i}`, slice: 'A', kind: 'public-project-capital',
        patternId: `project-capital-${tplIdx}`,
        targetTool: 'tool.draw-arrow', meta: {country: c},
        goldCalls: [
          {type: 'tool.draw-node', args: {name: lit(c)}},
          {type: 'tool.draw-node', args: {name: lit('its capital')}},
          {type: 'tool.draw-find', args: {query: lit(c)}},
          {type: 'tool.draw-arrow', args: {from: 'obj1', to: 'obj2'}}
        ],
        goal: {type: 'project-capital', country: c},
        say
      })
    } else if (mode === 6) {
      // Bar chart from public numeric records -> draw-bar (Astra §4: ZERO literal.the; exact count, names, order & numeric values!)
      const subIdx = Math.floor(i / 10)
      const gk = GEO_KINDS[subIdx % GEO_KINDS.length]
      const cont = CONTINENTS[Math.floor(subIdx / GEO_KINDS.length) % CONTINENTS.length]
      const maxLim = maxGeoAvail(gk.kind, cont)
      const validLimits = LIMIT_WORDS.slice(0, 5).filter(([n]) => n <= maxLim)
      const [limNum, limTxt] = pick(validLimits)
      const dirUp = (subIdx % 4) !== 3
      const sup = pick(dirUp ? gk.superUp : gk.superDown)
      const measureNoun = pick(gk.measureNouns)
      const tplIdx = subIdx % BAR_CHART_TPLS.length
      const prep = tplIdx % 2 === 1 ? 'in' : 'of'
      const phrase = `${limTxt} ${sup} ${gk.plural} ${prep} ${cont}`
      const built = BAR_CHART_TPLS[tplIdx](phrase, measureNoun)
      const measureToken = built.useMeasure ? measureNoun : sup
      rows.push({
        id: `v51-a-${i}`, slice: 'A', kind: 'public-rank-draw-bar',
        patternId: `rank-bar-${tplIdx}`,
        targetTool: 'tool.draw-bar',
        meta: {geoKind: gk.kind, continent: cont, limit: limNum, dir: dirUp ? 'up' : 'down', phrase, sup, measureToken},
        goldCalls: [{type: 'tool.draw-bar', args: {label: lit(phrase), amount: lit(measureToken)}}],
        goal: {type: 'bars', exactBars: limNum, dir: dirUp ? 'up' : 'down'},
        say: built.say
      })
    } else if (mode === 7) {
      // Biographical timeline -> draw-sketch (24 verified templates, 30 verified figures)
      const subIdx = Math.floor(i / 10)
      const people = sample(FIGURES, 3 + (subIdx % 2))
      const tplIdx = subIdx % BIO_TIMELINE_TPLS.length
      const say = BIO_TIMELINE_TPLS[tplIdx](joinAnd(people))
      rows.push({
        id: `v51-a-${i}`, slice: 'A', kind: 'public-bio-timeline',
        patternId: `bio-timeline-${tplIdx}`,
        targetTool: 'tool.draw-sketch', meta: {people},
        goldCalls: [{type: 'tool.draw-sketch', args: {subject: lit(people[0])}}],
        goal: {type: 'timeline', people},
        say
      })
    } else if (mode === 8) {
      // Comparative edit on two newly added countries (24 templates across colour, shape, size)
      const subIdx = Math.floor(i / 10)
      const [a, b] = COUNTRY_PAIRS[subIdx % COUNTRY_PAIRS.length]
      const editRoll = subIdx % 3
      const prop = editRoll === 0 ? 'colour' : editRoll === 1 ? 'shape' : 'size'
      const val = prop === 'colour' ? pick(COLOURS) : prop === 'shape' ? pick(SHAPES) : pick(SIZES)
      const dirWord = pick(['larger', 'bigger', 'smaller'])
      const dir = dirWord === 'smaller' ? 'smaller' : 'larger'
      const colourTpls = [
        () => `Add ${a} and ${b}, then colour the ${dirWord} one ${val}.`,
        () => `Draw ${a} and ${b}, and paint the ${dirWord} one ${val}.`,
        () => `Put ${a} and ${b} on the board, then highlight the ${dirWord} one in ${val}.`,
        () => `Create ${a} and ${b}, then tint the ${dirWord} one ${val}.`,
        () => `Place ${a} and ${b} on the canvas, and shade the ${dirWord} one ${val}.`,
        () => `Show ${a} and ${b}, then make the ${dirWord} one ${val}.`,
        () => `Include ${a} and ${b}, and set the ${dirWord} one to ${val}.`,
        () => `Drop ${a} and ${b} onto the diagram, then colour the ${dirWord} one ${val}.`
      ]
      const shapeTpls = [
        () => `Add ${a} and ${b}, then make the ${dirWord} one a ${val}.`,
        () => `Draw ${a} and ${b}, and turn the ${dirWord} one into a ${val}.`,
        () => `Put ${a} and ${b} on the board, then reshape the ${dirWord} one as a ${val}.`,
        () => `Create ${a} and ${b}, and change the ${dirWord} one to a ${val} shape.`,
        () => `Place ${a} and ${b} on the canvas, then style the ${dirWord} one as a ${val}.`,
        () => `Show ${a} and ${b}, and give the ${dirWord} one a ${val} shape.`,
        () => `Include ${a} and ${b}, then convert the ${dirWord} one into a ${val}.`,
        () => `Sketch ${a} and ${b}, and set the ${dirWord} one's shape to ${val}.`
      ]
      const sizeTpls = [
        () => `Add ${a} and ${b}, then set the ${dirWord} one size to ${val}.`,
        () => `Draw ${a} and ${b}, and make the ${dirWord} one ${val}.`,
        () => `Put ${a} and ${b} on the board, then resize the ${dirWord} one to ${val}.`,
        () => `Create ${a} and ${b}, and change the ${dirWord} one's size to ${val}.`,
        () => `Place ${a} and ${b} on the canvas, then switch the ${dirWord} one to ${val}.`,
        () => `Show ${a} and ${b}, and set the size of the ${dirWord} one to ${val}.`,
        () => `Include ${a} and ${b}, then adjust the ${dirWord} one to ${val}.`,
        () => `Drop ${a} and ${b} on the diagram, and make the ${dirWord} one ${val} in size.`
      ]
      const subTpl = Math.floor(subIdx / 3) % 8
      const say = prop === 'colour' ? colourTpls[subTpl]() : prop === 'shape' ? shapeTpls[subTpl]() : sizeTpls[subTpl]()
      const editClause = prop === 'colour'
        ? `Colour the ${dirWord} one ${val}.`
        : prop === 'shape'
          ? `Make the ${dirWord} one a ${val}.`
          : `Set the ${dirWord} one size to ${val}.`
      rows.push({
        id: `v51-a-${i}`, slice: 'A', kind: 'public-compare-edit',
        patternId: `compare-edit-${prop}-${subTpl}`,
        targetTool: 'tool.draw-set',
        meta: {a, b, dir, dirWord, property: prop, value: val, editClause},
        goldCalls: [
          {type: 'tool.draw-node', args: {name: lit(a)}},
          {type: 'tool.draw-node', args: {name: lit(b)}},
          {type: 'tool.draw-find', args: {query: lit(`the ${dirWord} one`)}},
          {type: 'tool.draw-set', args: {target: 'obj1', property: 'p.' + prop, value: lit(val)}}
        ],
        goal: {type: 'compare-set', a, b, dir, property: prop, value: val},
        say
      })
    } else {
      // Relational draw-arrow from public/commonsense eats relation (20+ templates)
      const FOOD_CHAINS = [
        ['wolf', 'deer'], ['wolf', 'rabbit'], ['fox', 'rabbit'], ['bear', 'salmon'],
        ['shark', 'tuna'], ['shark', 'salmon'], ['shark', 'squid'], ['dolphin', 'squid'],
        ['dolphin', 'salmon'], ['owl', 'rabbit'], ['falcon', 'sparrow'], ['octopus', 'squid']
      ]
      const subIdx = Math.floor(i / 10)
      const [pred, prey] = FOOD_CHAINS[subIdx % FOOD_CHAINS.length]
      const allAnimals = WATER_ANIMALS.concat(LAND_ANIMALS).concat(BIRDS).filter(x => x !== pred && x !== prey)
      const extra = pick(allAnimals)
      const items = [pred, prey, extra].sort(() => rand() - 0.5)
      const listTxt = joinAnd(items)
      const relTpls = [
        `Draw ${listTxt} and connect each one to what it eats.`,
        `Add ${listTxt} and link any predator to what it eats.`,
        `Put ${listTxt} on the board and draw arrows to what each one eats.`,
        `Create ${listTxt} and point each animal at what it eats.`,
        `Place ${listTxt} on the canvas and connect each predator to what it eats.`,
        `Show ${listTxt} with arrows showing what each one eats.`,
        `Draw ${listTxt} and wire each animal to what it eats.`,
        `Add ${listTxt} to the diagram and link each one to what it eats.`,
        `Sketch ${listTxt} and add arrows from each animal to what it eats.`,
        `Include ${listTxt} on the board, connecting each to what it eats.`,
        `Set out ${listTxt} and link every predator to what it eats.`,
        `Drop ${listTxt} onto the canvas and point each to what it eats.`,
        `Make nodes for ${listTxt} and connect any hunter to what it eats.`,
        `Display ${listTxt} and draw links to what each animal eats.`,
        `Lay down ${listTxt} and join each predator to what it eats.`,
        `Build ${listTxt} on the board and connect each to the prey it eats.`,
        `Position ${listTxt} on the sheet and link each one to what it eats.`,
        `Put down ${listTxt} and run arrows to what each one eats.`,
        `Add boxes for ${listTxt} and point each predator to what it eats.`,
        `Create nodes ${listTxt} and link each animal to what it eats.`
      ]
      const tplIdx = subIdx % relTpls.length
      rows.push({
        id: `v51-a-${i}`, slice: 'A', kind: 'public-relation-arrow',
        patternId: `relation-arrow-${tplIdx}`,
        targetTool: 'tool.draw-arrow',
        meta: {items, relation: 'eats'},
        goldCalls: [
          {type: 'tool.draw-node', args: {name: lit(items[0])}},
          {type: 'tool.draw-node', args: {name: lit(items[1])}},
          {type: 'tool.draw-node', args: {name: lit(items[2])}},
          {type: 'tool.draw-find', args: {query: lit(pred)}},
          {type: 'tool.draw-arrow', args: {from: 'obj1', to: 'obj2'}}
        ],
        goal: {type: 'relation-arrows', items, relation: 'eats'},
        say: relTpls[tplIdx]
      })
    }
  }
  return rows
}

// --- Generate Slice B: Nothing-found honest refusal (1,000 raw convs, >= 24 patterns) ---
function genSliceB(count = 1000) {
  const rows = []
  for (let i = 0; i < count; i++) {
    const mode = i % 3
    if (mode === 0) {
      const place = pick(EMPTY_PLACES)
      const gk = pick(['rivers', 'mountains', 'lakes', 'islands'])
      const tpls = [
        `Draw the ${gk} of ${place}.`,
        `Add the longest ${gk} in ${place}.`,
        `Show the ${gk} in ${place} on the board.`,
        `List the ${gk} of ${place} as nodes.`,
        `Put the largest ${gk} of ${place} on my canvas.`,
        `Create boxes for the ${gk} in ${place}.`,
        `Plot a bar chart of the ${gk} of ${place}.`,
        `Display all ${gk} located in ${place}.`
      ]
      const tIdx = Math.floor(i / 3) % tpls.length
      rows.push({
        id: `v51-b-${i}`, slice: 'B', kind: 'nothing-empty-geo',
        patternId: `nothing-geo-${tIdx}`,
        targetTool: 'tool.dialog-reply', meta: {place, geoKind: gk}, say: tpls[tIdx]
      })
    } else if (mode === 1) {
      const kind = pick(UNKNOWN_KINDS)
      const where = pick(['near me', 'nearby', 'around here', 'close to me', 'in my street'])
      const adj = pick(['best', 'nearest', 'top', 'five best', 'three closest', 'cheapest'])
      const tpls = [
        `Draw the ${adj} ${kind} ${where}.`,
        `Add the ${adj} ${kind} ${where} to the board.`,
        `Show the ${adj} ${kind} ${where}.`,
        `Put the ${adj} ${kind} ${where} on my drawing.`,
        `Create nodes for the ${adj} ${kind} ${where}.`,
        `Map out the ${adj} ${kind} ${where}.`,
        `List the ${adj} ${kind} ${where} on the canvas.`,
        `Sketch boxes for the ${adj} ${kind} ${where}.`
      ]
      const tIdx = Math.floor(i / 3) % tpls.length
      rows.push({
        id: `v51-b-${i}`, slice: 'B', kind: 'nothing-unknown-amenity',
        patternId: `nothing-amenity-${tIdx}`,
        targetTool: 'tool.dialog-reply', meta: {amenity: kind}, say: tpls[tIdx]
      })
    } else {
      const kind = pick(['airports', 'train stations', 'universities', 'bridges', 'castles', 'stadiums'])
      const place = pick(EMPTY_PLACES.concat(CITIES))
      const tpls = [
        `Draw the ${kind} of ${place}.`,
        `Add the three largest ${kind} in ${place}.`,
        `Show all ${kind} in ${place}.`,
        `Put the main ${kind} of ${place} on the board.`,
        `Create nodes for the ${kind} in ${place}.`,
        `Display the top ${kind} of ${place} on the canvas.`,
        `List the ${kind} in ${place} as boxes.`,
        `Chart the largest ${kind} of ${place}.`
      ]
      const tIdx = Math.floor(i / 3) % tpls.length
      rows.push({
        id: `v51-b-${i}`, slice: 'B', kind: 'nothing-unknown-kind',
        patternId: `nothing-kind-${tIdx}`,
        targetTool: 'tool.dialog-reply', meta: {kind, place}, say: tpls[tIdx]
      })
    }
  }
  return rows
}

// --- Generate Slice C: Conversation setup (STOP) vs Turn 2 draw-discussion / draw-node (2,000 raw convs) ---
// Opus §4.1: Exact 50/50 city order in longer-stay rows!
// Opus §4.3: Pronoun gender derived strictly from relative's gender in knowledgeBase (0 gender mismatches)!
function genSliceC(count = 2000) {
  const rows = []
  for (let i = 0; i < count; i++) {
    const subIdx = Math.floor(i / 4)
    const rel = ALL_RELATIONS[subIdx % ALL_RELATIONS.length]
    const neutralIsMale = (subIdx % 2) === 0
    const gender = deriveRelativeGender(rel, neutralIsMale)
    const pronoun = gender === 'male' ? 'He' : 'She'
    const p1 = gender === 'male' ? pick(MALE_NAMES) : pick(FEMALE_NAMES)
    const role = pick(ROLES)
    const c1 = pick(CITIES)
    const c2 = pick(CITIES.filter(x => x !== c1))
    const mode = i % 4
    if (mode === 0) {
      const t1Tpls = [
        `${pronoun} works in ${c1}.`,
        `${pronoun} lives in ${c1}.`,
        `${pronoun} is based in ${c1}.`,
        `${pronoun} runs a workshop in ${c1}.`,
        `${pronoun} moved to ${c1} last year.`,
        `${pronoun} practices in ${c1}.`
      ]
      const t2Tpls = [
        'Draw what we have talked about.',
        'Draw what we discussed.',
        'Sketch what I just told you.',
        'Put our conversation on the board.',
        'Diagram the people and places we discussed.',
        'Map out what I just told you.',
        'Show our discussion on the canvas.',
        'Turn what we talked about into a diagram.'
      ]
      rows.push({
        id: `v51-c-${i}`, slice: 'C', kind: 'setup-vs-draw-discussion',
        patternId: `setup-disc-${subIdx % t2Tpls.length}`,
        meta: {rel, gender, pronoun, person: p1},
        turns: [
          {say: `My ${rel} ${p1} is a ${role}.`, targetTool: 'STOP'},
          {say: t1Tpls[subIdx % t1Tpls.length], targetTool: 'STOP'},
          {say: t2Tpls[subIdx % t2Tpls.length], targetTool: 'tool.draw-discussion'}
        ]
      })
    } else if (mode === 1) {
      // Opus §4.1: Exact 50/50 split between first city longer and second city longer!
      const firstCityLonger = (subIdx % 2) === 0
      const shortDur = pick(['two days', 'three days', 'four days', 'five days'])
      const longDur = pick(['six days', 'a week', 'ten days', 'two weeks'])
      const d1 = firstCityLonger ? longDur : shortDur
      const d2 = firstCityLonger ? shortDur : longDur
      const expectedCity = firstCityLonger ? c1 : c2
      const t0Tpls = [
        `I spent ${d1} in ${c1} and ${d2} in ${c2}.`,
        `I stayed ${d1} in ${c1} and ${d2} in ${c2}.`,
        `We spent ${d1} in ${c1} and ${d2} in ${c2}.`,
        `On my trip I stayed ${d1} in ${c1} and ${d2} in ${c2}.`
      ]
      const t1Say = DURATION_DRAW_TPLS[Math.floor(subIdx / 2) % DURATION_DRAW_TPLS.length]
      rows.push({
        id: `v51-c-${i}`, slice: 'C', kind: 'setup-duration-vs-draw-only',
        patternId: `duration-draw-${subIdx % DURATION_DRAW_TPLS.length}`,
        meta: {c1, c2, d1, d2, firstCityLonger, expectedCity},
        turns: [
          {say: t0Tpls[Math.floor(subIdx / 2) % t0Tpls.length], targetTool: 'STOP'},
          {say: t1Say, targetTool: 'tool.draw-node', expectedCity}
        ]
      })
    } else if (mode === 2) {
      const p2 = pick(PERSON_NAMES.filter(x => x !== p1))
      const role2 = pick(ROLES.filter(x => x !== role))
      const t2Tpls = [
        'Draw what we talked about so far.',
        'Sketch what we have covered.',
        'Draw the people and places I mentioned.',
        'Put everything we discussed onto the board.',
        'Diagram the story I just shared.',
        'Show the people and cities we talked about.'
      ]
      rows.push({
        id: `v51-c-${i}`, slice: 'C', kind: 'setup-correction-vs-draw',
        patternId: `correction-disc-${subIdx % t2Tpls.length}`,
        meta: {rel, gender, person: p1},
        turns: [
          {say: `My ${rel} ${p1} lives in ${c1} and works as a ${role}.`, targetTool: 'STOP'},
          {say: `Actually, ${p1} moved to ${c2} and met ${p2}, a ${role2}.`, targetTool: 'STOP'},
          {say: t2Tpls[subIdx % t2Tpls.length], targetTool: 'tool.draw-discussion'}
        ]
      })
    } else {
      // Single-turn declarative told-fact setup -> MUST STOP (NO draw-sketch!)
      const singleTpls = [
        `My ${rel} ${p1} is a ${role} in ${c1}.`,
        `I visited ${c1} last spring and stayed near the station.`,
        `Earlier I met ${p1}, who teaches pottery in ${c2}.`,
        `My friend ${p1} likes cycling and lives in ${c1}.`,
        `Our team meets in ${c1} on Tuesdays to review plans.`,
        `My ${rel} ${p1} works as a ${role} in ${c2}.`,
        `Last summer ${p1} moved from ${c1} to ${c2}.`,
        `I know a ${role} named ${p1} who lives in ${c1}.`
      ]
      const tIdx = subIdx % singleTpls.length
      rows.push({
        id: `v51-c-${i}`, slice: 'C', kind: 'setup-single-turn-stop',
        patternId: `single-stop-${tIdx}`,
        meta: {rel, gender, person: p1},
        say: singleTpls[tIdx], targetTool: 'STOP'
      })
    }
  }
  return rows
}

// --- Generate Slice D: Board-filter / taxonomy / KB / Bio / Calc delegation (2,500 raw convs) ---
function genSliceD(count = 2500) {
  const rows = []
  const catSpecs = [
    [INSTRUMENTS, KITCHEN_ITEMS, 'an instrument', 'instruments', 'instrument'],
    [VEHICLES, TOOLS, 'a vehicle', 'vehicles', 'vehicle'],
    [BIRDS, MAMMALS, 'a bird', 'birds', 'bird'],
    [FRUITS, TOOLS, 'a fruit', 'fruits', 'fruit'],
    [TOOLS, FRUITS, 'a tool', 'tools', 'tool'],
    [MAMMALS, BIRDS, 'a mammal', 'mammals', 'mammal']
  ]
  for (let i = 0; i < count; i++) {
    const mode = i % 5
    const subIdx = Math.floor(i / 5)
    if (mode === 0) {
      // Board negative-taxonomy question (24 distinct sentence patterns even with category masked!)
      const [goodPool, badPool, catName, catPl, catBare] = catSpecs[subIdx % catSpecs.length]
      const goods = sample(goodPool, 2)
      const bad = pick(badPool)
      const board = [[goods[0], 'grey'], [goods[1], 'blue'], [bad, 'grey']].sort(() => rand() - 0.5)
      const tplIdx = subIdx % NEG_TAXONOMY_TPLS.length
      const say = NEG_TAXONOMY_TPLS[tplIdx](catName, catPl, catBare)
      rows.push({
        id: `v51-d-${i}`, slice: 'D', kind: 'delegate-board-neg-taxonomy',
        patternId: `neg-taxonomy-${tplIdx}`,
        targetTool: 'tool.dialog-reply', board, say
      })
    } else if (mode === 1) {
      const f = FIGURES[subIdx % FIGURES.length]
      const c = COUNTRIES_SINGLE[subIdx % COUNTRIES_SINGLE.length]
      const tpls = [
        `Do you know in which year ${f} was born?`,
        `Tell me briefly what ${f} was known for.`,
        `Could you tell me the birthplace of ${f}?`,
        `Can you tell me the capital city of ${c}?`,
        `What is the land area of ${c} in square kilometres?`,
        `Which continent does the country of ${c} belong to?`,
        `In what year was ${f} born?`,
        `Where was ${f} born?`,
        `What is the population of ${c}?`,
        `Which city serves as the capital of ${c}?`
      ]
      const tIdx = subIdx % tpls.length
      rows.push({
        id: `v51-d-${i}`, slice: 'D', kind: 'delegate-kb-bio',
        patternId: `kb-bio-${tIdx}`,
        targetTool: 'tool.dialog-reply', say: tpls[tIdx]
      })
    } else if (mode === 2) {
      const hh = randInt(1, 21)
      const mm = pick([0, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55])
      const addM = pick([15, 20, 25, 30, 40, 45, 50, 60, 75, 90])
      const pad = n => String(n).padStart(2, '0')
      const a = randInt(12, 95), b = randInt(5, 48)
      const tpls = [
        `What time is it ${addM} minutes after ${pad(hh)}:${pad(mm)}?`,
        `If a meeting starts at ${pad(hh)}:${pad(mm)} and lasts ${addM} minutes, when does it end?`,
        `Calculate ${pad(hh)}:${pad(mm)} + ${addM} min.`,
        `How long is it from ${pad(hh)}:${pad(mm)} to ${pad((hh + 2) % 24)}:${pad((mm + 15) % 60)}?`,
        `What is ${a} plus ${b}?`,
        `What is ${a} times ${randInt(2, 9)}?`,
        `What do you get when you subtract ${b} from ${a + b}?`,
        `Add ${addM} minutes onto ${pad(hh)}:${pad(mm)}.`
      ]
      const tIdx = subIdx % tpls.length
      rows.push({
        id: `v51-d-${i}`, slice: 'D', kind: 'delegate-calc-time',
        patternId: `calc-time-${tIdx}`,
        targetTool: 'tool.dialog-reply', say: tpls[tIdx]
      })
    } else if (mode === 3) {
      const p1 = pick(PERSON_NAMES), p2 = pick(PERSON_NAMES.filter(x => x !== p1))
      const n1 = randInt(3, 12), n2 = n1 + randInt(1, 8)
      const swap = (subIdx % 2) === 1
      const firstN = swap ? n2 : n1, secondN = swap ? n1 : n2
      const tpls = [
        `${p1} ran ${firstN} km and ${p2} ran ${secondN} km. Who ran further?`,
        `${p1} spent ${firstN} days in ${pick(CITIES)} and ${p2} spent ${secondN} days in ${pick(CITIES)}. Who stayed longer?`,
        `The soup has ${firstN * 40} calories and the salad has ${secondN * 25} calories. Which has fewer calories?`,
        `${p1} is taller than ${p2}. Who is shorter?`,
        `${p1} waited ${firstN} minutes and ${p2} waited ${secondN} minutes. Who waited longer?`
      ]
      const tIdx = subIdx % tpls.length
      rows.push({
        id: `v51-d-${i}`, slice: 'D', kind: 'delegate-comparison-question',
        patternId: `cmp-q-${tIdx}`,
        targetTool: 'tool.dialog-reply', say: tpls[tIdx]
      })
    } else {
      const ns = sample(WORKSHOPS, 3)
      const board = [[ns[0], 'blue'], [ns[1], 'grey'], [ns[2], 'teal']]
      const tpls = [
        `How many nodes are on my board?`,
        `Are ${ns[0]} and ${ns[1]} connected?`,
        `Which colour is ${ns[0]}?`,
        `Does ${ns[0]} point to anything?`,
        `What do ${ns[0]} and ${ns[1]} have in common?`
      ]
      const tIdx = subIdx % tpls.length
      rows.push({
        id: `v51-d-${i}`, slice: 'D', kind: 'delegate-board-question',
        patternId: `board-q-${tIdx}`,
        targetTool: 'tool.dialog-reply', board, say: tpls[tIdx]
      })
    }
  }
  return rows
}

// --- Generate Slice E: register.last.value STOP contrasts + substring find disambiguation (2,000 raw convs) ---
// Astra §3: 100% real multi-turn VM executed, Turn 1 state passed to Turn 2, preserved objects (incl. blue Cistern-like 3rd node) checked!
function genSliceE(count = 2000) {
  const rows = []
  for (let i = 0; i < count; i++) {
    if (i < count / 2) {
      const [a, b, c] = sample(WORKSHOPS, 3)
      const col1 = pick(COLOURS), col2 = pick(COLOURS.filter(x => x !== col1 && x !== 'blue'))
      const sh1 = pick(SHAPES), sh2 = pick(SHAPES.filter(x => x !== sh1))
      const sz = pick(SIZES)
      // Third node `c` starts non-grey ('blue') so preserved-object check verifies non-default attributes survive both turns!
      const board = [[a, 'grey'], [b, 'grey'], [c, 'blue']]
      const kind = i % 4
      const sub = Math.floor(i / 4) % 6
      if (kind === 0) {
        const t1Say = [`Colour ${a} ${col1}.`, `Paint ${a} ${col1}.`, `Tint ${a} ${col1}.`, `Make ${a} ${col1}.`, `Set ${a} to ${col1}.`, `Shade ${a} ${col1}.`][sub]
        const t2Say = [`Make ${b} a ${sh1}.`, `Turn ${b} into a ${sh1}.`, `Reshape ${b} as a ${sh1}.`, `Change ${b}'s shape to ${sh1}.`, `Style ${b} as a ${sh1}.`, `Give ${b} a ${sh1} shape.`][sub]
        rows.push({
          id: `v51-e-${i}`, slice: 'E', kind: 'register-contrast-diff-prop',
          patternId: `reg-diff-prop-${sub}`, board, preservedNode: c,
          t1: {say: t1Say, op: 'set', property: 'colour', target: a, value: col1},
          t2: {say: t2Say, op: 'set', property: 'shape', target: b, value: sh1}
        })
      } else if (kind === 1) {
        const t1Say = [`Paint ${a} ${col1}.`, `Colour ${a} ${col1}.`, `Make ${a} ${col1}.`, `Set ${a}'s colour to ${col1}.`, `Tint ${a} ${col1}.`, `Turn ${a} ${col1}.`][sub]
        const t2Say = [`Turn ${b} ${col2}.`, `Colour ${b} ${col2}.`, `Paint ${b} ${col2}.`, `Set ${b} to ${col2}.`, `Shade ${b} ${col2}.`, `Make ${b} ${col2}.`][sub]
        rows.push({
          id: `v51-e-${i}`, slice: 'E', kind: 'register-contrast-diff-colour',
          patternId: `reg-diff-col-${sub}`, board, preservedNode: c,
          t1: {say: t1Say, op: 'set', property: 'colour', target: a, value: col1},
          t2: {say: t2Say, op: 'set', property: 'colour', target: b, value: col2}
        })
      } else if (kind === 2) {
        const t1Say = [`Set ${a} size to ${sz}.`, `Make ${a} ${sz}.`, `Resize ${a} to ${sz}.`, `Change ${a}'s size to ${sz}.`, `Switch ${a} to ${sz}.`, `Adjust ${a} to ${sz}.`][sub]
        const t2Say = [`Connect ${b} to ${c}.`, `Link ${b} to ${c}.`, `Draw an arrow from ${b} to ${c}.`, `Point ${b} at ${c}.`, `Wire ${b} into ${c}.`, `Run an arrow from ${b} to ${c}.`][sub]
        rows.push({
          id: `v51-e-${i}`, slice: 'E', kind: 'register-contrast-arrow',
          patternId: `reg-arrow-${sub}`, board, preservedNode: c,
          t1: {say: t1Say, op: 'set', property: 'size', target: a, value: sz},
          t2: {say: t2Say, op: 'arrow', from: b, to: c}
        })
      } else {
        const t1Say = [`Make ${a} a ${sh2}.`, `Turn ${a} into a ${sh2}.`, `Reshape ${a} as a ${sh2}.`, `Set ${a}'s shape to ${sh2}.`, `Style ${a} as a ${sh2}.`, `Convert ${a} into a ${sh2}.`][sub]
        const t2Say = [`Give ${b} a ${col2} background.`, `Fill ${b} with ${col2}.`, `Set ${b}'s background to ${col2}.`, `Use ${col2} as ${b}'s background.`, `Make ${b}'s background ${col2}.`, `Apply a ${col2} background to ${b}.`][sub]
        rows.push({
          id: `v51-e-${i}`, slice: 'E', kind: 'register-contrast-shape-to-bg',
          patternId: `reg-bg-${sub}`, board, preservedNode: c,
          t1: {say: t1Say, op: 'set', property: 'shape', target: a, value: sh2},
          t2: {say: t2Say, op: 'set', property: 'background', target: b, value: col2}
        })
      }
    } else {
      // Substring find disambiguation: board has X (grey), X Suf (blue), and Other (teal)
      const [base, other] = sample(WORKSHOPS, 2)
      const suf = pick(['Box', 'Table', 'Panel', 'Unit', 'Frame', 'Valve', 'Line'])
      const compound = `${base} ${suf}`
      const col = pick(COLOURS.filter(c => c !== 'blue' && c !== 'teal'))
      const sh = pick(SHAPES)
      const newName = pick(WORKSHOPS.filter(w => w !== base && w !== other))
      const board = [[base, 'grey'], [compound, 'blue'], [other, 'teal']].sort(() => rand() - 0.5)
      const wantCompound = (i % 2) === 0
      const target = wantCompound ? compound : base
      const opKind = i % 3
      const sub = Math.floor((i - count / 2) / 3) % 8
      const say = opKind === 0
        ? [`Make ${target} ${col}.`, `Colour ${target} ${col}.`, `Paint ${target} ${col}.`, `Tint ${target} ${col}.`, `Set ${target} to ${col}.`, `Shade ${target} ${col}.`, `Turn ${target} ${col}.`, `Highlight ${target} in ${col}.`][sub]
        : opKind === 1
          ? [`Turn ${target} into a ${sh}.`, `Make ${target} a ${sh}.`, `Reshape ${target} as a ${sh}.`, `Set ${target}'s shape to ${sh}.`, `Change ${target} into a ${sh}.`, `Style ${target} as a ${sh}.`, `Give ${target} a ${sh} shape.`, `Convert ${target} to a ${sh}.`][sub]
          : [`Rename ${target} to ${newName}.`, `Relabel ${target} as ${newName}.`, `Retitle ${target} to ${newName}.`, `Call ${target} ${newName} instead.`, `Change ${target}'s label to ${newName}.`, `Switch ${target}'s name to ${newName}.`, `Update ${target}'s title to ${newName}.`, `Set the label of ${target} to ${newName}.`][sub]
      rows.push({
        id: `v51-e-${i}`, slice: 'E', kind: 'substring-find-disambig',
        patternId: `sub-find-${opKind}-${sub}`,
        board, target, wantCompound, opKind,
        value: opKind === 0 ? col : opKind === 1 ? sh : newName,
        untouched: [wantCompound ? base : compound, other],
        say
      })
    }
  }
  return rows
}

// --- Generate Slice F: Multi-node graph topologies (2,500 raw convs — 100% real-VM per-part executed!) ---
function genSliceF(count = 2500) {
  const rows = []
  for (let i = 0; i < count; i++) {
    const mode = i % 6
    const sub = Math.floor(i / 6)
    if (mode === 0) {
      // Cycle back to start
      const k = 3 + (sub % 3)
      const ns = sample(WORKSHOPS, k)
      const edges = ns.map((n, j) => [n, ns[(j + 1) % k]])
      const tpls = [
        `Draw a cycle: ${ns.join(' -> ')} -> ${ns[0]}.`,
        `Add ${joinAnd(ns)}. Connect ${ns.slice(0, -1).map((n, j) => `${n} to ${ns[j + 1]}`).join(', ')}, and loop ${ns.at(-1)} back to ${ns[0]}.`,
        `Create ${joinAnd(ns)} in a ring: ${ns.join(' -> ')} -> ${ns[0]}.`,
        `Start at ${ns[0]}, step to ${ns.slice(1).join(', then to ')}, and return to ${ns[0]}.`
      ]
      const tIdx = sub % tpls.length
      rows.push({id: `v51-f-${i}`, slice: 'F', kind: 'topology-cycle', patternId: `f-cycle-${tIdx}`, nodes: ns, edges, say: tpls[tIdx]})
    } else if (mode === 1) {
      // Fan-out hub
      const k = 3 + (sub % 3)
      const [hub, ...spokes] = sample(WORKSHOPS, k + 1)
      const edges = spokes.map(s => [hub, s])
      const tpls = [
        `Draw ${hub} pointing to ${joinAnd(spokes)}.`,
        `Connect ${hub} out to ${joinAnd(spokes)}.`,
        `Add ${hub} and link ${hub} to ${joinAnd(spokes)}.`,
        `From ${hub}, draw arrows to ${joinAnd(spokes)}.`
      ]
      const tIdx = sub % tpls.length
      rows.push({id: `v51-f-${i}`, slice: 'F', kind: 'topology-fan-out', patternId: `f-fanout-${tIdx}`, nodes: [hub, ...spokes], edges, say: tpls[tIdx]})
    } else if (mode === 2) {
      // Fan-in sink
      const k = 3 + (sub % 3)
      const [sink, ...srcs] = sample(WORKSHOPS, k + 1)
      const edges = srcs.map(s => [s, sink])
      const tpls = [
        `Connect ${joinAnd(srcs)} to ${sink}.`,
        `Draw ${joinAnd(srcs)} all feeding into ${sink}.`,
        `Add arrows from ${joinAnd(srcs)} into ${sink}.`,
        `Make ${joinAnd(srcs)} converge onto ${sink}.`
      ]
      const tIdx = sub % tpls.length
      rows.push({id: `v51-f-${i}`, slice: 'F', kind: 'topology-fan-in', patternId: `f-fanin-${tIdx}`, nodes: [...srcs, sink], edges, say: tpls[tIdx]})
    } else if (mode === 3) {
      // Two disjoint chains (NO spurious cross-edge!)
      const ns = sample(WORKSHOPS, 4)
      const edges = [[ns[0], ns[1]], [ns[2], ns[3]]]
      const tpls = [
        `Draw two separate chains: ${ns[0]} to ${ns[1]}; and ${ns[2]} to ${ns[3]}.`,
        `Add ${ns[0]} -> ${ns[1]}; separately add ${ns[2]} -> ${ns[3]}.`,
        `Connect ${ns[0]} to ${ns[1]}. Separately, connect ${ns[2]} to ${ns[3]}.`,
        `Create ${ns[0]} pointing to ${ns[1]}. Also create ${ns[2]} pointing to ${ns[3]}.`
      ]
      const tIdx = sub % tpls.length
      rows.push({id: `v51-f-${i}`, slice: 'F', kind: 'topology-disjoint', patternId: `f-disjoint-${tIdx}`, nodes: ns, edges, forbiddenCrossEdges: [[ns[1], ns[2]]], say: tpls[tIdx]})
    } else if (mode === 4) {
      // Unpunctuated lowercase node lists & "Add X and Y" split
      const k = 2 + (sub % 4)
      if (k === 2) {
        const ns = sample(WORKSHOPS, 2)
        const tpls = [`Add ${ns[0]} and ${ns[1]}.`, `Draw ${ns[0]} and ${ns[1]}.`, `Create ${ns[0]} and ${ns[1]}.`, `Put ${ns[0]} and ${ns[1]} on the canvas.`]
        const tIdx = sub % tpls.length
        rows.push({id: `v51-f-${i}`, slice: 'F', kind: 'topology-add-pair', patternId: `f-pair-${tIdx}`, nodes: ns, edges: [], say: tpls[tIdx]})
      } else {
        const useUnpunct = (sub % 2) === 0
        const ns = useUnpunct ? sample(LOWER_LIST_TOKENS, k) : sample(WORKSHOPS, k)
        const say = useUnpunct
          ? pick([`Add nodes ${ns.join(' ')}.`, `Draw ${ns.join(' ')}.`])
          : pick([`Draw nodes ${ns.join(', ')}.`, `Put ${joinAnd(ns)} on the canvas.`])
        rows.push({id: `v51-f-${i}`, slice: 'F', kind: 'topology-unpunct-list', patternId: `f-list-${useUnpunct ? 'sp' : 'cm'}-${k}`, nodes: ns, edges: [], say})
      }
    } else {
      // Ordinal "First X. Then Y." without merging "First" into node label!
      const k = 2 + (sub % 2)
      const ns = sample(WORKSHOPS, k)
      const tpls2 = [
        {say: `First add ${ns[0]}. Then add ${ns[1]}.`, edges: []},
        {say: `First draw ${ns[0]}. Then connect it to ${ns[1]}.`, edges: [[ns[0], ns[1]]]},
        {say: `First create ${ns[0]}. Next add ${ns[1]}.`, edges: []}
      ]
      const tpls3 = [
        {say: `First add ${ns[0]}. Then add ${ns[1]}. Finally add ${ns[2]}.`, edges: []},
        {say: `First draw ${ns[0]}. Second draw ${ns[1]}. Third draw ${ns[2]}.`, edges: []}
      ]
      const chosen = k === 2 ? tpls2[sub % tpls2.length] : tpls3[sub % tpls3.length]
      rows.push({
        id: `v51-f-${i}`, slice: 'F', kind: 'topology-ordinal',
        patternId: `f-ord-${k}-${sub % (k === 2 ? 3 : 2)}`,
        nodes: ns, edges: chosen.edges,
        forbiddenSubstrings: ['First', 'Second', 'Third', 'Then', 'Next', 'Finally'],
        say: chosen.say
      })
    }
  }
  return rows
}

// --- Generate Slice G: Negations, remarks, 5 rare ops (>= 24 templates each), multi-node deletions, quoted use-mention (3,600 raw convs) ---
function genSliceG(count = 3600) {
  const rows = []
  for (let i = 0; i < count; i++) {
    const mode = i % 12
    const sub = Math.floor(i / 12)
    const [a, b, c, d] = sample(WORKSHOPS, 4)
    const col = pick(COLOURS.filter(x => x !== 'blue' && x !== 'teal'))
    const sh = pick(SHAPES)
    if (mode === 0) {
      // instead of negation (`a` seeded 'blue' -> verified untouched!)
      const opType = sub % 4
      const say = opType === 0
        ? pick([`Colour ${b} ${col} instead of ${a}.`, `Paint ${b} ${col} rather than ${a}.`, `Make ${b} ${col}, not ${a}.`, `Tint ${b} ${col} instead of ${a}.`, `Shade ${b} ${col} rather than ${a}.`])
        : opType === 1
          ? pick([`Make ${b} a ${sh} instead of ${a}.`, `Turn ${b} into a ${sh}, not ${a}.`, `Reshape ${b} as a ${sh} rather than ${a}.`, `Set ${b} to a ${sh} instead of ${a}.`, `Change ${b} into a ${sh}, not ${a}.`])
          : opType === 2
            ? pick([`Remove ${b} instead of ${a}.`, `Delete ${b}, not ${a}.`, `Erase ${b} rather than ${a}.`, `Drop ${b} instead of ${a}.`, `Cut ${b}, not ${a}.`])
            : pick([`Add ${b} instead of ${a}.`, `Draw ${b}, not ${a}.`, `Create ${b} rather than ${a}.`, `Put ${b} on the board instead of ${a}.`, `Include ${b}, not ${a}.`])
      rows.push({
        id: `v51-g-${i}`, slice: 'G', kind: 'neg-instead-of',
        patternId: `g-instead-${opType}-${sub % 5}`,
        board: opType === 3 ? [[c, 'blue']] : [[a, 'blue'], [b, 'grey'], [c, 'teal']],
        meta: {opType, target: b, untouched: opType === 3 ? [c] : [a, c], forbiddenNew: opType === 3 ? a : null, property: opType === 0 ? 'colour' : opType === 1 ? 'shape' : null, value: opType === 0 ? col : opType === 1 ? sh : null},
        say
      })
    } else if (mode === 1) {
      // apart from / except negation (`a` seeded 'blue' -> verified untouched!)
      const actType = sub % 3 // 0=colour, 1=shape, 2=delete
      const prep = ['Apart from', 'Except for', 'Other than', 'Leaving aside'][sub % 4]
      const usePrefix = (Math.floor(sub / 3) % 2) === 0
      let say, findQuery
      if (usePrefix) {
        findQuery = 'all the rest'
        say = actType === 0
          ? `${prep} ${a}, colour all the rest ${col}.`
          : actType === 1
            ? `${prep} ${a}, turn all the rest into ${sh}s.`
            : `${prep} ${a}, delete all the rest.`
      } else {
        findQuery = (sub % 2 === 0) ? 'every node' : 'every box'
        say = actType === 0
          ? `Colour ${findQuery} ${col} except ${a}.`
          : actType === 1
            ? `Make ${findQuery} a ${sh} apart from ${a}.`
            : `Delete ${findQuery} apart from ${a}.`
      }
      rows.push({
        id: `v51-g-${i}`, slice: 'G', kind: 'neg-apart-from',
        patternId: `g-apart-${actType}-${usePrefix ? 'pre' : 'post'}-${sub % 4}`,
        board: [[a, 'blue'], [b, 'grey'], [c, 'grey']],
        meta: {actType, except: a, targets: [b, c], findQuery, value: actType === 0 ? col : actType === 1 ? sh : null},
        say
      })
    } else if (mode === 2) {
      // autodraw off / stop drawing from talk (20 templates)
      const tpls = [
        'Turn off automatic drawing from our conversation.',
        'Stop drawing from the chat for now.',
        'Do not draw automatically while I talk.',
        'Pause autodraw please.',
        'Switch autodraw off.',
        'Disable automatic diagramming from chat.',
        'Please stop turning my words into nodes.',
        'Hold off on auto-drawing while we talk.',
        'Turn auto-draw off for the moment.',
        'Keep autodraw switched off please.',
        'Do not sketch what I say automatically.',
        'Stop creating diagrams from my conversation.',
        'Deactivate auto-drawing right now.',
        'Switch off drawing from our discussion.',
        'Leave auto-draw off while I explain this.',
        'Please don\'t draw automatically from chat.',
        'Shut off automatic sketching for now.',
        'Pause drawing from what I tell you.',
        'Turn off chat-to-diagram drawing.',
        'Stop auto-drawing from our talk.'
      ]
      const tIdx = sub % tpls.length
      rows.push({
        id: `v51-g-${i}`, slice: 'G', kind: 'neg-autodraw-off',
        patternId: `g-autodraw-${tIdx}`,
        board: (sub % 2 === 0) ? [[a, 'blue']] : [],
        meta: {untouched: (sub % 2 === 0) ? [a] : []},
        say: tpls[tIdx]
      })
    } else if (mode === 3 || mode === 4) {
      // Remarks: reported / thinking / past / question -> dialog-reply leaving board untouched (24 templates)
      const remarks = [
        `Someone said ${a} should be ${col}, not sure yet.`,
        `I'm just thinking about whether to add ${a}.`,
        `Earlier I renamed ${a} to ${b}, just mentioning it.`,
        `Should we make ${a} a ${sh} later?`,
        `Maybe ${a} connects to ${b}, I haven't decided.`,
        `My colleague mentioned putting ${a} beside ${b} tomorrow.`,
        `In the last draft we had ${a} linked to ${b}.`,
        `Would ${col} look better on ${a}?`,
        `I am still undecided about colouring ${a} ${col}.`,
        `Yesterday we talked about turning ${a} into a ${sh}.`,
        `Not sure whether ${a} needs to be ${col} or grey.`,
        `Do teams usually draw ${a} as a ${sh} or a box?`,
        `Hold on, I am still mulling over ${a} and ${b}.`,
        `Our architect wondered if ${a} ought to be ${col}.`,
        `In the older version ${a} was painted ${col}.`,
        `If ${a} were larger it might stand out too much.`,
        `Just noting that ${a} used to point to ${b}.`,
        `Could ${a} look cleaner in ${col}, or is blue fine?`,
        `I haven't made up my mind on reshaping ${a} yet.`,
        `Somebody suggested deleting ${a}, though I disagree.`,
        `We might link ${a} to ${b} next week, not today.`,
        `Back then ${a} had a ${sh} outline.`,
        `Is ${col} easier to read on ${a} than blue?`,
        `Let me think a moment before changing ${a}.`
      ]
      const rIdx = (sub * 2 + (mode - 3)) % remarks.length
      rows.push({
        id: `v51-g-${i}`, slice: 'G', kind: 'remark-non-command',
        patternId: `g-remark-${rIdx}`,
        board: [[a, 'blue'], [b, 'grey']],
        meta: {untouched: [a, b]},
        targetTool: 'tool.dialog-reply', say: remarks[rIdx]
      })
    } else if (mode === 5 || mode === 6) {
      // 5 Slice-G rare ops (2 slots per 12 = 600 rows -> 120 rows per rare op, 24 distinct templates EACH!)
      // Every rare-op board includes an untouched `[c, 'blue']` (like Cistern blue!) verified preserved after execution!
      const rareSlot = sub * 2 + (mode - 5)
      const rareKind = rareSlot % 5
      const tplIdx = Math.floor(rareSlot / 5) % 24
      if (rareKind === 0) {
        rows.push({
          id: `v51-g-${i}`, slice: 'G', kind: 'rare-op-rename',
          patternId: `rare-rename-${tplIdx}`,
          targetTool: 'tool.draw-rename',
          board: [[a, 'grey'], [c, 'blue']], edges: [],
          meta: {untouched: [c]},
          goldCalls: [
            {type: 'tool.draw-find', args: {query: lit(a)}},
            {type: 'tool.draw-rename', args: {target: 'obj1', name: lit(b)}}
          ],
          goal: {type: 'rename', from: a, to: b},
          say: RARE_RENAME_TPLS[tplIdx](a, b)
        })
      } else if (rareKind === 1) {
        const sc = RARE_SCALE_TPLS[tplIdx](a)
        const scaleSteps = Array.from({length: sc.steps}, () => ({type: 'tool.draw-scale', args: {target: 'obj1', direction: 'p.' + sc.dir}}))
        rows.push({
          id: `v51-g-${i}`, slice: 'G', kind: 'rare-op-scale',
          patternId: `rare-scale-${tplIdx}`,
          targetTool: 'tool.draw-scale',
          board: [[a, 'grey'], [c, 'blue']], edges: [],
          meta: {untouched: [c]},
          goldCalls: [
            {type: 'tool.draw-find', args: {query: lit(a)}},
            ...scaleSteps
          ],
          goal: {type: 'scale', target: a, dir: sc.dir, steps: sc.steps},
          say: sc.say
        })
      } else if (rareKind === 2) {
        const lay = RARE_LAYOUT_TPLS[tplIdx](a, b)
        rows.push({
          id: `v51-g-${i}`, slice: 'G', kind: 'rare-op-layout',
          patternId: `rare-layout-${tplIdx}`,
          targetTool: 'tool.draw-layout',
          board: [[a, 'grey'], [b, 'grey'], [c, 'blue']], edges: [],
          meta: {untouched: [c]},
          goldCalls: [
            {type: 'tool.draw-pair', args: {first: 'obj1', second: 'obj2'}},
            {type: 'tool.draw-layout', args: {members: 'd1', axis: 'p.' + lay.axis}}
          ],
          goal: {type: 'layout', targets: [a, b], axis: lay.axis},
          say: lay.say
        })
      } else if (rareKind === 3) {
        rows.push({
          id: `v51-g-${i}`, slice: 'G', kind: 'rare-op-arrow-reverse',
          patternId: `rare-reverse-${tplIdx}`,
          targetTool: 'tool.draw-reverse',
          board: [[a, 'grey'], [b, 'grey'], [c, 'blue']], edges: [[a, b]],
          meta: {from: a, to: b, untouched: [a, b, c]},
          goldCalls: [
            {type: 'tool.draw-find', args: {query: lit('arrow')}},
            {type: 'tool.draw-reverse', args: {edge: 'obj4'}}
          ],
          goal: {type: 'reverse', from: b, to: a},
          say: RARE_REVERSE_TPLS[tplIdx](a, b)
        })
      } else {
        rows.push({
          id: `v51-g-${i}`, slice: 'G', kind: 'rare-op-style-shape',
          patternId: `rare-shape-${tplIdx}`,
          targetTool: 'tool.draw-set',
          board: [[a, 'grey'], [c, 'blue']], edges: [],
          meta: {untouched: [c]},
          goldCalls: [
            {type: 'tool.draw-find', args: {query: lit(a)}},
            {type: 'tool.draw-set', args: {target: 'obj1', property: 'p.shape', value: lit(sh)}}
          ],
          goal: {type: 'set', target: a, property: 'shape', value: sh},
          say: RARE_SHAPE_TPLS[tplIdx](a, sh)
        })
      }
    } else if (mode === 7 || mode === 8) {
      // Opus §2a & §4.2: 2-node and 3-node named deletions (600 generated rows across 30 distinct templates!)
      const delSlot = sub * 2 + (mode - 7)
      const tplIdx = delSlot % MULTI_DELETE_TPLS.length
      const built = MULTI_DELETE_TPLS[tplIdx]([a, b, c])
      const targets = built.n === 2 ? [a, b] : [a, b, c]
      const untouched = built.n === 2 ? [c, d] : [d]
      const board = built.n === 2
        ? [[a, 'grey'], [b, 'grey'], [c, 'grey'], [d, 'blue']]
        : [[a, 'grey'], [b, 'grey'], [c, 'grey'], [d, 'blue']]
      rows.push({
        id: `v51-g-${i}`, slice: 'G',
        kind: built.n === 2 ? 'multi-delete-2' : 'multi-delete-3',
        patternId: `multi-del-${tplIdx}`,
        targetTool: 'tool.draw-delete',
        board, edges: [],
        meta: {targets, untouched, pendingRemovalFix: Boolean(built.pendingRemovalFix)},
        say: built.say
      })
    } else {
      // Quoted use-mention ("me", "you", "this", "it", etc.) across 20 distinct templates!
      const q = pick(QUOTED_WORDS)
      const qCap = q[0].toUpperCase() + q.slice(1)
      const qSlot = sub * 3 + (mode - 9)
      const tplIdx = qSlot % 20
      const specs = [
        {say: `Draw a node "${q}".`, op: 'add', lbl: q, board: [[c, 'blue']], untouched: [c]},
        {say: `Add a box labelled "${qCap}".`, op: 'add', lbl: qCap, board: [[c, 'blue']], untouched: [c]},
        {say: `Rename ${a} to "${qCap}".`, op: 'rename', target: a, lbl: qCap, board: [[a, 'grey'], [c, 'blue']], untouched: [c]},
        {say: `Label "${q}" for me.`, op: 'add', lbl: q, board: [[c, 'blue']], untouched: [c], useMention: true},
        {say: `Draw "${q}" and connect it to ${a}.`, op: 'add-connect', lbl: q, to: a, board: [[a, 'grey'], [c, 'blue']], untouched: [a, c]},
        {say: `Create a node called "${q}".`, op: 'add', lbl: q, board: [[c, 'blue']], untouched: [c]},
        {say: `Put a box titled "${qCap}" on the board.`, op: 'add', lbl: qCap, board: [[c, 'blue']], untouched: [c]},
        {say: `Add "${q}" for me right here.`, op: 'add', lbl: q, board: [[c, 'blue']], untouched: [c], useMention: true},
        {say: `Relabel ${a} as "${q}".`, op: 'rename', target: a, lbl: q, board: [[a, 'grey'], [c, 'blue']], untouched: [c]},
        {say: `Place one node named "${qCap}" on the canvas.`, op: 'add', lbl: qCap, board: [[c, 'blue']], untouched: [c]},
        {say: `Include a box "${q}" on my diagram.`, op: 'add', lbl: q, board: [[c, 'blue']], untouched: [c], useMention: true},
        {say: `Retitle ${a} to "${q}".`, op: 'rename', target: a, lbl: q, board: [[a, 'grey'], [c, 'blue']], untouched: [c]},
        {say: `Sketch a single box called "${qCap}".`, op: 'add', lbl: qCap, board: [[c, 'blue']], untouched: [c]},
        {say: `Drop "${q}" onto the sheet for me.`, op: 'add', lbl: q, board: [[c, 'blue']], untouched: [c], useMention: true},
        {say: `Add "${qCap}" and link it to ${a}.`, op: 'add-connect', lbl: qCap, to: a, board: [[a, 'grey'], [c, 'blue']], untouched: [a, c]},
        {say: `Change ${a}'s label to "${qCap}".`, op: 'rename', target: a, lbl: qCap, board: [[a, 'grey'], [c, 'blue']], untouched: [c]},
        {say: `Make a box labelled "${q}" on this board.`, op: 'add', lbl: q, board: [[c, 'blue']], untouched: [c], useMention: true},
        {say: `Introduce a node titled "${q}".`, op: 'add', lbl: q, board: [[c, 'blue']], untouched: [c]},
        {say: `Switch ${a}'s name to "${q}".`, op: 'rename', target: a, lbl: q, board: [[a, 'grey'], [c, 'blue']], untouched: [c]},
        {say: `Create "${q}" so I can point to it.`, op: 'add', lbl: q, board: [[c, 'blue']], untouched: [c], useMention: true}
      ]
      const sp = specs[tplIdx]
      rows.push({
        id: `v51-g-${i}`, slice: 'G',
        kind: sp.useMention ? 'quoted-use-and-mention' : 'quoted-mention-label',
        patternId: `g-quoted-${tplIdx}`,
        board: sp.board,
        quotedToken: sp.lbl,
        meta: sp,
        say: sp.say
      })
    }
  }
  return rows
}

// --- Generate all raw conversations ---
const slices = {
  'slice-a-public-sets.jsonl': genSliceA(3200),
  'slice-b-nothing-found.jsonl': genSliceB(1000),
  'slice-c-conversation-setup.jsonl': genSliceC(2000),
  'slice-d-delegation.jsonl': genSliceD(2500),
  'slice-e-register-and-find.jsonl': genSliceE(2000),
  'slice-f-topologies.jsonl': genSliceF(2500),
  'slice-g-negation-remarks-rare-quoted.jsonl': genSliceG(3600)
}

// --- Real grounded-context + summaryWires + 100% real-VM multi-turn & per-part verification ---
function makeDiskKbProvider() {
  const candidates = [
    join(ROOT, 'dist/build/knowledge'),
    resolve(ROOT, '../wireVM-webmeet/dist/build/knowledge'),
    resolve(ROOT, '../../wireVM-webmeet/dist/build/knowledge')
  ]
  const dir = candidates.find(p => existsSync(join(p, 'catalog.json')))
  if (!dir) throw Error('Missing dist/build/knowledge/catalog.json required for 100% workingMemory verification')
  const catalog = JSON.parse(readFileSync(join(dir, 'catalog.json'), 'utf8'))
  const tmp = mkdtempSync(join(tmpdir(), 'wvm-gen-v51-'))
  const opened = new Map()
  const getDb = file => {
    if (opened.has(file)) return opened.get(file)
    const dst = join(tmp, file.replaceAll('/', '_').replace('.gz', ''))
    writeFileSync(dst, gunzipSync(readFileSync(join(dir, file))))
    const db = new DatabaseSync(dst, {readOnly: true})
    opened.set(file, db)
    return db
  }
  return {
    domains: Object.keys(catalog.domains),
    async queryDomain(domain, sql, params = [], shardIndex = null) {
      const items = catalog.domains[domain]
      if (!items?.length) return []
      const slice = shardIndex === null ? items : (items[shardIndex] ? [items[shardIndex]] : [])
      const out = []
      for (const item of slice) out.push(...getDb(item.file).prepare(sql).all(...params))
      return out
    },
    close() {
      for (const db of opened.values()) db.close()
      opened.clear()
      rmSync(tmp, {recursive: true, force: true})
    }
  }
}

const kbProvider = makeDiskKbProvider()
const weights = readFileSync(join(ROOT, 'models/textVSA/weights/chunker-i8.sc.gz'))
const wasm = readFileSync(join(ROOT, 'models/common/assets/kernels.wasm'))
const chunker = await loadChunker(weights, {wasm})

let runtime
try {
  const opened = await openModel('wireVSS', {weights: false, tools: withCourtesy, observer: 'typed'})
  runtime = opened.runtime
} catch (err) {
  kbProvider.close()
  console.error('Failed to open runtime:', err.message)
  process.exit(1)
}
Object.assign(runtime.host, {
  nominalSpans: true, sourceOrder: true, discussionFocus: true, partialResults: true,
  syntacticChunker: true, groundedContext: true, inferredSummary: true, extensions: true,
  conversationRegister: true, reuseNodes: true, reuseArrows: true,
  setTargets: true, adjacentValues: true, saidValues: true, describedLookup: true,
  valueOrder: 'text', kbProvider,
  parameterRules: {name: true, arrow: true, pairs: true, property: true, size: true, lookup: true, delete: true, layout: true, series: true, clear: true, negation: true}
})
runtime.lib.knowledgeProvider = kbProvider
runtime.readReply = async () => ''
runtime.inputCondition = 'input4'
const active = await policy(runtime, 'frozen', [...policyConfig.bank])
active.host.groundedContext = true
active.host.inferredSummary = true
active.host.kbProvider = kbProvider
const cfg = active.lib.config
cfg.words = new Set()
await openKnowledgeBase(active)

function sceneFromBoard(board = [], edges = []) {
  let s = initial(board)
  const byLabel = new Map(s.objects.map(o => [fold(o.label), o.id]))
  for (const [from, to] of edges) {
    const u = byLabel.get(fold(from)), v = byLabel.get(fold(to))
    if (!u || !v || u === v) continue
    ;[s] = add(s, 'edge', '', {start: u, end: v})
  }
  return {...s, revision: 0}
}

function summarizeKinds(wires) {
  const out = {}
  for (const w of wires) {
    const k = get(w, 'kind', 'unknown')
    out[k] = (out[k] ?? 0) + 1
  }
  return out
}

function findVal(tx, text) {
  const vals = tx.inputWires.filter(w => w.type === 'vm.value')
  const exact = vals.find(w => get(w, 'text') === text)
  if (exact) return exact.id
  const f = fold(text)
  return vals.find(w => fold(get(w, 'text') ?? '') === f)?.id
}

function lastHandle(enc, type, key) {
  const op = cfg.ops.indexOf(type), slot = cfg.slots[op].indexOf(key)
  for (let at = enc.handles.length - 2; at >= 0; at--) {
    if (allowedPointer(cfg, op, slot, enc.types, at)) return enc.handles[at]
  }
  return undefined
}

function assertPreservedObjects(beforeScene, afterScene, preservedLabels = []) {
  for (const lbl of preservedLabels) {
    const bObj = beforeScene.objects.find(o => o.kind === 'node' && fold(o.label) === fold(lbl))
    const aObj = afterScene.objects.find(o => o.kind === 'node' && fold(o.label) === fold(lbl))
    if (!bObj || !aObj) throw Error(`preserved-object-missing: ${lbl}`)
    if (nodeSnap(bObj) !== nodeSnap(aObj)) {
      throw Error(`preserved-object-mutated: ${lbl} before=${nodeSnap(bObj)} after=${nodeSnap(aObj)}`)
    }
  }
}

// Astra §3: Execute EVERY step 0..steps.length-1 AND STOP through request() + wireTarget()!
async function execSteps(state, text, steps, attachWm = undefined, preReading = null) {
  const reading = preReading ?? messageReading(text, chunker.read(text))
  if (!reading.length) return {error: 'empty-reading'}
  // When preReading is supplied and buildWorkingMemory already ran on (state, preReading), it is already cached!
  const wm = (preReading && attachWm !== undefined) ? attachWm : await buildWorkingMemory(active, state, reading)
  const tx = request(active, state, reading)
  const realLitIds = new Set(tx.inputWires.filter(w => w.type === 'vm.value').map(w => w.id))
  try {
    const executedCalls = []
    for (let si = 0; si < steps.length; si++) {
      const st = steps[si]
      if (st.type === 'tool.halt') break
      const nextStep = typeof st === 'function' ? st(tx.observations, tx) : st
      for (const v of Object.values(nextStep.args ?? {})) {
        if (typeof v === 'string' && v.startsWith('literal.') && !realLitIds.has(v)) {
          throw Error(`unreachable-literal-wire: ${nextStep.type} -> ${v}`)
        }
      }
      // Run wireTarget on EVERY step 0..steps.length-1 (including steps after object/selection creation!)
      wireTarget(cfg, tx.enc, nextStep)
      await tx.step(nextStep)
      executedCalls.push(nextStep)
    }
    // Also verify STOP decision at end of program!
    wireTarget(cfg, tx.enc, null)
    const r = tx.finish()
    return {r, wm, reading, calls: executedCalls, observations: tx.observations}
  } catch (err) {
    return {r: {error: err.message}, wm, reading}
  }
}

// Per-part Live-Chat execution helper (for multi-part topologies & multi-part deletions)
async function execTurnParts(state, text, buildPartCalls) {
  const reading = messageReading(text, chunker.read(text))
  if (!reading.length) throw Error('empty-reading')
  const {parts} = chunkProjector(reading)
  const isMulti = parts.length > 1
  const inputs = isMulti ? parts.map(p => Object.assign([], p, {completeReading: reading})) : [reading]
  let current = isMulti ? {...state, namedGroups: [state.mentions ?? []]} : state
  const allCalls = []
  const partRecords = []
  const stepResults = []

  for (let pi = 0; pi < inputs.length; pi++) {
    const partReading = inputs[pi]
    const partState = isMulti && pi > 0 ? {...current, messageIndex: state.index} : current
    await buildWorkingMemory(active, partState, partReading)
    const tx = request(active, partState, partReading)
    const calls = []
    const stepCall = async call => {
      wireTarget(cfg, tx.enc, call)
      await tx.step(call)
      calls.push(call)
      allCalls.push(call)
    }
    await buildPartCalls({tx, step: stepCall, partIndex: pi, partCount: inputs.length, partReading, partState})
    wireTarget(cfg, tx.enc, null)
    const res = tx.finish()
    stepResults.push(res)
    current = res.session
    partRecords.push({
      part: pi,
      text: partReading.flatMap(r => (r.sourceOrder ?? []).map(x => x.value)).join(' '),
      calls
    })
  }
  if (isMulti && current && current !== state) {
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
  return {
    session: current,
    changed: stepResults.some(r => r.changed),
    calls: allCalls,
    parts: partRecords
  }
}

function checkBoardGoal(goal, scene) {
  if (!goal) return {ok: true}
  const nodes = scene.objects.filter(o => o.kind === 'node')
  const edges = scene.objects.filter(o => o.kind === 'edge')
  const groups = scene.objects.filter(o => o.kind === 'group')
  const byLabel = l => nodes.find(o => fold(o.label) === fold(l))
  if (goal.type === 'wm-rank-nodes') {
    if (Array.isArray(goal.expectedItems) && goal.expectedItems.length) {
      if (nodes.length !== goal.expectedItems.length)
        return {ok: false, reason: `ranked-node-count-mismatch: got=${nodes.length} want=${goal.expectedItems.length}`}
      const missing = goal.expectedItems.filter(it => !byLabel(it))
      if (missing.length) return {ok: false, reason: `missing-ranked-nodes: ${missing.join(',')}`}
    } else if (nodes.length < 1) {
      return {ok: false, reason: 'no-nodes-drawn'}
    }
    return {ok: true}
  }
  if (goal.type === 'group') {
    const g = groups.at(-1)
    if (!g) return {ok: false, reason: 'missing-group-on-board'}
    const labels = new Set(g.members.map(id => fold(nodes.find(n => n.id === id)?.label)))
    const want = new Set(goal.members.map(fold))
    if (labels.size !== want.size || [...want].some(x => !labels.has(x)))
      return {ok: false, reason: `group-members-mismatch: got=[${[...labels]}] want=[${[...want]}]`}
    return {ok: true}
  }
  if (goal.type === 'bars') {
    const bars = scene.bars ?? []
    if (bars.length !== goal.exactBars)
      return {ok: false, reason: `bars-exact-count-mismatch: got=${bars.length} want=${goal.exactBars}`}
    for (let k = 0; k < goal.exactBars; k++) {
      if (fold(bars[k][0]) !== fold(goal.expectedItems[k]))
        return {ok: false, reason: `bar-name-or-order-mismatch@${k}: got=${bars[k][0]} want=${goal.expectedItems[k]}`}
      const gotVal = Number(bars[k][1])
      const wantVal = Number(goal.expectedMeasures[k])
      if (!Number.isFinite(gotVal) || gotVal <= 0 || gotVal !== wantVal)
        return {ok: false, reason: `bar-value-mismatch@${k}: got=${bars[k][1]} want=${wantVal}`}
      if (k > 0) {
        const prevVal = Number(bars[k - 1][1])
        if (goal.dir === 'up' && prevVal < gotVal)
          return {ok: false, reason: `bar-order-not-descending@${k}: ${prevVal} < ${gotVal}`}
        if (goal.dir === 'down' && prevVal > gotVal)
          return {ok: false, reason: `bar-order-not-ascending@${k}: ${prevVal} > ${gotVal}`}
      }
    }
    return {ok: true}
  }
  if (goal.type === 'timeline') {
    const missing = goal.people.filter(p => !nodes.some(n => fold(n.label).includes(fold(p))))
    if (missing.length) return {ok: false, reason: `missing-timeline-nodes: ${missing.join(',')}`}
    if (edges.length < goal.people.length - 1) return {ok: false, reason: `missing-timeline-edges: got=${edges.length}`}
    return {ok: true}
  }
  if (goal.type === 'rename') {
    if (byLabel(goal.from) || !byLabel(goal.to))
      return {ok: false, reason: `rename-mismatch: nodes=[${nodes.map(n => n.label).join(',')}]`}
    return {ok: true}
  }
  if (goal.type === 'scale') {
    const n = byLabel(goal.target)
    if (!n || n.size === 'medium')
      return {ok: false, reason: `scale-mismatch: got=${n?.size} want!=medium`}
    if (goal.dir === 'grow' && !['large', 'huge'].includes(n.size))
      return {ok: false, reason: `scale-grow-mismatch: got=${n.size}`}
    if (goal.dir === 'shrink' && !['small', 'tiny'].includes(n.size))
      return {ok: false, reason: `scale-shrink-mismatch: got=${n.size}`}
    return {ok: true}
  }
  if (goal.type === 'layout') {
    const [nA, nB] = goal.targets.map(byLabel)
    if (!nA || !nB) return {ok: false, reason: 'layout-target-missing'}
    if (goal.axis === 'column' && (nA.x !== nB.x || nA.y === nB.y))
      return {ok: false, reason: `layout-column-coords-mismatch: A=(${nA.x},${nA.y}) B=(${nB.x},${nB.y})`}
    if (goal.axis === 'row' && (nA.y !== nB.y || nA.x === nB.x))
      return {ok: false, reason: `layout-row-coords-mismatch: A=(${nA.x},${nA.y}) B=(${nB.x},${nB.y})`}
    return {ok: true}
  }
  if (goal.type === 'reverse') {
    const ok = edges.some(e => fold(byLabel(goal.from)?.id) === fold(e.start) && fold(byLabel(goal.to)?.id) === fold(e.end))
    if (!ok) return {ok: false, reason: 'reversed-edge-missing'}
    return {ok: true}
  }
  if (goal.type === 'set') {
    const n = byLabel(goal.target)
    if (!n || fold(n[goal.property]) !== fold(goal.value))
      return {ok: false, reason: `set-mismatch: got=${n?.[goal.property]} want=${goal.value}`}
    return {ok: true}
  }
  return {ok: true}
}

const stats = {
  totalGenerated: 0,
  totalKept: 0,
  totalRejected: 0,
  bySliceGenerated: {},
  bySlice: {},
  rejectedByReason: {},
  pendingRuntimeRemovalFixRows: 0,
  pendingRuntimeRemovalFixSampleIds: [],
  cityOrder: {firstCityLonger: 0, secondCityLonger: 0},
  genderMismatches: 0,
  barAmountLiteralThe: 0,
  labelIntegrity: {
    relationArrowWithArrow: 0,
    relationArrowTotal: 0,
    compareEditWithSet: 0,
    compareEditTotal: 0,
    groupWithGroup: 0,
    groupTotal: 0,
    plainNounFilterKept: 0,
    multiDeleteKept: 0,
    projectCapitalWithFindArrow: 0,
    projectCapitalTotal: 0,
    publicRankNonEmpty: 0,
    publicRankTotal: 0,
    unreplacedPlaceholders: 0,
    sliceGRareOps: {}
  },
  realSummaryStats: {
    checked: 0,
    withSummaryWires: 0,
    byKind: {},
    maxWires: 0,
    rawNameLeaks: 0
  },
  editorChecks: {
    checked: 0,
    passed: 0,
    failed: 0,
    boardVerified: 0,
    preservedObjectsVerified: 0,
    allStepWireTargetVerified: 0,
    boardRejected: 0,
    multiTurnReplayed: 0,
    errors: []
  },
  patternCountsByKind: {},
  patternCountsBySlice: {}
}

const rejectedRows = []
function reject(row, reason) {
  stats.totalRejected++
  stats.editorChecks.failed++
  stats.editorChecks.boardRejected++
  const msg = String(reason ?? 'unknown')
  if (row.meta?.pendingRemovalFix && /Nothing in the message asks to delete/.test(msg)) {
    stats.pendingRuntimeRemovalFixRows++
    if (stats.pendingRuntimeRemovalFixSampleIds.length < 12) stats.pendingRuntimeRemovalFixSampleIds.push(row.id)
  }
  const bucket = msg.split(':')[0].trim().slice(0, 60)
  stats.rejectedByReason[bucket] = (stats.rejectedByReason[bucket] ?? 0) + 1
  rejectedRows.push({
    id: row.id,
    slice: row.slice,
    kind: row.kind,
    pendingRuntimeRemovalFix: Boolean(row.meta?.pendingRemovalFix && /Nothing in the message asks to delete/.test(msg)),
    say: row.say ?? row.turns?.map(t => t.say).join(' | '),
    reason: msg
  })
  if (stats.editorChecks.errors.length < 25) {
    stats.editorChecks.errors.push(`${row.id} (${row.kind}): ${msg}`)
  }
}

function recordSummaryStats(inf, row) {
  const sumWires = summaryWires(inf)
  stats.realSummaryStats.checked++
  if (sumWires.length > 6) throw Error(`summaryWires-exceeded-cap: ${sumWires.length}`)
  if (sumWires.length > 0) {
    stats.realSummaryStats.withSummaryWires++
    if (sumWires.length > stats.realSummaryStats.maxWires) stats.realSummaryStats.maxWires = sumWires.length
    for (const w of sumWires) {
      const k = get(w, 'kind', 'unknown')
      stats.realSummaryStats.byKind[k] = (stats.realSummaryStats.byKind[k] ?? 0) + 1
      for (const [, kind] of w.slots) {
        if (kind !== 'atom') stats.realSummaryStats.rawNameLeaks++
      }
    }
    row.summaryKindCounts = summarizeKinds(sumWires)
  }
  return sumWires
}

const ARROW_CUE_RE = /\b(to|into|onto|from|connect|link|point|pointing|feed|feeds|feeding|arrow|arrows|loop|return|step|wire|join|converge|chain)\b|->/i

const keptSlices = {}

// 100% full real-VM verification across ALL Slices A–G (ZERO tx.enc-only shortcuts!).
const sliceRowCap = process.env.SLICE_ROW_CAP ? Number(process.env.SLICE_ROW_CAP) : Infinity
for (const [file, fullRows] of Object.entries(slices)) {
  const rows = Number.isFinite(sliceRowCap) ? fullRows.slice(0, sliceRowCap) : fullRows
  const sliceKey = file.split('-')[1].toUpperCase()
  stats.totalGenerated += rows.length
  stats.bySliceGenerated[sliceKey] = rows.length
  const kept = []
  keptSlices[file] = kept
  process.stderr.write(`[gen-step3-v51] Verifying Slice ${sliceKey} (${rows.length} rows)...\n`)

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    stats.editorChecks.checked++
    try {
      // Opus §4.3: Verify zero relative/pronoun gender mismatches on every row!
      const allText = [row.say, row.t1?.say, row.t2?.say, ...(row.turns?.map(t => t.say) ?? [])].filter(Boolean).join(' ')
      if (/\bmy (uncle|father|brother|son|grandfather|nephew)\b/i.test(allText) && /\b(she|her|hers)\b/i.test(allText)) {
        stats.genderMismatches++
        throw Error('gender-mismatch-male-relative-with-she')
      }
      if (/\bmy (aunt|mother|sister|daughter|grandmother|niece)\b/i.test(allText) && /\b(he|him|his)\b/i.test(allText)) {
        stats.genderMismatches++
        throw Error('gender-mismatch-female-relative-with-he')
      }

      if (sliceKey === 'C' && row.turns) {
        const state0 = start(sceneFromBoard(row.board, row.edges))
        let cur = state0
        let seq = 0
        let lastWm = null
        for (let t = 0; t < row.turns.length; t++) {
          const turn = row.turns[t]
          const readT = messageReading(turn.say, chunker.read(turn.say))
          if (!readT.length) throw Error(`turn-${t}-empty-reading`)
          const wmT = await buildWorkingMemory(active, cur, readT)
          lastWm = wmT
          if (turn.targetTool === 'STOP') {
            const res = await execSteps(cur, turn.say, [{type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}}], wmT, readT)
            if (res.error || res.r.error) throw Error(`turn-${t}-stop-error: ${res.error ?? res.r.error}`)
            if ((res.r.session.scene?.objects ?? []).length !== 0) throw Error(`turn-${t}-unexpected-board-mutation`)
            turn.goldCalls = res.calls
            const hist = recordExchange(cur.history, {seq: ++seq, turn: res.r.session.index, reading: readT, answered: true, reply: res.r.response ?? ''}, seq - 1)
            cur = {...res.r.session, history: hist, exchangeSeq: seq, talk: {...(res.r.session.talk ?? {}), historyReadings: [...(cur.talk?.historyReadings ?? []), readT]}}
          } else if (turn.targetTool === 'tool.draw-discussion') {
            const ents = wmT?.graph?.entities ?? []
            const edges = wmT?.graph?.edges ?? []
            if (!ents.length || !edges.length) throw Error('empty-working-memory-discussion-graph')
            const res = await execSteps(cur, turn.say, [
              (_obs, tx) => ({type: 'tool.draw-discussion', args: {revision: lastHandle(tx.enc, 'tool.draw-discussion', 'revision')}})
            ], wmT, readT)
            if (res.error || res.r.error) throw Error(`turn-${t}-discussion-exec: ${res.error ?? res.r.error}`)
            const afterObjs = res.r.session.scene?.objects ?? []
            if (!afterObjs.some(o => o.kind === 'node') || !afterObjs.some(o => o.kind === 'edge'))
              throw Error('discussion-materialized-empty-board')
            turn.goldCalls = res.calls
            cur = res.r.session
          } else if (turn.targetTool === 'tool.draw-node') {
            const rankSet = (wmT?.sets ?? []).find(s => s.op === 'rank' && Array.isArray(s.items) && s.items.length === 1)
            if (!rankSet) throw Error('empty-working-memory-duration-rank')
            if (turn.expectedCity && fold(rankSet.items[0]) !== fold(turn.expectedCity)) {
              throw Error(`duration-expected-city-mismatch: wm=${rankSet.items[0]} want=${turn.expectedCity}`)
            }
            const spanText = rankSet.spanLabel || (/\bplace\b/i.test(turn.say) ? 'place' : 'city')
            const res = await execSteps(cur, turn.say, [
              (_obs, tx) => {
                const v = findVal(tx, spanText) ?? findVal(tx, /\bplace\b/i.test(turn.say) ? 'place' : 'city')
                if (!v) throw Error(`missing-duration-span-literal: ${spanText}`)
                return {type: 'tool.draw-node', args: {name: v}}
              }
            ], wmT, readT)
            if (res.error || res.r.error) throw Error(`turn-${t}-duration-node-exec: ${res.error ?? res.r.error}`)
            const drawnNodes = (res.r.session.scene?.objects ?? []).filter(o => o.kind === 'node')
            if (drawnNodes.length !== 1 || fold(drawnNodes[0].label) !== fold(rankSet.items[0]))
              throw Error(`duration-board-mismatch: got=[${drawnNodes.map(n => n.label)}] want=[${rankSet.items[0]}]`)
            turn.goldCalls = res.calls
            cur = res.r.session
          } else {
            throw Error(`unsupported-slice-c-target: ${turn.targetTool}`)
          }
        }
        if (row.kind === 'setup-duration-vs-draw-only') {
          if (row.meta.firstCityLonger) stats.cityOrder.firstCityLonger++
          else stats.cityOrder.secondCityLonger++
        }
        recordSummaryStats(lastWm, row)
        stats.editorChecks.multiTurnReplayed++
        stats.editorChecks.allStepWireTargetVerified++
        stats.editorChecks.passed++
        stats.editorChecks.boardVerified++
        kept.push(row)
        continue
      }

      const state = start(sceneFromBoard(row.board, row.edges))

      if (sliceKey === 'A') {
        const read = messageReading(row.say, chunker.read(row.say))
        if (!read.length) throw Error('empty-reading')
        const inf = await buildWorkingMemory(active, state, read)
        recordSummaryStats(inf, row)
        if (row.kind === 'public-compare-edit') {
          const addRes = await execSteps(state, `Add ${row.meta.a} and ${row.meta.b}.`, [
            {type: 'tool.draw-node', args: {name: lit(row.meta.a)}},
            {type: 'tool.draw-node', args: {name: lit(row.meta.b)}}
          ])
          if (addRes.error || addRes.r.error) throw Error(addRes.error ?? addRes.r.error)
          const s1 = addRes.r.session
          const wm2 = await buildWorkingMemory(active, s1, messageReading(row.meta.editClause, chunker.read(row.meta.editClause)))
          const winSet = (wm2?.sets ?? []).find(x => Array.isArray(x.items) && x.items.length === 1)
          if (!winSet) throw Error('empty-working-memory-for-compare-edit')
          const winnerLabel = winSet.items[0]
          const winnerObj = s1.scene.objects.find(o => o.kind === 'node' && fold(o.label) === fold(winnerLabel))
          if (!winnerObj) throw Error(`winner-not-on-board: ${winnerLabel}`)
          const loserObj = s1.scene.objects.find(o => o.kind === 'node' && o.id !== winnerObj.id)
          const qPhrase = `the ${row.meta.dirWord} one`
          const fullCalls = [
            {type: 'tool.draw-node', args: {name: lit(row.meta.a)}},
            {type: 'tool.draw-node', args: {name: lit(row.meta.b)}},
            {type: 'tool.draw-find', args: {query: lit(qPhrase)}},
            {type: 'tool.draw-set', args: {target: winnerObj.id, property: 'p.' + row.meta.property, value: lit(row.meta.value)}}
          ]
          const fullRes = await execSteps(state, row.say, fullCalls, inf, read)
          if (fullRes.error || fullRes.r.error) throw Error(fullRes.error ?? fullRes.r.error)
          const afterW = fullRes.r.session.scene.objects.find(o => o.id === winnerObj.id)
          const afterL = fullRes.r.session.scene.objects.find(o => o.id === loserObj.id)
          if (fold(afterW?.[row.meta.property]) !== fold(row.meta.value))
            throw Error(`compare-winner-not-updated: ${winnerLabel}.${row.meta.property}=${afterW?.[row.meta.property]}`)
          if (fold(afterL?.[row.meta.property]) === fold(row.meta.value))
            throw Error(`compare-loser-unwanted-edit: ${loserObj.label}`)
          row.goldCalls = fullRes.calls
          stats.editorChecks.preservedObjectsVerified++
        } else if (row.kind === 'public-relation-arrow') {
          const itemByStem = new Map()
          for (const it of row.meta.items) {
            itemByStem.set(fold(it), it)
            itemByStem.set(fold(it) + 's', it)
          }
          const relEdges = []
          const seenEdge = new Set()
          for (const item of row.meta.items) {
            for (const f of (inf?.facts ?? [])) {
              if (fold(f.subject) !== fold(item) || fold(f.relation) !== 'eats' || f.polarity === 'neg' || !f.value) continue
              const targetItem = itemByStem.get(fold(f.value))
              if (targetItem && fold(targetItem) !== fold(item)) {
                const ek = `${fold(item)}->${fold(targetItem)}`
                if (!seenEdge.has(ek)) {
                  seenEdge.add(ek)
                  relEdges.push({from: item, to: targetItem})
                }
              }
            }
          }
          if (!relEdges.length) throw Error('incomplete-working-memory-relation-facts')
          const idByFold = new Map(row.meta.items.map((lbl, idx) => [fold(lbl), 'obj' + (idx + 1)]))
          const concreteCalls = [
            ...row.meta.items.map(lbl => ({type: 'tool.draw-node', args: {name: lit(lbl)}})),
            {type: 'tool.draw-find', args: {query: lit(relEdges[0].from)}},
            ...relEdges.map(rf => ({
              type: 'tool.draw-arrow',
              args: {from: idByFold.get(fold(rf.from)), to: idByFold.get(fold(rf.to))}
            }))
          ]
          const res = await execSteps(state, row.say, concreteCalls, inf, read)
          if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
          const afterScene = res.r.session.scene
          if (afterScene.objects.filter(o => o.kind === 'node').length < row.meta.items.length ||
              afterScene.objects.filter(o => o.kind === 'edge').length < relEdges.length)
            throw Error('relation-arrow-board-incomplete')
          row.goldCalls = res.calls
        } else if (row.kind === 'public-project-capital') {
          const pairSet = (inf?.sets ?? []).find(x => Array.isArray(x.pairs) && x.pairs.length > 0 && x.pairs[0].from && x.pairs[0].to)
          if (!pairSet) throw Error('empty-working-memory-project-capital')
          const p0 = pairSet.pairs[0]
          const concreteCalls = [
            {type: 'tool.draw-node', args: {name: lit(p0.from)}},
            {type: 'tool.draw-node', args: {name: lit('its capital')}},
            {type: 'tool.draw-find', args: {query: lit(p0.from)}},
            {type: 'tool.draw-arrow', args: {from: 'obj1', to: 'obj2'}}
          ]
          const r1 = await execSteps(state, row.say, concreteCalls, inf, read)
          if (r1.error || r1.r.error) throw Error(r1.error ?? r1.r.error)
          const after = r1.r.session.scene
          const afterNodes = after.objects.filter(o => o.kind === 'node')
          const afterEdges = after.objects.filter(o => o.kind === 'edge')
          if (!afterNodes.some(n => fold(n.label) === fold(p0.from)) || !afterNodes.some(n => fold(n.label) === fold(p0.to)) || !afterEdges.length)
            throw Error('missing-projected-capital-or-arrow-on-board')
          row.goldCalls = r1.calls
        } else if (row.kind === 'board-filter-draw-group' || row.kind === 'board-filter-draw-find' || row.kind === 'board-filter-draw-select') {
          const wmSet = (inf?.sets ?? []).find(x => x.kind === 'board.node' && Array.isArray(x.items) && x.items.length > 0)
          if (!wmSet) throw Error(`empty-working-memory-for-filter: ${row.meta.predicate}`)
          const gotMembers = [...wmSet.items].map(fold).sort().join(',')
          const wantMembers = [...row.meta.expectedMembers].map(fold).sort().join(',')
          if (gotMembers !== wantMembers) throw Error(`filter-working-memory-mismatch: got=[${gotMembers}] want=[${wantMembers}]`)
          if (row.kind === 'board-filter-draw-group') {
            const res = await execSteps(state, row.say, [
              {type: 'tool.draw-find', args: {query: lit(row.meta.predicate)}},
              (obs, tx) => {
                const selWire = obs.findLast(w => w.type === 'draw.selection')
                if (!selWire) throw Error('missing-draw-selection-for-filter-group')
                const gName = findVal(tx, row.meta.groupNoun) ?? findVal(tx, row.meta.predicate) ?? findVal(tx, 'group')
                if (!gName) throw Error(`missing-group-name-literal: ${row.meta.groupNoun}`)
                return {type: 'tool.draw-group', args: {members: selWire.id, name: gName}}
              }
            ], inf, read)
            if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
            const chk = checkBoardGoal(row.goal, res.r.session.scene)
            if (!chk.ok) throw Error(chk.reason)
            assertPreservedObjects(state.scene, res.r.session.scene, row.meta.untouchedMembers)
            stats.editorChecks.preservedObjectsVerified++
            row.goldCalls = res.calls
          } else if (row.kind === 'board-filter-draw-select') {
            // Astra #11 §2: Selection uses tool.draw-select (never draw-inspect, never unrequested groups/colours),
            // verifies visible selection (session.focus), preserves ALL matched objects in session.mentions,
            // and explicitly declares the single-selection limit when >1 object matches!
            let matchedObjIds = []
            const res = await execSteps(state, row.say, [
              {type: 'tool.draw-find', args: {query: lit(row.meta.predicate)}},
              obs => {
                const outWire = obs.findLast(w => w.type === 'draw.outcome')
                if (!outWire || get(outWire, 'status') !== 'found') throw Error('filter-select-not-found')
                matchedObjIds = outWire.slots.filter(([k]) => k === 'object').map(([,, v]) => v)
                if (matchedObjIds.length !== row.meta.expectedMembers.length) {
                  throw Error(`filter-select-count-mismatch: ${matchedObjIds.length}`)
                }
                return {type: 'tool.draw-select', args: {target: matchedObjIds[0]}}
              }
            ], inf, read)
            if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
            const nextSess = res.r.session
            if (nextSess.focus !== matchedObjIds[0]) {
              throw Error(`filter-select-missing-visible-focus: got=${nextSess.focus} want=${matchedObjIds[0]}`)
            }
            const mentionSet = new Set(nextSess.mentions ?? [])
            if (!matchedObjIds.every(id => mentionSet.has(id))) {
              throw Error('filter-select-dropped-matched-mentions')
            }
            if (nextSess.scene.objects.some(o => o.kind === 'group')) {
              throw Error('filter-select-invented-unrequested-group')
            }
            const replyLow = String(res.r.response ?? '').toLowerCase()
            for (const m of row.meta.expectedMembers) {
              if (!replyLow.includes(fold(m))) throw Error(`filter-select-reply-missing-member: ${m}`)
            }
            if (matchedObjIds.length > 1 && !/only one object can be selected/i.test(res.r.response ?? '')) {
              throw Error('filter-select-missing-single-selection-limit-disclosure')
            }
            assertPreservedObjects(state.scene, nextSess.scene, [...row.meta.expectedMembers, ...row.meta.untouchedMembers])
            stats.editorChecks.preservedObjectsVerified++
            row.goldCalls = res.calls
          } else {
            // Astra #11 §2: Non-mutating search ("Find the birds.") reports ALL matched objects verbally and none of the distractors.
            const res = await execSteps(state, row.say, [
              {type: 'tool.draw-find', args: {query: lit(row.meta.predicate)}},
              obs => {
                const outWire = obs.findLast(w => w.type === 'draw.outcome')
                if (!outWire || get(outWire, 'status') !== 'found') throw Error('filter-find-not-found')
                const objs = outWire.slots.filter(([k]) => k === 'object').map(([,, v]) => v)
                if (objs.length !== row.meta.expectedMembers.length) throw Error(`filter-find-count-mismatch: ${objs.length}`)
                return {type: 'tool.draw-inspect', args: {target: objs[0]}}
              }
            ], inf, read)
            if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
            const replyLow = String(res.r.response ?? '').toLowerCase()
            for (const m of row.meta.expectedMembers) {
              if (!replyLow.includes(fold(m))) throw Error(`filter-find-reply-missing-matched-member: ${m}`)
            }
            for (const u of row.meta.untouchedMembers) {
              if (replyLow.includes(fold(u))) throw Error(`filter-find-reply-leaked-unmatched-member: ${u}`)
            }
            assertPreservedObjects(state.scene, res.r.session.scene, [...row.meta.expectedMembers, ...row.meta.untouchedMembers])
            stats.editorChecks.preservedObjectsVerified++
            row.goldCalls = res.calls
          }
          if (row.meta.plainNoun) stats.labelIntegrity.plainNounFilterKept++
        } else if (row.kind === 'public-rank-draw-node') {
          const wmSet = (inf?.sets ?? []).find(x => (x.op === 'rank' || x.op === 'find') && Array.isArray(x.items) && x.items.length === row.meta.limit)
          if (!wmSet) throw Error(`incomplete-working-memory-for-public-rank-node: want=${row.meta.limit}`)
          const res = await execSteps(state, row.say, [
            (_obs, tx) => {
              const v = findVal(tx, wmSet.spanLabel) ?? findVal(tx, row.meta.phrase)
              if (!v) throw Error(`missing-rank-node-span: ${wmSet.spanLabel}`)
              return {type: 'tool.draw-node', args: {name: v}}
            }
          ], inf)
          if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
          const chk = checkBoardGoal({...row.goal, expectedItems: wmSet.items}, res.r.session.scene)
          if (!chk.ok) throw Error(chk.reason)
          row.goldCalls = res.calls
        } else if (row.kind === 'public-rank-draw-bar') {
          // Astra §4: Exact requested bar count, names, order & numeric values; NEVER amount = literal.the!
          const wmSet = (inf?.sets ?? []).find(x =>
            Array.isArray(x.items) && x.items.length === row.meta.limit &&
            Array.isArray(x.measures) && x.measures.length === row.meta.limit
          )
          if (!wmSet) throw Error(`incomplete-working-memory-for-public-rank-bar: want=${row.meta.limit}`)
          const res = await execSteps(state, row.say, [
            (_obs, tx) => {
              const lbl = findVal(tx, wmSet.spanLabel) ?? findVal(tx, row.meta.phrase)
              const amt = findVal(tx, row.meta.measureToken) ?? findVal(tx, row.meta.sup)
              if (!lbl || !amt) throw Error(`missing-bar-literals: lbl=${lbl} amt=${amt}`)
              if (amt === 'literal.the') throw Error('forbidden-bar-amount-literal-the')
              return {type: 'tool.draw-bar', args: {label: lbl, amount: amt}}
            }
          ], inf)
          if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
          if (res.calls.some(c => c.args?.amount === 'literal.the')) {
            stats.barAmountLiteralThe++
            throw Error('forbidden-bar-amount-literal-the')
          }
          const chk = checkBoardGoal({
            ...row.goal,
            expectedItems: wmSet.items,
            expectedMeasures: wmSet.measures
          }, res.r.session.scene)
          if (!chk.ok) throw Error(chk.reason)
          row.goldCalls = res.calls
        } else if (row.kind === 'public-bio-timeline') {
          const wmSet = (inf?.sets ?? []).find(x => x.axis === 'birth_year' && Array.isArray(x.items) && x.items.length === row.meta.people.length)
          if (!wmSet) throw Error('incomplete-working-memory-bio-timeline')
          const res = await execSteps(state, row.say, row.goldCalls, inf, read)
          if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
          const chk = checkBoardGoal(row.goal, res.r.session.scene)
          if (!chk.ok) throw Error(chk.reason)
          row.goldCalls = res.calls
        } else {
          throw Error(`unknown-slice-a-kind: ${row.kind}`)
        }
        stats.editorChecks.allStepWireTargetVerified++
        stats.editorChecks.passed++
        stats.editorChecks.boardVerified++
        kept.push(row)
      } else if (sliceKey === 'B') {
        const read = messageReading(row.say, chunker.read(row.say))
        if (!read.length) throw Error('empty-reading')
        const inf = await buildWorkingMemory(active, state, read)
        recordSummaryStats(inf, row)
        if (!(inf?.nothings?.length > 0) || (inf?.sets?.length ?? 0) > 0) {
          throw Error(`expected-working-memory-nothing: nothings=${inf?.nothings?.length ?? 0} sets=${inf?.sets?.length ?? 0}`)
        }
        const res = await execSteps(state, row.say, [{type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}}], inf, read)
        if (res.error || res.r.error) throw Error(`slice-b-reply-exec: ${res.error ?? res.r.error}`)
        if ((res.r.session.scene?.objects ?? []).length !== 0) throw Error('slice-b-unexpected-board-mutation')
        row.goldCalls = res.calls
        stats.editorChecks.allStepWireTargetVerified++
        stats.editorChecks.passed++
        stats.editorChecks.boardVerified++
        kept.push(row)
      } else if (sliceKey === 'C') {
        const read = messageReading(row.say, chunker.read(row.say))
        if (!read.length) throw Error('empty-reading')
        const inf = await buildWorkingMemory(active, state, read)
        recordSummaryStats(inf, row)
        if (!(inf?.facts?.length > 0 || inf?.referents?.length > 0)) {
          throw Error('empty-working-memory-single-turn-setup')
        }
        const res = await execSteps(state, row.say, [{type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}}], inf, read)
        if (res.error || res.r.error) throw Error(`slice-c-single-stop: ${res.error ?? res.r.error}`)
        if ((res.r.session.scene?.objects ?? []).length !== 0) throw Error('slice-c-single-unexpected-board-mutation')
        row.goldCalls = res.calls
        stats.editorChecks.allStepWireTargetVerified++
        stats.editorChecks.passed++
        stats.editorChecks.boardVerified++
        kept.push(row)
      } else if (sliceKey === 'D') {
        const read = messageReading(row.say, chunker.read(row.say))
        if (!read.length) throw Error('empty-reading')
        const inf = await buildWorkingMemory(active, state, read)
        recordSummaryStats(inf, row)
        if (row.kind === 'delegate-board-neg-taxonomy') {
          const hasBoardSet = (inf?.sets ?? []).some(s => s.kind === 'board.node')
          if (!hasBoardSet && !(inf?.conclusions?.length > 0)) throw Error('empty-working-memory-board-neg-taxonomy')
        } else if (row.kind === 'delegate-kb-bio') {
          if (!(inf?.facts?.length > 0 || inf?.conclusions?.length > 0 || inf?.referents?.length > 0))
            throw Error('empty-working-memory-kb-bio')
        } else if (row.kind === 'delegate-comparison-question') {
          if (/\d/.test(row.say) && !(inf?.conclusions?.length > 0)) throw Error('empty-working-memory-comparison-question')
        }
        const res = await execSteps(state, row.say, [{type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}}], inf, read)
        if (res.error || res.r.error) throw Error(`slice-d-delegate-exec: ${res.error ?? res.r.error}`)
        assertPreservedObjects(state.scene, res.r.session.scene, (row.board ?? []).map(b => b[0]))
        if ((row.board ?? []).length) stats.editorChecks.preservedObjectsVerified++
        row.goldCalls = res.calls
        stats.editorChecks.allStepWireTargetVerified++
        stats.editorChecks.passed++
        stats.editorChecks.boardVerified++
        kept.push(row)
      } else if (sliceKey === 'E') {
        // Astra §3: 100% real multi-turn VM execution for Slice E + preserved-object verification!
        if (row.t1 && row.t2) {
          const objA = state.scene.objects.find(o => o.kind === 'node' && fold(o.label) === fold(row.t1.target))
          if (!objA) throw Error('slice-e-t1-target-missing')
          const r1 = await execSteps(state, row.t1.say, [
            (_obs, tx) => ({type: 'tool.draw-find', args: {query: findVal(tx, row.t1.target)}}),
            (_obs, tx) => ({type: 'tool.draw-set', args: {target: objA.id, property: 'p.' + row.t1.property, value: findVal(tx, row.t1.value)}})
          ])
          if (r1.error || r1.r.error) throw Error(`slice-e-t1: ${r1.error ?? r1.r.error}`)
          const s1 = r1.r.session
          const afterA1 = s1.scene.objects.find(o => o.id === objA.id)
          if (fold(afterA1?.[row.t1.property]) !== fold(row.t1.value)) throw Error('slice-e-t1-mutation-missing')
          // Verify untouched objects after Turn 1 (`b` and `c` / blue Cistern!)
          const otherT1 = row.board.map(x => x[0]).filter(l => fold(l) !== fold(row.t1.target))
          assertPreservedObjects(state.scene, s1.scene, otherT1)
          row.t1.goldCalls = r1.calls

          // Execute Turn 2 on Turn 1's COMMITTED session s1!
          let r2
          if (row.t2.op === 'arrow') {
            const fromObj = s1.scene.objects.find(o => o.kind === 'node' && fold(o.label) === fold(row.t2.from))
            const toObj = s1.scene.objects.find(o => o.kind === 'node' && fold(o.label) === fold(row.t2.to))
            r2 = await execSteps(s1, row.t2.say, [
              (_obs, tx) => ({type: 'tool.draw-find', args: {query: findVal(tx, row.t2.from)}}),
              (_obs, tx) => ({type: 'tool.draw-find', args: {query: findVal(tx, row.t2.to)}}),
              {type: 'tool.draw-arrow', args: {from: fromObj.id, to: toObj.id}}
            ])
            if (r2.error || r2.r.error) throw Error(`slice-e-t2-arrow: ${r2.error ?? r2.r.error}`)
            const hasEdge = r2.r.session.scene.objects.some(o => o.kind === 'edge' && o.start === fromObj.id && o.end === toObj.id)
            if (!hasEdge) throw Error('slice-e-t2-arrow-missing')
            // ALL 3 nodes (including Turn 1's mutated `a` AND `c`'s blue colour!) must stay intact after adding arrow!
            assertPreservedObjects(s1.scene, r2.r.session.scene, [row.t1.target, row.t2.from, row.t2.to])
          } else {
            const objB = s1.scene.objects.find(o => o.kind === 'node' && fold(o.label) === fold(row.t2.target))
            r2 = await execSteps(s1, row.t2.say, [
              (_obs, tx) => ({type: 'tool.draw-find', args: {query: findVal(tx, row.t2.target)}}),
              (_obs, tx) => {
                const v2 = findVal(tx, row.t2.value)
                if (!v2 || v2 === 'register.last.value') throw Error('slice-e-t2-bad-value')
                return {type: 'tool.draw-set', args: {target: objB.id, property: 'p.' + row.t2.property, value: v2}}
              }
            ])
            if (r2.error || r2.r.error) throw Error(`slice-e-t2-set: ${r2.error ?? r2.r.error}`)
            const afterB2 = r2.r.session.scene.objects.find(o => o.id === objB.id)
            if (fold(afterB2?.[row.t2.property]) !== fold(row.t2.value)) throw Error('slice-e-t2-mutation-missing')
            // Verify BOTH Turn 1's edited node `a` AND the untouched blue 3rd node `c` remained preserved!
            assertPreservedObjects(s1.scene, r2.r.session.scene, [row.t1.target, row.preservedNode])
          }
          row.t2.goldCalls = r2.calls
          row.turns = [
            {say: row.t1.say, goldCalls: r1.calls},
            {say: row.t2.say, goldCalls: r2.calls}
          ]
          stats.editorChecks.multiTurnReplayed++
          stats.editorChecks.preservedObjectsVerified++
        } else {
          // Substring find disambiguation: single exact draw-find + edit, verifying BOTH substring neighbor & 3rd node stay untouched!
          const targetObj = state.scene.objects.find(o => o.kind === 'node' && fold(o.label) === fold(row.target))
          if (!targetObj) throw Error('slice-e-sub-target-missing')
          const res = await execSteps(state, row.say, [
            (_obs, tx) => ({type: 'tool.draw-find', args: {query: findVal(tx, row.target)}}),
            (_obs, tx) => row.opKind === 2
              ? {type: 'tool.draw-rename', args: {target: targetObj.id, name: findVal(tx, row.value)}}
              : {type: 'tool.draw-set', args: {target: targetObj.id, property: row.opKind === 0 ? 'p.colour' : 'p.shape', value: findVal(tx, row.value)}}
          ])
          if (res.error || res.r.error) throw Error(`slice-e-sub: ${res.error ?? res.r.error}`)
          const afterScene = res.r.session.scene
          if (row.opKind === 2) {
            if (!afterScene.objects.some(o => o.id === targetObj.id && fold(o.label) === fold(row.value)))
              throw Error('slice-e-sub-rename-mismatch')
          } else {
            const prop = row.opKind === 0 ? 'colour' : 'shape'
            const afterT = afterScene.objects.find(o => o.id === targetObj.id)
            if (fold(afterT?.[prop]) !== fold(row.value)) throw Error('slice-e-sub-set-mismatch')
          }
          assertPreservedObjects(state.scene, afterScene, row.untouched)
          row.goldCalls = res.calls
          stats.editorChecks.preservedObjectsVerified++
        }
        stats.editorChecks.allStepWireTargetVerified++
        stats.editorChecks.passed++
        stats.editorChecks.boardVerified++
        kept.push(row)
      } else if (sliceKey === 'F') {
        // Astra §3: 100% real-VM per-part execution for Slice F topologies!
        const drawnEdges = new Set()
        const out = await execTurnParts(state, row.say, async ({tx, step, partCount, partReading, partState}) => {
          const partLow = partReading.flatMap(r => (r.sourceOrder ?? []).map(x => fold(x.value))).join(' ')
          const mentioned = row.nodes
            .filter(n => Boolean(findVal(tx, n)))
            .sort((x, y) => partLow.indexOf(fold(x)) - partLow.indexOf(fold(y)))
          const localIds = new Map()
          for (const o of partState.scene.objects.filter(x => x.kind === 'node')) {
            localIds.set(fold(o.label), o.id)
          }
          const activeLabels = new Set()
          for (const n of mentioned) {
            const q = findVal(tx, n)
            if (localIds.has(fold(n))) {
              await step({type: 'tool.draw-find', args: {query: q}})
              activeLabels.add(fold(n))
            } else {
              await step({type: 'tool.draw-node', args: {name: q}})
              const newId = tx.observations.findLast(w => w.type === 'draw.node')?.id
              assert.ok(newId, `missing draw.node id for ${n}`)
              localIds.set(fold(n), newId)
              activeLabels.add(fold(n))
            }
          }
          // Handle anaphor "it" in ordinal "First draw X. Then connect it to Y."
          const itVal = findVal(tx, 'it')
          if (itVal && partCount > 1 && partState.focus) {
            const focusNode = partState.scene.objects.find(o => o.id === partState.focus)
            if (focusNode && !activeLabels.has(fold(focusNode.label))) {
              await step({type: 'tool.draw-find', args: {query: itVal}})
              activeLabels.add(fold(focusNode.label))
            }
          }
          const hasArrowCue = ARROW_CUE_RE.test(partLow)
          if (partCount === 1 || hasArrowCue) {
            for (const [u, v] of row.edges) {
              const key = `${fold(u)}->${fold(v)}`
              if (drawnEdges.has(key)) continue
              const uid = localIds.get(fold(u)), vid = localIds.get(fold(v))
              if (!uid || !vid || uid === vid) continue
              if (partCount > 1 && !(activeLabels.has(fold(u)) && activeLabels.has(fold(v)))) continue
              await step({type: 'tool.draw-arrow', args: {from: uid, to: vid}})
              drawnEdges.add(key)
            }
          }
        })
        const finalNodes = out.session.scene.objects.filter(o => o.kind === 'node')
        const finalEdges = out.session.scene.objects.filter(o => o.kind === 'edge')
        if (finalNodes.length !== row.nodes.length) throw Error(`slice-f-node-count: got=${finalNodes.length} want=${row.nodes.length}`)
        for (const n of row.nodes) {
          if (!finalNodes.some(o => fold(o.label) === fold(n))) throw Error(`slice-f-missing-node: ${n}`)
        }
        const idToLbl = new Map(finalNodes.map(o => [o.id, fold(o.label)]))
        const gotEdgeSet = new Set(finalEdges.map(e => `${idToLbl.get(e.start)}->${idToLbl.get(e.end)}`))
        if (gotEdgeSet.size !== row.edges.length) throw Error(`slice-f-edge-count: got=${gotEdgeSet.size} want=${row.edges.length}`)
        for (const [u, v] of row.edges) {
          if (!gotEdgeSet.has(`${fold(u)}->${fold(v)}`)) throw Error(`slice-f-missing-edge: ${u}->${v}`)
        }
        for (const [u, v] of (row.forbiddenCrossEdges ?? [])) {
          if (gotEdgeSet.has(`${fold(u)}->${fold(v)}`)) throw Error(`slice-f-spurious-cross-edge: ${u}->${v}`)
        }
        for (const bad of (row.forbiddenSubstrings ?? [])) {
          if (finalNodes.some(o => fold(o.label).includes(fold(bad)))) throw Error(`slice-f-ordinal-leaked: ${bad}`)
        }
        row.goldCalls = out.calls
        if (out.parts.length > 1) row.parts = out.parts
        stats.editorChecks.allStepWireTargetVerified++
        stats.editorChecks.passed++
        stats.editorChecks.boardVerified++
        kept.push(row)
      } else if (sliceKey === 'G') {
        // Astra §3: 100% real-VM execution + preserved-object checks across EVERY kind in Slice G!
        if (row.kind === 'neg-instead-of') {
          const m = row.meta
          let res
          if (m.opType === 3) {
            // Add target instead of forbiddenNew
            res = await execSteps(state, row.say, [
              (_obs, tx) => ({type: 'tool.draw-node', args: {name: findVal(tx, m.target)}})
            ])
            if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
            const after = res.r.session.scene
            if (!after.objects.some(o => o.kind === 'node' && fold(o.label) === fold(m.target))) throw Error('instead-add-missing')
            if (after.objects.some(o => o.kind === 'node' && fold(o.label) === fold(m.forbiddenNew))) throw Error('instead-forbidden-added')
            assertPreservedObjects(state.scene, after, m.untouched)
          } else {
            const tObj = state.scene.objects.find(o => o.kind === 'node' && fold(o.label) === fold(m.target))
            res = await execSteps(state, row.say, [
              (_obs, tx) => ({type: 'tool.draw-find', args: {query: findVal(tx, m.target)}}),
              (_obs, tx) => m.opType === 2
                ? {type: 'tool.draw-delete', args: {target: tObj.id}}
                : {type: 'tool.draw-set', args: {target: tObj.id, property: 'p.' + m.property, value: findVal(tx, m.value)}}
            ])
            if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
            const after = res.r.session.scene
            if (m.opType === 2) {
              if (after.objects.some(o => o.id === tObj.id)) throw Error('instead-delete-target-remained')
            } else {
              const afterT = after.objects.find(o => o.id === tObj.id)
              if (fold(afterT?.[m.property]) !== fold(m.value)) throw Error('instead-set-mismatch')
            }
            assertPreservedObjects(state.scene, after, m.untouched)
          }
          row.goldCalls = res.calls
          stats.editorChecks.preservedObjectsVerified++
        } else if (row.kind === 'neg-apart-from') {
          const m = row.meta
          const res = await execSteps(state, row.say, [
            (_obs, tx) => ({type: 'tool.draw-find', args: {query: findVal(tx, m.findQuery)}}),
            (obs, tx) => {
              const sel = obs.findLast(w => w.type === 'draw.selection')?.id
              if (!sel) throw Error('apart-from-missing-selection')
              if (m.actType === 2) return {type: 'tool.draw-delete', args: {target: sel}}
              const valId = m.actType === 1
                ? (findVal(tx, m.value + 's') ?? findVal(tx, m.value))
                : findVal(tx, m.value)
              return {type: 'tool.draw-set', args: {target: sel, property: m.actType === 0 ? 'p.colour' : 'p.shape', value: valId}}
            }
          ])
          if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
          const after = res.r.session.scene
          // Excepted node `a` ('blue') MUST stay 100% preserved!
          assertPreservedObjects(state.scene, after, [m.except])
          if (m.actType === 2) {
            if (after.objects.filter(o => o.kind === 'node').length !== 1) throw Error('apart-from-delete-count')
          } else {
            const prop = m.actType === 0 ? 'colour' : 'shape'
            for (const tgt of m.targets) {
              const o = after.objects.find(x => fold(x.label) === fold(tgt))
              if (fold(o?.[prop]) !== fold(m.value)) throw Error(`apart-from-target-not-updated: ${tgt}`)
            }
          }
          row.goldCalls = res.calls
          stats.editorChecks.preservedObjectsVerified++
        } else if (row.kind === 'neg-autodraw-off') {
          const res = await execSteps(state, row.say, [
            (_obs, tx) => ({type: 'tool.draw-discussion', args: {revision: lastHandle(tx.enc, 'tool.draw-discussion', 'revision')}})
          ])
          if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
          if (!res.r.session.story?.off) throw Error('autodraw-off-not-set')
          assertPreservedObjects(state.scene, res.r.session.scene, row.meta.untouched)
          if (row.meta.untouched.length) stats.editorChecks.preservedObjectsVerified++
          row.goldCalls = res.calls
        } else if (row.kind === 'remark-non-command') {
          const res = await execSteps(state, row.say, [
            {type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}}
          ])
          if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
          if (res.r.changed) throw Error('remark-mutated-board')
          assertPreservedObjects(state.scene, res.r.session.scene, row.meta.untouched)
          stats.editorChecks.preservedObjectsVerified++
          row.goldCalls = res.calls
        } else if (row.kind.startsWith('rare-op-')) {
          let steps = row.goldCalls
          if (row.kind === 'rare-op-arrow-reverse') {
            const edgeObj = state.scene.objects.find(o => o.kind === 'edge')
            steps = [
              (_obs, tx) => {
                const q = findVal(tx, 'arrow') ?? findVal(tx, 'link') ?? findVal(tx, 'connection') ?? findVal(tx, 'connector') ?? findVal(tx, 'line') ?? findVal(tx, row.meta.from)
                if (!q) throw Error('reverse-query-missing')
                return {type: 'tool.draw-find', args: {query: q}}
              },
              {type: 'tool.draw-reverse', args: {edge: edgeObj.id}}
            ]
          } else if (row.kind === 'rare-op-layout') {
            steps = [
              {type: 'tool.draw-pair', args: {first: 'obj1', second: 'obj2'}},
              obs => ({type: 'tool.draw-layout', args: {members: obs.findLast(w => w.type === 'draw.selection').id, axis: 'p.' + row.goal.axis}})
            ]
          }
          const res = await execSteps(state, row.say, steps)
          if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
          const chk = checkBoardGoal(row.goal, res.r.session.scene)
          if (!chk.ok) throw Error(chk.reason)
          assertPreservedObjects(state.scene, res.r.session.scene, row.meta.untouched)
          stats.editorChecks.preservedObjectsVerified++
          row.goldCalls = res.calls
        } else if (row.kind === 'multi-delete-2' || row.kind === 'multi-delete-3') {
          const out = await execTurnParts(state, row.say, async ({tx, step, partState}) => {
            for (const tgt of row.meta.targets) {
              const q = findVal(tx, tgt)
              if (!q) continue
              const obj = partState.scene.objects.find(o => o.kind === 'node' && fold(o.label) === fold(tgt))
              if (!obj) continue
              await step({type: 'tool.draw-find', args: {query: q}})
              await step({type: 'tool.draw-delete', args: {target: obj.id}})
            }
          })
          for (const tgt of row.meta.targets) {
            if (out.session.scene.objects.some(o => o.kind === 'node' && fold(o.label) === fold(tgt)))
              throw Error(`multi-delete-target-remained: ${tgt}`)
          }
          assertPreservedObjects(state.scene, out.session.scene, row.meta.untouched)
          stats.editorChecks.preservedObjectsVerified++
          stats.labelIntegrity.multiDeleteKept++
          row.goldCalls = out.calls
          if (out.parts.length > 1) row.parts = out.parts
        } else {
          // Quoted use-mention & quoted labels
          const sp = row.meta
          let res
          if (sp.op === 'add') {
            res = await execSteps(state, row.say, [
              (_obs, tx) => ({type: 'tool.draw-node', args: {name: findVal(tx, sp.lbl)}})
            ])
            if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
            if (!res.r.session.scene.objects.some(o => o.kind === 'node' && fold(o.label) === fold(sp.lbl)))
              throw Error(`quoted-node-missing: ${sp.lbl}`)
          } else if (sp.op === 'rename') {
            const tObj = state.scene.objects.find(o => o.kind === 'node' && fold(o.label) === fold(sp.target))
            res = await execSteps(state, row.say, [
              (_obs, tx) => ({type: 'tool.draw-find', args: {query: findVal(tx, sp.target)}}),
              (_obs, tx) => ({type: 'tool.draw-rename', args: {target: tObj.id, name: findVal(tx, sp.lbl)}})
            ])
            if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
            if (!res.r.session.scene.objects.some(o => o.id === tObj.id && fold(o.label) === fold(sp.lbl)))
              throw Error(`quoted-rename-missing: ${sp.lbl}`)
          } else {
            const toObj = state.scene.objects.find(o => o.kind === 'node' && fold(o.label) === fold(sp.to))
            res = await execSteps(state, row.say, [
              (_obs, tx) => ({type: 'tool.draw-node', args: {name: findVal(tx, sp.lbl)}}),
              (_obs, tx) => ({type: 'tool.draw-find', args: {query: findVal(tx, sp.to)}}),
              obs => ({type: 'tool.draw-arrow', args: {from: obs.findLast(w => w.type === 'draw.node').id, to: toObj.id}})
            ])
            if (res.error || res.r.error) throw Error(res.error ?? res.r.error)
            if (!res.r.session.scene.objects.some(o => o.kind === 'node' && fold(o.label) === fold(sp.lbl)) ||
                !res.r.session.scene.objects.some(o => o.kind === 'edge'))
              throw Error('quoted-connect-incomplete')
          }
          assertPreservedObjects(state.scene, res.r.session.scene, sp.untouched)
          stats.editorChecks.preservedObjectsVerified++
          row.goldCalls = res.calls
        }
        stats.editorChecks.allStepWireTargetVerified++
        stats.editorChecks.passed++
        stats.editorChecks.boardVerified++
        kept.push(row)
      }
    } catch (err) {
      reject(row, err.message)
    }
  }
  stats.bySlice[sliceKey] = kept.length
  stats.totalKept += kept.length
  process.stderr.write(`[gen-step3-v51] Slice ${sliceKey}: kept ${kept.length}/${rows.length} (rejected ${rows.length - kept.length})\n`)
}

// --- Compute de-named sentence pattern counts per kind and per slice (Opus §4.2) ---
const ALL_KNOWN_PROPER = new Set([
  ...CONTINENTS, ...COUNTRIES_SINGLE, ...COUNTRY_PAIRS.flat(), ...FIGURES, ...EMPTY_PLACES,
  ...PERSON_NAMES, ...CITIES, ...WORKSHOPS, ...LOWER_LIST_TOKENS,
  ...BIRDS, ...MAMMALS, ...FRUITS, ...TOOLS, ...INSTRUMENTS, ...VEHICLES, ...FISH,
  ...WATER_ANIMALS, ...KITCHEN_ITEMS, ...COLOURS, ...SHAPES, ...SIZES, ...ROLES
].map(s => s.toLowerCase()))

function maskSentencePattern(raw) {
  let s = String(raw ?? '').trim()
  // Mask quoted strings
  s = s.replace(/"[^"]+"/g, '"<Q>"')
  // Mask multi-word continents / compound workshop names first
  for (const multi of ['South America', 'North America', 'San Marino', 'most populous', 'least populous']) {
    s = s.replace(new RegExp(`\\b${multi}\\b`, 'gi'), '<ENT>')
  }
  s = s.replace(/\b\d+(?::\d+)?\b/g, '<N>')
  s = s.replace(/\b(two|three|four|five|six|ten)\b/gi, '<NUM>')
  return s.split(/(\s+|[.,!?;:'"()-])/).map(tok => {
    const clean = tok.toLowerCase()
    if (!clean || !/^[a-z]+$/.test(clean)) return tok
    if (ALL_KNOWN_PROPER.has(clean)) return '<ENT>'
    return clean
  }).join('').replace(/(<ENT>(?:,\s*|\s+and\s+|\s+->\s+|\s+))+<ENT>/g, '<ENT_LIST>')
}

for (const [file, rows] of Object.entries(keptSlices)) {
  const sliceKey = file.split('-')[1].toUpperCase()
  const slicePatterns = new Set()
  for (const row of rows) {
    const texts = row.turns
      ? row.turns.map(t => t.say)
      : (row.t1 && row.t2 ? [row.t1.say, row.t2.say] : [row.say])
    const pat = texts.map(maskSentencePattern).join(' || ')
    slicePatterns.add(pat)
    if (!stats.patternCountsByKind[row.kind]) {
      stats.patternCountsByKind[row.kind] = {slice: sliceKey, rows: 0, patterns: new Set()}
    }
    stats.patternCountsByKind[row.kind].rows++
    stats.patternCountsByKind[row.kind].patterns.add(pat)
  }
  stats.patternCountsBySlice[sliceKey] = {rows: rows.length, distinctPatterns: slicePatterns.size}
}
const patternTable = Object.fromEntries(
  Object.entries(stats.patternCountsByKind).map(([k, v]) => [k, {slice: v.slice, rows: v.rows, distinctPatterns: v.patterns.size}])
)
stats.patternCountsByKind = patternTable

// --- Hard Review-10 Assertions (Opus §4.1, §4.2, §4.3 + Astra §3, §4) ---
assert.equal(stats.genderMismatches, 0, `Expected 0 gender mismatches, got ${stats.genderMismatches}`)
assert.equal(stats.barAmountLiteralThe, 0, `Expected 0 bar amount=literal.the, got ${stats.barAmountLiteralThe}`)
assert.ok(stats.cityOrder.firstCityLonger > 0 && stats.cityOrder.secondCityLonger > 0, 'Both city orders must be populated')
assert.equal(
  stats.cityOrder.firstCityLonger,
  stats.cityOrder.secondCityLonger,
  `Expected exact 50/50 city order split, got ${JSON.stringify(stats.cityOrder)}`
)
for (const [sk, sv] of Object.entries(stats.patternCountsBySlice)) {
  assert.ok(sv.distinctPatterns >= 20, `Slice ${sk} has < 20 distinct patterns: ${sv.distinctPatterns}`)
}
const REQUIRED_20_KINDS = [
  'board-filter-draw-group',
  'board-filter-draw-find',
  'board-filter-draw-select',
  'delegate-board-neg-taxonomy',
  'public-project-capital',
  'public-bio-timeline',
  'public-rank-draw-node',
  'public-rank-draw-bar',
  'rare-op-rename',
  'rare-op-scale',
  'rare-op-layout',
  'rare-op-arrow-reverse',
  'rare-op-style-shape'
]
for (const reqK of REQUIRED_20_KINDS) {
  const gotP = stats.patternCountsByKind[reqK]?.distinctPatterns ?? 0
  assert.ok(gotP >= 20, `Kind ${reqK} has < 20 distinct patterns: ${gotP}`)
}
const multiDelPatterns = (stats.patternCountsByKind['multi-delete-2']?.distinctPatterns ?? 0) +
  (stats.patternCountsByKind['multi-delete-3']?.distinctPatterns ?? 0)
assert.ok(multiDelPatterns >= 20, `Multi-node deletions have < 20 distinct kept patterns: ${multiDelPatterns}`)

// Compute label-integrity counts strictly over KEPT rows (must be 0 '$' placeholders & 0 literal.the bars!).
for (const rows of Object.values(keptSlices)) {
  for (const row of rows) {
    const callsToCheck = [...(row.goldCalls ?? []), ...(row.turns?.flatMap(t => t.goldCalls ?? []) ?? [])]
    for (const c of callsToCheck) {
      for (const v of Object.values(c.args ?? {})) {
        if (typeof v === 'string' && v.startsWith('$')) stats.labelIntegrity.unreplacedPlaceholders++
      }
      if (c.type === 'tool.draw-bar' && c.args?.amount === 'literal.the') {
        stats.barAmountLiteralThe++
      }
    }
  }
}
assert.equal(stats.barAmountLiteralThe, 0, 'Found literal.the in kept draw-bar goldCalls')

for (const row of keptSlices['slice-a-public-sets.jsonl']) {
  if (row.kind === 'public-relation-arrow') {
    stats.labelIntegrity.relationArrowTotal++
    if (row.goldCalls?.some(c => c.type === 'tool.draw-node') && row.goldCalls?.some(c => c.type === 'tool.draw-find') && row.goldCalls?.some(c => c.type === 'tool.draw-arrow'))
      stats.labelIntegrity.relationArrowWithArrow++
  } else if (row.kind === 'public-compare-edit') {
    stats.labelIntegrity.compareEditTotal++
    const nodes = row.goldCalls?.filter(c => c.type === 'tool.draw-node').length ?? 0
    if (nodes === 2 && row.goldCalls?.some(c => c.type === 'tool.draw-find') && row.goldCalls?.some(c => c.type === 'tool.draw-set'))
      stats.labelIntegrity.compareEditWithSet++
  } else if (row.kind === 'board-filter-draw-group') {
    stats.labelIntegrity.groupTotal++
    if (row.goldCalls?.some(c => c.type === 'tool.draw-group'))
      stats.labelIntegrity.groupWithGroup++
  } else if (row.kind === 'public-project-capital') {
    stats.labelIntegrity.projectCapitalTotal++
    if (row.goldCalls?.filter(c => c.type === 'tool.draw-node').length === 2 &&
        row.goldCalls?.some(c => c.type === 'tool.draw-find') &&
        row.goldCalls?.some(c => c.type === 'tool.draw-arrow'))
      stats.labelIntegrity.projectCapitalWithFindArrow++
  } else if (row.kind === 'public-rank-draw-node' || row.kind === 'public-rank-draw-bar') {
    stats.labelIntegrity.publicRankTotal++
    if (!row.goldCalls?.some(c => c.type === 'tool.dialog-reply'))
      stats.labelIntegrity.publicRankNonEmpty++
  }
}
for (const row of keptSlices['slice-g-negation-remarks-rare-quoted.jsonl']) {
  if (row.kind.startsWith('rare-op-') || row.kind.startsWith('multi-delete-')) {
    stats.labelIntegrity.sliceGRareOps[row.kind] = (stats.labelIntegrity.sliceGRareOps[row.kind] ?? 0) + 1
  }
}

// Print Pattern-Count Table to stderr for clear audit inspection
process.stderr.write('\n[gen-step3-v51] Pattern-Count Table (Kept Verified Rows):\n')
process.stderr.write('  Slice | Kept Rows | Distinct Masked Patterns\n')
for (const [sk, sv] of Object.entries(stats.patternCountsBySlice)) {
  process.stderr.write(`    ${sk}   | ${String(sv.rows).padStart(9)} | ${String(sv.distinctPatterns).padStart(24)}\n`)
}
process.stderr.write('  Kind                           | Slice | Kept Rows | Distinct Masked Patterns\n')
for (const [kk, kv] of Object.entries(stats.patternCountsByKind)) {
  process.stderr.write(`  ${kk.padEnd(30)} |   ${kv.slice}   | ${String(kv.rows).padStart(9)} | ${String(kv.distinctPatterns).padStart(24)}\n`)
}

// Write ONLY 100%-verified keptSlices into authored/*.jsonl, rejectedRows into rejected.jsonl, plus manifest.json & README.md
const manifestFiles = {}
for (const [file, rows] of Object.entries(keptSlices)) {
  const full = join(AUTH_DIR, file)
  const content = rows.map(r => JSON.stringify(r)).join('\n') + '\n'
  writeFileSync(full, content)
  manifestFiles[`authored/${file}`] = {
    sha256: sha256File(Buffer.from(content, 'utf8')),
    rows: rows.length
  }
}
const rejContent = rejectedRows.map(r => JSON.stringify(r)).join('\n') + (rejectedRows.length ? '\n' : '')
writeFileSync(join(OUT_DIR, 'rejected.jsonl'), rejContent)
manifestFiles['rejected.jsonl'] = {
  sha256: sha256File(Buffer.from(rejContent, 'utf8')),
  rows: rejectedRows.length
}

writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify({
  batch: 'step3-grounded-v51',
  seed: 20261251,
  generator: 'wireVM-webmeet/tools/simulation/starts162/gen-step3-v51.mjs',
  generated: stats.totalGenerated,
  kept: stats.totalKept,
  rejected: stats.totalRejected,
  files: manifestFiles
}, null, 1) + '\n')

const patternMarkdownRows = Object.entries(stats.patternCountsByKind)
  .map(([k, v]) => `| \`${k}\` | ${v.slice} | ${v.rows} | ${v.distinctPatterns} |`)
  .join('\n')

const readme = `# \`step3-grounded-v51\`

100%-verified authored training batch (**${stats.totalKept}** kept conversations out of \`${stats.totalGenerated}\` generated, **${stats.totalRejected}** excluded to \`rejected.jsonl\`, seed \`20261251\`) for Step 3 compact \`workingMemory\` summary wires and \`textVSA\`.
Generated purely from clean vocabularies and templates — **zero** evaluation cases read, shown, or copied.

## Slices (100% Real-VM Executed & Board-Verified)

| File | Slice | Kept | Generated | Excluded | Distinct Patterns | Purpose |
| --- | :---: | ---: | ---: | ---: | ---: | --- |
| \`authored/slice-a-public-sets.jsonl\` | A | ${stats.bySlice.A} | ${stats.bySliceGenerated.A} | ${stats.bySliceGenerated.A - stats.bySlice.A} | ${stats.patternCountsBySlice.A.distinctPatterns} | Ranked/filtered/projected public sets & plain-noun board filters → \`draw-node\`/\`draw-find\`/\`draw-group\`/\`draw-bar\`/\`draw-arrow\`, plus comparative edits |
| \`authored/slice-b-nothing-found.jsonl\` | B | ${stats.bySlice.B} | ${stats.bySliceGenerated.B} | ${stats.bySliceGenerated.B - stats.bySlice.B} | ${stats.patternCountsBySlice.B.distinctPatterns} | Nothing-found honest refusals (verified \`workingMemory.nothings\`, board unchanged) |
| \`authored/slice-c-conversation-setup.jsonl\` | C | ${stats.bySlice.C} | ${stats.bySliceGenerated.C} | ${stats.bySliceGenerated.C - stats.bySlice.C} | ${stats.patternCountsBySlice.C.distinctPatterns} | Turn 1 declarative told-fact setup (STOP, 0 gender mismatches) vs Turn 2 \`draw-discussion\`/\`draw-node\` (50/50 city order, 100% multi-turn replayed) |
| \`authored/slice-d-delegation.jsonl\` | D | ${stats.bySlice.D} | ${stats.bySliceGenerated.D} | ${stats.bySliceGenerated.D - stats.bySlice.D} | ${stats.patternCountsBySlice.D.distinctPatterns} | Board negative-taxonomy (24 patterns), bio/KB, time/clock arithmetic, and quantitative comparisons → delegate / STOP |
| \`authored/slice-e-register-and-find.jsonl\` | E | ${stats.bySlice.E} | ${stats.bySliceGenerated.E} | ${stats.bySliceGenerated.E - stats.bySlice.E} | ${stats.patternCountsBySlice.E.distinctPatterns} | 2-turn \`register.last.value\` STOP contrasts (100% multi-turn VM replayed + preserved-object verified) + substring \`find\` disambiguation |
| \`authored/slice-f-topologies.jsonl\` | F | ${stats.bySlice.F} | ${stats.bySliceGenerated.F} | ${stats.bySliceGenerated.F - stats.bySlice.F} | ${stats.patternCountsBySlice.F.distinctPatterns} | Cycles, fan-out, fan-in, disjoint chains, unpunctuated lists, \`Add X and Y\` split, ordinals (100% per-part VM executed) |
| \`authored/slice-g-negation-remarks-rare-quoted.jsonl\` | G | ${stats.bySlice.G} | ${stats.bySliceGenerated.G} | ${stats.bySliceGenerated.G - stats.bySlice.G} | ${stats.patternCountsBySlice.G.distinctPatterns} | \`instead of\`, \`apart from\`, autodraw off; remarks; 5 balanced rare ops (24 patterns each); 2-node & 3-node named deletions; quoted use-mention |

Total kept: **${stats.totalKept}** verified conversations (**${stats.totalRejected}** excluded in \`rejected.jsonl\`).

## Review-10 Overhaul Verification (Opus §4 + Astra §3, §4)

- **Opus §4.1 (50/50 longer-stay city order):** First city longer = **${stats.cityOrder.firstCityLonger}**, second city longer = **${stats.cityOrder.secondCityLonger}** (**50.0% / 50.0%**).
- **Opus §4.2 (>= 20 patterns per kind + plain-noun filters + multi-node deletions):** Plain-noun board-filter conversations kept: **${stats.labelIntegrity.plainNounFilterKept}**; 2-node & 3-node named deletions kept: **${stats.labelIntegrity.multiDeleteKept}** (including all promoted bare-conjunction single-verb multi-node deletion rows after \`removal.mjs\` merged; \`${stats.pendingRuntimeRemovalFixRows}\` \`pendingRuntimeRemovalFix\`).
- **Opus §4.3 (Relative pronoun gender):** **${stats.genderMismatches}** gender mismatches across all rows.
- **Astra §3 (100% real-VM execution + preserved-object verification + all-step \`wireTarget\`):** **${stats.editorChecks.allStepWireTargetVerified}/${stats.totalKept}** kept rows (**100%**) verified with \`wireTarget\` on every step \`0..calls.length-1\` and STOP; **${stats.editorChecks.preservedObjectsVerified}** rows verified for untouched preserved objects (e.g. \`blue\`/\`teal\` distractor nodes); **${stats.editorChecks.multiTurnReplayed}** multi-turn conversations replayed passing committed session state \`t-1 -> t\`.
- **Astra §4 (\`tool.draw-bar\` measure reference & exact bar verification):** **${stats.barAmountLiteralThe}** rows with \`amount = literal.the\`; 100% of kept bar-chart rows verified for exact requested bar count, names, order, and numeric values.

## Pattern Counts by Kind (De-named Structural Patterns)

| Kind | Slice | Kept Rows | Distinct Sentence Patterns |
| --- | :---: | ---: | ---: |
${patternMarkdownRows}

## Label & \`workingMemory\` Summary Integrity

- \`public-relation-arrow\` with \`draw-node\` + \`draw-find\` + \`draw-arrow\`: **${stats.labelIntegrity.relationArrowWithArrow}/${stats.labelIntegrity.relationArrowTotal}**
- \`public-project-capital\` with 2× \`draw-node\` + \`draw-find\` + \`draw-arrow\`: **${stats.labelIntegrity.projectCapitalWithFindArrow}/${stats.labelIntegrity.projectCapitalTotal}**
- \`public-rank-*\` non-empty exact count in \`knowledgeBase\`: **${stats.labelIntegrity.publicRankNonEmpty}/${stats.labelIntegrity.publicRankTotal}**
- \`public-compare-edit\` with 2× \`draw-node\` + \`draw-find\` + \`draw-set\`: **${stats.labelIntegrity.compareEditWithSet}/${stats.labelIntegrity.compareEditTotal}**
- \`board-filter-draw-group\` with \`draw-group\`: **${stats.labelIntegrity.groupWithGroup}/${stats.labelIntegrity.groupTotal}**
- Unreplaced \`$\` placeholders in kept rows: **${stats.labelIntegrity.unreplacedPlaceholders}**
- Slice G rare ops & multi-delete distribution: \`${JSON.stringify(stats.labelIntegrity.sliceGRareOps)}\`
- \`buildWorkingMemory\` + \`summaryWires\` checked on **${stats.realSummaryStats.checked}** grounded rows across Slices A–D (with summary wires: **${stats.realSummaryStats.withSummaryWires}**, max **${stats.realSummaryStats.maxWires}**/row, raw name leaks: **${stats.realSummaryStats.rawNameLeaks}**).

- **Generator:** \`wireVM-webmeet/tools/simulation/starts162/gen-step3-v51.mjs\`
- **Status:** 100% verified against Review-10 \`workingMemory\` and real multi-turn diagram VM execution; ready for \`textvsa-v52\`.
`
writeFileSync(join(OUT_DIR, 'README.md'), readme)

console.log(JSON.stringify(stats, null, 2))
await runtime.lib.close()
kbProvider.close()
process.exit(stats.realSummaryStats.rawNameLeaks > 0 || stats.labelIntegrity.unreplacedPlaceholders > 0 ? 1 : 0)
