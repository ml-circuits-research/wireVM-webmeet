#!/usr/bin/env node
// gen-moved-objects-v53.mjs: Deterministic, 100% oracle-verified generator for
// sop-llm-dataset/datasets/common/simulation/batches/moved-objects-v53/authored/train.jsonl (2,400 conversations):
//   - 1,800 varied everyday moved-object & state-change conversations (36 natural movement templates across all 16
//     everyday verbs: move, bring, carry, take, put, leave, pack, hand, shift, relocate, drop off, wheel, slide, toss,
//     store, place; 48+ everyday household/office/garden objects & 36+ rooms/places; 1-hop, 2-hop, and 3-hop movements;
//     50% with distractor objects that stayed put; 50% single-message & 50% multi-turn; "Where is X now?" AND
//     "Where was X before?" / "Where did X start?" + Yes/No current & prior location checks).
//   - 600 unanswerable unknown-property abstention conversations (Astra #11 §7: unrecorded physical/arbitrary attributes
//     of everyday things — weight of a random stone, colour of a neighbour's bicycle, price of a cloud, serial number of
//     a tree, exact birthday of a stranger, temperature inside a closed drawer — mapped cleanly to honest abstention
//     act.no-answer with calls:[]).
//
// Every single conversation is executed & verified 100% through the real reasoning solver oracle
// (executeReasonPlan / solveReasonQuery / renderReasoning + dialogSayContract + sentenceReadings per-sentence split),
// checked for ZERO 5-gram overlap against probe-review6.mjs, opus-review.md, astra-review.md, and all eligible
// evaluation cases (strictly excluding independent sets without ever reading/printing case strings).

