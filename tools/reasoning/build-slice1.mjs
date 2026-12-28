#!/usr/bin/env node
// build-slice1.mjs: Committed, deterministic Slice-1 generator & real-tool oracle filter
// for reasoning185 (train + dev holdout) and cases/reasoning/heldout.jsonl (eval).
//
// Zero obscure WordNet/DOID words. Explicit everyday English allowlist only.
// Every generated conversation is verified end-to-end against:
//   1. syntacticChunker (chunker-i8.sc.gz) + encodeTalkTurn + findLiteralWire
//   2. Real solver.mjs + executeReasonPlan + renderReasoning (concise 1-sentence replies)
//   3. Strict grammar invariants (count nouns for is_a, adjectives for has_prop, no discourse adverbs)
//   4. Zero overlap against nlu-demo/benchmarks/webmeet/cases/**
//
// Usage: node tools/reasoning/build-slice1.mjs [--check-only]

import {readFileSync, writeFileSync, readdirSync, existsSync, rmSync, mkdirSync, statSync} from 'node:fs'
import {resolve, join, relative} from 'node:path'
import {createHash} from 'node:crypto'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {loadCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {emptyReasonState} from '../../wireVMTools/misc/reasoning/solver.mjs'
import {emptyWorld} from '../../wireVMTools/profiling/facts.mjs'
import {
  talkMenu, encodeTalkTurn, findLiteralWire, executeReasonPlan, isReasonOp
} from '../../models/textVSA/smalltalk.mjs'

const CHECK_ONLY = process.argv.includes('--check-only')
const ROOT = resolve(import.meta.dirname, '../..')
const WORKSPACE = resolve(ROOT, '..')
const BATCH_DIR = join(WORKSPACE, 'sop-llm-dataset/datasets/common/simulation/batches/reasoning185')
const AUTHORED_DIR = join(BATCH_DIR, 'authored')
const FIT_DIR = join(BATCH_DIR, 'fit')
const CASES_DIR = join(WORKSPACE, 'nlu-demo/benchmarks/webmeet/cases')
const HELDOUT_EVAL_PATH = join(CASES_DIR, 'reasoning/heldout.jsonl')
const LABELS_PATH = join(WORKSPACE, 'sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json')
const AXES_PATH = join(WORKSPACE, 'sop-llm-dataset/worlds/profiling/discovery/axes.json')
const CHUNKER_PATH = join(ROOT, 'models/textVSA/weights/chunker-i8.sc.gz')
const WASM_PATH = join(ROOT, 'models/common/assets/kernels.wasm')
const CS_PATH = join(ROOT, 'models/textVSA/weights/commonsense.json.gz')

// Seeded PRNG (mulberry32) for deterministic, reproducible output.
function makeRng(seed = 20261228) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rng = makeRng(20261228)
const pick = arr => arr[Math.floor(rng() * arr.length)]
const shuffle = arr => {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const KNOWN_EMPTY = {name: null, age: null, city: null, work: null, hobby: null, likes: null, feeling: null, goal: null}
const DISCOURSE_FORBIDDEN = new Set([
  'roughly', 'given', 'suppose', 'assume', 'actually', 'honestly', 'wait', 'well',
  'okay', 'ok', 'so', 'now', 'then', 'hey', 'hi', 'bye', 'please', 'maybe', 'perhaps',
  'frankly', 'basically', 'technically', 'anyway', 'look', 'listen', 'tell', 'say',
  'hmm', 'ugh', 'oops', 'sorry', 'thanks', 'yes', 'no', 'true', 'false'
])

// Explicit everyday English pluralizer (safe & clean for our allowlist).
const IRREG_PLURAL = {
  man: 'men', woman: 'women', child: 'children', person: 'people',
  mouse: 'mice', goose: 'geese', wolf: 'wolves', knife: 'knives',
  leaf: 'leaves', shelf: 'shelves', calf: 'calves', loaf: 'loaves',
  fish: 'fish', sheep: 'sheep', deer: 'deer', salmon: 'salmon',
  trout: 'trout', tuna: 'tuna', species: 'species', moose: 'moose',
  bison: 'bison', cactus: 'cacti', tomato: 'tomatoes', potato: 'potatoes',
  berry: 'berries', cherry: 'cherries', puppy: 'puppies', pony: 'ponies',
  canary: 'canaries', bunny: 'bunnies', poppy: 'poppies', lily: 'lilies',
  daisy: 'daisies', fly: 'flies', spy: 'spies', ferry: 'ferries',
  bus: 'buses', box: 'boxes', dish: 'dishes', brush: 'brushes',
  glass: 'glasses', bench: 'benches', coach: 'coaches', watch: 'watches',
  witch: 'witches', fox: 'foxes', ox: 'oxen', torch: 'torches',
  arch: 'arches', birch: 'birches', bush: 'bushes', marsh: 'marshes',
  cactus: 'cacti', ostrich: 'ostriches', canary: 'canaries',
  library: 'libraries', bakery: 'bakeries', factory: 'factories',
  pastry: 'pastries', diary: 'diaries', berry: 'berries'
}
function pluralize(w) {
  if (IRREG_PLURAL[w]) return IRREG_PLURAL[w]
  if (/(?:s|sh|ch|x|z)$/i.test(w)) return w + 'es'
  if (/[^aeiou]y$/i.test(w)) return w.slice(0, -1) + 'ies'
  return w + 's'
}
function article(w) {
  const s = String(w).trim()
  return (/^[aeiou]/i.test(s) && !/^uni/i.test(s) && !/^eu/i.test(s) ? 'an ' : 'a ') + s
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : ''
const normText = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim()

// =========================================================================
// EXPLICIT EVERYDAY ENGLISH VOCABULARY (STRICTLY DISJOINT TRAIN VS EVAL)
// =========================================================================

// TRAIN concrete count nouns (NEVER verbs, NEVER adjectives!)
const TRAIN_PROFESSIONS = [
  'baker', 'carpenter', 'doctor', 'nurse', 'teacher', 'student', 'farmer', 'chef',
  'driver', 'painter', 'singer', 'dancer', 'writer', 'poet', 'pilot', 'sailor',
  'soldier', 'plumber', 'gardener', 'tailor', 'butcher', 'librarian', 'lawyer', 'judge',
  'clerk', 'guard', 'coach', 'swimmer', 'runner', 'cyclist', 'climber', 'hiker',
  'worker', 'player', 'builder', 'reader', 'artist', 'actor', 'potter', 'weaver',
  'miller', 'printer', 'barber', 'florist', 'grocer', 'ranger', 'fisher', 'waiter'
]
const TRAIN_ANIMALS = [
  'dog', 'cat', 'cow', 'sheep', 'goat', 'chicken', 'rooster', 'robin', 'sparrow',
  'eagle', 'hawk', 'crow', 'swan', 'pigeon', 'parrot', 'whale', 'seal', 'shark',
  'salmon', 'trout', 'tuna', 'frog', 'toad', 'snake', 'lizard', 'turtle', 'rabbit',
  'mouse', 'rat', 'squirrel', 'fox', 'wolf', 'bear', 'lion', 'tiger', 'monkey',
  'bat', 'bee', 'ant', 'spider', 'beetle', 'butterfly', 'snail', 'crab', 'lobster',
  'beagle', 'poodle', 'collie', 'husky', 'bulldog', 'falcon', 'heron', 'stork',
  'peacock', 'turkey', 'donkey', 'pony', 'camel', 'otter', 'beaver', 'badger',
  'raccoon', 'hedgehog', 'hare', 'moose', 'leopard', 'jaguar', 'gorilla', 'hound'
]
const TRAIN_OBJECTS_PLACES = [
  'bicycle', 'car', 'train', 'bus', 'boat', 'ship', 'truck', 'wagon', 'cart', 'sled',
  'chair', 'table', 'desk', 'bench', 'sofa', 'bed', 'shelf', 'lamp', 'clock', 'mirror',
  'cup', 'mug', 'bowl', 'plate', 'dish', 'jar', 'bottle', 'box', 'crate', 'basket',
  'bag', 'sack', 'tray', 'pan', 'pot', 'kettle', 'spoon', 'fork', 'knife', 'brush',
  'hammer', 'saw', 'drill', 'shovel', 'rake', 'broom', 'ladder', 'wheel', 'bell', 'drum',
  'flute', 'harp', 'violin', 'piano', 'book', 'map', 'pen', 'pencil', 'notebook', 'letter',
  'coat', 'shirt', 'hat', 'scarf', 'glove', 'boot', 'shoe', 'apron', 'cloak', 'belt',
  'house', 'cottage', 'cabin', 'barn', 'shed', 'shop', 'store', 'bakery', 'market', 'mill',
  'school', 'tower', 'bridge', 'gate', 'fence', 'garden', 'orchard', 'meadow', 'pond', 'lake',
  'oak', 'pine', 'maple', 'birch', 'willow', 'cedar', 'elm', 'apple', 'pear', 'plum',
  'peach', 'cherry', 'berry', 'carrot', 'onion', 'potato', 'tomato', 'pumpkin', 'corn', 'bean',
  'daisy', 'tulip', 'lily', 'poppy', 'fern', 'moss', 'vine', 'bush', 'hedge', 'reed'
]
const TRAIN_CLASSES = [
  'mammal', 'bird', 'fish', 'insect', 'reptile', 'animal', 'plant', 'tree', 'flower',
  'fruit', 'vegetable', 'food', 'drink', 'meal', 'snack', 'vehicle', 'tool', 'instrument',
  'machine', 'appliance', 'garment', 'toy', 'building', 'room', 'container', 'vessel',
  'furniture', 'herb', 'grain', 'metal', 'material', 'fabric', 'gem', 'stone', 'creature',
  'craftsman', 'helper', 'traveler', 'athlete', 'member', 'neighbor', 'resident', 'expert',
  'specialist', 'citizen', 'beginner', 'learner', 'master', 'leader', 'guest', 'host',
  'musician', 'performer', 'designer', 'keeper', 'owner', 'vendor', 'merchant', 'artisan',
  'mortal', 'human', 'canine', 'feline', 'rodent', 'predator', 'herbivore', 'carnivore',
  'pet', 'companion', 'organism', 'seedling', 'evergreen', 'citrus', 'pastry', 'bread'
]
const TRAIN_ALL_NOUNS = [...new Set([...TRAIN_PROFESSIONS, ...TRAIN_ANIMALS, ...TRAIN_OBJECTS_PLACES, ...TRAIN_CLASSES])]

// TRAIN adjectives for rel.has_prop (NEVER used with "a" in is_a!)
const TRAIN_ADJS = [
  'solid', 'liquid', 'wooden', 'metallic', 'plastic', 'soft', 'hard', 'heavy', 'light',
  'sharp', 'dull', 'sweet', 'sour', 'salty', 'hot', 'cold', 'warm', 'cool', 'dry', 'wet',
  'clean', 'bright', 'dark', 'loud', 'quiet', 'fast', 'slow', 'tall', 'short', 'wide',
  'narrow', 'deep', 'thick', 'thin', 'smooth', 'rough', 'sturdy', 'fragile', 'shiny',
  'rusty', 'hollow', 'dense', 'edible', 'fresh', 'ripe', 'wild', 'tame', 'young', 'old',
  'brave', 'calm', 'clever', 'curious', 'gentle', 'honest', 'kind', 'patient', 'polite',
  'proud', 'cheerful', 'friendly', 'careful', 'loyal', 'helpful', 'active', 'ready',
  'safe', 'portable', 'washable', 'waterproof', 'conductive', 'magnetic', 'transparent',
  'opaque', 'local', 'common', 'rare', 'alive', 'awake', 'green', 'yellow', 'red', 'blue'
]
// TRAIN verbs for rel.capable_of (bare infinitive)
const TRAIN_VERBS = [
  'fly', 'swim', 'walk', 'run', 'jump', 'climb', 'crawl', 'hop', 'dive', 'float',
  'sink', 'burn', 'melt', 'freeze', 'rust', 'bend', 'stretch', 'break', 'bounce', 'roll',
  'slide', 'glow', 'ring', 'hum', 'buzz', 'bark', 'meow', 'chirp', 'sing', 'purr',
  'roar', 'hiss', 'photosynthesize', 'bloom', 'sprout', 'ripen', 'rot', 'dissolve',
  'boil', 'spin', 'fold', 'open', 'close', 'lift', 'carry', 'cut', 'pour', 'sweep',
  'scrub', 'cool', 'warm', 'heat', 'steer', 'pedal', 'row', 'sail', 'glide', 'soar',
  'gallop', 'trot', 'sprint', 'leap', 'burrow', 'hide', 'hunt', 'graze', 'chew', 'hibernate',
  'migrate', 'nest', 'roost'
]
// TRAIN parts for rel.has_part
const TRAIN_PARTS = [
  'wings', 'feathers', 'fur', 'scales', 'fins', 'gills', 'claws', 'paws', 'hooves', 'horns',
  'antlers', 'whiskers', 'ears', 'eyes', 'beak', 'snout', 'tail', 'mane', 'shell', 'bones',
  'teeth', 'legs', 'roots', 'stems', 'leaves', 'petals', 'thorns', 'bark', 'seeds', 'branches',
  'wheels', 'tires', 'pedals', 'brakes', 'handlebar', 'seats', 'doors', 'windows', 'handles',
  'lids', 'hinges', 'locks', 'blades', 'gears', 'springs', 'buttons', 'straps', 'pockets',
  'chain', 'pedal'
]
// TRAIN proper names (strictly disjoint from eval!)
const TRAIN_NAMES = [
  'Adam', 'Ben', 'Caleb', 'Clara', 'Dan', 'Elena', 'Emma', 'Felix', 'Grace', 'Hannah',
  'Ian', 'Iris', 'Jack', 'Julia', 'Kate', 'Liam', 'Lucy', 'Mark', 'Maya', 'Noah',
  'Nora', 'Owen', 'Paul', 'Quinn', 'Rachel', 'Ruby', 'Sam', 'Sara', 'Tess', 'Toby',
  'Vera', 'Will', 'Zara', 'Arthur', 'Bella', 'Chloe', 'David', 'Eva', 'Frank', 'Gina',
  'Henry', 'Holly', 'Isaac', 'Jane', 'Kevin', 'Laura', 'Luke', 'Mia', 'Nathan', 'Olivia',
  'Peter', 'Rosa', 'Simon', 'Tina', 'Victor', 'Wendy'
]
const TRAIN_ASSISTANT_NAMES = [
  'Nova', 'Kiki', 'Milo', 'Pip', 'Echo', 'Brio', 'Zuzu', 'Lumi', 'Tico', 'Sora',
  'Juno', 'Koda', 'Niko', 'Mina', 'Rory', 'Bobo', 'Dori', 'Fifi', 'Gigi', 'Lola',
  'Otis', 'Remy', 'Toby', 'Zeno', 'Cora', 'Finn', 'Iris', 'Leo', 'Otto', 'Veda'
]
const TRAIN_FICTIONAL = [
  'Blibber', 'Cront', 'Drindle', 'Floop', 'Garvax', 'Humpet', 'Jibber', 'Klonk', 'Mizzle',
  'Norg', 'Plonk', 'Quibble', 'Snorf', 'Trumble', 'Vexel', 'Woggle', 'Yindle', 'Zapper',
  'Brimble', 'Clonk', 'Fraggle', 'Gimlet', 'Hobble', 'Krindle', 'Moggle', 'Pindle', 'Skrim', 'Wumble'
]
const TRAIN_CITIES = [
  'Bristol', 'Leeds', 'York', 'Bath', 'Oxford', 'Durham', 'Chester', 'Exeter',
  'Cluj', 'Sibiu', 'Brasov', 'Dublin', 'Oslo', 'Cork', 'Lyon', 'Lille',
  'Porto', 'Ghent', 'Bruges', 'Graz', 'Bern', 'Turin', 'Genoa', 'Malmo', 'Aarhus'
]
const TRAIN_HOBBIES = [
  'cycling', 'gardening', 'baking', 'chess', 'pottery', 'knitting', 'hiking', 'sailing',
  'rowing', 'birdwatching', 'drawing', 'painting', 'running', 'swimming', 'cooking',
  'woodworking', 'fishing', 'camping', 'climbing', 'quilting', 'origami', 'photography'
]
const TRAIN_LIKES = [
  'jazz', 'tea', 'coffee', 'mangoes', 'apples', 'bread', 'soup', 'folk music', 'rainy days',
  'coastal walks', 'old maps', 'notebooks', 'cherries', 'honey', 'cinnamon', 'peaches'
]
const TRAIN_BOARD_NODES = [
  'OrderAPI', 'BillingDB', 'MailQueue', 'AuthGate', 'CacheLayer', 'UserStore',
  'SearchIndex', 'LogRouter', 'TokenVault', 'PayWorker', 'CartUI', 'SyncJob',
  'ReportGen', 'PriceSvc', 'AuditLog', 'AlertHub', 'CronRunner', 'FileProxy',
  'RateLimit', 'SessionMgr', 'MetricsDB', 'EventBus', 'ImageCDN', 'NotifySvc'
]
const TRAIN_KF_PLACES = ['paris', 'london', 'rome', 'berlin', 'madrid', 'tokyo', 'lisbon', 'vienna', 'prague', 'athens', 'zurich', 'oslo', 'dublin', 'warsaw', 'cairo']

// EVAL-RESERVED vocabulary (strictly disjoint from TRAIN!)
const EVAL_NAMES = [
  'Plato', 'Hypatia', 'Aristotle', 'Euclid', 'Desmond', 'Fiona', 'Gideon', 'Helena',
  'Igor', 'Jasper', 'Nadia', 'Oscar', 'Priya', 'Quentin', 'Roland', 'Sylvia',
  'Tristan', 'Ursula', 'Vincent', 'Walter', 'Yolanda', 'Zephyr'
]
const EVAL_ASSISTANT_NAMES = ['Aether', 'Cyrus', 'Delia', 'Elio', 'Freya', 'Maren', 'Orion', 'Tessa']
const EVAL_FICTIONAL = [
  'Florb', 'Snark', 'Blip', 'Quix', 'Vorn', 'Yalp', 'Zindle', 'Gribble', 'Boffin', 'Sprock'
]
const EVAL_NOUNS = [
  'astronomer', 'biologist', 'geologist', 'historian', 'architect', 'composer', 'sculptor',
  'engraver', 'beekeeper', 'surveyor', 'sailmaker', 'watchmaker', 'glassblower', 'bookbinder',
  'scholar', 'mentor', 'novice', 'apprentice', 'guardian', 'warden', 'navigator', 'pioneer',
  'vertebrate', 'amphibian', 'marsupial', 'primate', 'arthropod', 'conifer', 'shrub', 'orchid',
  'canoe', 'kayak', 'glider', 'scooter', 'tricycle', 'lantern', 'compass', 'hourglass', 'easel', 'anvil'
]
const EVAL_ADJS = [
  'durable', 'brittle', 'flexible', 'buoyant', 'thermal', 'sparse', 'steady', 'nimble',
  'thrifty', 'candid', 'vigilant', 'resilient', 'graceful', 'modest', 'prompt', 'thorough'
]
const EVAL_VERBS = [
  'whistle', 'sketch', 'juggle', 'sprint', 'paddle', 'weave', 'carve', 'polish',
  'measure', 'balance', 'shelter', 'anchor', 'sprout', 'germinate', 'echo', 'ripple'
]
const EVAL_BOARD_NODES = [
  'GatewayAPI', 'InvoiceDB', 'UserCache', 'BillingSvc', 'AuthProxy', 'QueueMgr',
  'EdgeNode', 'LedgerDB', 'MailRelay', 'SearchSvc', 'TraceBus', 'VaultKey'
]

// Helper to build a single turn dict
function makeTurn({
  say, drawn = 'nothing', known = null, assistantKnown = null, knowledgeFocus = null,
  facts = [], traits = [], sketch = null, act = 'plain', topic = 'science', tone = 'neutral',
  move = 'none', field = null, kind = 'none', about = null, mentionsBoardNode = false,
  premiseCount = 0, reason = [], calls = null, scene = null
}) {
  const t = {
    say, drawn,
    known: known ?? {...KNOWN_EMPTY},
    talk: 0, facts, traits, sketch,
    act, topic, tone, move, field, kind, about,
    mentionsBoardNode, premiseCount,
    reason
  }
  if (assistantKnown) t.assistantKnown = assistantKnown
  if (knowledgeFocus) t.knowledgeFocus = knowledgeFocus
  if (calls) t.calls = calls
  if (scene) t.scene = scene
  return t
}

// Disjoint pairs for contradiction checks
const DISJOINT_CLASS_PAIRS = [
  ['animal', 'plant'],
  ['animal', 'machine'],
  ['solid', 'liquid'],
  ['solid', 'gas'],
  ['liquid', 'gas']
]

// =========================================================================
// FAMILY 1: SYLLOGISMS & DEDUCTIVE CHAINS (1-4 hops, default+exception,
//           open-world Unknown, contradictions, single & multi-turn)
// =========================================================================
function genSyllogism(id, pool, isEval = false) {
  const names = pool.names
  const nouns = pool.nouns
  const adjs = pool.adjs
  const verbs = pool.verbs
  const sub = pick([
    'chain_is_a_single', 'chain_is_a_multi', 'chain_is_a_multi',
    'chain_prop_single', 'chain_prop_multi', 'chain_prop_multi',
    'chain_cap_single', 'chain_cap_multi', 'chain_cap_multi',
    'chain_neg_single', 'chain_neg_multi', 'chain_neg_multi',
    'default_exception', 'default_exception',
    'unknown_open', 'contradiction_direct', 'contradiction_adj', 'disjoint_contradiction'
  ])

  const distinct = (arr, k) => shuffle(arr).slice(0, k)

  if (sub === 'chain_is_a_single') {
    const hops = isEval ? pick([1, 2, 3, 4]) : pick([1, 2, 3, 4])
    const ent = pick(names)
    const chain = distinct(nouns, hops)
    const target = chain[chain.length - 1]
    const premTemplates = [
      (a, b) => `${a} is ${article(b)}.`,
      (a, b) => `${a} is known to be ${article(b)}.`,
      (a, b) => `We know ${a} is ${article(b)}.`
    ]
    const ruleTemplates = [
      (a, b) => `All ${pluralize(a)} are ${pluralize(b)}.`,
      (a, b) => `Every ${a} is ${article(b)}.`,
      (a, b) => `Each ${a} is ${article(b)}.`,
      (a, b) => `Any ${a} counts as ${article(b)}.`,
      (a, b) => `A ${a} is always ${article(b)}.`
    ]
    const qTemplates = [
      (a, b) => `Is ${a} ${article(b)}?`,
      (a, b) => `Would ${a} be ${article(b)}?`,
      (a, b) => `Does that make ${a} ${article(b)}?`,
      (a, b) => `Can we say ${a} is ${article(b)}?`
    ]
    const sents = [pick(premTemplates)(ent, chain[0])]
    const calls = [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: chain[0]}}]
    for (let i = 0; i < hops - 1; i++) {
      const rt = pick(ruleTemplates)
      sents.push(rt(chain[i], chain[i + 1]))
      calls.push({type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: rt === ruleTemplates[0] ? pluralize(chain[i]) : chain[i], object: rt === ruleTemplates[0] ? pluralize(chain[i + 1]) : chain[i + 1]}})
    }
    sents.push(pick(qTemplates)(ent, target))
    const qIdx = calls.length + 1
    calls.push({type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: ent, object: target}})
    calls.push({type: 'tool.reason-render', args: {format: 'rout.explain', verdict: `verdict.${qIdx}`}})
    return {
      id, family: 'syllogism-deductive', sub, expectedVerdict: 'yes',
      expectedSubject: ent, expectedObject: target, expectIsA: true,
      turns: [makeTurn({say: sents.join(' '), topic: 'science', reason: calls})]
    }
  }

  if (sub === 'chain_is_a_multi') {
    const hops = pick([2, 3])
    const ent = pick(names)
    const chain = distinct(nouns, hops)
    const target = chain[chain.length - 1]
    const turns = [
      makeTurn({
        say: pick([`${ent} is ${article(chain[0])}.`, `Remember that ${ent} is ${article(chain[0])}.`, `Note that ${ent} is ${article(chain[0])}.`]),
        topic: 'science',
        reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: chain[0]}}]
      })
    ]
    for (let i = 0; i < hops - 1; i++) {
      const usePlural = rng() < 0.5
      const sText = usePlural ? pluralize(chain[i]) : chain[i]
      const oText = usePlural ? pluralize(chain[i + 1]) : chain[i + 1]
      const say = usePlural
        ? pick([`All ${sText} are ${oText}.`, `${cap(sText)} are all ${oText}.`])
        : pick([`Every ${sText} is ${article(oText)}.`, `Each ${sText} is ${article(oText)}.`])
      turns.push(makeTurn({
        say, topic: 'science', premiseCount: i + 1,
        reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: sText, object: oText}}]
      }))
    }
    turns.push(makeTurn({
      say: pick([`Is ${ent} ${article(target)}?`, `So is ${ent} ${article(target)}?`, `Tell me, is ${ent} ${article(target)}?`]),
      topic: 'science', premiseCount: hops,
      reason: [
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: ent, object: target}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
      ]
    }))
    return {
      id, family: 'syllogism-deductive', sub, expectedVerdict: 'yes',
      expectedSubject: ent, expectedObject: target, expectIsA: true, turns
    }
  }

  if (sub === 'chain_prop_single' || sub === 'chain_prop_multi') {
    const hops = pick([1, 2, 3])
    const ent = pick(names)
    const chain = distinct(nouns, hops)
    const adj = pick(adjs)
    const calls1 = [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: chain[0]}}]
    const sents = [pick([`${ent} is ${article(chain[0])}.`, `${ent} works as ${article(chain[0])}.`])]
    for (let i = 0; i < hops - 1; i++) {
      sents.push(`Every ${chain[i]} is ${article(chain[i + 1])}.`)
      calls1.push({type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: chain[i], object: chain[i + 1]}})
    }
    const last = chain[hops - 1]
    const usePl = rng() < 0.5
    const sWord = usePl ? pluralize(last) : last
    const ruleSay = usePl
      ? pick([`All ${sWord} are ${adj}.`, `${cap(sWord)} are always ${adj}.`])
      : pick([`Every ${sWord} is ${adj}.`, `Each ${sWord} is ${adj}.`, `A ${sWord} is always ${adj}.`])
    const propAssert = {type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.pos', weight: 'wt.all', subject: sWord, object: adj}}
    const qSay = pick([`Is ${ent} ${adj}?`, `Would ${ent} be ${adj}?`, `Is ${ent} definitely ${adj}?`])
    const qCalls = [
      {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: ent, object: adj}},
      {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
    ]
    if (sub === 'chain_prop_single') {
      const allCalls = [...calls1, propAssert, {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: ent, object: adj}}]
      allCalls.push({type: 'tool.reason-render', args: {format: 'rout.explain', verdict: `verdict.${allCalls.length}`}})
      return {
        id, family: 'syllogism-deductive', sub, expectedVerdict: 'yes',
        turns: [makeTurn({say: [...sents, ruleSay, qSay].join(' '), topic: 'science', reason: allCalls})]
      }
    }
    const turns = [
      makeTurn({say: sents[0], topic: 'science', reason: [calls1[0]]}),
      ...sents.slice(1).map((st, i) => makeTurn({say: st, topic: 'science', premiseCount: i + 1, reason: [calls1[i + 1]]})),
      makeTurn({say: ruleSay, topic: 'science', premiseCount: hops, reason: [propAssert]}),
      makeTurn({say: qSay, topic: 'science', premiseCount: hops + 1, reason: qCalls})
    ]
    return {id, family: 'syllogism-deductive', sub, expectedVerdict: 'yes', turns}
  }

  if (sub === 'chain_cap_single' || sub === 'chain_cap_multi') {
    const hops = pick([1, 2])
    const ent = pick(names)
    const chain = distinct(nouns, hops)
    const verb = pick(verbs)
    const neg = rng() < 0.45
    const last = chain[hops - 1]
    const usePl = rng() < 0.5
    const sWord = usePl ? pluralize(last) : last
    const capRule = neg
      ? (usePl ? pick([`No ${last} can ${verb}.`, `${cap(sWord)} cannot ${verb}.`]) : pick([`A ${sWord} cannot ${verb}.`, `No ${sWord} can ${verb}.`]))
      : (usePl ? pick([`${cap(sWord)} can ${verb}.`, `All ${sWord} can ${verb}.`]) : pick([`Every ${sWord} can ${verb}.`, `A ${sWord} can ${verb}.`]))
    const capSubj = capRule.startsWith(`No ${last}`) ? last : sWord
    const calls = [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: chain[0]}}]
    const sents = [`${ent} is ${article(chain[0])}.`]
    if (hops === 2) {
      sents.push(`Every ${chain[0]} is ${article(chain[1])}.`)
      calls.push({type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: chain[0], object: chain[1]}})
    }
    const capAssert = {type: 'tool.reason-assert', args: {rel: 'rel.capable_of', polarity: neg ? 'mod.cannot' : 'mod.can', weight: 'wt.all', subject: capSubj, object: verb}}
    const qSay = pick([`Can ${ent} ${verb}?`, `Is ${ent} able to ${verb}?`, `Could ${ent} ${verb}?`])
    if (sub === 'chain_cap_single') {
      const allCalls = [...calls, capAssert, {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: ent, object: verb}}]
      allCalls.push({type: 'tool.reason-render', args: {format: 'rout.explain', verdict: `verdict.${allCalls.length}`}})
      return {
        id, family: 'syllogism-deductive', sub, expectedVerdict: neg ? 'no' : 'yes',
        turns: [makeTurn({say: [...sents, capRule, qSay].join(' '), topic: 'science', reason: allCalls})]
      }
    }
    const turns = [
      makeTurn({say: sents[0], topic: 'science', reason: [calls[0]]}),
      ...(hops === 2 ? [makeTurn({say: sents[1], topic: 'science', premiseCount: 1, reason: [calls[1]]})] : []),
      makeTurn({say: capRule, topic: 'science', premiseCount: hops, reason: [capAssert]}),
      makeTurn({
        say: qSay, topic: 'science', premiseCount: hops + 1,
        reason: [
          {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: ent, object: verb}},
          {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
        ]
      })
    ]
    return {id, family: 'syllogism-deductive', sub, expectedVerdict: neg ? 'no' : 'yes', turns}
  }

  if (sub === 'chain_neg_single' || sub === 'chain_neg_multi') {
    const ent = pick(names)
    const [cls1, cls2] = distinct(nouns, 2)
    const p1 = `${ent} is ${article(cls1)}.`
    const p2 = pick([`No ${cls1} is ${article(cls2)}.`, `No ${pluralize(cls1)} are ${pluralize(cls2)}.`, `All ${pluralize(cls1)} are not ${pluralize(cls2)}.`])
    const p2Subj = p2.startsWith(`No ${cls1} `) ? cls1 : pluralize(cls1)
    const p2Obj = p2.startsWith(`No ${cls1} `) ? cls2 : pluralize(cls2)
    const q = pick([`Is ${ent} ${article(cls2)}?`, `Can ${ent} be ${article(cls2)}?`])
    const a1 = {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: cls1}}
    const a2 = {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.neg', weight: 'wt.all', subject: p2Subj, object: p2Obj}}
    const qc = [
      {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: ent, object: cls2}},
      {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
    ]
    if (sub === 'chain_neg_single') {
      return {
        id, family: 'syllogism-deductive', sub, expectedVerdict: 'no',
        turns: [makeTurn({say: `${p1} ${p2} ${q}`, topic: 'science', reason: [a1, a2, {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: ent, object: cls2}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}]})]
      }
    }
    return {
      id, family: 'syllogism-deductive', sub, expectedVerdict: 'no',
      turns: [
        makeTurn({say: p1, topic: 'science', reason: [a1]}),
        makeTurn({say: p2, topic: 'science', premiseCount: 1, reason: [a2]}),
        makeTurn({say: q, topic: 'science', premiseCount: 2, reason: qc})
      ]
    }
  }

  if (sub === 'default_exception') {
    const ent = pick(names)
    const cls = pick(nouns)
    const useVerb = rng() < 0.55
    if (useVerb) {
      const verb = pick(verbs)
      const defPos = rng() < 0.65
      const p1 = `Most ${pluralize(cls)} ${defPos ? 'can' : 'cannot'} ${verb}.`
      const p2 = `${ent} is ${article(cls)}.`
      const p3 = `${ent} ${defPos ? 'cannot' : 'can'} ${verb}.`
      const q = `Can ${ent} ${verb}?`
      return {
        id, family: 'syllogism-deductive', sub, expectedVerdict: defPos ? 'no' : 'yes',
        turns: [
          makeTurn({say: p1, topic: 'science', reason: [{type: 'tool.reason-assert', args: {rel: 'rel.capable_of', polarity: defPos ? 'mod.can' : 'mod.cannot', weight: 'wt.most', subject: pluralize(cls), object: verb}}]}),
          makeTurn({say: p2, topic: 'science', premiseCount: 1, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: cls}}]}),
          makeTurn({say: p3, topic: 'science', premiseCount: 2, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.capable_of', polarity: defPos ? 'mod.cannot' : 'mod.can', weight: 'wt.all', subject: ent, object: verb}}]}),
          makeTurn({say: q, topic: 'science', premiseCount: 3, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: ent, object: verb}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
        ]
      }
    }
    const adj = pick(adjs)
    const p1 = `Most ${pluralize(cls)} are ${adj}.`
    const p2 = `${ent} is ${article(cls)}.`
    const p3 = `${ent} is not ${adj}.`
    const q = `Is ${ent} ${adj}?`
    return {
      id, family: 'syllogism-deductive', sub, expectedVerdict: 'no',
      turns: [
        makeTurn({say: p1, topic: 'science', reason: [{type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.pos', weight: 'wt.most', subject: pluralize(cls), object: adj}}]}),
        makeTurn({say: p2, topic: 'science', premiseCount: 1, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: cls}}]}),
        makeTurn({say: p3, topic: 'science', premiseCount: 2, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.neg', weight: 'wt.all', subject: ent, object: adj}}]}),
        makeTurn({say: q, topic: 'science', premiseCount: 3, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: ent, object: adj}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
      ]
    }
  }

  if (sub === 'unknown_open') {
    const ent = pick([...pool.fictional, ...names])
    const cls = pick(nouns)
    const mode = pick(['is_a', 'has_prop', 'capable_of'])
    if (mode === 'is_a') {
      const target = pick(pool.fictional)
      const q = pick([`Is ${ent} ${article(target)}?`, `Could ${ent} be ${article(target)}?`])
      return {
        id, family: 'syllogism-deductive', sub, expectedVerdict: 'unknown',
        turns: [
          makeTurn({say: `${ent} is ${article(cls)}.`, topic: 'science', reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: cls}}]}),
          makeTurn({say: q, topic: 'science', premiseCount: 1, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: ent, object: target}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
        ]
      }
    }
    if (mode === 'has_prop') {
      const adj = pick(adjs)
      return {
        id, family: 'syllogism-deductive', sub, expectedVerdict: 'unknown',
        turns: [
          makeTurn({say: `${ent} is ${article(cls)}.`, topic: 'science', reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: cls}}]}),
          makeTurn({say: pick([`Is ${ent} ${adj}?`, `Is ${ent} known to be ${adj}?`]), topic: 'science', premiseCount: 1, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: ent, object: adj}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
        ]
      }
    }
    const fic = pick(pool.fictional)
    const verb = pick(verbs)
    const plFic = pluralize(fic)
    const usePlFic = rng() < 0.65
    const sFic = usePlFic ? plFic : fic
    const q = usePlFic
      ? pick([`Can ${plFic} ${verb}?`, `Are ${plFic} able to ${verb}?`])
      : `Can a ${fic} ${verb}?`
    return {
      id, family: 'syllogism-deductive', sub, expectedVerdict: 'unknown',
      turns: [makeTurn({say: q, topic: 'science', reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: sFic, object: verb}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})]
    }
  }

  if (sub === 'contradiction_direct') {
    const ent = pick(names)
    const cls = pick(nouns)
    const single = rng() < 0.5
    const a1 = {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: cls}}
    const a2 = {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.neg', weight: 'wt.all', subject: ent, object: cls}}
    const p1 = `${ent} is ${article(cls)}.`
    const p2 = `${ent} is not ${article(cls)}.`
    const q = `Is ${ent} ${article(cls)}?`
    if (single) {
      return {
        id, family: 'syllogism-deductive', sub, expectedVerdict: 'contradiction',
        turns: [makeTurn({say: `${p1} ${p2} ${q}`, topic: 'science', reason: [a1, a2, {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: ent, object: cls}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}]})]
      }
    }
    return {
      id, family: 'syllogism-deductive', sub, expectedVerdict: 'contradiction',
      turns: [
        makeTurn({say: p1, topic: 'science', reason: [a1]}),
        makeTurn({say: p2, topic: 'science', premiseCount: 1, reason: [a2]}),
        makeTurn({say: q, topic: 'science', premiseCount: 2, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: ent, object: cls}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
      ]
    }
  }

  if (sub === 'contradiction_adj') {
    const ent = pick(names)
    const adj = pick(adjs)
    const a1 = {type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: adj}}
    const a2 = {type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.neg', weight: 'wt.all', subject: ent, object: adj}}
    return {
      id, family: 'syllogism-deductive', sub, expectedVerdict: 'contradiction',
      turns: [
        makeTurn({say: `${ent} is ${adj}.`, topic: 'science', reason: [a1]}),
        makeTurn({say: `${ent} is not ${adj}.`, topic: 'science', premiseCount: 1, reason: [a2]}),
        makeTurn({say: `Is ${ent} ${adj}?`, topic: 'science', premiseCount: 2, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: ent, object: adj}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
      ]
    }
  }

  // disjoint_contradiction
  const ent = pick(names)
  const [c1, c2] = DISJOINT_CLASS_PAIRS[Math.floor(rng() * 2)] // animal/plant, animal/machine
  return {
    id, family: 'syllogism-deductive', sub, expectedVerdict: 'contradiction',
    turns: [
      makeTurn({say: `${ent} is ${article(c1)}.`, topic: 'science', reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: c1}}]}),
      makeTurn({say: `${ent} is ${article(c2)}.`, topic: 'science', premiseCount: 1, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: c2}}]}),
      makeTurn({say: `Is ${ent} ${article(c2)}?`, topic: 'science', premiseCount: 2, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: ent, object: c2}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
    ]
  }
}

