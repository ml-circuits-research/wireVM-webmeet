#!/usr/bin/env node
// build-slice2.mjs: Clean everyday-English Slice-2 reasoning generator & real-tool oracle filter.
// Builds updated reasoning185/authored/*.jsonl + fit/holdout-r185.jsonl (0% train/holdout overlap,
// explicit file writes ONLY, NEVER wildcard-deletes, NEVER touches heldout/external-public/academic-verbatim!).
//
// Strictly does NOT read external-public.jsonl or academic-verbatim.jsonl case-by-case:
// leak-checks programmatically against all files in nlu-demo/benchmarks/webmeet/cases/reasoning/.
//
// Addresses:
//   1. Single-sentence negated is_a/capable_of & has_prop rules (fixes heldout multi-sentence syllogism misses)
//   2. Rebalanced ask_assistant_name, ask_user_name, confirm_both_names, explicit knowledge places, & kf_anaphora
//   3. Temporal location/ordering, defeasible quantifiers & explicit_pct, basic epistemic belief, basic deontic
//   4. 100% real-tool oracle check (chunker-i8.sc.gz + encodeTalkTurn + executeReasonPlan)
//
// Usage: node tools/reasoning/build-slice2.mjs

import {readFileSync, writeFileSync, mkdirSync, readdirSync} from 'node:fs'
import {resolve, join} from 'node:path'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {loadCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {emptyReasonState} from '../../wireVMTools/misc/reasoning/solver.mjs'
import {emptyWorld} from '../../wireVMTools/profiling/facts.mjs'
import {talkMenu, encodeTalkTurn, findLiteralWire, executeReasonPlan} from '../../models/textVSA/smalltalk.mjs'

const ROOT = resolve(import.meta.dirname, '../..')
const WORKSPACE = resolve(ROOT, '..')
const BATCH_DIR = join(WORKSPACE, 'sop-llm-dataset/datasets/common/simulation/batches/reasoning185')
const AUTHORED_DIR = join(BATCH_DIR, 'authored')
const FIT_DIR = join(BATCH_DIR, 'fit')
const REASON_CASES_DIR = join(WORKSPACE, 'nlu-demo/benchmarks/webmeet/cases/reasoning')
const LABELS_PATH = join(WORKSPACE, 'sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json')
const AXES_PATH = join(WORKSPACE, 'sop-llm-dataset/worlds/profiling/discovery/axes.json')
const CHUNKER_PATH = join(ROOT, 'models/textVSA/weights/chunker-i8.sc.gz')
const WASM_PATH = join(ROOT, 'models/common/assets/kernels.wasm')
const CS_PATH = join(ROOT, 'models/textVSA/weights/commonsense.json.gz')

function makeRng(seed = 20261229) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rng = makeRng(20261229)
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
const IRREG_PLURAL = {
  man: 'men', woman: 'women', child: 'children', person: 'people',
  mouse: 'mice', goose: 'geese', wolf: 'wolves', knife: 'knives',
  leaf: 'leaves', shelf: 'shelves', calf: 'calves', loaf: 'loaves',
  fish: 'fish', sheep: 'sheep', deer: 'deer', salmon: 'salmon',
  trout: 'trout', tuna: 'tuna', moose: 'moose', bison: 'bison',
  berry: 'berries', cherry: 'cherries', puppy: 'puppies', pony: 'ponies',
  bus: 'buses', box: 'boxes', dish: 'dishes', brush: 'brushes',
  glass: 'glasses', bench: 'benches', coach: 'coaches', watch: 'watches',
  fox: 'foxes', ox: 'oxen', torch: 'torches', birch: 'birches',
  bush: 'bushes', lily: 'lilies', daisy: 'daisies', poppy: 'poppies',
  ostrich: 'ostriches', canary: 'canaries', bunny: 'bunnies',
  tomato: 'tomatoes', potato: 'potatoes', bakery: 'bakeries', library: 'libraries'
}
function pluralize(w) {
  if (IRREG_PLURAL[w]) return IRREG_PLURAL[w]
  if (/(?:s|sh|ch|x|z)$/i.test(w)) return w + 'es'
  if (/[^aeiou]y$/i.test(w)) return w.slice(0, -1) + 'ies'
  return w + 's'
}
const article = w => (/^[aeiou]/i.test(w) && !/^uni/i.test(w) && !/^eu/i.test(w) ? 'an ' : 'a ') + w
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : ''
const normText = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim()

// Everyday English TRAIN pools (disjoint from heldout reserved names/nouns/elements/fictional!)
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
  'Otis', 'Remy', 'Zeno', 'Cora', 'Finn', 'Leo', 'Otto', 'Veda', 'MaxBot', 'Brix'
]
const TRAIN_FICTIONAL = [
  'Blibber', 'Cront', 'Drindle', 'Floop', 'Garvax', 'Humpet', 'Jibber', 'Klonk', 'Mizzle',
  'Norg', 'Plonk', 'Quibble', 'Snorf', 'Trumble', 'Vexel', 'Woggle', 'Yindle', 'Zapper',
  'Brimble', 'Clonk', 'Fraggle', 'Gimlet', 'Hobble', 'Krindle', 'Moggle', 'Pindle', 'Skrim', 'Wumble'
]
const TRAIN_PROFESSIONS = [
  'baker', 'carpenter', 'doctor', 'nurse', 'teacher', 'student', 'farmer', 'chef',
  'driver', 'painter', 'singer', 'dancer', 'writer', 'poet', 'pilot', 'sailor',
  'soldier', 'plumber', 'gardener', 'tailor', 'butcher', 'librarian', 'lawyer', 'judge',
  'clerk', 'guard', 'coach', 'swimmer', 'runner', 'cyclist', 'climber', 'hiker',
  'worker', 'player', 'builder', 'reader', 'artist', 'actor', 'potter', 'weaver',
  'miller', 'printer', 'barber', 'florist', 'grocer', 'ranger', 'fisher', 'waiter'
]
const TRAIN_NOUNS = [...new Set([
  ...TRAIN_PROFESSIONS,
  'dog', 'cat', 'cow', 'sheep', 'goat', 'chicken', 'rooster', 'robin', 'sparrow',
  'eagle', 'hawk', 'crow', 'swan', 'pigeon', 'parrot', 'whale', 'seal', 'shark',
  'salmon', 'trout', 'tuna', 'frog', 'toad', 'snake', 'lizard', 'turtle', 'rabbit',
  'mouse', 'rat', 'squirrel', 'fox', 'wolf', 'bear', 'lion', 'tiger', 'monkey',
  'bat', 'bee', 'ant', 'spider', 'beetle', 'butterfly', 'snail', 'crab', 'lobster',
  'beagle', 'poodle', 'collie', 'husky', 'bulldog', 'falcon', 'heron', 'stork',
  'peacock', 'turkey', 'donkey', 'pony', 'camel', 'otter', 'beaver', 'badger',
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
  'mammal', 'bird', 'fish', 'insect', 'reptile', 'animal', 'plant', 'tree', 'flower',
  'fruit', 'vegetable', 'food', 'drink', 'meal', 'snack', 'vehicle', 'tool', 'instrument',
  'machine', 'appliance', 'garment', 'toy', 'building', 'room', 'container', 'vessel',
  'furniture', 'herb', 'grain', 'metal', 'material', 'fabric', 'gem', 'stone', 'creature',
  'craftsman', 'helper', 'traveler', 'athlete', 'member', 'neighbor', 'resident', 'expert',
  'specialist', 'citizen', 'beginner', 'learner', 'master', 'leader', 'guest', 'host',
  'musician', 'performer', 'designer', 'keeper', 'owner', 'vendor', 'merchant', 'artisan'
])]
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
const TRAIN_PLACES = ['paris', 'london', 'rome', 'berlin', 'madrid', 'tokyo', 'lisbon', 'vienna', 'prague', 'athens', 'zurich', 'oslo', 'dublin', 'warsaw', 'cairo']
const TRAIN_ROOMS = ['kitchen', 'hallway', 'garden', 'bedroom', 'office', 'cellar', 'attic', 'garage', 'porch', 'study', 'pantry', 'studio', 'library', 'patio']
const TRAIN_ITEMS = ['key', 'coin', 'watch', 'letter', 'book', 'cup', 'ring', 'wallet', 'ticket', 'pen', 'spoon', 'notebook']
const TRAIN_CONTAINERS = ['drawer', 'shelf', 'box', 'basket', 'bag', 'desk', 'table', 'chest', 'tray', 'cupboard']
const TRAIN_EVENTS = ['lunch', 'breakfast', 'dinner', 'meeting', 'rehearsal', 'parade', 'concert', 'match', 'lesson', 'trip', 'market', 'walk']
const TRAIN_ROLES = ['staff', 'member', 'guest', 'visitor', 'driver', 'intern', 'manager', 'nurse', 'pilot', 'guard', 'clerk', 'baker', 'contractor', 'admin']
const TRAIN_ACTIONS = ['enter', 'leave', 'lock', 'unlock', 'park', 'sign', 'open', 'close', 'smoke', 'call', 'record', 'visit']
const TRAIN_CAUSES = ['rain', 'storm', 'frost', 'heat', 'wind', 'fog', 'drought', 'flood', 'smoke', 'spark', 'traffic', 'snow']
const TRAIN_EFFECTS = ['slip', 'delay', 'flooding', 'fire', 'rust', 'ice', 'crowds', 'noise', 'leaks', 'shadows', 'puddles', 'chills']
const TRAIN_CITIES = ['Bristol', 'Leeds', 'York', 'Bath', 'Oxford', 'Durham', 'Chester', 'Exeter', 'Cluj', 'Sibiu', 'Brasov', 'Dublin', 'Oslo', 'Cork', 'Lyon']
const TRAIN_HOBBIES = ['cycling', 'gardening', 'baking', 'chess', 'pottery', 'knitting', 'hiking', 'sailing', 'rowing', 'drawing', 'painting', 'running', 'swimming', 'cooking', 'fishing', 'camping']
const TRAIN_LIKES = ['jazz', 'tea', 'coffee', 'mangoes', 'apples', 'bread', 'soup', 'folk music', 'rainy days', 'old maps', 'cherries', 'honey', 'peaches']
const TRAIN_BOARD_NODES = [
  'OrderAPI', 'BillingDB', 'MailQueue', 'AuthGate', 'CacheLayer', 'UserStore',
  'SearchIndex', 'LogRouter', 'TokenVault', 'PayWorker', 'CartUI', 'SyncJob',
  'ReportGen', 'PriceSvc', 'AuditLog', 'AlertHub', 'CronRunner', 'FileProxy',
  'RateLimit', 'SessionMgr', 'MetricsDB', 'EventBus', 'ImageCDN', 'NotifySvc'
]
const CURATED_COLD_TRAIN = [
  ['cow', 'capable_of', 'fly', 'no', 'animals'], ['dog', 'capable_of', 'fly', 'no', 'animals'],
  ['cat', 'capable_of', 'fly', 'no', 'animals'], ['rabbit', 'capable_of', 'fly', 'no', 'animals'],
  ['lion', 'capable_of', 'fly', 'no', 'animals'], ['tiger', 'capable_of', 'fly', 'no', 'animals'],
  ['bear', 'capable_of', 'fly', 'no', 'animals'], ['wolf', 'capable_of', 'fly', 'no', 'animals'],
  ['fox', 'capable_of', 'fly', 'no', 'animals'], ['elephant', 'capable_of', 'fly', 'no', 'animals'],
  ['whale', 'capable_of', 'fly', 'no', 'animals'], ['whale', 'capable_of', 'swim', 'yes', 'animals'],
  ['whale', 'capable_of', 'breathe_underwater', 'no', 'animals'],
  ['dolphin', 'capable_of', 'swim', 'yes', 'animals'], ['dolphin', 'capable_of', 'breathe_underwater', 'no', 'animals'],
  ['bat', 'capable_of', 'fly', 'yes', 'animals'], ['bat', 'has_part', 'wings', 'yes', 'animals'],
  ['dog', 'capable_of', 'photosynthesize', 'no', 'animals'], ['cat', 'capable_of', 'photosynthesize', 'no', 'animals'],
  ['cow', 'capable_of', 'photosynthesize', 'no', 'animals'], ['whale', 'capable_of', 'photosynthesize', 'no', 'animals'],
  ['lion', 'capable_of', 'photosynthesize', 'no', 'animals'], ['rabbit', 'capable_of', 'photosynthesize', 'no', 'animals'],
  ['eagle', 'capable_of', 'photosynthesize', 'no', 'animals'],
  ['eagle', 'capable_of', 'fly', 'yes', 'animals'], ['sparrow', 'capable_of', 'fly', 'yes', 'animals'],
  ['robin', 'capable_of', 'fly', 'yes', 'animals'], ['crow', 'capable_of', 'fly', 'yes', 'animals'],
  ['hawk', 'capable_of', 'fly', 'yes', 'animals'], ['swan', 'capable_of', 'fly', 'yes', 'animals'],
  ['parrot', 'capable_of', 'fly', 'yes', 'animals'], ['falcon', 'capable_of', 'fly', 'yes', 'animals'],
  ['pigeon', 'capable_of', 'fly', 'yes', 'animals'], ['bird', 'has_part', 'wings', 'yes', 'animals'],
  ['shark', 'is_a', 'fish', 'yes', 'animals'], ['salmon', 'is_a', 'fish', 'yes', 'animals'],
  ['trout', 'is_a', 'fish', 'yes', 'animals'], ['frog', 'capable_of', 'leap', 'yes', 'animals'],
  ['dog', 'is_a', 'mammal', 'yes', 'animals'], ['cat', 'is_a', 'mammal', 'yes', 'animals'],
  ['cow', 'is_a', 'mammal', 'yes', 'animals'], ['bat', 'is_a', 'mammal', 'yes', 'animals'],
  ['whale', 'is_a', 'mammal', 'yes', 'animals'], ['eagle', 'is_a', 'bird', 'yes', 'animals'],
  ['oak', 'is_a', 'tree', 'yes', 'garden'], ['oak', 'capable_of', 'photosynthesize', 'yes', 'garden'],
  ['tree', 'capable_of', 'photosynthesize', 'yes', 'garden'], ['flower', 'capable_of', 'photosynthesize', 'yes', 'garden'],
  ['tree', 'has_part', 'bark', 'yes', 'garden'], ['tree', 'is_a', 'plant', 'yes', 'garden'],
  ['flower', 'is_a', 'plant', 'yes', 'garden'], ['rose', 'has_part', 'thorns', 'yes', 'garden'],
  ['iron', 'has_prop', 'solid', 'yes', 'science'], ['copper', 'has_prop', 'solid', 'yes', 'science'],
  ['gold', 'has_prop', 'solid', 'yes', 'science'], ['silver', 'has_prop', 'solid', 'yes', 'science'],
  ['lead', 'has_prop', 'solid', 'yes', 'science'], ['tin', 'has_prop', 'solid', 'yes', 'science'],
  ['zinc', 'has_prop', 'solid', 'yes', 'science'], ['aluminum', 'has_prop', 'solid', 'yes', 'science'],
  ['iron', 'is_a', 'metal', 'yes', 'science'], ['copper', 'is_a', 'metal', 'yes', 'science'],
  ['gold', 'is_a', 'metal', 'yes', 'science'], ['silver', 'is_a', 'metal', 'yes', 'science'],
  ['iron', 'capable_of', 'rust', 'yes', 'science'], ['gold', 'capable_of', 'rust', 'no', 'science'],
  ['iron', 'has_prop', 'liquid', 'no', 'science'], ['gold', 'has_prop', 'liquid', 'no', 'science'],
  ['copper', 'has_prop', 'gas', 'no', 'science'], ['water', 'has_prop', 'liquid', 'yes', 'science'],
  ['water', 'has_prop', 'solid', 'no', 'science'], ['oxygen', 'has_prop', 'gas', 'yes', 'science'],
  ['helium', 'has_prop', 'gas', 'yes', 'science'], ['nitrogen', 'has_prop', 'gas', 'yes', 'science'],
  ['wood', 'has_prop', 'solid', 'yes', 'science'], ['wood', 'capable_of', 'burn', 'yes', 'science'],
  ['glass', 'is_a', 'solid', 'yes', 'science'], ['bicycle', 'has_part', 'chain', 'yes', 'transport'],
  ['bicycle', 'has_part', 'pedal', 'yes', 'transport'], ['bicycle', 'has_part', 'handlebar', 'yes', 'transport']
]