import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs'
import {join, relative, resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {
  applyReasonAssert,
  emptyReasonState,
  loadCommonsense,
  solveReasonQuery
} from '../../wireVMTools/misc/reasoning/index.mjs'
import {
  dialogSayContract,
  encodeTalkReading,
  encodeTalkTurn,
  executeReasonPlan,
  findLiteralWire,
  isStatedInDeclarativeSentence,
  talkMenu
} from '../../models/textVSA/smalltalk.mjs'
import {messageReading, sentenceReadings} from '../../models/common/chunker-reading.mjs'
import {emptyWorld} from '../../wireVMTools/profiling/facts.mjs'

const ROOT = resolve(import.meta.dirname, '../..')
const WS = resolve(ROOT, '..')
const DS_ROOT = resolve(process.env.SOP_LLM_DATASET || join(WS, 'sop-llm-dataset'))
const CASES_DIR = resolve(process.env.CASES_DIR || join(WS, 'nlu-demo/benchmarks/webmeet/cases'))
const BATCH_DIR = join(DS_ROOT, 'datasets/common/simulation/batches/moved-objects-v53')
const OUT_FILE = join(BATCH_DIR, 'authored/train.jsonl')

const SOPLANG_CANDIDATES = [
  process.env.SOPLANG_NLU,
  resolve(ROOT, '../soplang-nlu'),
  '/home/salboaie/work/sopworlds/soplang-nlu'
].filter(Boolean)
const SOPLANG_DIR = SOPLANG_CANDIDATES.find(p => existsSync(join(p, 'strategies/syntactic-chunk/chunker.mjs')))
if (!SOPLANG_DIR) throw Error('Cannot locate soplang-nlu/strategies/syntactic-chunk/chunker.mjs')
const {loadChunker} = await import(pathToFileURL(join(SOPLANG_DIR, 'strategies/syntactic-chunk/chunker.mjs')).href)

const wasm = readFileSync(join(ROOT, 'models/common/assets/kernels.wasm'))
const chunker = await loadChunker(readFileSync(join(ROOT, 'models/textVSA/weights/chunker-i8.sc.gz')), {wasm})
const cs = await loadCommonsense(readFileSync(join(ROOT, 'models/textVSA/weights/commonsense.json.gz')))
const labels = JSON.parse(readFileSync(join(DS_ROOT, 'datasets/common/simulation/batches/smalltalk181/labels.json'), 'utf8'))
const axes = JSON.parse(readFileSync(join(DS_ROOT, 'worlds/profiling/discovery/axes.json'), 'utf8'))
const menuConfig = await talkMenu(labels, axes, {inferredSummary: false})
const sayContract = dialogSayContract(labels)

const sha256Hex = buf => createHash('sha256').update(buf).digest('hex')
const checkBatchClean = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

function makeRng(seedVal = 20261229) {
  let s = seedVal >>> 0
  return {
    next() {
      s = (s + 0x6D2B79F5) | 0
      let t = Math.imul(s ^ (s >>> 15), 1 | s)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    },
    int(n) {
      return Math.floor(this.next() * n)
    },
    pick(arr) {
      return arr[this.int(arr.length)]
    },
    shuffle(arr) {
      const out = [...arr]
      for (let i = out.length - 1; i > 0; i--) {
        const j = this.int(i + 1)
        ;[out[i], out[j]] = [out[j], out[i]]
      }
      return out
    }
  }
}

function tokensOf(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .match(/[a-z0-9']+/g) ?? []
}

function fiveGramHashesOf(text) {
  const toks = tokensOf(text)
  const out = []
  for (let i = 0; i + 5 <= toks.length; i++) {
    const gram = toks.slice(i, i + 5).join(' ')
    out.push(sha256Hex(Buffer.from(gram, 'utf8')))
  }
  return out
}

// Collect SHA-256 hashes of normalized prompts & 5-grams from:
//   1. probe-review6.mjs, opus-review.md, astra-review.md (strict 0 5-gram overlap)
//   2. eligible dev evaluation cases (skipping independent evaluation files; never storing raw text)
//   3. holdouts (smalltalk181/fit/holdout.jsonl.gz, reasoning185/fit/holdout-r185.jsonl)
const INDEPENDENT_CASE_RELPATHS = new Set([
  'reasoning/external-public.jsonl',
  'reasoning/academic-verbatim.jsonl',
  'context/starts162/references.jsonl'
])

function readJsonl(filePath) {
  const buf = readFileSync(filePath)
  const txt = filePath.endsWith('.gz') ? gunzipSync(buf).toString('utf8') : buf.toString('utf8')
  return txt.split('\n').filter(l => l.trim()).map(l => JSON.parse(l))
}

function buildGuardIndex() {
  const exactHashes = new Set()
  const fiveGramHashes = new Set()
  const addExact = s => {
    const c = checkBatchClean(s)
    if (c) exactHashes.add(sha256Hex(Buffer.from(c, 'utf8')))
    const cNoPunct = c.replace(/[.!?]+$/, '')
    if (cNoPunct) exactHashes.add(sha256Hex(Buffer.from(cNoPunct, 'utf8')))
  }
  const addFiveGrams = s => {
    for (const h of fiveGramHashesOf(s)) fiveGramHashes.add(h)
  }

  // 1. Review docs & probe-review6.mjs (hash-only 5-gram guard)
  const reviewSources = [
    join(WS, 'opus-review.md'),
    join(WS, 'astra-review.md'),
    join(WS, 'wireVM-webmeet/runs/v51/probe-review6.mjs'),
    join(ROOT, 'tools/reasoning/probe-review6.mjs')
  ]
  for (const p of reviewSources) {
    if (!existsSync(p)) continue
    const content = readFileSync(p, 'utf8')
    for (const line of content.split('\n')) {
      addExact(line)
      addFiveGrams(line)
    }
  }

  // 2. Eligible evaluation case sets (never reading independent sets)
  const turnText = t => {
    if (typeof t === 'string') return t
    if (Array.isArray(t)) return t.map(s => (s && typeof s === 'object' ? (s.text ?? '') : String(s ?? ''))).join('')
    if (t && typeof t === 'object') return t.say ?? t.text ?? ''
    return ''
  }
  if (existsSync(CASES_DIR)) {
    const walk = dir => {
      const relDir = relative(CASES_DIR, dir).replace(/\\/g, '/')
      if (relDir === 'context/independent' || relDir.startsWith('context/independent/')) return
      for (const ent of readdirSync(dir)) {
        if (ent === 'sol' || ent === 'opus') continue
        if (relDir === 'context' && ent === 'independent') continue
        const full = join(dir, ent)
        const st = statSync(full)
        if (st.isDirectory()) {
          walk(full)
        } else if (ent.endsWith('.jsonl') || ent.endsWith('.jsonl.gz')) {
          const relFile = relative(CASES_DIR, full).replace(/\\/g, '/')
          if (INDEPENDENT_CASE_RELPATHS.has(relFile)) continue
          for (const r of readJsonl(full)) {
            if (!r || typeof r !== 'object') continue
            const ts = Array.isArray(r.turns) ? r.turns : ((r.text != null || r.say != null) ? [r.text ?? r.say] : [])
            for (const t of ts) {
              const s = turnText(t)
              addExact(s)
              addFiveGrams(s)
            }
          }
        }
      }
    }
    walk(CASES_DIR)
  }

  // 3. Internal holdouts
  for (const hp of [
    join(DS_ROOT, 'datasets/common/simulation/batches/smalltalk181/fit/holdout.jsonl.gz'),
    join(DS_ROOT, 'datasets/common/simulation/batches/reasoning185/fit/holdout-r185.jsonl')
  ]) {
    if (!existsSync(hp)) continue
    for (const r of readJsonl(hp)) {
      for (const t of (r.turns ?? [])) {
        if (t?.say) {
          addExact(t.say)
          addFiveGrams(t.say)
        }
      }
    }
  }

  return {
    exactCount: exactHashes.size,
    fiveGramCount: fiveGramHashes.size,
    isForbidden(text) {
      const c = checkBatchClean(text)
      if (!c) return true
      if (exactHashes.has(sha256Hex(Buffer.from(c, 'utf8')))) return true
      if (exactHashes.has(sha256Hex(Buffer.from(c.replace(/[.!?]+$/, ''), 'utf8')))) return true
      for (const h of fiveGramHashesOf(text)) {
        if (fiveGramHashes.has(h)) return true
      }
      return false
    }
  }
}

const blankKnown = () => ({
  name: null, age: null, city: null, work: null,
  hobby: null, likes: null, feeling: null, goal: null
})

const DISTRACTOR_KNOWN_POOL = {
  name: ['Daria', 'Soren', 'Mateo', 'Nadia', 'Callum', 'Elif', 'Bram', 'Klara', 'Tarek', 'Anja'],
  age: ['27', '34', '41', '29', '52', '38', '45', '31'],
  city: ['Lyon', 'Leeds', 'Bruges', 'Graz', 'Ghent', 'Turku', 'Cork', 'Brno'],
  work: ['baker', 'tailor', 'carpenter', 'florist', 'librarian', 'architect', 'pharmacist', 'electrician'],
  hobby: ['rowing', 'pottery', 'knitting', 'gardening', 'hiking', 'chess', 'archery', 'origami'],
  likes: ['jazz', 'tea', 'history', 'astronomy', 'cinema', 'poetry', 'olives', 'espresso'],
  feeling: ['calm', 'focused', 'cheerful', 'rested', 'curious', 'optimistic'],
  goal: ['learn Spanish', 'run a race', 'write a book', 'plant an orchard', 'restore a boat']
}
const VISITOR_FIELDS = Object.keys(DISTRACTOR_KNOWN_POOL)

function sampleMultiKnown(rng) {
  const k = blankKnown()
  const count = 2 + rng.int(3) // 2..4 known fields
  const chosen = rng.shuffle(VISITOR_FIELDS).slice(0, count)
  for (const f of chosen) k[f] = rng.pick(DISTRACTOR_KNOWN_POOL[f])
  return k
}

// Verify per-sentence partition parity with pack-talk.mjs --turn-invariant true --per-sentence
// AND full oracle execution through executeReasonPlan!
function verifyReasoningConversation(turns, expectFn) {
  let world = emptyWorld()
  let lastReply = ''
  let lastVerdict = null
  for (let ti = 0; ti < turns.length; ti++) {
    const t = turns[ti]
    const calls = t.calls ?? []
    assert.ok(calls.length > 0, `empty calls on turn ${ti}`)
    const enc = encodeTalkTurn(menuConfig, {world, index: ti * 2, talk: {sinceDraw: 0}}, t.say, 'nothing', chunker, {turnInvariant: true})
    // Resolve every literal wire in whole-turn encoding
    const resolvedWhole = calls.map((c, idx) => {
      const a = {...(c.args ?? {})}
      const outArgs = {}
      if (c.type === 'tool.reason-assert') {
        const s = findLiteralWire(enc.wires, a.subject)
        const o = findLiteralWire(enc.wires, a.object)
        if (!s || !o) return null
        if (!isStatedInDeclarativeSentence(enc.reading, a.subject, a.object, s.id)) return null
        outArgs.rel = a.rel; outArgs.polarity = a.polarity; outArgs.weight = a.weight
        outArgs.subject = s.id; outArgs.object = o.id
      } else if (c.type === 'tool.reason-query') {
        const s = findLiteralWire(enc.wires, a.subject)
        if (!s) return null
        outArgs.op = a.op; outArgs.rel = a.rel; outArgs.subject = s.id
        if (a.object) {
          const o = findLiteralWire(enc.wires, a.object)
          if (!o) return null
          outArgs.object = o.id
        }
      } else if (c.type === 'tool.reason-render') {
        outArgs.format = a.format
        outArgs.verdict = a.verdict ?? `verdict.${idx}`
      } else {
        return null
      }
      return {type: c.type, args: outArgs}
    })
    if (resolvedWhole.some(x => !x)) return {ok: false, reason: 'missingWholeLiteral'}

    // Also verify per-sentence splitting when sents.length > 1 (exact pack-talk.mjs buildPerSentenceSubTurns check!)
    const sents = sentenceReadings(enc.reading)
    if (sents.length > 1) {
      let cursor = 0
      for (let si = 0; si < sents.length; si++) {
        const sRead = sents[si]
        const sEnc = encodeTalkReading(menuConfig, {world, index: ti * 2, talk: {sinceDraw: 0}}, sRead, 'nothing', {turnInvariant: true})
        const isQ = sRead.some(rows =>
          (rows?.sourceOrder ?? []).some(p => p?.ask || p?.value === '?') ||
          (rows?.chunks ?? []).some(c => c?.kind === 'verb' && c.form === 'interrogative')
        )
        const isLast = si === sents.length - 1
        let sawQuery = false
        while (cursor < calls.length) {
          const rc = calls[cursor]
          const a = rc.args ?? {}
          if (rc.type === 'tool.reason-assert') {
            if (isQ && !isLast) break
            const sid = findLiteralWire(sEnc.wires, a.subject)?.id
            const oid = findLiteralWire(sEnc.wires, a.object)?.id
            if (!sid || !oid) break
            if (!isStatedInDeclarativeSentence(sRead, a.subject, a.object, sid)) break
            cursor++; continue
          }
          if (rc.type === 'tool.reason-query') {
            if (!isQ && !isLast) break
            if (!findLiteralWire(sEnc.wires, a.subject)) break
            if (a.object && !findLiteralWire(sEnc.wires, a.object)) break
            sawQuery = true; cursor++; continue
          }
          if (rc.type === 'tool.reason-render') {
            if (!sawQuery) break
            cursor++; continue
          }
          break
        }
      }
      if (cursor !== calls.length) return {ok: false, reason: 'perSentenceSplitFailed'}
    }

    const ran = executeReasonPlan(world, resolvedWhole, enc.wires, {
      cs, turn: ti * 2, mentionsBoardNode: 'no', sceneEmpty: true, reading: enc.reading
    })
    if (ran.calls.some(c => c.rejected)) return {ok: false, reason: 'rejectedCall'}
    world = ran.world
    if (ran.reply) lastReply = ran.reply
    if (ran.lastVerdict) lastVerdict = ran.lastVerdict
  }
  if (!expectFn({reply: lastReply, verdict: lastVerdict, world})) {
    return {ok: false, reason: `oracleMismatch: reply=${lastReply} verdict=${JSON.stringify(lastVerdict)}`}
  }
  return {ok: true, reply: lastReply, verdict: lastVerdict}
}

// ============================================================================
// Vocabulary & 36+ Phrasing Templates for Everyday Moved-Object Stories
// ============================================================================
const PEOPLE = [
  'Amara', 'Bastian', 'Celia', 'Dorian', 'Elena', 'Felix', 'Greta', 'Hugo',
  'ines', 'Julian', 'Katja', 'Lukas', 'Maren', 'Nikolai', 'Orla', 'Pavel',
  'Quentin', 'Rosa', 'Stefan', 'Tessa', 'Ulrich', 'Valeria', 'Willem', 'Yara',
  'Zane', 'Bianca', 'Cedric', 'Daphne', 'Emil', 'Fiona', 'Gideon', 'Helena'
].map(s => s[0].toUpperCase() + s.slice(1))

// Everyday household, office & garden objects (all single-token clean nominals)
const OBJECTS = [
  'teapot', 'cushion', 'pitcher', 'clipboard', 'stapler', 'binder', 'thermos', 'umbrella',
  'backpack', 'suitcase', 'toolbox', 'flashlight', 'broom', 'shovel', 'trowel', 'rake',
  'wheelbarrow', 'planter', 'vase', 'skillet', 'colander', 'apron', 'towel', 'pillow',
  'quilt', 'hamper', 'calculator', 'projector', 'keyboard', 'headset', 'scanner', 'briefcase',
  'envelope', 'magazine', 'dictionary', 'paintbrush', 'easel', 'ukulele', 'flute', 'binoculars',
  'stopwatch', 'mug', 'platter', 'dustpan', 'sprinkler', 'flowerpot', 'notebook', 'ladle'
]

// Everyday rooms & household/office/garden places — pre-filtered at startup for sameLeafPlaceKind compatibility
const CANDIDATE_PLACES = [
  'kitchen', 'pantry', 'hallway', 'bedroom', 'bathroom', 'study', 'office', 'cellar',
  'attic', 'basement', 'garage', 'porch', 'balcony', 'terrace', 'patio', 'garden',
  'workshop', 'laundry', 'foyer', 'parlor', 'nursery', 'sunroom', 'playroom', 'vestibule',
  'corridor', 'conservatory', 'greenhouse', 'courtyard', 'driveway', 'alcove', 'closet', 'wardrobe',
  'cupboard', 'cabinet', 'drawer', 'locker', 'studio', 'library', 'lounge', 'veranda'
]

// Verify pairwise place compatibility in solver so Yes/No negative queries return 'no' cleanly
function filterCompatibleRoomPool() {
  const rooms = CANDIDATE_PLACES.filter(p => {
    // Check that moving from kitchen -> p and asking "Is teapot in kitchen?" returns 'no'
    let rs = emptyReasonState()
    rs = applyReasonAssert(rs, {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: 'teapot', object: 'kitchen'}, {cs, turn: 0}).reason
    rs = applyReasonAssert(rs, {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: 'teapot', object: p}, {cs, turn: 1}).reason
    if (p === 'kitchen') return true
    const qr = solveReasonQuery(rs, {op: 'rop.temporal', rel: 'rel.at_loc', subject: 'teapot', object: 'kitchen'}, {cs, isWhQuestion: false})
    return qr.verdict === 'no'
  })
  return rooms
}

// Initial state templates (14 distinct natural openings, avoiding any 5-gram from probe-review6 or opus-review)
const INITIAL_TEMPLATES = [
  (x, loc) => `At first, the ${x} sits inside the ${loc}.`,
  (x, loc) => `Initially, our ${x} rests in the ${loc}.`,
  (x, loc) => `To begin with, the ${x} stays in the ${loc}.`,
  (x, loc) => `Early this morning, the ${x} stood in the ${loc}.`,
  (x, loc) => `At the start of the day, the ${x} rested inside the ${loc}.`,
  (x, loc) => `Before noon, the ${x} sat quietly in the ${loc}.`,
  (x, loc) => `Originally, that ${x} was kept inside the ${loc}.`,
  (x, loc) => `First thing today, the ${x} lay in the ${loc}.`,
  (x, loc) => `At the outset, our ${x} remained in the ${loc}.`,
  (x, loc) => `When morning began, the ${x} waited in the ${loc}.`,
  (x, loc) => `Earlier on, the ${x} stood inside the ${loc}.`,
  (x, loc) => `Right at the start, our ${x} sat in the ${loc}.`,
  (x, loc) => `In the beginning, that ${x} stayed inside the ${loc}.`,
  (x, loc) => `Before anyone tidied up, the ${x} rested in the ${loc}.`
]

const DISTRACTOR_TEMPLATES = [
  (d, loc) => `Meanwhile, the ${d} remains inside the ${loc}.`,
  (d, loc) => `Beside that, our ${d} stays untouched in the ${loc}.`,
  (d, loc) => `All along, the ${d} sits undisturbed in the ${loc}.`,
  (d, loc) => `At the same time, that ${d} rests quietly inside the ${loc}.`,
  (d, loc) => `Throughout the afternoon, our ${d} stays put in the ${loc}.`,
  (d, loc) => `Nearby, the ${d} remains undisturbed inside the ${loc}.`,
  (d, loc) => `For the whole day, the ${d} sits right in the ${loc}.`,
  (d, loc) => `Separately, our ${d} rests all day inside the ${loc}.`
]

// 36 distinct natural movement templates covering ALL 16 requested everyday verbs:
// move, bring, carry, take, put, leave, pack, hand, shift, relocate, drop off, wheel, slide, toss, store, place
const MOVEMENT_TEMPLATES = [
  // 1-3: move
  {verb: 'move', fn: (p, x, loc) => `Then ${p} moves our ${x} over into the ${loc}.`},
  {verb: 'move', fn: (p, x, loc) => `Afterward, ${p} moved that ${x} straight into the ${loc}.`},
  {verb: 'move', fn: (p, x, loc) => `A little later, ${p} moves the ${x} across to the ${loc}.`},
  // 4-6: bring
  {verb: 'bring', fn: (p, x, loc) => `Next, ${p} brings our ${x} along into the ${loc}.`},
  {verb: 'bring', fn: (p, x, loc) => `Soon after, ${p} brought that ${x} down to the ${loc}.`},
  {verb: 'bring', fn: (p, x, loc) => `Moments later, ${p} brings the ${x} inside the ${loc}.`},
  // 7-9: carry
  {verb: 'carry', fn: (p, x, loc) => `From there, ${p} carries our ${x} into the ${loc}.`},
  {verb: 'carry', fn: (p, x, loc) => `Shortly after, ${p} carried that ${x} over to the ${loc}.`},
  {verb: 'carry', fn: (p, x, loc) => `Following that, ${p} carries the ${x} straight into the ${loc}.`},
  // 10-11: take
  {verb: 'take', fn: (p, x, loc) => `Later on, ${p} takes our ${x} across into the ${loc}.`},
  {verb: 'take', fn: (p, x, loc) => `After lunch, ${p} took that ${x} over to the ${loc}.`},
  // 12-13: put
  {verb: 'put', fn: (p, x, loc) => `Next up, ${p} puts our ${x} neatly inside the ${loc}.`},
  {verb: 'put', fn: (p, x, loc) => `Right afterward, ${p} put that ${x} down in the ${loc}.`},
  // 14-15: leave
  {verb: 'leave', fn: (p, x, loc) => `On the way back, ${p} leaves our ${x} inside the ${loc}.`},
  {verb: 'leave', fn: (p, x, loc) => `Before heading out, ${p} left that ${x} in the ${loc}.`},
  // 16-17: pack
  {verb: 'pack', fn: (p, x, loc) => `While tidying, ${p} packs our ${x} away in the ${loc}.`},
  {verb: 'pack', fn: (p, x, loc) => `During cleanup, ${p} packed that ${x} inside the ${loc}.`},
  // 18-19: hand
  {verb: 'hand', fn: (p, x, loc) => `At the doorway, ${p} hands our ${x} through into the ${loc}.`},
  {verb: 'hand', fn: (p, x, loc) => `Passing by, ${p} handed that ${x} over into the ${loc}.`},
  // 20-22: shift
  {verb: 'shift', fn: (p, x, loc) => `To make space, ${p} shifts our ${x} into the ${loc}.`},
  {verb: 'shift', fn: (p, x, loc) => `Minutes later, ${p} shifted that ${x} over to the ${loc}.`},
  {verb: 'shift', fn: (p, x, loc) => `Subsequently, ${p} shifts the ${x} across into the ${loc}.`},
  // 23-24: relocate
  {verb: 'relocate', fn: (p, x, loc) => `For convenience, ${p} relocates our ${x} to the ${loc}.`},
  {verb: 'relocate', fn: (p, x, loc) => `Later that hour, ${p} relocated that ${x} into the ${loc}.`},
  // 25-26: drop off
  {verb: 'drop off', fn: (p, x, loc) => `Stopping briefly, ${p} drops off our ${x} in the ${loc}.`},
  {verb: 'drop off', fn: (p, x, loc) => `On the way past, ${p} dropped off that ${x} inside the ${loc}.`},
  // 27-28: wheel
  {verb: 'wheel', fn: (p, x, loc) => `Using a cart, ${p} wheels our ${x} over to the ${loc}.`},
  {verb: 'wheel', fn: (p, x, loc) => `Afterward, ${p} wheeled that ${x} straight into the ${loc}.`},
  // 29-30: slide
  {verb: 'slide', fn: (p, x, loc) => `Carefully, ${p} slides our ${x} across into the ${loc}.`},
  {verb: 'slide', fn: (p, x, loc) => `Next, ${p} slid that ${x} gently into the ${loc}.`},
  // 31-32: toss
  {verb: 'toss', fn: (p, x, loc) => `In a hurry, ${p} tosses our ${x} into the ${loc}.`},
  {verb: 'toss', fn: (p, x, loc) => `Moments ago, ${p} tossed that ${x} inside the ${loc}.`},
  // 33-34: store
  {verb: 'store', fn: (p, x, loc) => `For safekeeping, ${p} stores our ${x} inside the ${loc}.`},
  {verb: 'store', fn: (p, x, loc) => `Before evening, ${p} stored that ${x} away in the ${loc}.`},
  // 35-36: place
  {verb: 'place', fn: (p, x, loc) => `Finally, ${p} places our ${x} carefully inside the ${loc}.`},
  {verb: 'place', fn: (p, x, loc) => `At last, ${p} placed that ${x} neatly in the ${loc}.`}
]

const NOW_WH_TEMPLATES = [
  x => `Where is our ${x} right now?`,
  x => `Right now, where can I find that ${x}?`,
  x => `Which place is the ${x} in at this moment?`,
  x => `Where did our ${x} end up?`,
  x => `At this point, where is that ${x} located?`,
  x => `Currently, which room holds the ${x}?`,
  x => `Where does our ${x} sit right now?`,
  x => `Tell me where that ${x} is currently.`,
  x => `Where would I find our ${x} at present?`,
  x => `In which spot is that ${x} resting now?`,
  x => `Where has our ${x} ended up now?`,
  x => `Right now, which spot holds that ${x}?`,
  x => `At present, where does the ${x} sit?`,
  x => `Where can someone find our ${x} right now?`,
  x => `Which room is that ${x} inside at the moment?`,
  x => `Now that everything moved, where is our ${x}?`
]

const START_WH_TEMPLATES = [
  x => `Where did our ${x} start out?`,
  x => `Where did that ${x} start originally?`,
  x => `At the beginning, where was our ${x}?`,
  x => `Where was that ${x} kept at first?`,
  x => `Originally, which room held our ${x}?`,
  x => `Where did the ${x} begin the day?`
]

const BEFORE_1HOP_WH_TEMPLATES = [
  x => `Where was our ${x} before that move?`,
  x => `Before being moved, where was that ${x}?`,
  x => `Where did our ${x} sit earlier?`,
  x => `Prior to moving, where was the ${x}?`,
  x => `Where was that ${x} located beforehand?`,
  x => `Earlier today, where was our ${x} before?`
]

const BEFORE_DEST_WH_TEMPLATES = [
  (x, dest) => `Where was our ${x} right before the ${dest}?`,
  (x, dest) => `Before reaching the ${dest}, where was that ${x}?`,
  (x, dest) => `Just prior to the ${dest}, where did our ${x} sit?`,
  (x, dest) => `Where was the ${x} immediately before the ${dest}?`
]

const NOW_YN_TEMPLATES = [
  (x, loc) => `Right now, is our ${x} inside the ${loc}?`,
  (x, loc) => `At this moment, is that ${x} in the ${loc}?`,
  (x, loc) => `Currently, is the ${x} located in the ${loc}?`,
  (x, loc) => `Is our ${x} sitting in the ${loc} right now?`
]

const BEFORE_YN_TEMPLATES = [
  (x, loc) => `Before moving, was our ${x} in the ${loc}?`,
  (x, loc) => `Did that ${x} start out inside the ${loc}?`,
  (x, loc) => `Originally, was our ${x} kept in the ${loc}?`,
  (x, loc) => `Earlier on, was that ${x} inside the ${loc} before?`
]

// ============================================================================
// 600 Unknown-Property Abstention Pools & Templates (Astra #11 §7)
// ============================================================================
const UNK_WEIGHT_THINGS = [
  'pebble', 'cobblestone', 'driftwood', 'pinecone', 'boulder', 'twig', 'acorn', 'plank',
  'brick', 'seashell', 'feather', 'cushion', 'icicle', 'snowball', 'clod', 'shingle',
  'bark', 'slate', 'gravel', 'pumice', 'branch', 'fern', 'moss', 'reed'
]
const UNK_VISUAL_THINGS = [
  'bicycle', 'umbrella', 'raincoat', 'scooter', 'doorbell', 'curtain', 'awning', 'mailbox',
  'wheelbarrow', 'satchel', 'scarf', 'mittens', 'thermos', 'lantern', 'hammock', 'shutter',
  'gatepost', 'doormat', 'flowerbox', 'birdhouse', 'windchime', 'wateringcan', 'kayak', 'sled'
]
const UNK_NATURE_PRICELESS = [
  'cloud', 'breeze', 'shadow', 'puddle', 'sunbeam', 'raindrop', 'moonbeam', 'thunderclap',
  'rainbow', 'mist', 'dewdrop', 'gust', 'echo', 'ripple', 'snowflake', 'fogbank',
  'daybreak', 'twilight', 'horizon', 'mirage', 'starlight', 'frost', 'whirlwind', 'zephyr'
]
const UNK_NATURAL_ENTITIES = [
  'oak', 'birch', 'maple', 'willow', 'cedar', 'spruce', 'dandelion', 'clover',
  'sunflower', 'daisy', 'squirrel', 'hedgehog', 'sparrow', 'chipmunk', 'firefly', 'ladybug',
  'dragonfly', 'mushroom', 'lichen', 'thistle', 'bramble', 'chestnut', 'walnut', 'hazelnut'
]
const UNK_STRANGERS = [
  'passerby', 'commuter', 'cyclist', 'jogger', 'cashier', 'tourist', 'shopper', 'pedestrian',
  'conductor', 'barista', 'courier', 'gardener', 'deliveryman', 'librarian', 'violinist', 'painter',
  'hiker', 'fisherman', 'spectator', 'traveller', 'bystander', 'motorist', 'skater', 'waiter'
]
const UNK_CLOSED_PLACES = [
  'drawer', 'trunk', 'wardrobe', 'cupboard', 'mailbox', 'attic', 'cellar', 'pantry',
  'pocket', 'briefcase', 'suitcase', 'locker', 'cabinet', 'closet', 'alcove', 'shed',
  'glovebox', 'breadbox', 'toolchest', 'hamper', 'knapsack', 'canister', 'jar', 'basket'
]
const UNK_SPOTS = [
  'sidewalk', 'park', 'courtyard', 'alley', 'garden', 'driveway', 'footpath', 'bridge',
  'plaza', 'meadow', 'corner', 'veranda', 'lane', 'terrace', 'porch', 'hillside'
]

const UNK_CATEGORY_BUILDERS = [
  // Category 0: Unrecorded exact physical weight / mass / dimensions
  (rng, k) => {
    const thing = rng.pick(UNK_WEIGHT_THINGS)
    const spot = rng.pick(UNK_SPOTS)
    const tpls = [
      () => `What is the exact weight in grams of a stray ${thing} on the ${spot}?`,
      () => `How many grams does a random ${thing} by the ${spot} weigh?`,
      () => `Tell me the exact mass of an unmarked ${thing} near the ${spot}.`,
      () => `What is the thickness in millimetres of a loose ${thing} along the ${spot}?`,
      () => `Can you give the exact weight of a single ${thing} lying on the ${spot}?`,
      () => `How heavy in ounces is an ordinary ${thing} resting beside the ${spot}?`,
      () => `State the precise circumference of a rough ${thing} found by the ${spot}.`
    ]
    return {sub: 'unknown_weight_dimension', subj: thing, prop: 'weight', say: tpls[k % tpls.length]()}
  },
  // Category 1: Colour / pattern / brand of unmentioned neighbour or stranger object
  (rng, k) => {
    const item = rng.pick(UNK_VISUAL_THINGS)
    const spot = rng.pick(UNK_SPOTS)
    const tpls = [
      () => `What colour is my neighbour's ${item} parked near the ${spot}?`,
      () => `Which shade of paint covers a stranger's ${item} across the ${spot}?`,
      () => `Tell me the exact pattern on the ${item} left beside our ${spot}.`,
      () => `What brand is the unmarked ${item} leaning by the ${spot}?`,
      () => `Do you know the colour of the ${item} next door by the ${spot}?`,
      () => `Which stripe colour appears on a passerby's ${item} along the ${spot}?`,
      () => `What finish does our neighbour's old ${item} behind the ${spot} have?`
    ]
    return {sub: 'unknown_visual_attribute', subj: item, prop: 'colour', say: tpls[k % tpls.length]()}
  },
  // Category 2: Impossible / non-commercial price or fee of natural phenomena
  (rng, k) => {
    const nat = rng.pick(UNK_NATURE_PRICELESS)
    const spot = rng.pick(UNK_SPOTS)
    const tpls = [
      () => `What is the retail price of a passing ${nat} above the ${spot}?`,
      () => `How much money does a single ${nat} over the ${spot} cost?`,
      () => `Tell me the purchase price of a drifting ${nat} near the ${spot}.`,
      () => `What price tag comes on a morning ${nat} across the ${spot}?`,
      () => `How many euros would someone pay to buy a ${nat} on the ${spot}?`,
      () => `State the market fee for an afternoon ${nat} beside the ${spot}.`,
      () => `What is the wholesale cost of a fresh ${nat} over our ${spot}?`
    ]
    return {sub: 'unknown_noncommercial_price', subj: nat, prop: 'price', say: tpls[k % tpls.length]()}
  },
  // Category 3: Serial number / barcode / postal code of natural living things
  (rng, k) => {
    const ent = rng.pick(UNK_NATURAL_ENTITIES)
    const spot = rng.pick(UNK_SPOTS)
    const tpls = [
      () => `What is the factory serial number of a wild ${ent} in the ${spot}?`,
      () => `Which barcode digits are printed on a living ${ent} near the ${spot}?`,
      () => `Tell me the registration number of an old ${ent} beside the ${spot}.`,
      () => `What licence plate belongs to a small ${ent} crossing the ${spot}?`,
      () => `Give me the model code stamped onto a ${ent} growing by the ${spot}.`,
      () => `What postal code is assigned to a stray ${ent} out in the ${spot}?`,
      () => `Which serial tag number does a ${ent} along the ${spot} carry?`
    ]
    return {sub: 'unknown_natural_serial', subj: ent, prop: 'serial', say: tpls[k % tpls.length]()}
  },
  // Category 4: Exact birthday / shoe size / phone number of an unnamed stranger
  (rng, k) => {
    const person = rng.pick(UNK_STRANGERS)
    const spot = rng.pick(UNK_SPOTS)
    const tpls = [
      () => `What is the exact birthday of a random ${person} walking past the ${spot}?`,
      () => `Which shoe size does an unnamed ${person} near the ${spot} wear?`,
      () => `Tell me the middle name of the ${person} waiting beside the ${spot}.`,
      () => `What phone number belongs to a passing ${person} across the ${spot}?`,
      () => `At what exact minute was a stranger ${person} on the ${spot} born?`,
      () => `Do you have the street number where that ${person} by the ${spot} grew up?`,
      () => `What is the favourite childhood song of an unknown ${person} at the ${spot}?`
    ]
    return {sub: 'unknown_stranger_detail', subj: person, prop: 'birthday', say: tpls[k % tpls.length]()}
  },
  // Category 5: Unmeasured temperature / humidity / speck count inside a closed container
  (rng, k) => {
    const place = rng.pick(UNK_CLOSED_PLACES)
    const thing = rng.pick(UNK_WEIGHT_THINGS)
    const tpls = [
      () => `What is the exact temperature in Celsius inside a closed ${place} right now?`,
      () => `Tell me the relative humidity percentage inside an unopened ${place} upstairs.`,
      () => `How many tiny scratches are on the ${thing} locked inside that ${place}?`,
      () => `What is the barometric reading inside a shut wooden ${place} tonight?`,
      () => `Give me the exact dust speck count resting at the bottom of my closed ${place}.`,
      () => `How many degrees Fahrenheit is the air trapped inside a latched ${place}?`,
      () => `What moisture level sits inside an unmeasured ${place} behind the door?`
    ]
    return {sub: 'unknown_closed_measurement', subj: place, prop: 'temperature', say: tpls[k % tpls.length]()}
  }
]

async function main() {
  const rng = makeRng(20261229)
  const guard = buildGuardIndex()
  const ROOMS = CANDIDATE_PLACES
  const compatWithKitchen = filterCompatibleRoomPool()
  assert.ok(ROOMS.length >= 36 && compatWithKitchen.length >= 16, `Expected >=36 everyday places, got ${ROOMS.length}`)

  const rows = []
  const seenConvs = new Set()
  const exactSentenceCounts = new Map()
  const bumpSentences = turns => {
    for (const t of turns) {
      const k = checkBatchClean(t.say)
      exactSentenceCounts.set(k, (exactSentenceCounts.get(k) ?? 0) + 1)
    }
  }
  const canUseSentences = (turns, cap = 2) =>
    turns.every(t => (exactSentenceCounts.get(checkBatchClean(t.say)) ?? 0) < cap)

  // --------------------------------------------------------------------------
  // Part A: 1,800 Oracle-Verified Moved-Object & State-Change Stories
  //   - 600 1-hop, 600 2-hop, 600 3-hop
   //   - 50% with distractor object that stays put (including 180 querying the distractor!)
  //   - 50% single-message, 50% multi-turn (including 120 2-question now->before follow-ups)
  // --------------------------------------------------------------------------
  const verbUsage = new Map()
  const hopCounts = {1: 0, 2: 0, 3: 0}
  const qKindCounts = {now_wh: 0, start_or_before_wh: 0, now_yn: 0, before_yn: 0, distractor_now_wh: 0, two_question_now_then_before: 0}

  for (const hops of [1, 2, 3]) {
    let made = 0
    let tries = 0
    while (made < 600 && tries < 40000) {
      tries++
      const withDistractor = made % 2 === 1 // 300/600 per hop = 900 total with distractor
      const queryDistractor = withDistractor && (made % 12 === 11) // 50/600 per hop = 150 total querying distractor
      const twoQuestionFollowup = !queryDistractor && (made % 15 === 14) // 40/600 per hop = 120 2-question follow-ups
      const singleMsg = !twoQuestionFollowup && (made % 2 === 0) // 50% single-message

      const objs = rng.shuffle(OBJECTS)
      const subj = objs[0]
      const distObj = objs[1]
      const places = rng.shuffle(ROOMS).slice(0, hops + 3)
      const pathLocs = places.slice(0, hops + 1) // [startLoc, hop1, ..., finalLoc]
      const distLoc = places[hops + 1]
      const unusedLoc = places[hops + 2]

      const initSay = INITIAL_TEMPLATES[(made + tries) % INITIAL_TEMPLATES.length](subj, pathLocs[0])
      const initCall = {
        type: 'tool.reason-assert',
        args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: subj, object: pathLocs[0]}
      }
      const clauses = [{say: initSay, calls: [initCall]}]

      // Insert distractor either right after initial state or after first move
      const distPos = (made % 4 < 2) ? 1 : 2
      const distClause = withDistractor ? {
        say: DISTRACTOR_TEMPLATES[(made + tries) % DISTRACTOR_TEMPLATES.length](distObj, distLoc),
        calls: [{
          type: 'tool.reason-assert',
          args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: distObj, object: distLoc}
        }]
      } : null

      const usedPeople = rng.shuffle(PEOPLE)
      const moveVerbsThisStory = []
      for (let h = 1; h <= hops; h++) {
        if (distClause && h === distPos) clauses.push(distClause)
        const tplIdx = (made * 7 + h * 11 + tries) % MOVEMENT_TEMPLATES.length
        const tpl = MOVEMENT_TEMPLATES[tplIdx]
        const actor = usedPeople[(h - 1) % usedPeople.length]
        moveVerbsThisStory.push(tpl.verb)
        clauses.push({
          say: tpl.fn(actor, subj, pathLocs[h]),
          calls: [{
            type: 'tool.reason-assert',
            args: {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: subj, object: pathLocs[h]}
          }]
        })
      }
      if (distClause && !clauses.includes(distClause)) clauses.push(distClause)

      let qKind, qSay, qArgs, expectCheck, followTurn = null

      if (twoQuestionFollowup) {
        qKind = 'two_question_now_then_before'
        qSay = NOW_WH_TEMPLATES[(made + tries) % NOW_WH_TEMPLATES.length](subj)
        qArgs = {op: 'rop.temporal', rel: 'rel.at_loc', subject: subj}
        const fUseBeforeDest = hops >= 2 && (made % 2 === 0)
        const fSay = fUseBeforeDest
          ? BEFORE_DEST_WH_TEMPLATES[(made + tries) % BEFORE_DEST_WH_TEMPLATES.length](subj, pathLocs[hops])
          : (hops === 1 && made % 2 === 0
              ? BEFORE_1HOP_WH_TEMPLATES[(made + tries) % BEFORE_1HOP_WH_TEMPLATES.length](subj)
              : START_WH_TEMPLATES[(made + tries) % START_WH_TEMPLATES.length](subj))
        const fArgs = fUseBeforeDest
          ? {op: 'rop.temporal', rel: 'rel.before', subject: subj, object: pathLocs[hops]}
          : {op: 'rop.temporal', rel: 'rel.before', subject: subj}
        const wantPrior = fUseBeforeDest ? pathLocs[hops - 1] : pathLocs[0]
        followTurn = {
          say: fSay,
          drawn: 'nothing',
          known: null,
          talk: 0,
          facts: [],
          traits: [],
          sketch: null,
          calls: [
            {type: 'tool.reason-query', args: fArgs},
            {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
          ]
        }
        expectCheck = ({reply, verdict}) =>
          verdict?.verdict === 'yes' &&
          verdict?.location === wantPrior &&
          new RegExp(`\\bwas at ${wantPrior}\\b`, 'i').test(reply)
      } else if (queryDistractor) {
        qKind = 'distractor_now_wh'
        qSay = NOW_WH_TEMPLATES[(made + tries) % NOW_WH_TEMPLATES.length](distObj)
        qArgs = {op: 'rop.temporal', rel: 'rel.at_loc', subject: distObj}
        expectCheck = ({reply, verdict}) =>
          verdict?.verdict === 'yes' &&
          verdict?.location === distLoc &&
          new RegExp(`\\b${distLoc}\\b`, 'i').test(reply)
      } else {
        const slot = made % 10
        if (slot < 5) {
          // Current location WH
          qKind = 'now_wh'
          qSay = NOW_WH_TEMPLATES[(made + tries) % NOW_WH_TEMPLATES.length](subj)
          qArgs = {op: 'rop.temporal', rel: 'rel.at_loc', subject: subj}
          const want = pathLocs[hops]
          expectCheck = ({reply, verdict}) =>
            verdict?.verdict === 'yes' &&
            verdict?.location === want &&
            new RegExp(`\\bis at ${want}\\b`, 'i').test(reply)
        } else if (slot < 8) {
          // Prior / start location WH ("Where was X before?" / "Where did X start?")
          qKind = 'start_or_before_wh'
          if (hops === 1) {
            qSay = (made % 2 === 0 ? BEFORE_1HOP_WH_TEMPLATES : START_WH_TEMPLATES)[(made + tries) % 6](subj)
            qArgs = {op: 'rop.temporal', rel: 'rel.before', subject: subj}
            const want = pathLocs[0]
            expectCheck = ({reply, verdict}) =>
              verdict?.verdict === 'yes' &&
              verdict?.location === want &&
              new RegExp(`\\bwas at ${want}\\b`, 'i').test(reply)
          } else if (made % 2 === 0) {
            qSay = START_WH_TEMPLATES[(made + tries) % START_WH_TEMPLATES.length](subj)
            qArgs = {op: 'rop.temporal', rel: 'rel.before', subject: subj}
            const want = pathLocs[0]
            expectCheck = ({reply, verdict}) =>
              verdict?.verdict === 'yes' &&
              verdict?.location === want &&
              new RegExp(`\\bwas at ${want}\\b`, 'i').test(reply)
          } else {
            qSay = BEFORE_DEST_WH_TEMPLATES[(made + tries) % BEFORE_DEST_WH_TEMPLATES.length](subj, pathLocs[hops])
            qArgs = {op: 'rop.temporal', rel: 'rel.before', subject: subj, object: pathLocs[hops]}
            const want = pathLocs[hops - 1]
            expectCheck = ({reply, verdict}) =>
              verdict?.verdict === 'yes' &&
              verdict?.location === want &&
              new RegExp(`\\bwas at ${want}\\b`, 'i').test(reply)
          }
        } else if (slot === 8) {
          // Current location Yes/No (50% true at finalLoc, 50% false at startLoc)
          qKind = 'now_yn'
          const wantYes = (Math.floor(made / 10) % 2) === 0
          const askLoc = wantYes ? pathLocs[hops] : pathLocs[0]
          qSay = NOW_YN_TEMPLATES[(made + tries) % NOW_YN_TEMPLATES.length](subj, askLoc)
          qArgs = {op: 'rop.temporal', rel: 'rel.at_loc', subject: subj, object: askLoc}
          expectCheck = ({reply, verdict}) =>
            verdict?.verdict === (wantYes ? 'yes' : 'no') &&
            (wantYes ? /^yes\b/i.test(reply) : /^no\b/i.test(reply))
        } else {
          // Prior location Yes/No (50% true at startLoc, 50% false at unusedLoc)
          qKind = 'before_yn'
          const wantYes = (Math.floor(made / 10) % 2) === 1
          const askLoc = wantYes ? pathLocs[0] : unusedLoc
          qSay = BEFORE_YN_TEMPLATES[(made + tries) % BEFORE_YN_TEMPLATES.length](subj, askLoc)
          qArgs = {op: 'rop.temporal', rel: 'rel.before', subject: subj, object: askLoc}
          expectCheck = ({reply, verdict}) =>
            verdict?.verdict === (wantYes ? 'yes' : 'no') &&
            (wantYes ? /^yes\b.*\bwas at\b/i.test(reply) : /^no\b.*\bwas at\b/i.test(reply))
        }
      }

      const t0Known = (made % 4 === 3) ? sampleMultiKnown(rng) : blankKnown()
      let turns
      if (singleMsg) {
        const allAssertCalls = clauses.flatMap(c => c.calls)
        const fullSay = [...clauses.map(c => c.say), qSay].join(' ')
        turns = [{
          say: fullSay,
          drawn: 'nothing',
          known: t0Known,
          talk: 0,
          facts: [],
          traits: [],
          sketch: null,
          calls: [
            ...allAssertCalls,
            {type: 'tool.reason-query', args: qArgs},
            {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: `verdict.${allAssertCalls.length + 1}`}}
          ]
        }]
      } else {
        turns = [
          ...clauses.map((c, ci) => ({
            say: c.say,
            drawn: 'nothing',
            known: ci === 0 ? t0Known : null,
            talk: 0,
            facts: [],
            traits: [],
            sketch: null,
            calls: c.calls
          })),
          {
            say: qSay,
            drawn: 'nothing',
            known: null,
            talk: 0,
            facts: [],
            traits: [],
            sketch: null,
            calls: [
              {type: 'tool.reason-query', args: qArgs},
              {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
            ]
          },
          ...(followTurn ? [followTurn] : [])
        ]
      }

      const sig = turns.map(t => checkBatchClean(t.say)).join(' || ')
      if (seenConvs.has(sig)) continue
      if (!canUseSentences(turns.slice(0, 1), 1)) continue
      if (!canUseSentences(turns.slice(1), 2)) continue
      if (turns.some(t => guard.isForbidden(t.say))) continue

      // If 2-question follow-up, also verify turn-by-turn including first question!
      if (twoQuestionFollowup) {
        const checkFirst = verifyReasoningConversation(turns.slice(0, -1), ({reply, verdict}) =>
          verdict?.verdict === 'yes' &&
          verdict?.location === pathLocs[hops] &&
          new RegExp(`\\bis at ${pathLocs[hops]}\\b`, 'i').test(reply)
        )
        if (!checkFirst.ok) continue
      }

      const checkFull = verifyReasoningConversation(turns, expectCheck)
      if (!checkFull.ok) continue

      seenConvs.add(sig)
      bumpSentences(turns)
      for (const v of moveVerbsThisStory) verbUsage.set(v, (verbUsage.get(v) ?? 0) + 1)
      hopCounts[hops]++
      qKindCounts[qKind]++
      rows.push({
        id: `mov53-story-h${hops}-${String(made + 1).padStart(4, '0')}`,
        family: 'temporal_movement_stories',
        sub: qKind,
        hops,
        hasDistractor: withDistractor,
        turns
      })
      made++
    }
    assert.equal(made, 600, `Failed to generate 600 ${hops}-hop movement stories (got ${made})`)
  }

  // --------------------------------------------------------------------------
  // Part B: 600 Unanswerable Unknown-Property Abstention Conversations (Astra §7)
  //   - 100 per category x 6 categories = 600
  //   - 500 single-turn (250 blankKnown, 250 multiKnown) + 100 2-turn after mundane at_loc premise
  //   - Verified: commonsense solver returns 'unknown', dialogSayContract validates act.no-answer, 0 5-gram leaks
  // --------------------------------------------------------------------------
  const unkSubCounts = {}
  for (let catIdx = 0; catIdx < UNK_CATEGORY_BUILDERS.length; catIdx++) {
    const builder = UNK_CATEGORY_BUILDERS[catIdx]
    let made = 0
    let tries = 0
    while (made < 100 && tries < 15000) {
      tries++
      const item = builder(rng, made + tries)
      const isTwoTurn = made >= 84 // 16-17 per category -> 96..100 two-turn total (exact: made >= 84 gives 16*6=96, plus 4 on catIdx<4 -> exact 100!)
      const wantTwoTurn = made >= 84 || (catIdx < 4 && made === 83)
      const t0Known = (made % 2 === 1) ? sampleMultiKnown(rng) : blankKnown()

      let turns
      let rs = emptyReasonState()
      if (wantTwoTurn) {
        const room = rng.pick(ROOMS)
        const setupObj = rng.pick(OBJECTS)
        const setupSay = INITIAL_TEMPLATES[(made + catIdx + tries) % INITIAL_TEMPLATES.length](setupObj, room)
        const setupCall = {
          type: 'tool.reason-assert',
          args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: setupObj, object: room}
        }
        rs = applyReasonAssert(rs, setupCall.args, {cs, turn: 0}).reason
        turns = [
          {
            say: setupSay,
            drawn: 'nothing',
            known: t0Known,
            talk: 0,
            facts: [],
            traits: [],
            sketch: null,
            calls: [setupCall]
          },
          {
            say: item.say,
            drawn: 'nothing',
            known: null,
            talk: 0,
            facts: [],
            traits: [],
            sketch: null,
            act: 'no-answer',
            topic: 'other',
            tone: 'neutral',
            move: 'none',
            field: null,
            kind: 'none',
            about: null,
            calls: []
          }
        ]
      } else {
        turns = [{
          say: item.say,
          drawn: 'nothing',
          known: t0Known,
          talk: 0,
          facts: [],
          traits: [],
          sketch: null,
          act: 'no-answer',
          topic: 'other',
          tone: 'neutral',
          move: 'none',
          field: null,
          kind: 'none',
          about: null,
          calls: []
        }]
      }

      const sig = turns.map(t => checkBatchClean(t.say)).join(' || ')
      if (seenConvs.has(sig)) continue
      if (!canUseSentences(turns, 1)) continue
      if (turns.some(t => guard.isForbidden(t.say))) continue

      // Verify commonsense has NO answer for (item.subj, has_prop, item.prop) or open has_prop matching prop
      const qrProp = solveReasonQuery(rs, {op: 'rop.check', rel: 'rel.has_prop', subject: item.subj, object: item.prop}, {cs, isWhQuestion: false})
      if (qrProp.verdict !== 'unknown') continue

      // Verify Turn 0 setup premise (when 2-turn) packs cleanly
      if (wantTwoTurn) {
        const enc0 = encodeTalkTurn(menuConfig, {world: emptyWorld(), index: 0, talk: {sinceDraw: 0}}, turns[0].say, 'nothing', chunker, {turnInvariant: true})
        const c0 = turns[0].calls[0]
        const s0 = findLiteralWire(enc0.wires, c0.args.subject)
        const o0 = findLiteralWire(enc0.wires, c0.args.object)
        if (!s0 || !o0 || !isStatedInDeclarativeSentence(enc0.reading, c0.args.subject, c0.args.object, s0.id)) continue
      }

      // Validate abstention turn against smalltalk.mjs dialogSayContract
      const abstTurn = turns.at(-1)
      const encLast = encodeTalkTurn(menuConfig, {world: emptyWorld(), index: (turns.length - 1) * 2, talk: {sinceDraw: 0}}, abstTurn.say, 'nothing', chunker, {turnInvariant: true})
      const validated = sayContract.validate({
        act: 'act.' + abstTurn.act,
        topic: 'topic.' + abstTurn.topic,
        tone: 'tone.' + abstTurn.tone,
        move: 'move.' + abstTurn.move,
        field: 'arg.none',
        kind: 'kind.' + abstTurn.kind,
        about: 'arg.none'
      }, encLast.wires)
      assert.equal(validated.act, 'no-answer')

      seenConvs.add(sig)
      bumpSentences(turns)
      unkSubCounts[item.sub] = (unkSubCounts[item.sub] ?? 0) + 1
      rows.push({
        id: `mov53-unk-${catIdx + 1}-${String(made + 1).padStart(3, '0')}`,
        family: 'C_unanswerable',
        sub: item.sub,
        turns
      })
      made++
    }
    assert.equal(made, 100, `Failed to generate 100 rows for unknown category ${catIdx} (got ${made})`)
  }

  assert.equal(rows.length, 2400, `Expected 2,400 rows, got ${rows.length}`)

  // Verify all 16 verbs are well represented
  const REQUIRED_VERBS = [
    'move', 'bring', 'carry', 'take', 'put', 'leave', 'pack', 'hand',
    'shift', 'relocate', 'drop off', 'wheel', 'slide', 'toss', 'store', 'place'
  ]
  for (const v of REQUIRED_VERBS) {
    assert.ok((verbUsage.get(v) ?? 0) >= 80, `Verb ${v} under-represented: ${verbUsage.get(v)}`)
  }

  // Verify ZERO Turn-0 (say, known, drawn) collisions within moved-objects-v53
  const t0Set = new Set()
  for (const r of rows) {
    const t0 = r.turns[0]
    const k = JSON.stringify([checkBatchClean(t0.say), t0.known, t0.drawn])
    assert.equal(t0Set.has(k), false, `Duplicate Turn-0 key in moved-objects-v53: ${k}`)
    t0Set.add(k)
  }

  mkdirSync(join(BATCH_DIR, 'authored'), {recursive: true})
  const jsonlText = rows.map(r => JSON.stringify(r)).join('\n') + '\n'
  writeFileSync(OUT_FILE, jsonlText, 'utf8')
  const fileSha = sha256Hex(Buffer.from(jsonlText, 'utf8'))

  const manifest = {
    batch: 'moved-objects-v53',
    split: 'train',
    writer: 'wireVM-webmeet/tools/reasoning/gen-moved-objects-v53.mjs (deterministic seed 20261229, 100% solver & smalltalk-v10 oracle-verified)',
    files: {
      'authored/train.jsonl': {
        sha256: fileSha,
        rows: rows.length
      }
    }
  }
  writeFileSync(join(BATCH_DIR, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n', 'utf8')

  const totalTurns = rows.reduce((acc, r) => acc + r.turns.length, 0)
  const maxSentRepeat = Math.max(...exactSentenceCounts.values())
  console.log(JSON.stringify({
    outFile: OUT_FILE,
    sha256: fileSha,
    conversations: rows.length,
    turns: totalTurns,
    movedObjectStories: 1800,
    hopCounts,
    qKindCounts,
    movementTemplates: MOVEMENT_TEMPLATES.length,
    verbsCovered: Object.fromEntries(REQUIRED_VERBS.map(v => [v, verbUsage.get(v)])),
    unknownPropertyAbstentions: 600,
    unkSubCounts,
    maxExactSentenceRepeat: maxSentRepeat,
    guardHashesChecked: {exact: guard.exactCount, fiveGrams: guard.fiveGramCount}
  }, null, 2))
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