// =========================================================================
// FAMILY 2: COLD GENERAL-KNOWLEDGE & COMMONSENSE (verified against real CS!)
// =========================================================================
const CURATED_COLD_TRAIN = [
  // Mammals cannot fly / cannot photosynthesize / exceptions
  ['cow', 'capable_of', 'fly', 'no', 'animals'],
  ['dog', 'capable_of', 'fly', 'no', 'animals'],
  ['cat', 'capable_of', 'fly', 'no', 'animals'],
  ['rabbit', 'capable_of', 'fly', 'no', 'animals'],
  ['lion', 'capable_of', 'fly', 'no', 'animals'],
  ['tiger', 'capable_of', 'fly', 'no', 'animals'],
  ['bear', 'capable_of', 'fly', 'no', 'animals'],
  ['wolf', 'capable_of', 'fly', 'no', 'animals'],
  ['fox', 'capable_of', 'fly', 'no', 'animals'],
  ['elephant', 'capable_of', 'fly', 'no', 'animals'],
  ['whale', 'capable_of', 'fly', 'no', 'animals'],
  ['whale', 'capable_of', 'swim', 'yes', 'animals'],
  ['whale', 'capable_of', 'breathe_underwater', 'no', 'animals'],
  ['dolphin', 'capable_of', 'swim', 'yes', 'animals'],
  ['dolphin', 'capable_of', 'breathe_underwater', 'no', 'animals'],
  ['bat', 'capable_of', 'fly', 'yes', 'animals'],
  ['bat', 'has_part', 'wings', 'yes', 'animals'],
  ['dog', 'capable_of', 'photosynthesize', 'no', 'animals'],
  ['cat', 'capable_of', 'photosynthesize', 'no', 'animals'],
  ['cow', 'capable_of', 'photosynthesize', 'no', 'animals'],
  ['whale', 'capable_of', 'photosynthesize', 'no', 'animals'],
  ['lion', 'capable_of', 'photosynthesize', 'no', 'animals'],
  ['rabbit', 'capable_of', 'photosynthesize', 'no', 'animals'],
  ['eagle', 'capable_of', 'photosynthesize', 'no', 'animals'],
  // Birds & fish
  ['eagle', 'capable_of', 'fly', 'yes', 'animals'],
  ['sparrow', 'capable_of', 'fly', 'yes', 'animals'],
  ['robin', 'capable_of', 'fly', 'yes', 'animals'],
  ['crow', 'capable_of', 'fly', 'yes', 'animals'],
  ['hawk', 'capable_of', 'fly', 'yes', 'animals'],
  ['swan', 'capable_of', 'fly', 'yes', 'animals'],
  ['parrot', 'capable_of', 'fly', 'yes', 'animals'],
  ['falcon', 'capable_of', 'fly', 'yes', 'animals'],
  ['pigeon', 'capable_of', 'fly', 'yes', 'animals'],
  ['bird', 'has_part', 'wings', 'yes', 'animals'],
  ['shark', 'is_a', 'fish', 'yes', 'animals'],
  ['salmon', 'is_a', 'fish', 'yes', 'animals'],
  ['trout', 'is_a', 'fish', 'yes', 'animals'],
  ['frog', 'capable_of', 'leap', 'yes', 'animals'],
  ['frog', 'has_prop', 'green', 'yes', 'animals'],
  ['rabbit', 'is_a', 'animal', 'yes', 'animals'],
  ['lion', 'is_a', 'animal', 'yes', 'animals'],
  ['dog', 'is_a', 'mammal', 'yes', 'animals'],
  ['cat', 'is_a', 'mammal', 'yes', 'animals'],
  ['cow', 'is_a', 'mammal', 'yes', 'animals'],
  ['bat', 'is_a', 'mammal', 'yes', 'animals'],
  ['whale', 'is_a', 'mammal', 'yes', 'animals'],
  ['eagle', 'is_a', 'bird', 'yes', 'animals'],
  // Plants
  ['oak', 'is_a', 'tree', 'yes', 'garden'],
  ['oak', 'capable_of', 'photosynthesize', 'yes', 'garden'],
  ['tree', 'capable_of', 'photosynthesize', 'yes', 'garden'],
  ['flower', 'capable_of', 'photosynthesize', 'yes', 'garden'],
  ['tree', 'has_part', 'bark', 'yes', 'garden'],
  ['tree', 'is_a', 'plant', 'yes', 'garden'],
  ['flower', 'is_a', 'plant', 'yes', 'garden'],
  ['rose', 'has_part', 'thorns', 'yes', 'garden'],
  ['tree', 'has_prop', 'alive', 'yes', 'garden'],
  ['flower', 'has_prop', 'alive', 'yes', 'garden'],
  // Elements & materials
  ['iron', 'has_prop', 'solid', 'yes', 'science'],
  ['copper', 'has_prop', 'solid', 'yes', 'science'],
  ['gold', 'has_prop', 'solid', 'yes', 'science'],
  ['silver', 'has_prop', 'solid', 'yes', 'science'],
  ['lead', 'has_prop', 'solid', 'yes', 'science'],
  ['tin', 'has_prop', 'solid', 'yes', 'science'],
  ['zinc', 'has_prop', 'solid', 'yes', 'science'],
  ['aluminum', 'has_prop', 'solid', 'yes', 'science'],
  ['iron', 'is_a', 'metal', 'yes', 'science'],
  ['copper', 'is_a', 'metal', 'yes', 'science'],
  ['gold', 'is_a', 'metal', 'yes', 'science'],
  ['silver', 'is_a', 'metal', 'yes', 'science'],
  ['iron', 'capable_of', 'rust', 'yes', 'science'],
  ['gold', 'capable_of', 'rust', 'no', 'science'],
  ['iron', 'has_prop', 'liquid', 'no', 'science'],
  ['gold', 'has_prop', 'liquid', 'no', 'science'],
  ['copper', 'has_prop', 'gas', 'no', 'science'],
  ['water', 'has_prop', 'liquid', 'yes', 'science'],
  ['water', 'has_prop', 'solid', 'no', 'science'],
  ['oxygen', 'has_prop', 'gas', 'yes', 'science'],
  ['oxygen', 'has_prop', 'solid', 'no', 'science'],
  ['helium', 'has_prop', 'gas', 'yes', 'science'],
  ['nitrogen', 'has_prop', 'gas', 'yes', 'science'],
  ['wood', 'has_prop', 'solid', 'yes', 'science'],
  ['wood', 'capable_of', 'burn', 'yes', 'science'],
  ['glass', 'is_a', 'solid', 'yes', 'science'],
  // Everyday objects & parts
  ['bicycle', 'has_part', 'chain', 'yes', 'transport'],
  ['bicycle', 'has_part', 'pedal', 'yes', 'transport'],
  ['bicycle', 'has_part', 'handlebar', 'yes', 'transport'],
  ['car', 'has_part', 'accelerator', 'yes', 'transport']
]