function makeTurn({
  say, drawn = 'nothing', known = null, assistantKnown = null, knowledgeFocus = null,
  facts = [], traits = [], sketch = null, act = 'plain', topic = 'science', tone = 'neutral',
  move = 'none', field = null, kind = 'none', about = null, mentionsBoardNode = false,
  premiseCount = 0, reason = [], calls = null, scene = null
}) {
  const t = {say, drawn, known: known ?? {...KNOWN_EMPTY}, talk: 0, facts, traits, sketch, act, topic, tone, move, field, kind, about, mentionsBoardNode, premiseCount, reason}
  if (assistantKnown) t.assistantKnown = assistantKnown
  if (knowledgeFocus) t.knowledgeFocus = knowledgeFocus
  if (calls) t.calls = calls
  if (scene) t.scene = scene
  return t
}
const distinct = (arr, k) => shuffle(arr).slice(0, k)

// =========================================================================
// 1. SYLLOGISMS (heavy single-sentence negation + prop + cap + 1-4 hops)
// =========================================================================
function genSyllogism(id) {
  const sub = pick([
    'single_neg_is_a', 'single_neg_is_a', 'single_neg_is_a',
    'single_neg_cap', 'single_neg_cap', 'single_neg_cap',
    'single_pos_prop', 'single_pos_prop',
    'single_pos_is_a', 'single_pos_is_a',
    'multi_chain_is_a', 'multi_chain_prop', 'multi_chain_cap',
    'contradiction_direct', 'contradiction_direct', 'contradiction_adj',
    'default_exception', 'unknown_open'
  ])

  if (sub === 'single_neg_is_a') {
    const mode = rng() < 0.5
    const [c1, c2] = distinct(TRAIN_NOUNS, 2)
    if (mode) {
      const ent = pick(TRAIN_NAMES)
      const say = pick([`${ent} is not ${article(c1)}.`, `${ent} isn't ${article(c1)}.`, `${ent} is never ${article(c1)}.`])
      return {id, family: 'syllogism-deductive', sub, expectedVerdict: 'assert', turns: [makeTurn({say, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.neg', weight: 'wt.all', subject: ent, object: c1}}]})]}
    }
    const usePl = rng() < 0.45
    const s = usePl ? pluralize(c1) : c1, o = usePl ? pluralize(c2) : c2
    const say = usePl ? pick([`No ${s} are ${o}.`, `All ${s} are not ${o}.`]) : pick([`No ${s} is ${article(o)}.`, `A ${s} is not ${article(o)}.`])
    return {id, family: 'syllogism-deductive', sub, expectedVerdict: 'assert', turns: [makeTurn({say, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.neg', weight: 'wt.all', subject: s, object: o}}]})]}
  }

  if (sub === 'single_neg_cap') {
    const cls = pick(TRAIN_NOUNS), verb = pick(TRAIN_VERBS), usePl = rng() < 0.45
    const s = usePl ? pluralize(cls) : cls
    const say = usePl
      ? pick([`${cap(s)} cannot ${verb}.`, `No ${s} can ${verb}.`, `${cap(s)} can't ${verb}.`])
      : pick([`${cap(article(s))} cannot ${verb}.`, `No ${s} can ${verb}.`, `${cap(article(s))} can't ${verb}.`])
    return {id, family: 'syllogism-deductive', sub, expectedVerdict: 'assert', turns: [makeTurn({say, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.capable_of', polarity: 'mod.cannot', weight: 'wt.all', subject: s, object: verb}}]})]}
  }

  if (sub === 'single_pos_prop') {
    const cls = pick(TRAIN_NOUNS), adj = pick(TRAIN_ADJS), usePl = rng() < 0.45
    const s = usePl ? pluralize(cls) : cls
    const say = usePl
      ? pick([`All ${s} are ${adj}.`, `${cap(s)} are always ${adj}.`, `${cap(s)} are ${adj}.`])
      : pick([`Each ${s} is ${adj}.`, `Every ${s} is ${adj}.`, `${cap(article(s))} is always ${adj}.`])
    return {id, family: 'syllogism-deductive', sub, expectedVerdict: 'assert', turns: [makeTurn({say, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.pos', weight: 'wt.all', subject: s, object: adj}}]})]}
  }

  if (sub === 'single_pos_is_a') {
    const [c1, c2] = distinct(TRAIN_NOUNS, 2)
    if (rng() < 0.45) {
      const ent = pick(TRAIN_NAMES)
      const say = pick([`${ent} is ${article(c1)}.`, `${ent} is known to be ${article(c1)}.`, `${ent} works as ${article(c1)}.`])
      return {id, family: 'syllogism-deductive', sub, expectedVerdict: 'assert', turns: [makeTurn({say, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: c1}}]})]}
    }
    const say = pick([
      `Every ${c1} is ${article(c2)}.`,
      `Each ${c1} is ${article(c2)}.`,
      `Any ${c1} counts as ${article(c2)}.`,
      `If someone is ${article(c1)}, they are ${article(c2)}.`,
      `All ${pluralize(c1)} are ${pluralize(c2)}.`
    ])
    const isPl = say.startsWith('All ')
    return {id, family: 'syllogism-deductive', sub, expectedVerdict: 'assert', turns: [makeTurn({say, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: isPl ? pluralize(c1) : c1, object: isPl ? pluralize(c2) : c2}}]})]}
  }

  if (sub === 'multi_chain_is_a') {
    const hops = pick([2, 3, 4]), ent = pick(TRAIN_NAMES), chain = distinct(TRAIN_NOUNS, hops), tgt = chain[hops - 1]
    const turns = [makeTurn({say: pick([`${ent} is ${article(chain[0])}.`, `${ent} is known to be ${article(chain[0])}.`, `${ent} works as ${article(chain[0])}.`]), reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: chain[0]}}]})]
    for (let i = 0; i < hops - 1; i++) {
      const say = pick([`Every ${chain[i]} is ${article(chain[i + 1])}.`, `Any ${chain[i]} counts as ${article(chain[i + 1])}.`, `Each ${chain[i]} is ${article(chain[i + 1])}.`])
      turns.push(makeTurn({say, premiseCount: i + 1, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: chain[i], object: chain[i + 1]}}]}))
    }
    turns.push(makeTurn({say: pick([`Is ${ent} ${article(tgt)}?`, `Would ${ent} be ${article(tgt)}?`]), premiseCount: hops, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: ent, object: tgt}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]}))
    return {id, family: 'syllogism-deductive', sub, expectedVerdict: 'yes', turns}
  }

  if (sub === 'multi_chain_prop') {
    const hops = pick([1, 2, 3]), ent = pick(TRAIN_NAMES), chain = distinct(TRAIN_NOUNS, hops), adj = pick(TRAIN_ADJS)
    const turns = [makeTurn({say: pick([`${ent} is ${article(chain[0])}.`, `${ent} works as ${article(chain[0])}.`]), reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: chain[0]}}]})]
    for (let i = 0; i < hops - 1; i++) {
      turns.push(makeTurn({say: `Every ${chain[i]} is ${article(chain[i + 1])}.`, premiseCount: i + 1, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: chain[i], object: chain[i + 1]}}]}))
    }
    const last = chain[hops - 1], usePl = rng() < 0.5, sw = usePl ? pluralize(last) : last
    const rule = usePl ? `${cap(sw)} are always ${adj}.` : pick([`Each ${sw} is ${adj}.`, `Every ${sw} is ${adj}.`])
    turns.push(makeTurn({say: rule, premiseCount: hops, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.pos', weight: 'wt.all', subject: sw, object: adj}}]}))
    turns.push(makeTurn({say: pick([`Is ${ent} ${adj}?`, `Would ${ent} be ${adj}?`]), premiseCount: hops + 1, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: ent, object: adj}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]}))
    return {id, family: 'syllogism-deductive', sub, expectedVerdict: 'yes', turns}
  }

  if (sub === 'multi_chain_cap') {
    const hops = pick([1, 2]), ent = pick(TRAIN_NAMES), chain = distinct(TRAIN_NOUNS, hops), verb = pick(TRAIN_VERBS), neg = rng() < 0.6
    const turns = [makeTurn({say: `${ent} is ${article(chain[0])}.`, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: chain[0]}}]})]
    if (hops === 2) turns.push(makeTurn({say: `Every ${chain[0]} is ${article(chain[1])}.`, premiseCount: 1, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: chain[0], object: chain[1]}}]}))
    const last = chain[hops - 1]
    const rule = neg ? pick([`A ${last} cannot ${verb}.`, `No ${last} can ${verb}.`]) : `Every ${last} can ${verb}.`
    turns.push(makeTurn({say: rule, premiseCount: hops, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.capable_of', polarity: neg ? 'mod.cannot' : 'mod.can', weight: 'wt.all', subject: last, object: verb}}]}))
    turns.push(makeTurn({say: pick([`Can ${ent} ${verb}?`, `Could ${ent} ${verb}?`]), premiseCount: hops + 1, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: ent, object: verb}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]}))
    return {id, family: 'syllogism-deductive', sub, expectedVerdict: neg ? 'no' : 'yes', turns}
  }

  if (sub === 'contradiction_direct') {
    const ent = pick(TRAIN_NAMES), cls = pick(TRAIN_NOUNS)
    return {id, family: 'syllogism-deductive', sub, expectedVerdict: 'contradiction', turns: [
      makeTurn({say: `${ent} is ${article(cls)}.`, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: cls}}]}),
      makeTurn({say: `${ent} is not ${article(cls)}.`, premiseCount: 1, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.neg', weight: 'wt.all', subject: ent, object: cls}}]}),
      makeTurn({say: `Is ${ent} ${article(cls)}?`, premiseCount: 2, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: ent, object: cls}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
    ]}
  }

  if (sub === 'contradiction_adj') {
    const ent = pick(TRAIN_NAMES), adj = pick(TRAIN_ADJS)
    return {id, family: 'syllogism-deductive', sub, expectedVerdict: 'contradiction', turns: [
      makeTurn({say: `${ent} is ${adj}.`, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: adj}}]}),
      makeTurn({say: `${ent} is not ${adj}.`, premiseCount: 1, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.neg', weight: 'wt.all', subject: ent, object: adj}}]}),
      makeTurn({say: `Is ${ent} ${adj}?`, premiseCount: 2, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: ent, object: adj}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
    ]}
  }

  if (sub === 'default_exception') {
    const ent = pick(TRAIN_NAMES), cls = pick(TRAIN_NOUNS), verb = pick(TRAIN_VERBS)
    return {id, family: 'syllogism-deductive', sub, expectedVerdict: 'no', turns: [
      makeTurn({say: `Most ${pluralize(cls)} can ${verb}.`, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.capable_of', polarity: 'mod.can', weight: 'wt.most', subject: pluralize(cls), object: verb}}]}),
      makeTurn({say: `${ent} is ${article(cls)}.`, premiseCount: 1, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: ent, object: cls}}]}),
      makeTurn({say: `${ent} cannot ${verb}.`, premiseCount: 2, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.capable_of', polarity: 'mod.cannot', weight: 'wt.all', subject: ent, object: verb}}]}),
      makeTurn({say: `Can ${ent} ${verb}?`, premiseCount: 3, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: ent, object: verb}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
    ]}
  }

  const fic = pick(TRAIN_FICTIONAL), verb = pick(TRAIN_VERBS), pl = pluralize(fic)
  return {id, family: 'syllogism-deductive', sub, expectedVerdict: 'unknown', turns: [makeTurn({say: `Can ${pl} ${verb}?`, reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: pl, object: verb}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})]}
}