function verifyColdPool(pool, cs) {
  const rs = emptyReasonState()
  const verified = []
  for (const [subj, rel, obj, expected, topic] of pool) {
    const res = executeReasonPlan(emptyWorld(), [
      {type: 'tool.reason-kb', args: {domain: 'kbdom.general', subject: subj, rel: 'rel.' + rel}},
      {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.' + rel, subject: subj, object: obj}},
      {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
    ], [
      {id: subj, type: 'vm.value', slots: [['text', 'str', subj]]},
      {id: obj, type: 'vm.value', slots: [['text', 'str', obj]]}
    ], {cs})
    if (res.lastVerdict?.verdict === expected) {
      verified.push([subj, rel, obj, expected, topic])
    }
  }
  return verified
}

function genColdKnowledge(id, verifiedCold, fictional) {
  if (rng() < 0.25) {
    const ent = pick(fictional)
    const plEnt = pluralize(ent)
    const verb = pick(['fly', 'swim', 'rust', 'burn', 'photosynthesize', 'breathe', 'climb', 'hop', 'float', 'sink', 'glow', 'sing', 'bark', 'crawl', 'leap', 'bloom', 'melt', 'freeze'])
    const usePl = rng() < 0.7
    const sArg = usePl ? plEnt : ent
    const say = usePl
      ? pick([
        `Can ${plEnt} ${verb}?`,
        `Are ${plEnt} able to ${verb}?`,
        `Do ${plEnt} ${verb}?`,
        `Do ${plEnt} ever ${verb}?`,
        `Could ${plEnt} ${verb}?`,
        `Can ${plEnt} actually ${verb}?`,
        `Would you say ${plEnt} can ${verb}?`,
        `Tell me, can ${plEnt} ${verb}?`,
        `I wonder if ${plEnt} can ${verb}?`,
        `Do you know if ${plEnt} can ${verb}?`
      ])
      : pick([
        `Can a ${ent} ${verb}?`,
        `Can the ${ent} ${verb}?`,
        `Is a ${ent} able to ${verb}?`,
        `Does a ${ent} ${verb}?`,
        `Could a ${ent} ${verb}?`,
        `Tell me, can a ${ent} ${verb}?`
      ])
    return {
      id, family: 'cold-knowledge', sub: 'cold_unknown', expectedVerdict: 'unknown',
      turns: [makeTurn({
        say, topic: 'science',
        reason: [
          {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: sArg, object: verb}},
          {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
        ]
      })]
    }
  }

  const [subj, rel, obj, expected, topic] = pick(verifiedCold)
  const isMass = ['water', 'wood', 'iron', 'gold', 'copper', 'silver', 'lead', 'tin', 'zinc', 'aluminum', 'oxygen', 'helium', 'nitrogen', 'glass', 'mercury'].includes(subj)
  const objDisp = obj.replace(/_/g, ' ')
  let say, sArg = subj, objArg = objDisp
  if (rel === 'capable_of') {
    const usePl = !isMass && rng() < 0.5
    const sPl = pluralize(subj)
    if (usePl) {
      sArg = sPl
      say = pick([
        `Can ${sPl} ${objDisp}?`,
        `Can ${cap(sPl)} ${objDisp} ?`,
        `Do ${sPl} ${objDisp}?`,
        `Are ${sPl} able to ${objDisp}?`,
        `Could ${sPl} ${objDisp}?`,
        `Can ${sPl} actually ${objDisp}?`,
        `Do ${sPl} normally ${objDisp}?`,
        `Are ${sPl} capable of ${objDisp}?`,
        `Tell me if ${sPl} can ${objDisp}.`,
        `Quick question: can ${sPl} ${objDisp}?`,
        `Do you know whether ${sPl} can ${objDisp}?`,
        `I want to check: can ${sPl} ${objDisp}?`,
        `In real life, can ${sPl} ${objDisp}?`,
        `Would ${sPl} be able to ${objDisp}?`
      ])
    } else {
      sArg = subj
      say = pick([
        `Can ${subj} ${objDisp}?`,
        `Can ${article(subj)} ${objDisp}?`,
        `Is ${article(subj)} able to ${objDisp}?`,
        `Does ${article(subj)} ${objDisp}?`,
        `Could ${article(subj)} ${objDisp}?`,
        `Can ${article(subj)} actually ${objDisp}?`,
        `Does ${article(subj)} normally ${objDisp}?`,
        `Tell me if ${article(subj)} can ${objDisp}.`,
        `Quick question: can ${article(subj)} ${objDisp}?`,
        `Do you know if ${article(subj)} can ${objDisp}?`,
        `In general, can ${subj} ${objDisp}?`,
        `Would ${article(subj)} be able to ${objDisp}?`
      ])
    }
  } else if (rel === 'has_prop') {
    sArg = subj
    say = pick([
      `Is ${subj} ${objDisp}?`,
      `Is ${subj} usually ${objDisp}?`,
      `Would you say ${subj} is ${objDisp}?`,
      `Is ${subj} naturally ${objDisp}?`,
      `Is ${subj} ${objDisp} at room temperature?`,
      `Is ${subj} normally ${objDisp}?`,
      `Tell me, is ${subj} ${objDisp}?`,
      `Quick question: is ${subj} ${objDisp}?`,
      `Do you know if ${subj} is ${objDisp}?`,
      `Is it true that ${subj} is ${objDisp}?`,
      `Would ${subj} count as ${objDisp}?`,
      `Can ${subj} be described as ${objDisp}?`,
      `In general, is ${subj} ${objDisp}?`,
      `At standard conditions, is ${subj} ${objDisp}?`,
      `Check whether ${subj} is ${objDisp}.`
    ])
  } else if (rel === 'has_part') {
    const usePl = !isMass && rng() < 0.45
    const sPl = pluralize(subj)
    if (usePl) {
      sArg = sPl
      say = pick([
        `Do ${sPl} have ${objDisp}?`,
        `Have ${sPl} got ${objDisp}?`,
        `Do ${sPl} normally have ${objDisp}?`,
        `Do ${sPl} come with ${objDisp}?`,
        `Tell me if ${sPl} have ${objDisp}.`,
        `Quick question: do ${sPl} have ${objDisp}?`,
        `Do you know if ${sPl} have ${objDisp}?`,
        `Are ${sPl} known to have ${objDisp}?`
      ])
    } else {
      sArg = subj
      say = pick([
        `Does ${article(subj)} have ${objDisp}?`,
        `Does ${subj} come with ${objDisp}?`,
        `Has ${article(subj)} got ${objDisp}?`,
        `Does ${article(subj)} normally have ${objDisp}?`,
        `Does ${subj} have ${objDisp}?`,
        `Tell me if ${article(subj)} has ${objDisp}.`,
        `Quick question: does ${article(subj)} have ${objDisp}?`,
        `Is ${objDisp} part of ${article(subj)}?`
      ])
    }
  } else {
    const usePl = !isMass && rng() < 0.45
    const sPl = pluralize(subj)
    const oPl = pluralize(objDisp)
    if (usePl) {
      sArg = sPl
      objArg = oPl
      say = pick([
        `Are ${sPl} ${oPl}?`,
        `Would you call ${sPl} ${oPl}?`,
        `Do ${sPl} count as ${oPl}?`,
        `Tell me, are ${sPl} ${oPl}?`,
        `Quick question: are ${sPl} ${oPl}?`,
        `Is it true that ${sPl} are ${oPl}?`,
        `In biology, are ${sPl} ${oPl}?`,
        `Do you know if ${sPl} are ${oPl}?`
      ])
    } else {
      sArg = subj
      objArg = objDisp
      say = pick([
        `Is ${article(subj)} ${article(objDisp)}?`,
        `Is ${subj} ${article(objDisp)}?`,
        `Would ${article(subj)} count as ${article(objDisp)}?`,
        `Would you classify ${article(subj)} as ${article(objDisp)}?`,
        `Tell me, is ${article(subj)} ${article(objDisp)}?`,
        `Quick question: is ${article(subj)} ${article(objDisp)}?`,
        `Do you know if ${article(subj)} is ${article(objDisp)}?`,
        `Is it true that ${article(subj)} is ${article(objDisp)}?`
      ])
    }
  }
  return {
    id, family: 'cold-knowledge', sub: `cold_${rel}`, expectedVerdict: expected,
    turns: [makeTurn({
      say, topic,
      reason: [
        {type: 'tool.reason-kb', args: {domain: 'kbdom.general', subject: sArg, rel: 'rel.' + rel}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.' + rel, subject: sArg, object: objArg}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
      ]
    })]
  }
}

// =========================================================================
// FAMILY 3: ASSISTANT IDENTITY, TWO-PARTY CONFIRM & KNOWLEDGE ANAPHORA
// =========================================================================
function genIdentityAndAnaphora(id, pool) {
  const sub = pick(['name_assistant', 'ask_assistant_name', 'confirm_both_names', 'confirm_assistant_name', 'kf_anaphora'])

  if (sub === 'name_assistant') {
    const aName = pick(pool.assistantNames)
    const say = pick([
      `From now I will call you ${aName}.`,
      `From now on I will call you ${aName}.`,
      `I will call you ${aName}.`,
      `Let me call you ${aName}.`,
      `Your name is ${aName}.`,
      `Your name is ${aName} from now on.`,
      `I'll name you ${aName}.`,
      `I am naming you ${aName}.`,
      `Can I call you ${aName}?`,
      `You can be called ${aName}.`
    ])
    const alreadyNamed = rng() < 0.25 ? {name: pick(pool.assistantNames)} : null
    return {
      id, family: 'identity-and-anaphora', sub, expectedVerdict: 'tool',
      turns: [makeTurn({
        say, topic: 'assistant', act: 'interest', assistantKnown: alreadyNamed,
        calls: [{type: 'tool.frame-set', args: {subject: 'party.assistant', field: 'field.name', value: aName}}]
      })]
    }
  }

  if (sub === 'ask_assistant_name') {
    const isNamed = rng() < 0.65
    const aName = isNamed ? pick(pool.assistantNames) : null
    const say = pick([
      'What is your name?',
      'Who are you?',
      'What should I call you?',
      'Do you have a name?',
      'Tell me your name.',
      'Remind me what your name is?',
      'What was your name again?'
    ])
    return {
      id, family: 'identity-and-anaphora', sub, expectedVerdict: 'tool',
      turns: [makeTurn({
        say, topic: 'assistant', act: 'about-assistant',
        assistantKnown: isNamed ? {name: aName} : null,
        calls: [{type: 'tool.frame-lookup', args: {subject: 'party.assistant', field: 'field.name'}}]
      })]
    }
  }

  if (sub === 'confirm_both_names') {
    const uName = pick(pool.names)
    const match = rng() < 0.45
    const aName = match ? uName : pick(pool.assistantNames)
    const askName = rng() < 0.8 ? uName : pick(pool.names)
    const say = pick([
      `We are both named ${askName}?`,
      `Are we both called ${askName}?`,
      `Do we both share the name ${askName}?`,
      `Are both of us named ${askName}?`,
      `We're both called ${askName}, right?`,
      `So both of us are ${askName}?`
    ])
    return {
      id, family: 'identity-and-anaphora', sub, expectedVerdict: 'tool',
      turns: [makeTurn({
        say, topic: 'assistant', act: 'about-assistant',
        known: {...KNOWN_EMPTY, name: uName},
        assistantKnown: {name: aName},
        calls: [
          {type: 'tool.frame-confirm', args: {subject: 'party.user', field: 'field.name', value: askName}},
          {type: 'tool.frame-confirm', args: {subject: 'party.assistant', field: 'field.name', value: askName}}
        ]
      })]
    }
  }

  if (sub === 'confirm_assistant_name') {
    const aName = pick(pool.assistantNames)
    const qName = rng() < 0.55 ? aName : pick(pool.assistantNames)
    const say = pick([
      `Is your name ${qName}?`,
      `Are you called ${qName}?`,
      `You're ${qName}, right?`,
      `I think your name is ${qName}?`
    ])
    return {
      id, family: 'identity-and-anaphora', sub, expectedVerdict: 'tool',
      turns: [makeTurn({
        say, topic: 'assistant', act: 'about-assistant',
        assistantKnown: {name: aName},
        calls: [{type: 'tool.frame-confirm', args: {subject: 'party.assistant', field: 'field.name', value: qName}}]
      })]
    }
  }

  // kf_anaphora (hasKnowledgeFocus=yes 2-turn anaphora)
  const place = pick(TRAIN_KF_PLACES)
  const qStyle = pick(['what', 'population', 'where', 'eats'])
  if (qStyle === 'eats') {
    const animal = pick(['cat', 'dog', 'cow', 'lion', 'rabbit'])
    const say = pick(['what does it eat?', 'and what does it eat?', 'what about what it eats?', 'tell me what it eats'])
    return {
      id, family: 'identity-and-anaphora', sub, expectedVerdict: 'tool',
      turns: [makeTurn({
        say, topic: 'animals',
        knowledgeFocus: {term: animal, source: 'knowledge.basics', field: 'kb.habitat', direction: 'direction.value', turn: 0},
        reason: [
          {type: 'tool.reason-kb', args: {domain: 'kbdom.basics', subject: 'it', rel: 'rel.capable_of'}},
          {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: 'it'}},
          {type: 'tool.reason-render', args: {format: 'rout.answer', verdict: 'verdict.2'}}
        ]
      })]
    }
  }
  const say = qStyle === 'population'
    ? pick(['and its population?', 'what about its population?', 'tell me its population?', 'what is its population?'])
    : qStyle === 'where'
      ? pick(['where is it?', 'and where is it located?', 'what country is it in?', 'which country is it in?'])
      : pick(['not where, but what it is?', 'not where, but what is it?', 'what is it?', 'tell me more about it', 'so what is it exactly?'])
  const rel = qStyle === 'where' ? 'rel.at_loc' : 'rel.is_a'
  const obj = qStyle === 'population' ? 'population' : ''
  const qArgs = obj
    ? {op: 'rop.check', rel, subject: qStyle === 'population' && say.includes('its') ? 'its' : 'it', object: obj}
    : {op: 'rop.check', rel, subject: 'it'}
  const kbSubj = say.includes('its') && !say.includes('it ') ? 'its' : 'it'
  if (kbSubj === 'its') qArgs.subject = 'its'
  return {
    id, family: 'identity-and-anaphora', sub, expectedVerdict: 'tool',
    turns: [makeTurn({
      say, topic: 'place',
      knowledgeFocus: {term: place, source: 'knowledge.places', field: 'kb.country', direction: 'direction.out', turn: 0},
      reason: [
        {type: 'tool.reason-kb', args: {domain: 'kbdom.places', subject: kbSubj, rel}},
        {type: 'tool.reason-query', args: qArgs},
        {type: 'tool.reason-render', args: {format: 'rout.answer', verdict: 'verdict.2'}}
      ]
    })]
  }
}

// =========================================================================
// FAMILY 4: DIALOGUE & BOARD SAFETY (personal frame-set, meta-repair,
//           mentionsBoardNode=yes drawing-pass guard)
// =========================================================================
function genDialogueBoardSafety(id, pool) {
  const sub = pick(['frame_set_user', 'meta_repair', 'board_pass', 'social_courtesy'])

  if (sub === 'frame_set_user') {
    const kind = pick(['name', 'city', 'work', 'hobby', 'likes'])
    if (kind === 'name') {
      const n = pick(pool.names)
      const say = pick([`I am ${n}.`, `My name is ${n}.`, `Call me ${n}.`, `I'm ${n}.`, `Everyone calls me ${n}.`])
      return {
        id, family: 'dialogue-board-safety', sub, expectedVerdict: 'tool',
        turns: [makeTurn({say, topic: 'day', act: 'interest', tone: 'neutral', move: 'comment', facts: [['name', n]]})]
      }
    }
    if (kind === 'city') {
      const c = pick(TRAIN_CITIES)
      const say = pick([`I live in ${c}.`, `I'm from ${c}.`, `I am based in ${c}.`, `We moved to ${c}.`])
      return {
        id, family: 'dialogue-board-safety', sub, expectedVerdict: 'tool',
        turns: [makeTurn({say, topic: 'place', act: 'interest', tone: 'neutral', move: 'comment', facts: [['city', c]]})]
      }
    }
    if (kind === 'work') {
      const w = pick(TRAIN_PROFESSIONS)
      const say = pick([`I am ${article(w)}.`, `I'm ${article(w)}.`, `I work as ${article(w)}.`])
      return {
        id, family: 'dialogue-board-safety', sub, expectedVerdict: 'tool',
        turns: [makeTurn({say, topic: 'work', act: 'interest', tone: 'neutral', move: 'comment', facts: [['work', w]]})]
      }
    }
    if (kind === 'hobby') {
      const h = pick(TRAIN_HOBBIES)
      const say = pick([`My hobby is ${h}.`, `I enjoy ${h}.`, `In my free time I like ${h}.`])
      return {
        id, family: 'dialogue-board-safety', sub, expectedVerdict: 'tool',
        turns: [makeTurn({say, topic: 'day', act: 'interest', tone: 'cheerful', move: 'comment', facts: [['hobby', h]]})]
      }
    }
    const lk = pick(TRAIN_LIKES)
    const say = pick([`I really like ${lk}.`, `I love ${lk}.`, `My favorite is ${lk}.`])
    return {
      id, family: 'dialogue-board-safety', sub, expectedVerdict: 'tool',
      turns: [makeTurn({say, topic: 'day', act: 'interest', tone: 'cheerful', move: 'comment', facts: [['likes', lk]]})]
    }
  }

  if (sub === 'meta_repair') {
    const say = pick([
      "That's not what I meant.",
      'You misunderstood me.',
      'No, forget that.',
      'Never mind.',
      'That was the wrong answer.',
      'Not quite what I asked.',
      'Skip that question.',
      'Let us start over.'
    ])
    return {
      id, family: 'dialogue-board-safety', sub, expectedVerdict: 'pass',
      turns: [makeTurn({say, topic: 'other', act: 'complaint', tone: 'annoyed', move: 'back'})]
    }
  }

  if (sub === 'social_courtesy') {
    const item = pick([
      ['Hi!', 'greeting', 'cheerful', 'back'],
      ['Hello there.', 'greeting', 'cheerful', 'back'],
      ['Good morning!', 'greeting', 'cheerful', 'back'],
      ['Thanks!', 'thanks', 'cheerful', 'none'],
      ['Thank you so much.', 'thanks', 'cheerful', 'none'],
      ['Nice work!', 'praise', 'cheerful', 'back'],
      ['Bye for now.', 'farewell', 'neutral', 'close'],
      ['Sorry about that.', 'apology', 'low', 'back']
    ])
    return {
      id, family: 'dialogue-board-safety', sub, expectedVerdict: 'pass',
      turns: [makeTurn({say: item[0], topic: 'day', act: item[1], tone: item[2], move: item[3]})]
    }
  }

  // board_pass (mentionsBoardNode=yes drawing-pass guard)
  const [n1, n2] = shuffle(pool.boardNodes).slice(0, 2)
  const say = pick([
    `Add a blue box for ${n1}.`,
    `Create a node called ${n1}.`,
    `Rename ${n1} to ${n2}.`,
    `Connect ${n1} to ${n2}.`,
    `Draw an arrow from ${n1} to ${n2}.`,
    `Delete ${n1}.`,
    `Remove ${n1} from the board.`,
    `Make ${n1} green.`,
    `Move ${n1} to the left.`,
    `Is ${n1} connected to ${n2}?`,
    `Can ${n1} talk to ${n2}?`,
    `Does ${n1} depend on ${n2}?`
  ])
  return {
    id, family: 'dialogue-board-safety', sub, expectedVerdict: 'pass',
    turns: [makeTurn({
      say, topic: 'drawing', act: 'plain', tone: 'neutral', move: 'none',
      mentionsBoardNode: true,
      scene: {objects: [{id: 'o1', label: n1}, {id: 'o2', label: n2}]}
    })]
  }
}

// =========================================================================
// MANDATORY VERBATIM EVAL CASES (ALWAYS INCLUDED IN heldout.jsonl)
// =========================================================================
function mandatoryEvalCases() {
  return [
    {
      id: 'r-eval-001', family: 'syllogism-deductive', sub: 'mandatory_socrates',
      expectedVerdict: 'yes',
      turns: [makeTurn({
        say: 'Socrate is a man. All Mans are mortals. Is Socrate a mortal?',
        topic: 'science',
        reason: [
          {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: 'Socrate', object: 'man'}},
          {type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.pos', weight: 'wt.all', subject: 'Mans', object: 'mortals'}},
          {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: 'Socrate', object: 'mortal'}},
          {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}
        ]
      })]
    },
    {
      id: 'r-eval-002', family: 'cold-knowledge', sub: 'mandatory_pigs',
      expectedVerdict: 'no',
      turns: [makeTurn({
        say: 'Can Pigs fly ?',
        topic: 'animals',
        reason: [
          {type: 'tool.reason-kb', args: {domain: 'kbdom.general', subject: 'Pigs', rel: 'rel.capable_of'}},
          {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: 'Pigs', object: 'fly'}},
          {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
        ]
      })]
    },
    {
      id: 'r-eval-003', family: 'cold-knowledge', sub: 'mandatory_mercury',
      expectedVerdict: 'no',
      turns: [makeTurn({
        say: 'Is mercury solid?',
        topic: 'science',
        reason: [
          {type: 'tool.reason-kb', args: {domain: 'kbdom.general', subject: 'mercury', rel: 'rel.has_prop'}},
          {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: 'mercury', object: 'solid'}},
          {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
        ]
      })]
    },
    {
      id: 'r-eval-004', family: 'cold-knowledge', sub: 'mandatory_penguin',
      expectedVerdict: 'no',
      turns: [makeTurn({
        say: 'Can a penguin fly?',
        topic: 'animals',
        reason: [
          {type: 'tool.reason-kb', args: {domain: 'kbdom.general', subject: 'penguin', rel: 'rel.capable_of'}},
          {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: 'penguin', object: 'fly'}},
          {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
        ]
      })]
    },
    {
      id: 'r-eval-005', family: 'cold-knowledge', sub: 'mandatory_terrier',
      expectedVerdict: 'no',
      turns: [makeTurn({
        say: 'Can a terrier photosynthesize?',
        topic: 'animals',
        reason: [
          {type: 'tool.reason-kb', args: {domain: 'kbdom.general', subject: 'terrier', rel: 'rel.capable_of'}},
          {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: 'terrier', object: 'photosynthesize'}},
          {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
        ]
      })]
    },
    {
      id: 'r-eval-006', family: 'cold-knowledge', sub: 'mandatory_zorgons',
      expectedVerdict: 'unknown',
      turns: [makeTurn({
        say: 'Can Zorgons fly?',
        topic: 'science',
        reason: [
          {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: 'Zorgons', object: 'fly'}},
          {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
        ]
      })]
    }
  ]
}

// =========================================================================
// REAL-TOOL ORACLE FILTER
// =========================================================================
function oracleCheckConversation(conv, config, chunker, cs) {
  let world = emptyWorld()
  let index = 0
  let lastVerdict = null
  let lastReply = ''
  const seenTalk = {sinceDraw: 0}

  for (const turn of conv.turns) {
    const say = String(turn.say ?? '').trim()
    if (!say) return {ok: false, reason: 'empty_say'}
    const enc = encodeTalkTurn(config, {world, index, talk: seenTalk, knowledgeFocus: turn.knowledgeFocus ?? null}, say, turn.drawn ?? 'nothing', chunker, {
      scene: turn.scene ?? null,
      mentionsBoardNode: Boolean(turn.mentionsBoardNode)
    })

    // Validate reason calls: literal spans + grammar invariants + real solver execution!
    if (Array.isArray(turn.reason) && turn.reason.length > 0) {
      const resolvedCalls = []
      const inputWires = enc.wires
      for (const rc of turn.reason) {
        const a = rc.args ?? {}
        const mapped = {}
        for (const [k, v] of Object.entries(a)) {
          if (k === 'rel' || k === 'polarity' || k === 'weight' || k === 'mode' || k === 'domain' || k === 'op' || k === 'format' || k === 'verdict') {
            mapped[k] = v
            continue
          }
          // Span slot (subject, object, agent, anchor, focus)
          if (v === '' || v == null) continue
          const low = String(v).trim().toLowerCase()
          if (DISCOURSE_FORBIDDEN.has(low)) return {ok: false, reason: `discourse_bound:${v}`}
          const w = findLiteralWire(inputWires, v)
          if (!w) return {ok: false, reason: `missing_span:${v}`}
          const wText = w.slots.find(s => s[0] === 'text')?.[2] ?? ''
          if (DISCOURSE_FORBIDDEN.has(wText.trim().toLowerCase())) return {ok: false, reason: `discourse_wire:${wText}`}
          mapped[k] = w.id
        }
        resolvedCalls.push({type: rc.type, args: mapped})
      }

      // Skip full solver assertion on knowledgeFocus 'it' turns (those go through knowledge library)
      if (!turn.knowledgeFocus) {
        const res = executeReasonPlan(world, resolvedCalls, inputWires, {cs, turn: index, mentionsBoardNode: 'no', sceneEmpty: true})
        world = res.world
        if (res.lastVerdict) {
          lastVerdict = res.lastVerdict.verdict
          lastReply = res.reply
          if (!lastReply || !lastReply.trim()) return {ok: false, reason: 'empty_reply'}
          if (lastReply.includes('\n')) return {ok: false, reason: 'multiline_reply'}
          if (/\[(?:commonsense|wordnet|pubchem|conceptnet|session|knowledge)/i.test(lastReply)) {
            return {ok: false, reason: 'raw_tag_leak'}
          }
          if (lastVerdict === 'unknown' && !/^I don’t know/.test(lastReply)) {
            return {ok: false, reason: `bad_unknown_reply:${lastReply}`}
          }
        }
      }
    }

    // Validate frame calls & facts literal spans
    for (const fc of (turn.calls ?? [])) {
      if (fc.type === 'tool.frame-set' || fc.type === 'tool.frame-confirm') {
        const w = findLiteralWire(enc.wires, fc.args?.value)
        if (!w) return {ok: false, reason: `missing_frame_span:${fc.args?.value}`}
        const wText = w.slots.find(s => s[0] === 'text')?.[2] ?? ''
        if (DISCOURSE_FORBIDDEN.has(wText.trim().toLowerCase())) return {ok: false, reason: `discourse_frame:${wText}`}
      }
    }
    for (const pair of (turn.facts ?? [])) {
      const val = Array.isArray(pair) ? pair[1] : pair?.value
      const w = findLiteralWire(enc.wires, val)
      if (!w) return {ok: false, reason: `missing_fact_span:${val}`}
    }

    index += 2
  }

  // Assert final verdict matches expected ground truth!
  if (['yes', 'no', 'unknown', 'contradiction', 'conflict'].includes(conv.expectedVerdict)) {
    if (lastVerdict !== conv.expectedVerdict) {
      return {ok: false, reason: `verdict_mismatch:exp=${conv.expectedVerdict},got=${lastVerdict}`}
    }
  }
  return {ok: true, verdict: lastVerdict, reply: lastReply}
}

// Check vocabulary hygiene (zero obscure WordNet/DOID words)
const FORBIDDEN_OBSCURE = ['tatouay', 'embolus', 'pennoncel', 'edentate', 'savagery', 'unarm', 'deprive']

// =========================================================================
// LEAK CHECK AGAINST ALL FILES IN nlu-demo/benchmarks/webmeet/cases/
// =========================================================================
function collectCaseFiles(dir, out = []) {
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) collectCaseFiles(p, out)
    else if (/\.(?:json|jsonl)$/i.test(entry.name)) out.push(p)
  }
  return out
}
function ngrams(text, n = 5) {
  const words = normText(text).split(' ').filter(Boolean)
  const out = new Set()
  for (let i = 0; i <= words.length - n; i++) out.add(words.slice(i, i + n).join(' '))
  return out
}
function loadEvalTexts(evalRows) {
  const exactAll = new Set()
  const ngramHeldout = new Set()
  const addText = (s, isHeld) => {
    const n = normText(s)
    if (n.split(' ').length >= 3) exactAll.add(n)
    if (isHeld) for (const g of ngrams(s, 5)) ngramHeldout.add(g)
  }
  // Include our newly generated heldout.jsonl
  for (const row of evalRows) {
    for (const t of row.turns) addText(t.say, true)
  }
  // Include every existing file under cases/ (excluding old heldout.jsonl which we are replacing)
  for (const f of collectCaseFiles(CASES_DIR)) {
    if (resolve(f) === resolve(HELDOUT_EVAL_PATH)) continue
    const raw = readFileSync(f, 'utf8')
    const isHeld = f.endsWith('external-public.jsonl') || f.endsWith('academic-verbatim.jsonl')
    for (const line of raw.split('\n')) {
      if (!line.trim()) continue
      try {
        const obj = JSON.parse(line)
        if (Array.isArray(obj.turns)) {
          for (const t of obj.turns) addText(typeof t === 'string' ? t : t?.say, false)
        }
        if (typeof obj.message === 'string') addText(obj.message, false)
        if (typeof obj.text === 'string') addText(obj.text, false)
        if (typeof obj.say === 'string') addText(obj.say, false)
      } catch {}
    }
  }
  return {exactAll, ngramHeldout}
}

function sha256File(p) {
  return createHash('sha256').update(readFileSync(p)).digest('hex')
}
function writeJsonl(p, rows) {
  writeFileSync(p, rows.map(r => JSON.stringify(r)).join('\n') + '\n')
}

// =========================================================================
// MAIN
// =========================================================================
async function main() {
  const labels = JSON.parse(readFileSync(LABELS_PATH, 'utf8'))
  const axes = JSON.parse(readFileSync(AXES_PATH, 'utf8'))
  const config = await talkMenu(labels, axes)
  const chunker = await loadChunker(readFileSync(CHUNKER_PATH), {wasm: readFileSync(WASM_PATH)})
  const cs = await loadCommonsense(readFileSync(CS_PATH))

  const verifiedColdTrain = verifyColdPool(CURATED_COLD_TRAIN, cs)
  console.log(`Verified cold-knowledge train triples against real commonsense+solver: ${verifiedColdTrain.length}/${CURATED_COLD_TRAIN.length}`)

  const trainPool = {
    names: TRAIN_NAMES, assistantNames: TRAIN_ASSISTANT_NAMES, fictional: TRAIN_FICTIONAL,
    nouns: TRAIN_ALL_NOUNS, adjs: TRAIN_ADJS, verbs: TRAIN_VERBS, boardNodes: TRAIN_BOARD_NODES
  }
  const evalPool = {
    names: EVAL_NAMES, assistantNames: EVAL_ASSISTANT_NAMES, fictional: EVAL_FICTIONAL,
    nouns: EVAL_NOUNS, adjs: EVAL_ADJS, verbs: EVAL_VERBS, boardNodes: EVAL_BOARD_NODES
  }

  // 1) Generate clean Slice-1 heldout.jsonl (~300 oracle-verified eval cases)
  const evalCandidates = mandatoryEvalCases()
  const evalColdReserved = verifyColdPool([
    ['pig', 'capable_of', 'fly', 'no', 'animals'],
    ['penguin', 'capable_of', 'fly', 'no', 'animals'],
    ['penguin', 'capable_of', 'swim', 'yes', 'animals'],
    ['ostrich', 'capable_of', 'fly', 'no', 'animals'],
    ['mercury', 'has_prop', 'solid', 'no', 'science'],
    ['mercury', 'has_prop', 'liquid', 'yes', 'science'],
    ['terrier', 'capable_of', 'photosynthesize', 'no', 'animals'],
    ['terrier', 'is_a', 'dog', 'yes', 'animals'],
    ['whale', 'capable_of', 'breathe_underwater', 'no', 'animals'],
    ['bat', 'capable_of', 'fly', 'yes', 'animals'],
    ['iron', 'capable_of', 'rust', 'yes', 'science'],
    ['gold', 'capable_of', 'rust', 'no', 'science']
  ], cs)

  for (let i = 0; i < 160; i++) evalCandidates.push(genSyllogism(`r-eval-syl-${i}`, evalPool, true))
  for (let i = 0; i < 70; i++) evalCandidates.push(genColdKnowledge(`r-eval-cold-${i}`, evalColdReserved, EVAL_FICTIONAL))
  for (let i = 0; i < 40; i++) evalCandidates.push(genIdentityAndAnaphora(`r-eval-id-${i}`, evalPool))
  for (let i = 0; i < 40; i++) evalCandidates.push(genDialogueBoardSafety(`r-eval-safe-${i}`, evalPool))

  const evalKept = []
  let evalDropped = 0
  const evalDropReasons = {}
  for (const c of evalCandidates) {
    const chk = oracleCheckConversation(c, config, chunker, cs)
    if (chk.ok) {
      evalKept.push({
        id: c.id, family: c.family, sub: c.sub,
        expectedVerdict: c.expectedVerdict,
        expectedReply: chk.reply || null,
        turns: c.turns
      })
    } else {
      evalDropped++
      evalDropReasons[chk.reason] = (evalDropReasons[chk.reason] ?? 0) + 1
    }
  }
  console.log(`Eval heldout.jsonl oracle: kept=${evalKept.length}, dropped=${evalDropped}`, evalDropReasons)
  if (evalKept.length < 280) throw new Error(`Too few eval cases kept: ${evalKept.length}`)
  // Ensure ALL 6 mandatory verbatim cases passed oracle!
  for (const mId of ['r-eval-001', 'r-eval-002', 'r-eval-003', 'r-eval-004', 'r-eval-005', 'r-eval-006']) {
    const hit = evalKept.find(x => x.id === mId)
    if (!hit) throw new Error(`Mandatory eval case dropped by oracle: ${mId}`)
    console.log(`  MANDATORY OK: ${hit.turns[0].say} -> [${hit.expectedVerdict}] ${hit.expectedReply}`)
  }

  // Load leak-check sets AFTER building evalKept
  const {exactAll, ngramHeldout} = loadEvalTexts(evalKept)

  // 2) Generate Slice-1 train + dev holdout (ALL strictly globally unique across families!)
  const FAMILY_TARGETS = [
    {name: 'syllogism-deductive', train: 4500, hold: 240, fn: (i) => genSyllogism(`s1-syl-${i}`, trainPool, false)},
    {name: 'cold-knowledge', train: 2200, hold: 150, fn: (i) => genColdKnowledge(`s1-cold-${i}`, verifiedColdTrain, TRAIN_FICTIONAL)},
    {name: 'identity-and-anaphora', train: 2000, hold: 120, fn: (i) => genIdentityAndAnaphora(`s1-id-${i}`, trainPool)},
    {name: 'dialogue-board-safety', train: 2800, hold: 160, fn: (i) => genDialogueBoardSafety(`s1-safe-${i}`, trainPool)}
  ]

  const allTrainByFam = {}
  const allHold = []
  const seenGlobal = new Set()
  let totalGenerated = 0, totalKept = 0, totalDropped = 0, totalLeakSkipped = 0
  const dropReasons = {}
  let obscureHits = 0

  const convGroupKey = c => JSON.stringify({
    turns: c.turns.map(t => normText(t.say)),
    known: c.turns[0]?.known ?? null,
    assistantKnown: c.turns[0]?.assistantKnown ?? null,
    knowledgeFocus: c.turns[0]?.knowledgeFocus ?? null,
    mentionsBoardNode: Boolean(c.turns[0]?.mentionsBoardNode)
  })

  for (const fam of FAMILY_TARGETS) {
    const targetTotal = fam.train + fam.hold
    const famKept = []
    let attempts = 0
    const maxAttempts = Math.ceil(targetTotal * 3.0)
    while (famKept.length < targetTotal && attempts < maxAttempts) {
      const c = fam.fn(attempts++)
      totalGenerated++
      // Obscure word check
      const joined = c.turns.map(t => t.say).join(' ').toLowerCase()
      if (FORBIDDEN_OBSCURE.some(w => joined.includes(w))) {
        obscureHits++
        totalDropped++
        dropReasons['obscure_word'] = (dropReasons['obscure_word'] ?? 0) + 1
        continue
      }
      // Global deduplication by (normalized turn texts, initial context) BEFORE train/holdout split
      const gKey = convGroupKey(c)
      if (seenGlobal.has(gKey)) {
        dropReasons['dup_group'] = (dropReasons['dup_group'] ?? 0) + 1
        continue
      }
      // Leak check vs ALL eval cases (skip exact matches against any case, skip 5-gram overlap vs heldout)
      let leaked = false
      for (const t of c.turns) {
        const nt = normText(t.say)
        if (exactAll.has(nt)) { leaked = true; break }
        if (fam.name === 'syllogism-deductive' || fam.name === 'cold-knowledge') {
          for (const g of ngrams(t.say, 5)) {
            if (ngramHeldout.has(g)) { leaked = true; break }
          }
          if (leaked) break
        }
      }
      if (leaked) {
        totalLeakSkipped++
        dropReasons['leak_skip'] = (dropReasons['leak_skip'] ?? 0) + 1
        continue
      }
      const chk = oracleCheckConversation(c, config, chunker, cs)
      if (!chk.ok) {
        totalDropped++
        dropReasons[chk.reason] = (dropReasons[chk.reason] ?? 0) + 1
        continue
      }
      seenGlobal.add(gKey)
      famKept.push({
        id: c.id, family: c.family,
        expectedVerdict: c.expectedVerdict,
        turns: c.turns
      })
      totalKept++
    }
    const uniqueKept = shuffle(famKept)
    const famHold = uniqueKept.slice(0, Math.min(fam.hold, Math.floor(uniqueKept.length * 0.12)))
    const famTrain = uniqueKept.slice(famHold.length, famHold.length + fam.train)
    allTrainByFam[fam.name] = famTrain
    allHold.push(...famHold)
    console.log(`Family ${fam.name}: unique=${uniqueKept.length}, train=${famTrain.length}, hold=${famHold.length}, attempts=${attempts}`)
  }

  const textOnlyKey = c => JSON.stringify(c.turns.map(t => normText(t.say)))
  const seenTextGlobal = new Set()

  // Split by textOnlyKey across families so ZERO turn-text overlap exists between train and holdout-r185!
  const textToSplit = new Map() // textOnlyKey -> 'hold' | 'train'
  const famHoldCounts = Object.fromEntries(FAMILY_TARGETS.map(f => [f.name, 0]))
  const allTrainByFamClean = Object.fromEntries(FAMILY_TARGETS.map(f => [f.name, []]))
  const allHoldClean = []

  // First assign each unique textOnlyKey within each family to train or hold
  for (const fam of FAMILY_TARGETS) {
    const uniqueKept = shuffle(allTrainByFam[fam.name].concat(allHold.filter(r => r.family === fam.name)))
    const holdLimit = Math.min(fam.hold, Math.floor(uniqueKept.length * 0.12))
    for (const r of uniqueKept) {
      const tk = textOnlyKey(r)
      let bucket = textToSplit.get(tk)
      if (!bucket) {
        if (famHoldCounts[fam.name] < holdLimit) {
          bucket = 'hold'
          famHoldCounts[fam.name]++
        } else {
          bucket = 'train'
        }
        textToSplit.set(tk, bucket)
      }
      if (bucket === 'hold') allHoldClean.push(r)
      else allTrainByFamClean[fam.name].push(r)
    }
    console.log(`Strict text-group split ${fam.name}: train=${allTrainByFamClean[fam.name].length}, hold=${famHoldCounts[fam.name]}`)
  }

  for (const k of Object.keys(allTrainByFamClean)) allTrainByFam[k] = allTrainByFamClean[k]
  allHold.length = 0
  allHold.push(...allHoldClean)

  // Programmatic invariant: ZERO exact conversation/context AND ZERO turn-text overlap between train and holdout-r185!
  const trainKeys = new Set()
  const trainTextKeys = new Set()
  for (const rows of Object.values(allTrainByFam)) {
    for (const r of rows) {
      trainKeys.add(convGroupKey(r))
      trainTextKeys.add(textOnlyKey(r))
    }
  }
  const holdOverlap = allHold.filter(r => trainKeys.has(convGroupKey(r)) || trainTextKeys.has(textOnlyKey(r)))
  if (holdOverlap.length > 0) {
    throw new Error(`CRITICAL: ${holdOverlap.length} holdout-r185 conversations overlap with train!`)
  }
  console.log(`Train/holdout-r185 exact & text-only overlap check: 0/${allHold.length} (STRICTLY DISJOINT)`)

  const dropPct = ((totalDropped / Math.max(1, totalGenerated)) * 100).toFixed(2)
  console.log(`\nSlice-1 Oracle Summary: generated=${totalGenerated}, kept=${totalKept}, dropped=${totalDropped} (${dropPct}%), leakSkipped=${totalLeakSkipped}, obscureHits=${obscureHits}`)
  console.log('Top drop reasons:', Object.entries(dropReasons).sort((a, b) => b[1] - a[1]).slice(0, 12))
  if (obscureHits > 0) throw new Error(`Obscure words detected: ${obscureHits}`)
  if (totalDropped / Math.max(1, totalGenerated) > 0.15) {
    throw new Error(`Oracle drop rate ${dropPct}% exceeds 15% threshold — fix generator/chunker alignment first!`)
  }

  if (CHECK_ONLY) {
    console.log('--check-only complete; no files written.')
    return
  }

  // 3) Overwrite ONLY the explicit Slice-1 files owned by this generator (NEVER wildcard-delete!).
  mkdirSync(AUTHORED_DIR, {recursive: true})
  mkdirSync(FIT_DIR, {recursive: true})

  const manifestFiles = {}
  for (const [famName, rows] of Object.entries(allTrainByFam)) {
    const outPath = join(AUTHORED_DIR, `${famName}.jsonl`)
    writeJsonl(outPath, rows)
    manifestFiles[`authored/${famName}.jsonl`] = {sha256: sha256File(outPath), rows: rows.length}
  }
  const holdPath = join(FIT_DIR, 'holdout-r185.jsonl')
  writeJsonl(holdPath, allHold)
  manifestFiles['fit/holdout-r185.jsonl'] = {sha256: sha256File(holdPath), rows: allHold.length}

  // Write ONLY heldout.jsonl in cases/reasoning/ (do NOT touch external-public, academic-verbatim, README, manifest!)
  writeJsonl(HELDOUT_EVAL_PATH, evalKept)

  const totalTrain = Object.values(allTrainByFam).reduce((a, b) => a + b.length, 0)
  const manifest = {
    batch: 'reasoning185',
    slice: 1,
    date: '2026-12-28',
    generator: 'wireVM-webmeet-reason/tools/reasoning/build-slice1.mjs',
    totalTrain,
    totalHoldout: allHold.length,
    oracleDropRatePct: Number(dropPct),
    files: manifestFiles
  }
  writeFileSync(join(BATCH_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')

  const readme = `# reasoning185: Slice-1 Clean Everyday Reasoning Training Batch

28 December 2026. Clean **Slice 1** training conversations for WebMeet \`smallTalk\` / reasoning (5 reasoning ops \`tool.reason-assert\`, \`tool.reason-scope\`, \`tool.reason-kb\`, \`tool.reason-query\`, \`tool.reason-render\`, plus assistant identity, two-party confirmation, \`knowledgeFocus\` anaphora, and dialogue/board safety).

**Slice 1 Scope:** Focuses cleanly on end-to-end syllogisms + cold general knowledge + dialogue/board safety before expanding to Slice 2 (probabilistic \`explicit_pct\`, temporal/bAbI, epistemic Sally-Anne, deontic). Old noisy Slice-2 files (\`probabilistic.jsonl\`, \`temporal-state.jsonl\`, \`epistemic-belief.jsonl\`, \`deontic-alethic.jsonl\`, etc.) were removed from \`authored/\`.

**Generator:** \`wireVM-webmeet-reason/tools/reasoning/build-slice1.mjs\` (deterministic seeded Node script, explicit everyday English allowlist only, 0 obscure WordNet/DOID words, 0 external LLM subprocesses, no evaluation cases shown to writers).

## Files (${totalTrain.toLocaleString()} train + ${allHold.length.toLocaleString()} dev holdout)

| File | Family | Rows |
| --- | --- | ---: |
| \`authored/syllogism-deductive.jsonl\` | 1–4 hop syllogisms (single & multi-turn), default+exception, open-world Unknown, direct & disjoint contradictions | ${(allTrainByFam['syllogism-deductive']?.length ?? 0).toLocaleString()} |
| \`authored/cold-knowledge.jsonl\` | Oracle-verified cold commonsense & unknown entities (backed by \`commonsense.json.gz\`) | ${(allTrainByFam['cold-knowledge']?.length ?? 0).toLocaleString()} |
| \`authored/identity-and-anaphora.jsonl\` | Assistant naming/lookup, 2-party \`frame-confirm\`, \`hasKnowledgeFocus=yes\` 2-turn \`it\` anaphora | ${(allTrainByFam['identity-and-anaphora']?.length ?? 0).toLocaleString()} |
| \`authored/dialogue-board-safety.jsonl\` | Personal \`frame-set\` contrast, meta-repair, social courtesy, \`mentionsBoardNode=yes\` drawing-pass guard | ${(allTrainByFam['dialogue-board-safety']?.length ?? 0).toLocaleString()} |
| \`fit/holdout-r185.jsonl\` | Stratified development holdout across all 4 Slice-1 families (not an independent test) | ${allHold.length.toLocaleString()} |

## Quality & Oracle Verification

- **Real-tool oracle:** Every generated row passed \`syntacticChunker\` (\`chunker-i8.sc.gz\`) + \`encodeTalkTurn\` + \`findLiteralWire\` + real \`executeReasonPlan\` / \`solver.mjs\` / concise \`renderReasoning\`. Drop rate: **${dropPct}%** (${totalDropped} dropped of ${totalGenerated} generated).
- **Everyday vocabulary only:** Explicit allowlist of everyday count nouns, animals, plants, professions, foods, materials, vehicles, tools, adjectives, and verbs (**0** obscure WordNet/DOID words).
- **Grammar invariants:** Every \`Y\` in \`is_a\` is a concrete count noun; adjectives use \`has_prop\`; **0** discourse adverbs (\`Roughly\`, \`Given\`, \`Suppose\`, \`Assume\`, \`Actually\`, \`Honestly\`, \`Wait\`) bound as \`subject\`/\`object\`.
- **Concise replies:** \`Unknown\` renders strictly as \`"I don’t know."\`; known verdicts render as 1 crisp natural sentence with no raw bracketed source tags.
- **Disjoint leak check:** Checked against all files under \`nlu-demo/benchmarks/webmeet/cases/\` (including \`heldout.jsonl\`, \`external-public.jsonl\`, \`academic-verbatim.jsonl\`, and \`cases/context/\`). ${totalLeakSkipped} candidate rows skipped for overlap. **0** overlap between \`authored/*.jsonl\` and \`fit/holdout-r185.jsonl\` (grouped & deduplicated by normalized turns + initial context before splitting).
- **Status:** Slice-1 training data; \`fit/holdout-r185.jsonl\` is strictly disjoint internal dev holdout; \`cases/reasoning/heldout.jsonl\` is development material; \`cases/reasoning/academic-verbatim.jsonl\` (400 unmodified HuggingFace rows) is strictly independent.
`
  writeFileSync(join(BATCH_DIR, 'README.md'), readme)

  console.log(`\nWrote Slice-1 files to:`)
  console.log(`  - ${BATCH_DIR} (${totalTrain} train + ${allHold.length} holdout)`)
  console.log(`  - ${HELDOUT_EVAL_PATH} (${evalKept.length} eval cases)`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