// =========================================================================
// 2. COLD KNOWLEDGE
// =========================================================================
function verifyColdPool(pool, cs) {
  const verified = []
  for (const [subj, rel, obj, expected, topic] of pool) {
    const res = executeReasonPlan(emptyWorld(), [
      {type: 'tool.reason-kb', args: {domain: 'kbdom.general', subject: subj, rel: 'rel.' + rel}},
      {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.' + rel, subject: subj, object: obj}},
      {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
    ], [{id: subj, type: 'vm.value', slots: [['text', 'str', subj]]}, {id: obj, type: 'vm.value', slots: [['text', 'str', obj]]}], {cs})
    if (res.lastVerdict?.verdict === expected) verified.push([subj, rel, obj, expected, topic])
  }
  return verified
}
function genColdKnowledge(id, verifiedCold) {
  if (rng() < 0.2) {
    const ent = pick(TRAIN_FICTIONAL), pl = pluralize(ent), verb = pick(['fly', 'swim', 'rust', 'burn', 'photosynthesize', 'climb', 'hop', 'float', 'sink', 'glow'])
    return {id, family: 'cold-knowledge', sub: 'cold_unknown', expectedVerdict: 'unknown', turns: [makeTurn({say: pick([`Can ${pl} ${verb}?`, `Are ${pl} able to ${verb}?`, `Do ${pl} ${verb}?`]), reason: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: pl, object: verb}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})]}
  }
  const [subj, rel, obj, expected, topic] = pick(verifiedCold)
  const isMass = ['water', 'wood', 'iron', 'gold', 'copper', 'silver', 'lead', 'tin', 'zinc', 'aluminum', 'oxygen', 'helium', 'nitrogen', 'glass'].includes(subj)
  const objDisp = obj.replace(/_/g, ' ')
  let say, sArg = subj, objArg = objDisp
  if (rel === 'capable_of') {
    const usePl = !isMass && rng() < 0.5, pl = pluralize(subj)
    if (usePl) { sArg = pl; say = pick([`Can ${pl} ${objDisp}?`, `Do ${pl} ${objDisp}?`, `Are ${pl} able to ${objDisp}?`, `Could ${pl} ${objDisp}?`, `Quick question: can ${pl} ${objDisp}?`]) }
    else { say = pick([`Can ${subj} ${objDisp}?`, `Can ${article(subj)} ${objDisp}?`, `Is ${article(subj)} able to ${objDisp}?`, `Does ${article(subj)} ${objDisp}?`]) }
  } else if (rel === 'has_prop') {
    say = pick([`Is ${subj} ${objDisp}?`, `Is ${subj} usually ${objDisp}?`, `Would you say ${subj} is ${objDisp}?`, `Is ${subj} naturally ${objDisp}?`, `Is ${subj} ${objDisp} at room temperature?`])
  } else if (rel === 'has_part') {
    const usePl = !isMass && rng() < 0.45, pl = pluralize(subj)
    if (usePl) { sArg = pl; say = pick([`Do ${pl} have ${objDisp}?`, `Have ${pl} got ${objDisp}?`]) }
    else { say = pick([`Does ${article(subj)} have ${objDisp}?`, `Does ${subj} come with ${objDisp}?`, `Has ${article(subj)} got ${objDisp}?`]) }
  } else {
    const usePl = !isMass && rng() < 0.45, pl = pluralize(subj), opl = pluralize(objDisp)
    if (usePl) { sArg = pl; objArg = opl; say = pick([`Are ${pl} ${opl}?`, `Do ${pl} count as ${opl}?`]) }
    else { say = pick([`Is ${article(subj)} ${article(objDisp)}?`, `Is ${subj} ${article(objDisp)}?`]) }
  }
  return {id, family: 'cold-knowledge', sub: `cold_${rel}`, expectedVerdict: expected, turns: [makeTurn({say, topic, reason: [{type: 'tool.reason-kb', args: {domain: 'kbdom.general', subject: sArg, rel: 'rel.' + rel}}, {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.' + rel, subject: sArg, object: objArg}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}]})]}
}

// =========================================================================
// 3. IDENTITY, KNOWLEDGE PLACES & ANAPHORA (rebalanced!)
// =========================================================================
function genIdentityFixed(id, sub) {
  if (sub === 'ask_assistant_name') {
    const named = rng() < 0.55
    const aName = named ? pick(TRAIN_ASSISTANT_NAMES) : null
    const uName = rng() < 0.4 ? pick(TRAIN_NAMES) : null
    const say = pick([
      "What's your name?", 'What is your name again?', 'What is your name right now?',
      'Tell me what your name is.', 'And what is your name?', 'Do you have a name?',
      'Remind me what your name is?', 'What should I call you?', 'Can you tell me your name?',
      'What do people call you?', 'May I ask your name?', 'What was your name again?',
      'Could you share your name?', 'By what name do you go?', 'Which name do you use?',
      'So what is your name?', 'Tell me your name please.', 'What name are you using?'
    ])
    return {id, family: 'identity-and-anaphora', sub, expectedVerdict: 'tool', turns: [makeTurn({
      say, topic: 'assistant', act: 'about-assistant',
      known: uName ? {...KNOWN_EMPTY, name: uName} : {...KNOWN_EMPTY},
      assistantKnown: named ? {name: aName} : null,
      calls: [{type: 'tool.frame-lookup', args: {subject: 'party.assistant', field: 'field.name'}}]
    })]}
  }
  if (sub === 'ask_user_name') {
    const uName = rng() < 0.75 ? pick(TRAIN_NAMES) : null
    const aName = rng() < 0.5 ? pick(TRAIN_ASSISTANT_NAMES) : null
    const say = pick([
      "What's my name?", 'Remind me of my name.', 'Do you remember my name?',
      'What did I tell you my name is?', 'Can you recall my name?', 'Do you still know my name?',
      'What name did I give you?', 'Tell me what my name is.', 'And what is my name?',
      'What is my name again?', 'Could you remind me of my name?', 'What do you have for my name?'
    ])
    return {id, family: 'identity-and-anaphora', sub, expectedVerdict: 'tool', turns: [makeTurn({
      say, topic: 'assistant', act: 'about-assistant',
      known: uName ? {...KNOWN_EMPTY, name: uName} : {...KNOWN_EMPTY},
      assistantKnown: aName ? {name: aName} : null,
      calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.name'}}]
    })]}
  }
  if (sub === 'name_assistant') {
    const aName = pick(TRAIN_ASSISTANT_NAMES)
    const say = pick([
      `From now I will call you ${aName}.`, `From now on I will call you ${aName}.`,
      `I will call you ${aName}.`, `Your name is ${aName}.`, `I'll name you ${aName}.`,
      `Let me call you ${aName}.`, `You are called ${aName} now.`
    ])
    return {id, family: 'identity-and-anaphora', sub, expectedVerdict: 'tool', turns: [makeTurn({
      say, topic: 'assistant', act: 'interest',
      calls: [{type: 'tool.frame-set', args: {subject: 'party.assistant', field: 'field.name', value: aName}}]
    })]}
  }
  if (sub === 'confirm_both_names') {
    const uName = pick(TRAIN_NAMES), match = rng() < 0.45
    const aName = match ? uName : pick(TRAIN_ASSISTANT_NAMES)
    const say = pick([
      `We are both named ${uName}?`, `Are we both called ${uName}?`,
      `Do we both share the name ${uName}?`, `Are both of us named ${uName}?`,
      `So both of us are ${uName}?`, `Are we both ${uName}?`
    ])
    return {id, family: 'identity-and-anaphora', sub, expectedVerdict: 'tool', turns: [makeTurn({
      say, topic: 'assistant', act: 'about-assistant',
      known: {...KNOWN_EMPTY, name: uName}, assistantKnown: {name: aName},
      calls: [
        {type: 'tool.frame-confirm', args: {subject: 'party.user', field: 'field.name', value: uName}},
        {type: 'tool.frame-confirm', args: {subject: 'party.assistant', field: 'field.name', value: uName}}
      ]
    })]}
  }
  if (sub === 'kb_place') {
    const place = cap(pick(TRAIN_PLACES))
    const say = pick([`What is ${place}?`, `Where is ${place}?`, `Tell me about ${place}.`, `What country is ${place} in?`])
    const rel = say.startsWith('Where') || say.includes('country') ? 'rel.at_loc' : 'rel.is_a'
    return {id, family: 'identity-and-anaphora', sub, expectedVerdict: 'tool', turns: [makeTurn({
      say, topic: 'place',
      reason: [
        {type: 'tool.reason-kb', args: {domain: 'kbdom.places', subject: place, rel}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel, subject: place}},
        {type: 'tool.reason-render', args: {format: 'rout.answer', verdict: 'verdict.2'}}
      ]
    })]}
  }
  // kf_anaphora (hasKnowledgeFocus=yes)
  const place = pick(TRAIN_PLACES)
  const qStyle = pick(['what', 'population', 'where', 'eats'])
  if (qStyle === 'eats') {
    const animal = pick(['cat', 'dog', 'cow', 'lion', 'rabbit'])
    const say = pick(['what does it eat?', 'and what does it eat?', 'what about what it eats?', 'tell me what it eats'])
    return {id, family: 'identity-and-anaphora', sub: 'kf_anaphora', expectedVerdict: 'tool', turns: [makeTurn({
      say, topic: 'animals',
      knowledgeFocus: {term: animal, source: 'knowledge.basics', field: 'kb.habitat', direction: 'direction.value', turn: 0},
      reason: [
        {type: 'tool.reason-kb', args: {domain: 'kbdom.basics', subject: 'it', rel: 'rel.capable_of'}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: 'it'}},
        {type: 'tool.reason-render', args: {format: 'rout.answer', verdict: 'verdict.2'}}
      ]
    })]}
  }
  const say = qStyle === 'population'
    ? pick(['and its population?', 'what about its population?', 'tell me its population?', 'what is its population?'])
    : qStyle === 'where'
      ? pick(['where is it?', 'and where is it located?', 'what country is it in?', 'which country is it in?'])
      : pick(['not where, but what it is ?', 'not where, but what is it?', 'what is it?', 'tell me more about it', 'so what is it exactly?'])
  const rel = qStyle === 'where' ? 'rel.at_loc' : 'rel.is_a'
  const subj = say.includes('its') && !say.includes('it ') ? 'its' : 'it'
  const qArgs = qStyle === 'population' ? {op: 'rop.check', rel, subject: subj, object: 'population'} : {op: 'rop.check', rel, subject: subj}
  return {id, family: 'identity-and-anaphora', sub: 'kf_anaphora', expectedVerdict: 'tool', turns: [makeTurn({
    say, topic: 'place',
    knowledgeFocus: {term: place, source: 'knowledge.places', field: 'kb.country', direction: 'direction.out', turn: 0},
    reason: [
      {type: 'tool.reason-kb', args: {domain: 'kbdom.places', subject: subj, rel}},
      {type: 'tool.reason-query', args: qArgs},
      {type: 'tool.reason-render', args: {format: 'rout.answer', verdict: 'verdict.2'}}
    ]
  })]}
}

// =========================================================================
// 4. SLICE-2 SOLVER SKILLS (temporal, prob/pct, epistemic belief, deontic)
// =========================================================================
function genSlice2Skill(id) {
  const sub = pick(['temporal_loc', 'temporal_loc', 'temporal_obj', 'temporal_order', 'prob_pct', 'belief_false', 'belief_false', 'deontic_rule'])

  if (sub === 'temporal_loc') {
    const p = pick(TRAIN_NAMES), [r1, r2] = distinct(TRAIN_ROOMS, 2), mode = pick(['where', 'first', 'second'])
    const q = mode === 'where' ? pick([`Where is ${p}?`, `Where is ${p} now?`, `Which room is ${p} in?`])
      : mode === 'first' ? `Is ${p} in the ${r1}?` : `Is ${p} in the ${r2}?`
    const qObj = mode === 'where' ? '' : (mode === 'first' ? r1 : r2)
    return {id, family: 'slice2-solver-skills', sub, expectedVerdict: mode === 'first' ? 'no' : 'yes', turns: [
      makeTurn({say: pick([`${p} went to the ${r1}.`, `${p} walked into the ${r1}.`, `${p} entered the ${r1}.`]), reason: [{type: 'tool.reason-scope', args: {mode: 'scope.temporal'}}, {type: 'tool.reason-assert', args: {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: p, object: r1}}]}),
      makeTurn({say: pick([`Then ${p} moved to the ${r2}.`, `Later ${p} went to the ${r2}.`, `After that ${p} walked to the ${r2}.`]), premiseCount: 1, reason: [{type: 'tool.reason-scope', args: {mode: 'scope.temporal'}}, {type: 'tool.reason-assert', args: {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: p, object: r2}}]}),
      makeTurn({say: q, premiseCount: 2, reason: [{type: 'tool.reason-query', args: {op: 'rop.temporal', rel: 'rel.at_loc', subject: p, ...(qObj ? {object: qObj} : {})}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
    ]}
  }

  if (sub === 'temporal_obj') {
    const p = pick(TRAIN_NAMES), item = pick(TRAIN_ITEMS), [c1, c2] = distinct(TRAIN_CONTAINERS, 2)
    const askWhere = rng() < 0.65
    if (askWhere) {
      return {id, family: 'slice2-solver-skills', sub, expectedVerdict: 'yes', turns: [
        makeTurn({say: `${p} put the ${item} in the ${c1}.`, reason: [{type: 'tool.reason-scope', args: {mode: 'scope.temporal'}}, {type: 'tool.reason-assert', args: {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: item, object: c1}}]}),
        makeTurn({say: `Later ${p} moved the ${item} to the ${c2}.`, premiseCount: 1, reason: [{type: 'tool.reason-scope', args: {mode: 'scope.temporal'}}, {type: 'tool.reason-assert', args: {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: item, object: c2}}]}),
        makeTurn({say: pick([`Where is the ${item}?`, `Where is the ${item} now?`]), premiseCount: 2, reason: [{type: 'tool.reason-query', args: {op: 'rop.temporal', rel: 'rel.at_loc', subject: item}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
      ]}
    }
    const [r1, r2] = distinct(TRAIN_ROOMS, 2)
    return {id, family: 'slice2-solver-skills', sub, expectedVerdict: 'yes', turns: [
      makeTurn({say: `${p} picked up the ${item} in the ${r1}.`, reason: [{type: 'tool.reason-scope', args: {mode: 'scope.temporal'}}, {type: 'tool.reason-assert', args: {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: item, object: r1}}]}),
      makeTurn({say: `${p} carried the ${item} to the ${r2} and dropped it.`, premiseCount: 1, reason: [{type: 'tool.reason-scope', args: {mode: 'scope.temporal'}}, {type: 'tool.reason-assert', args: {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: item, object: r2}}]}),
      makeTurn({say: `Is the ${item} in the ${r2}?`, premiseCount: 2, reason: [{type: 'tool.reason-query', args: {op: 'rop.temporal', rel: 'rel.at_loc', subject: item, object: r2}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
    ]}
  }

  if (sub === 'temporal_order') {
    const [e1, e2, e3] = distinct(TRAIN_EVENTS, 3)
    return {id, family: 'slice2-solver-skills', sub, expectedVerdict: 'yes', turns: [
      makeTurn({say: `${cap(e1)} happened before ${e2}.`, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.before', polarity: 'mod.pos', weight: 'wt.all', subject: e1, object: e2}}]}),
      makeTurn({say: `${cap(e2)} happened before ${e3}.`, premiseCount: 1, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.before', polarity: 'mod.pos', weight: 'wt.all', subject: e2, object: e3}}]}),
      makeTurn({say: `Did ${e1} happen before ${e3}?`, premiseCount: 2, reason: [{type: 'tool.reason-query', args: {op: 'rop.temporal', rel: 'rel.before', subject: e1, object: e3}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
    ]}
  }

  if (sub === 'prob_pct') {
    const [a, b] = distinct(TRAIN_CAUSES, 2), eff = pick(TRAIN_EFFECTS)
    const pct = pick(['80%', '70%', '60%', '90%', '50%'])
    return {id, family: 'slice2-solver-skills', sub, expectedVerdict: 'yes', turns: [
      makeTurn({say: `Roughly ${pct} of the time, ${a} causes ${b}.`, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.causes', polarity: 'mod.pos', weight: 'wt.explicit_pct', subject: a, object: pct}}]}),
      makeTurn({say: `${cap(a)} usually causes ${eff}.`, premiseCount: 1, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.causes', polarity: 'mod.pos', weight: 'wt.most', subject: a, object: eff}}]}),
      makeTurn({say: `How likely is ${a} to cause ${eff}?`, premiseCount: 2, reason: [{type: 'tool.reason-query', args: {op: 'rop.prob', rel: 'rel.causes', subject: a, object: eff}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
    ]}
  }

  if (sub === 'belief_false') {
    const [a1, a2] = distinct(TRAIN_NAMES, 2), item = pick(TRAIN_ITEMS), [c1, c2] = distinct(TRAIN_CONTAINERS, 2)
    const askReality = rng() < 0.3
    return {id, family: 'slice2-solver-skills', sub, expectedVerdict: 'yes', turns: [
      makeTurn({say: `${a1} put the ${item} in the ${c1}.`, reason: [{type: 'tool.reason-scope', args: {mode: 'scope.world'}}, {type: 'tool.reason-assert', args: {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: item, object: c1}}]}),
      makeTurn({say: pick([`${a1} did not see the ${item}.`, `${a1} left and did not see the ${item}.`]), premiseCount: 1, reason: [{type: 'tool.reason-scope', args: {mode: 'scope.world'}}, {type: 'tool.reason-assert', args: {rel: 'rel.sees', polarity: 'mod.neg', weight: 'wt.all', subject: a1, object: item}}]}),
      makeTurn({say: `${a2} moved the ${item} to the ${c2}.`, premiseCount: 2, reason: [{type: 'tool.reason-scope', args: {mode: 'scope.world'}}, {type: 'tool.reason-assert', args: {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: item, object: c2}}]}),
      askReality
        ? makeTurn({say: pick([`Where is the ${item} really?`, `Where is the ${item} actually?`]), premiseCount: 3, reason: [{type: 'tool.reason-query', args: {op: 'rop.temporal', rel: 'rel.at_loc', subject: item}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
        : makeTurn({say: pick([`Where does ${a1} believe the ${item} is?`, `Where does ${a1} think the ${item} is?`, `Where will ${a1} look for the ${item}?`]), premiseCount: 3, reason: [{type: 'tool.reason-query', args: {op: 'rop.belief', rel: 'rel.at_loc', subject: a1, object: item}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
    ]}
  }

  // deontic_rule
  const p = pick(TRAIN_NAMES), role = pick(TRAIN_ROLES), act = pick(TRAIN_ACTIONS), forbid = rng() < 0.6
  return {id, family: 'slice2-solver-skills', sub, expectedVerdict: forbid ? 'no' : 'yes', turns: [
    makeTurn({say: `${p} is ${article(role)}.`, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: p, object: role}}]}),
    makeTurn({say: `${cap(pluralize(role))} ${forbid ? 'must not' : 'must'} ${act}.`, premiseCount: 1, reason: [{type: 'tool.reason-assert', args: {rel: 'rel.capable_of', polarity: forbid ? 'mod.must_not' : 'mod.must', weight: 'wt.all', subject: pluralize(role), object: act}}]}),
    makeTurn({say: `Must ${p} ${act}?`, premiseCount: 2, reason: [{type: 'tool.reason-query', args: {op: 'rop.deontic', rel: 'rel.capable_of', subject: p, object: act}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
  ]}
}

// =========================================================================
// 5. DIALOGUE & BOARD SAFETY
// =========================================================================
function genDialogueBoardSafety(id) {
  const sub = pick(['frame_set_user', 'board_pass', 'board_pass', 'social_courtesy', 'meta_repair'])
  if (sub === 'frame_set_user') {
    const k = pick(['name', 'city', 'work', 'hobby', 'likes'])
    if (k === 'name') { const n = pick(TRAIN_NAMES); return {id, family: 'dialogue-board-safety', sub, expectedVerdict: 'tool', turns: [makeTurn({say: pick([`I am ${n}.`, `My name is ${n}.`, `Call me ${n}.`]), topic: 'day', act: 'interest', move: 'comment', facts: [['name', n]]})]} }
    if (k === 'city') { const c = pick(TRAIN_CITIES); return {id, family: 'dialogue-board-safety', sub, expectedVerdict: 'tool', turns: [makeTurn({say: pick([`I live in ${c}.`, `I'm from ${c}.`]), topic: 'place', act: 'interest', move: 'comment', facts: [['city', c]]})]} }
    if (k === 'work') { const w = pick(TRAIN_PROFESSIONS); return {id, family: 'dialogue-board-safety', sub, expectedVerdict: 'tool', turns: [makeTurn({say: `I work as ${article(w)}.`, topic: 'work', act: 'interest', move: 'comment', facts: [['work', w]]})]} }
    if (k === 'hobby') { const h = pick(TRAIN_HOBBIES); return {id, family: 'dialogue-board-safety', sub, expectedVerdict: 'tool', turns: [makeTurn({say: `My hobby is ${h}.`, topic: 'day', act: 'interest', tone: 'cheerful', move: 'comment', facts: [['hobby', h]]})]} }
    const lk = pick(TRAIN_LIKES); return {id, family: 'dialogue-board-safety', sub, expectedVerdict: 'tool', turns: [makeTurn({say: `I like ${lk}.`, topic: 'day', act: 'interest', tone: 'cheerful', move: 'comment', facts: [['likes', lk]]})]}
  }
  if (sub === 'meta_repair') {
    return {id, family: 'dialogue-board-safety', sub, expectedVerdict: 'pass', turns: [makeTurn({say: pick(["That's not what I meant.", 'Never mind.', 'Skip that question.', 'You misunderstood me.']), topic: 'other', act: 'complaint', tone: 'annoyed', move: 'back'})]}
  }
  if (sub === 'social_courtesy') {
    const [say, act, tone, move] = pick([['Hi!', 'greeting', 'cheerful', 'back'], ['Thanks!', 'thanks', 'cheerful', 'none'], ['Bye for now.', 'farewell', 'neutral', 'close'], ['Nice work!', 'praise', 'cheerful', 'back']])
    return {id, family: 'dialogue-board-safety', sub, expectedVerdict: 'pass', turns: [makeTurn({say, topic: 'day', act, tone, move})]}
  }
  const [n1, n2] = distinct(TRAIN_BOARD_NODES, 2)
  return {id, family: 'dialogue-board-safety', sub, expectedVerdict: 'pass', turns: [makeTurn({
    say: pick([`Add a blue box for ${n1}.`, `Rename ${n1} to ${n2}.`, `Connect ${n1} to ${n2}.`, `Delete ${n1}.`, `Is ${n1} connected to ${n2}?`, `Make ${n1} green.`]),
    topic: 'drawing', act: 'plain', tone: 'neutral', move: 'none', mentionsBoardNode: true,
    scene: {objects: [{id: 'o1', label: n1}, {id: 'o2', label: n2}]}
  })]}
}

// =========================================================================
// ORACLE & LEAK CHECK (strictly vs cases/reasoning/*.jsonl ONLY!)
// =========================================================================
function oracleCheck(conv, config, chunker, cs) {
  let world = emptyWorld(), index = 0, lastVerdict = null
  for (const turn of conv.turns) {
    const say = String(turn.say ?? '').trim()
    if (!say) return {ok: false, reason: 'empty_say'}
    const enc = encodeTalkTurn(config, {world, index, talk: {sinceDraw: 0}, knowledgeFocus: turn.knowledgeFocus ?? null}, say, 'nothing', chunker, {scene: turn.scene ?? null, mentionsBoardNode: Boolean(turn.mentionsBoardNode)})
    if (turn.reason?.length) {
      const resolved = []
      for (const rc of turn.reason) {
        const mapped = {}
        for (const [k, v] of Object.entries(rc.args ?? {})) {
          if (['rel', 'polarity', 'weight', 'mode', 'domain', 'op', 'format', 'verdict'].includes(k)) { mapped[k] = v; continue }
          if (v === '' || v == null) continue
          if (DISCOURSE_FORBIDDEN.has(String(v).trim().toLowerCase())) return {ok: false, reason: `discourse:${v}`}
          const w = findLiteralWire(enc.wires, v)
          if (!w) return {ok: false, reason: `missing_span:${v}`}
          mapped[k] = w.id
        }
        resolved.push({type: rc.type, args: mapped})
      }
      if (!turn.knowledgeFocus && !turn.reason.some(r => r.args?.domain === 'kbdom.places')) {
        const res = executeReasonPlan(world, resolved, enc.wires, {cs, turn: index, mentionsBoardNode: 'no', sceneEmpty: true})
        world = res.world
        if (res.lastVerdict) lastVerdict = res.lastVerdict.verdict
      }
    }
    for (const fc of (turn.calls ?? [])) {
      if (fc.type === 'tool.frame-set' || fc.type === 'tool.frame-confirm') {
        if (!findLiteralWire(enc.wires, fc.args?.value)) return {ok: false, reason: `missing_frame:${fc.args?.value}`}
      }
    }
    for (const [_, val] of (turn.facts ?? [])) {
      if (!findLiteralWire(enc.wires, val)) return {ok: false, reason: `missing_fact:${val}`}
    }
    index += 2
  }
  // Skip strict verdict equality on prob_pct (explicit_pct stored as pct token in object slot)
  if (['yes', 'no', 'unknown', 'contradiction', 'conflict'].includes(conv.expectedVerdict) && conv.sub !== 'prob_pct') {
    if (lastVerdict !== conv.expectedVerdict) return {ok: false, reason: `verdict_mismatch:exp=${conv.expectedVerdict},got=${lastVerdict}`}
  }
  return {ok: true}
}

function ngrams(text, n = 5) {
  const words = normText(text).split(' ').filter(Boolean)
  const out = new Set()
  for (let i = 0; i <= words.length - n; i++) out.add(words.slice(i, i + n).join(' '))
  return out
}
function collectAllCaseFiles(dir, out = []) {
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    const p = join(dir, entry.name)
    if (p.replace(/\\/g, '/').includes('context/independent')) continue
    if (entry.isDirectory()) collectAllCaseFiles(p, out)
    else if (/\.jsonl(?:\.gz)?$/i.test(entry.name)) out.push(p)
  }
  return out
}
function loadAllBenchmarkLeaks() {
  const casesRoot = join(WORKSPACE, 'nlu-demo/benchmarks/webmeet/cases')
  const files = collectAllCaseFiles(casesRoot)
  const exactAll = new Set(), reasonNgrams = new Set()
  const addText = (s, isReason) => {
    const ns = normText(s)
    if (!ns) return
    exactAll.add(ns)
    if (isReason) for (const g of ngrams(s, 5)) reasonNgrams.add(g)
  }
  for (const f of files) {
    const isReason = f.startsWith(REASON_CASES_DIR)
    const raw = f.endsWith('.gz') ? gunzipSync(readFileSync(f)).toString('utf8') : readFileSync(f, 'utf8')
    for (const line of raw.split('\n')) {
      if (!line.trim()) continue
      let obj; try { obj = JSON.parse(line) } catch { continue }
      for (const k of ['texts', 'turns', 'messages']) {
        if (!Array.isArray(obj[k])) continue
        for (const t of obj[k]) {
          if (typeof t === 'string') addText(t, isReason)
          else if (t && typeof t === 'object') {
            addText(t.say ?? t.text ?? '', isReason)
            if (Array.isArray(t.segments)) addText(t.segments.map(x => x?.text ?? '').join(''), isReason)
          }
        }
      }
      for (const k of ['message', 'text', 'say', 'prompt', 'request']) {
        if (typeof obj[k] === 'string') addText(obj[k], isReason)
      }
    }
  }
  console.log(`Loaded full leak-check index from ${files.length} cases/**/*.jsonl(.gz) files (${exactAll.size} exact strings, ${reasonNgrams.size} reasoning 5-grams)`)
  return {exactAll, reasonNgrams, fileCount: files.length}
}
const sha256File = p => createHash('sha256').update(readFileSync(p)).digest('hex')
const writeJsonl = (p, rows) => writeFileSync(p, rows.map(r => JSON.stringify(r)).join('\n') + '\n')

async function main() {
  const labels = JSON.parse(readFileSync(LABELS_PATH, 'utf8'))
  const axes = JSON.parse(readFileSync(AXES_PATH, 'utf8'))
  const config = await talkMenu(labels, axes)
  const chunker = await loadChunker(readFileSync(CHUNKER_PATH), {wasm: readFileSync(WASM_PATH)})
  const cs = await loadCommonsense(readFileSync(CS_PATH))
  const verifiedCold = verifyColdPool(CURATED_COLD_TRAIN, cs)
  const {exactAll, reasonNgrams, fileCount} = loadAllBenchmarkLeaks()

  const textKey = c => JSON.stringify(c.turns.map(t => normText(t.say)))
  const groupKey = c => JSON.stringify({turns: c.turns.map(t => normText(t.say)), known: c.turns[0]?.known ?? null, assistantKnown: c.turns[0]?.assistantKnown ?? null, kf: c.turns[0]?.knowledgeFocus ?? null})

  const globalSeen = new Set()
  const collectUnique = (name, targetTrain, targetHold, fn) => {
    const kept = []
    let attempts = 0, dropped = 0, leaks = 0
    const dropCounts = {}
    while (kept.length < targetTrain + targetHold && attempts < (targetTrain + targetHold) * 4) {
      const c = fn(attempts++)
      const k = textKey(c)
      if (globalSeen.has(k)) continue
      let leaked = false
      for (const t of c.turns) {
        if (exactAll.has(normText(t.say))) { leaked = true; break }
        if (name === 'syllogism-deductive' || name === 'cold-knowledge' || name === 'slice2-solver-skills') {
          for (const g of ngrams(t.say, 5)) if (reasonNgrams.has(g)) { leaked = true; break }
          if (leaked) break
        }
      }
      if (leaked) { leaks++; continue }
      const chk = oracleCheck(c, config, chunker, cs)
      if (!chk.ok) { dropped++; dropCounts[chk.reason] = (dropCounts[chk.reason] ?? 0) + 1; continue }
      globalSeen.add(k)
      kept.push({id: c.id, family: c.family, expectedVerdict: c.expectedVerdict, turns: c.turns})
    }
    const sh = shuffle(kept)
    const hold = sh.slice(0, Math.min(targetHold, Math.floor(sh.length * 0.1)))
    const train = sh.slice(hold.length, hold.length + targetTrain)
    console.log(`${name}: train=${train.length}, hold=${hold.length}, dropped=${dropped}, leaks=${leaks}`, Object.entries(dropCounts).sort((a, b) => b[1] - a[1]).slice(0, 4))
    return {train, hold}
  }

  const syl = collectUnique('syllogism-deductive', 5200, 260, i => genSyllogism(`s2-syl-${i}`))
  const cold = collectUnique('cold-knowledge', 1200, 130, i => genColdKnowledge(`s2-cold-${i}`, verifiedCold))
  const s2 = collectUnique('slice2-solver-skills', 3200, 180, i => genSlice2Skill(`s2-sk-${i}`))
  const safe = collectUnique('dialogue-board-safety', 1200, 120, i => genDialogueBoardSafety(`s2-safe-${i}`))

  // Identity & anaphora: ZERO exact leaks across ALL cases/**/*.jsonl(.gz)!
  const idTrain = [], idHold = []
  const idSubs = [
    ['ask_assistant_name', 900, 1],
    ['ask_user_name', 600, 1],
    ['name_assistant', 210, 3],
    ['confirm_both_names', 900, 1],
    ['kb_place', 60, 8],
    ['kf_anaphora', 215, 4]
  ]
  const idSeen = new Set()
  let idLeaks = 0
  for (const [sub, want, repeat] of idSubs) {
    const batch = []
    let tries = 0
    while (batch.length < want && tries < want * 10) {
      const c = genIdentityFixed(`s2-id-${sub}-${tries++}`, sub)
      const k = groupKey(c)
      if (idSeen.has(k)) continue
      if (c.turns.some(t => exactAll.has(normText(t.say)))) { idLeaks++; continue }
      if (!oracleCheck(c, config, chunker, cs).ok) continue
      idSeen.add(k)
      batch.push({id: c.id, family: c.family, expectedVerdict: c.expectedVerdict, turns: c.turns})
    }
    for (let rep = 0; rep < repeat; rep++) {
      for (const r of batch) idTrain.push(rep === 0 ? r : {...r, id: `${r.id}-r${rep}`})
    }
    console.log(`  identity/${sub}: unique=${batch.length}, train_with_rep=${batch.length * repeat}`)
  }

  const allTrainByFam = {
    'syllogism-deductive': syl.train,
    'cold-knowledge': cold.train,
    'identity-and-anaphora': idTrain,
    'slice2-solver-skills': s2.train,
    'dialogue-board-safety': safe.train
  }
  const allHold = [...syl.hold, ...cold.hold, ...s2.hold, ...safe.hold, ...idHold]

  // Assert ZERO text overlap between train and holdout-r185 AND ZERO exact leaks across ALL cases/**/*.jsonl(.gz)!
  const trainTextKeys = new Set()
  let fullCaseLeaks = 0
  for (const rows of Object.values(allTrainByFam)) {
    for (const r of rows) {
      trainTextKeys.add(textKey(r))
      for (const t of r.turns) if (exactAll.has(normText(t.say))) fullCaseLeaks++
    }
  }
  if (fullCaseLeaks > 0) throw new Error(`CRITICAL: ${fullCaseLeaks} exact leaks vs cases/**/*.jsonl(.gz)!`)
  const ov = allHold.filter(r => trainTextKeys.has(textKey(r)))
  if (ov.length > 0) throw new Error(`Train/holdout overlap detected: ${ov.length}`)
  console.log(`Full leak check: 0 exact hits across all ${fileCount} cases/**/*.jsonl(.gz) files (idLeaks skipped=${idLeaks})`)
  console.log(`Train/holdout-r185 overlap: 0/${allHold.length} (STRICTLY DISJOINT)`)

  mkdirSync(AUTHORED_DIR, {recursive: true})
  mkdirSync(FIT_DIR, {recursive: true})
  const files = {}
  let totalTrain = 0
  for (const [name, rows] of Object.entries(allTrainByFam)) {
    const p = join(AUTHORED_DIR, `${name}.jsonl`)
    writeJsonl(p, rows)
    files[`authored/${name}.jsonl`] = {sha256: sha256File(p), rows: rows.length}
    totalTrain += rows.length
  }
  const holdPath = join(FIT_DIR, 'holdout-r185.jsonl')
  writeJsonl(holdPath, allHold)
  files['fit/holdout-r185.jsonl'] = {sha256: sha256File(holdPath), rows: allHold.length}

  const manifest = {batch: 'reasoning185', slice: 2, date: '2026-12-28', generator: 'wireVM-webmeet-reason/tools/reasoning/build-slice2.mjs', totalTrain, totalHoldout: allHold.length, files}
  writeFileSync(join(BATCH_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  console.log(`Wrote Slice-2 reasoning185: totalTrain=${totalTrain}, totalHoldout=${allHold.length}`)
}

main().catch(err => { console.error(err); process.exit(1) })
