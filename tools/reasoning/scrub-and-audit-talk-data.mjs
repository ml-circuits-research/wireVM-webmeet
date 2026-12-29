#!/usr/bin/env node
// scrub-and-audit-talk-data.mjs: Deterministic, reproducible, oracle-verified dataset scrubber & auditor
// for Review #9 / afc95bba §3 C1–C2 defects across all committed reasoning & smallTalk batches:
//   1. Repairs all sc186-g-exy-* rows in smalltalk-coherence186/authored/type-g-quantifier-contrast.jsonl
//      so "except the <X>" consistently emits reason-assert(X, prop, mod.neg) regardless of final answer,
//      and upgrades v6 either_or / wt.some rows (100% oracle-verified via solveReasonQuery).
//   2. Removes in-catalog / real-place kb_empty rows from smalltalk-coherence186/authored/type-c-unanswerable.jsonl
//      verified against all SQLite shards in dist/build/knowledge/catalog.json + commonsense.json.gz.
//   3. Repairs multi-knowledge-get (2–3 gets) rows in smalltalk-coherence186/authored/coherence-s8-supplements.jsonl
//      and reasoning185/authored/v42-knowledge.jsonl to 1 canonical knowledge-get call.
//   4. Seeds 2–4 deterministic distractor known talk.fact.* fields on single-known-field A_visitor_memory
//      frame-lookup rows in smalltalk-coherence186 (breaking the 73% single-known-field shortcut).
//   5. Scrubs all Review-#9-violating legacy fact turns across smalltalk-plausible187/authored/visitor-facts.jsonl
//      ("My hometown is..." -> field.city) and smalltalk181/{fit/train.jsonl.gz,authored/conversations.jsonl,authored/lines.jsonl.gz}
//      (non-numeric age, non-occupation work via syntacticChunker + commonsense occupation taxonomy,
//      unroled 3rd-person party.user writes, question-writes-fact turns, origin->city), strictly leaving holdouts untouched.
//   6. Strips spurious dialog-say (act.plain) labels from tool turns (reason-*, knowledge-*, frame-*) and
//      assembles a clean, leak-free, oracle-verified candidate runs/v54/reason-s16-train.jsonl + JSON audit report.
//
// Zero individual prompts of protected evaluation sets are read or printed.

import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join, relative, resolve} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {pathToFileURL} from 'node:url'
import {gzipSync, gunzipSync} from 'node:zlib'
import {
  applyReasonAssert,
  computeReasonCalc,
  emptyReasonState,
  loadCommonsense,
  solveReasonQuery
} from '../../wireVMTools/misc/reasoning/index.mjs'
import {messageReading, sentenceReadings} from '../../models/common/chunker-reading.mjs'

const ROOT = resolve(import.meta.dirname, '../..')
const WS = resolve(ROOT, '..')

const args = process.argv.slice(2)
const opt = (flag, fallback) => {
  const i = args.indexOf(flag)
  return i >= 0 ? args[i + 1] : fallback
}
const AUDIT_ONLY = args.includes('--audit-only')
const DS_ROOT = resolve(opt('--dataset-root', process.env.SOP_LLM_DATASET || join(WS, 'sop-llm-dataset')))
const BATCHES_DIR = join(DS_ROOT, 'datasets/common/simulation/batches')
const CASES_DIR = resolve(opt('--cases-dir', process.env.CASES_DIR || join(WS, 'nlu-demo/benchmarks/webmeet/cases')))
const OUT_DIR = resolve(opt('--out-dir', join(ROOT, 'runs/v54')))

const SOPLANG_CANDIDATES = [
  process.env.SOPLANG_NLU,
  resolve(ROOT, '../soplang-nlu'),
  resolve(ROOT, '../../soplang-nlu'),
  '/home/salboaie/work/sopworlds/soplang-nlu'
].filter(Boolean)
const SOPLANG_DIR = SOPLANG_CANDIDATES.find(p => existsSync(join(p, 'strategies/syntactic-chunk/chunker.mjs')))
if (!SOPLANG_DIR) throw Error('Cannot locate soplang-nlu/strategies/syntactic-chunk/chunker.mjs')
const {loadChunker} = await import(pathToFileURL(join(SOPLANG_DIR, 'strategies/syntactic-chunk/chunker.mjs')).href)

const sha256Hex = buf => createHash('sha256').update(buf).digest('hex')
const normText = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]+$/, '')
const checkBatchClean = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

// Exact check-batch.py dev-set hash collector (strictly skipping independent evaluation sets)
const INDEPENDENT_CASE_RELPATHS = new Set([
  'reasoning/external-public.jsonl',
  'reasoning/academic-verbatim.jsonl',
  'context/starts162/references.jsonl'
])

function collectCheckBatchDevHashes() {
  const hashes = new Set()
  const addStr = s => {
    const c = checkBatchClean(s)
    if (c && !/\{[a-h]\}/i.test(c)) hashes.add(sha256Hex(Buffer.from(c, 'utf8')))
  }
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
            for (const t of ts) addStr(turnText(t))
          }
        }
      }
    }
    walk(CASES_DIR)
  }
  return {
    count: hashes.size,
    has(s) {
      const c = checkBatchClean(s)
      return Boolean(c) && hashes.has(sha256Hex(Buffer.from(c, 'utf8')))
    },
    rowLeaks(r) {
      if (!r || typeof r !== 'object') return false
      if (Array.isArray(r.turns)) {
        for (const t of r.turns) {
          const s = Array.isArray(t)
            ? t.map(seg => (seg && typeof seg === 'object' ? (seg.text ?? '') : String(seg ?? ''))).join('')
            : (typeof t === 'string' ? t : (t?.say ?? t?.text ?? ''))
          if (this.has(s)) return true
        }
        return false
      }
      if (typeof r.say === 'string' && this.has(r.say)) return true
      if (typeof r.text === 'string' && !('part' in r || 'template' in r || 'sentences' in r || 'reply' in r) && this.has(r.text)) return true
      return false
    }
  }
}

function readJsonl(filePath) {
  const buf = readFileSync(filePath)
  const txt = filePath.endsWith('.gz') ? gunzipSync(buf).toString('utf8') : buf.toString('utf8')
  return txt.split('\n').filter(l => l.trim()).map(l => JSON.parse(l))
}

function writeJsonl(filePath, rows) {
  const txt = rows.map(r => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '')
  if (filePath.endsWith('.gz')) {
    writeFileSync(filePath, gzipSync(Buffer.from(txt, 'utf8'), {mtime: 0}))
  } else {
    writeFileSync(filePath, txt, 'utf8')
  }
}

function updateManifest(batchDir) {
  const mPath = join(batchDir, 'manifest.json')
  const prev = existsSync(mPath) ? JSON.parse(readFileSync(mPath, 'utf8')) : {}
  const files = {}
  const walk = dir => {
    for (const ent of readdirSync(dir).sort()) {
      const full = join(dir, ent)
      const st = statSync(full)
      if (st.isDirectory()) walk(full)
      else if (ent.endsWith('.jsonl') || ent.endsWith('.jsonl.gz')) {
        const rel = relative(batchDir, full).replace(/\\/g, '/')
        const buf = readFileSync(full)
        const rows = readJsonl(full).length
        files[rel] = {sha256: sha256Hex(buf), rows}
      }
    }
  }
  walk(batchDir)
  writeFileSync(mPath, JSON.stringify({...prev, files}, null, 1) + '\n')
  return files
}

// Deterministic hash-seeded integer helper (purely reproducible from row ID)
function hashInt(str, salt = 0) {
  const h = createHash('sha256').update(`${str}:${salt}`).digest()
  return h.readUInt32BE(0)
}

// Deterministic PRNG (Mulberry32) for candidate mixture shuffling
function makeRng(seedVal = 731) {
  let s = seedVal >>> 0
  return {
    next() {
      s = (s + 0x6D2B79F5) | 0
      let t = Math.imul(s ^ (s >>> 15), 1 | s)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    },
    shuffle(arr) {
      const out = [...arr]
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1))
        ;[out[i], out[j]] = [out[j], out[i]]
      }
      return out
    }
  }
}

// Load all real entity terms from SQLite knowledge shards + commonsense.json.gz
function loadCatalogTerms() {
  const kbCandidates = [
    join(ROOT, 'dist/build/knowledge'),
    resolve(ROOT, '../wireVM-webmeet/dist/build/knowledge'),
    resolve(ROOT, '../../wireVM-webmeet/dist/build/knowledge')
  ]
  const kbDir = kbCandidates.find(p => existsSync(join(p, 'catalog.json')))
  if (!kbDir) throw Error('Missing dist/build/knowledge/catalog.json')
  const catalog = JSON.parse(readFileSync(join(kbDir, 'catalog.json'), 'utf8'))
  const terms = new Set()
  const tmp = mkdtempSync(join(tmpdir(), 'wvm-scrub-kb-'))
  try {
    for (const shards of Object.values(catalog.domains)) {
      for (const sh of shards) {
        const dst = join(tmp, sh.file.replaceAll('/', '_').replace('.gz', ''))
        writeFileSync(dst, gunzipSync(readFileSync(join(kbDir, sh.file))))
        const db = new DatabaseSync(dst, {readOnly: true})
        const tbls = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name)
        for (const tbl of tbls) {
          const cols = db.prepare(`PRAGMA table_info(${tbl})`).all().map(c => c.name)
          for (const col of ['label', 'name', 'term', 'alias', 'key']) {
            if (cols.includes(col)) {
              for (const r of db.prepare(`SELECT ${col} AS v FROM ${tbl}`).all()) {
                if (r.v) terms.add(String(r.v).trim().toLowerCase())
              }
            }
          }
        }
        db.close()
      }
    }
  } finally {
    rmSync(tmp, {recursive: true, force: true})
  }
  return terms
}

// Build SHA-256 hash set of normalized holdout & eligible case texts (never storing or printing case strings)
function collectForbiddenHashes(holdoutPaths) {
  const hashes = new Set()
  const addStr = s => {
    const n = normText(s)
    if (n && (n.split(' ').length >= 2 || n.length >= 8)) {
      hashes.add(sha256Hex(Buffer.from(n, 'utf8')))
    }
  }
  const addRows = rows => {
    for (const r of rows) {
      if (!r || typeof r !== 'object') continue
      for (const k of ['text', 'say', 'input', 'prompt', 'message']) {
        if (typeof r[k] === 'string') addStr(r[k])
      }
      if (Array.isArray(r.turns)) {
        for (const t of r.turns) {
          if (typeof t === 'string') addStr(t)
          else if (t && typeof t.say === 'string') addStr(t.say)
          else if (t && typeof t.text === 'string') addStr(t.text)
        }
      }
    }
  }
  for (const hp of holdoutPaths) {
    if (existsSync(hp)) addRows(readJsonl(hp))
  }
  if (existsSync(CASES_DIR)) {
    const walk = dir => {
      const rel = relative(CASES_DIR, dir).replace(/\\/g, '/')
      if (rel === 'context/independent' || rel.startsWith('context/independent/')) return
      for (const ent of readdirSync(dir)) {
        if (ent === 'sol' || ent === 'opus') continue
        if (rel === 'context' && ent === 'independent') continue
        const full = join(dir, ent)
        const st = statSync(full)
        if (st.isDirectory()) walk(full)
        else if (ent.endsWith('.jsonl') || ent.endsWith('.jsonl.gz')) addRows(readJsonl(full))
      }
    }
    walk(CASES_DIR)
  }
  return {
    count: hashes.size,
    has(s) {
      const n = normText(s)
      if (!n || (n.split(' ').length < 2 && n.length < 8)) return false
      return hashes.has(sha256Hex(Buffer.from(n, 'utf8')))
    }
  }
}

// Runtime-aligned Review #9 fact hygiene helpers (mirroring models/textVSA/smalltalk.mjs:785–865)
const OCCUPATION_CUE_TOKENS = new Set(['work', 'works', 'working', 'worked', 'job', 'profession', 'occupation', 'career', 'employed', 'trade', 'living'])
const WORKPLACE_NOUNS = new Set(['bay', 'intake', 'library', 'hospital', 'office', 'shop', 'school', 'shift', 'department', 'ward', 'clinic', 'warehouse', 'hotel', 'bakery', 'cafe', 'garage', 'station', 'desk', 'counter', 'floor', 'campus', 'lab', 'studio', 'plant', 'mill', 'yard'])
const ORIGIN_ONLY_RE = /\b(born in|grew up in|originally from|hometown is|come from|came from|moved here from)\b/i
const CURRENT_RESIDENCE_RE = /\b(live|lives|living|moved to|based in|based out of|now in|stay in|reside|residing|current home)\b/i
const THIRD_PERSON_REL_RE = /\bmy (sister|brother|mother|mom|father|dad|wife|husband|partner|son|daughter|friend|boss|uncle|aunt|cousin|colleague|dog|cat)\b/i
const FIRST_PERSON_SELF_RE = /\b(i am|i'm|i’m|my name|i work|i live|my age|my hobby|my job|my own)\b/i
const DRAW_CMD_IN_Q_RE = /\b(add|rename|connect|draw|delete|remove|make|colour|color|move|link|put|create|place)\b.*\b(box|boxes|node|nodes|step|arrow|arrows|diagram|chart|board|canvas)\b/i

function lightStem(w) {
  const s = String(w ?? '').trim().toLowerCase()
  if (s.length > 4 && s.endsWith('ies')) return s.slice(0, -3) + 'y'
  if (s.length > 3 && s.endsWith('s') && !s.endsWith('ss')) return s.slice(0, -1)
  return s
}

function hasQuestionReading(sRead) {
  for (const rows of sRead) {
    if ((rows?.sourceOrder ?? []).some(p => p.ask || p.value === '?')) return true
    for (const c of (rows?.chunks ?? [])) {
      if (c.kind === 'verb' && c.form === 'interrogative') return true
    }
  }
  return false
}

function tokensMatchPhrase(stems, phrase) {
  const want = String(phrase ?? '').trim().toLowerCase().split(/[^a-z0-9']+/).filter(Boolean).map(lightStem)
  if (!want.length) return false
  for (let i = 0; i <= stems.length - want.length; i++) {
    let ok = true
    for (let j = 0; j < want.length; j++) {
      if (stems[i + j] !== want[j]) { ok = false; break }
    }
    if (ok) return true
  }
  return false
}

function isStatedInDeclarativeSentence(chunker, say, val) {
  const text = String(say ?? '').trim()
  if (!text.includes('?')) return true
  const reading = messageReading(text, chunker.read(text))
  const sents = sentenceReadings(reading)
  if (!sents.length) return false
  // Also reject turns where a sibling question sentence is a drawing command (drawn='changed' in live Chat -> allowFacts=false!)
  const rawSents = text.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean)
  if (rawSents.some(s => s.endsWith('?') && DRAW_CMD_IN_Q_RE.test(s))) return false
  for (const sRead of sents) {
    if (hasQuestionReading(sRead)) continue
    const stems = sRead.flatMap(rows => (rows?.sourceOrder ?? []).map(o => lightStem(o.value)))
    if (tokensMatchPhrase(stems, val)) return true
  }
  return false
}

function isOccupationInCs(cs, term) {
  const low = String(term ?? '').trim().toLowerCase()
  if (!low) return false
  const st = lightStem(low)
  const hasOcc = t => (cs?.bySubject?.get(t) ?? []).some(e => e.rel === 'is_a' && e.object === 'occupation' && e.polarity > 0)
  return hasOcc(low) || (st !== low && hasOcc(st))
}

function checkWorkDefect(chunker, cs, say, val) {
  const clean = String(val ?? '').trim()
  const lowVal = clean.toLowerCase()
  const parts = lowVal.split(/\s+/).filter(Boolean)
  if (!parts.length) return 'non_occupation_work'
  // 1. Explicit preposition/workplace/verb-phrase value (cannot be a noun occupation title even if "work" appears in sentence!)
  if (/^(in|at|on|for|from|near|with|into|around|under|over|managed|managing|run|running|ran|doing|shaping|teaching|explaining|helping|fixing)\b/i.test(clean)) {
    return 'non_occupation_work_workplace_or_phrase'
  }
  if (parts.some(w => WORKPLACE_NOUNS.has(w)) && !isOccupationInCs(cs, lowVal) && !isOccupationInCs(cs, parts.at(-1))) {
    return 'non_occupation_work_workplace_or_phrase'
  }
  // 2. Exact runtime isNonOccupationWorkValue(reading, val, cs) check from smalltalk.mjs:847
  const reading = messageReading(say, chunker.read(say))
  let hasCue = false
  for (const rows of reading) {
    for (const o of (rows?.sourceOrder ?? [])) {
      if (!o?.literal && OCCUPATION_CUE_TOKENS.has(String(o?.value ?? '').toLowerCase())) {
        hasCue = true
        break
      }
    }
    if (hasCue) break
  }
  if (!hasCue) {
    const targetLow = parts.join(' ')
    for (const rows of reading) {
      const order = rows?.sourceOrder ?? []
      for (const c of (rows?.chunks ?? [])) {
        if (c?.kind !== 'modifier') continue
        const txt = (c.parts ?? []).map(i => String(order[i]?.value ?? '').toLowerCase()).join(' ')
        if (txt === targetLow) return 'non_occupation_work_runtime_taxonomy'
      }
    }
    if (!isOccupationInCs(cs, targetLow) && !isOccupationInCs(cs, parts.at(-1))) {
      return 'non_occupation_work_runtime_taxonomy'
    }
  }
  return null
}

// Distractor pool for seeding 2–4 known visitor fields on single-known A_visitor_memory lookups
const DISTRACTOR_POOLS = {
  name: ['Nora', 'Tomas', 'Elena', 'Marco', 'Priya', 'Owen', 'Hana', 'Tariq', 'Freya', 'Bram', 'Klara', 'Nadia', 'Rami', 'Ines', 'Hugo', 'Mina', 'Tessa', 'Jonas'],
  age: ['22', '26', '29', '33', '37', '41', '45', '49', '54', '58', '63'],
  city: ['Lisbon', 'Prague', 'Vienna', 'Porto', 'Lyon', 'Munich', 'Oslo', 'Dublin', 'Helsinki', 'Ghent', 'Turin', 'Basel', 'Bern', 'Tallinn', 'Riga'],
  work: ['baker', 'carpenter', 'architect', 'teacher', 'nurse', 'pilot', 'dentist', 'librarian', 'chemist', 'gardener', 'chef', 'editor', 'tailor'],
  hobby: ['rowing', 'chess', 'pottery', 'cycling', 'sailing', 'knitting', 'baking', 'gardening', 'photography', 'woodworking', 'swimming'],
  likes: ['green tea', 'jazz', 'espresso', 'sourdough', 'cello music', 'mountain trails', 'history', 'cinema'],
  feeling: ['calm', 'cheerful', 'focused', 'curious', 'hopeful', 'relieved', 'grateful'],
  goal: ['learn Italian', 'run a marathon', 'build a shed', 'write a novel', 'restore a bicycle', 'plant an orchard']
}
const ALL_VISITOR_FIELDS = Object.keys(DISTRACTOR_POOLS)

function seedDeterministicDistractors(rowId, knownObj, excludeFields = []) {
  const out = {
    name: null, age: null, city: null, work: null, hobby: null, likes: null, feeling: null, goal: null,
    ...(knownObj ?? {})
  }
  const existingCount = ALL_VISITOR_FIELDS.filter(f => out[f] != null && String(out[f]).trim() !== '').length
  const wantExtra = 2 + (hashInt(rowId, 1) % 3) // 2..4 distractors
  const candidates = ALL_VISITOR_FIELDS.filter(f => !excludeFields.includes(f) && (out[f] == null || String(out[f]).trim() === ''))
  // Deterministic Fisher-Yates order from rowId
  const ordered = [...candidates].sort((a, b) => hashInt(rowId + ':' + a, 2) - hashInt(rowId + ':' + b, 2))
  const toAdd = Math.max(0, wantExtra - Math.max(0, existingCount - 1))
  for (let i = 0; i < Math.min(toAdd, ordered.length); i++) {
    const f = ordered[i]
    const pool = DISTRACTOR_POOLS[f]
    out[f] = pool[hashInt(rowId + ':val:' + f, 3 + i) % pool.length]
  }
  return out
}

// Strip spurious dialog-say labels from turns that emit reasoning/knowledge/frame tool calls
function stripSpuriousSayOnToolTurn(turn) {
  const reasonList = Array.isArray(turn.reason) ? turn.reason : []
  const callList = Array.isArray(turn.calls) ? turn.calls : []
  const hasTool = reasonList.length > 0 || callList.some(c =>
    c?.type?.startsWith('tool.reason-') ||
    c?.type?.startsWith('tool.knowledge-') ||
    c?.type === 'tool.frame-lookup' ||
    c?.type === 'tool.frame-confirm' ||
    c?.type === 'tool.frame-set'
  )
  if (!hasTool) return {turn, stripped: false}
  const hadSay = turn.act != null || turn.topic != null || turn.tone != null || turn.move != null
  if (!hadSay) return {turn, stripped: false}
  const next = {...turn}
  delete next.act
  delete next.topic
  delete next.tone
  delete next.move
  delete next.field
  delete next.kind
  delete next.about
  return {turn: next, stripped: true}
}

function fixVerdictRefs(turn) {
  const fixList = (list, kbPrefix = 0) => {
    let lastQ = null
    const out = []
    for (const c of list) {
      if (!c || typeof c !== 'object') continue
      const step = kbPrefix + out.length + 1
      if (c.type === 'tool.reason-query') {
        lastQ = step
        out.push(c)
      } else if (c.type === 'tool.reason-render') {
        if (lastQ == null) return null
        out.push({...c, args: {...(c.args ?? {}), verdict: `verdict.${lastQ}`}})
      } else {
        out.push(c)
      }
    }
    return out
  }
  if (Array.isArray(turn.reason) && turn.reason.length > 0) {
    const kbPref = (turn.calls ?? []).filter(c => c?.type === 'tool.knowledge-find' || c?.type === 'tool.knowledge-get').length
    const fixed = fixList(turn.reason, kbPref)
    if (!fixed) return null
    return {...turn, reason: fixed}
  }
  if (Array.isArray(turn.calls) && turn.calls.some(c => c?.type?.startsWith('tool.reason-'))) {
    const fixed = fixList(turn.calls, 0)
    if (!fixed) return null
    return {...turn, calls: fixed}
  }
  return turn
}

// Ledger tracking helper
class AuditLedger {
  constructor() {
    this.entries = new Map()
  }
  record(batch, file, defectClass, action, rowId, beforeRows = 0) {
    const key = `${batch}|${file}|${defectClass}`
    if (!this.entries.has(key)) {
      this.entries.set(key, {
        batch,
        file,
        defectClass,
        beforeRows,
        affectedBefore: 0,
        repaired: 0,
        removed: 0,
        afterRows: 0,
        sampleIds: []
      })
    }
    const e = this.entries.get(key)
    e.affectedBefore++
    if (action === 'repaired') e.repaired++
    if (action === 'removed') e.removed++
    if (rowId && e.sampleIds.length < 4 && !e.sampleIds.includes(rowId)) e.sampleIds.push(rowId)
  }
  finalizeFile(batch, file, beforeRows, afterRows) {
    for (const e of this.entries.values()) {
      if (e.batch === batch && e.file === file) {
        e.beforeRows = beforeRows
        e.afterRows = afterRows
      }
    }
  }
  toArray() {
    return [...this.entries.values()]
  }
}

async function main() {
  const chunker = await loadChunker(
    readFileSync(join(ROOT, 'models/textVSA/weights/chunker-i8.sc.gz')),
    {wasm: readFileSync(join(ROOT, 'models/common/assets/kernels.wasm'))}
  )
  const csRaw = readFileSync(join(ROOT, 'models/textVSA/weights/commonsense.json.gz'))
  const cs = await loadCommonsense(csRaw)
  const csJson = JSON.parse(gunzipSync(csRaw).toString('utf8'))
  const csTerms = new Set()
  for (const tri of (csJson.triples ?? [])) {
    if (typeof tri[0] === 'string') csTerms.add(tri[0].trim().toLowerCase())
    if (typeof tri[2] === 'string') csTerms.add(tri[2].trim().toLowerCase())
  }
  const sqliteTerms = loadCatalogTerms()
  const allCatalogTerms = new Set([...sqliteTerms, ...csTerms])
  const isInCatalog = q => {
    const low = String(q ?? '').trim().toLowerCase()
    if (!low) return false
    return allCatalogTerms.has(low) || allCatalogTerms.has(lightStem(low))
  }

  const ledger = new AuditLedger()
  const fileStats = {}
  const touchedBatches = new Set()
  const devCaseLeakHashes = collectCheckBatchDevHashes()

  // =========================================================================
  // 1. smalltalk-coherence186/authored/type-g-quantifier-contrast.jsonl
  // =========================================================================
  {
    const batch = 'smalltalk-coherence186'
    const relFile = 'authored/type-g-quantifier-contrast.jsonl'
    const full = join(BATCHES_DIR, batch, relFile)
    const rows = readJsonl(full)
    const out = []
    let changed = false

    for (const r of rows) {
      const t0 = {...r.turns[0]}
      let rList = [...(t0.reason ?? [])]
      const say = String(t0.say ?? '')

      // 1a. Repair sc186-g-exy-* missing mod.neg exception assertion!
      if ((r.sub === 'except_yes' || String(r.id).startsWith('sc186-g-exy-')) &&
          !rList.some(c => c.type === 'tool.reason-assert' && c.args?.polarity === 'mod.neg')) {
        const m = say.match(/,\s*except the ([a-z][a-z0-9 -]*)\./i)
        const ruleAssert = rList.find(c => c.type === 'tool.reason-assert' && c.args?.polarity === 'mod.pos')
        if (!m || !ruleAssert) throw Error(`Cannot parse exception entity in ${r.id}: ${say}`)
        const exc = m[1].trim()
        const prop = ruleAssert.args.object
        rList = [
          rList[0],
          {type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.neg', weight: 'wt.all', subject: exc, object: prop}},
          ...rList.slice(1)
        ]
        t0.reason = rList
        const fixedT0 = fixVerdictRefs(t0)
        // Oracle-verify repaired row!
        let rs = emptyReasonState(), qr = null
        for (const c of fixedT0.reason) {
          if (c.type === 'tool.reason-assert') rs = applyReasonAssert(rs, c.args, {cs}).reason
          if (c.type === 'tool.reason-query') qr = solveReasonQuery(rs, c.args, {cs})
        }
        if (qr?.verdict !== 'yes') throw Error(`Oracle check failed on repaired ${r.id}: got ${qr?.verdict}`)
        Object.assign(t0, fixedT0)
        ledger.record(batch, relFile, 'G_except_yes_missing_mod_neg', 'repaired', r.id, rows.length)
        changed = true
      }

      // 1b. Upgrade v6 either_or (missing rel.either_or assert) and "Some..." wt.likely -> wt.some
      if ((r.sub === 'either_elim_yes' || r.sub === 'either_open_unk') &&
          !rList.some(c => c.type === 'tool.reason-assert' && c.args?.rel === 'rel.either_or')) {
        const m = say.match(/^([A-Z][a-z]+)\s+(?:traveled|went|visited)\s+(?:to\s+)?either\s+([A-Z][a-z]+)\s+or\s+([A-Z][a-z]+)/)
        if (m) {
          const [, person, c1, c2] = m
          rList = [
            {type: 'tool.reason-assert', args: {rel: 'rel.either_or', polarity: 'mod.pos', weight: 'wt.all', subject: c1, object: c2, prop: person}},
            ...rList
          ]
          t0.reason = rList
          Object.assign(t0, fixVerdictRefs(t0))
          let rs = emptyReasonState(), qr = null
          for (const c of t0.reason) {
            if (c.type === 'tool.reason-assert') rs = applyReasonAssert(rs, c.args, {cs}).reason
            if (c.type === 'tool.reason-query') qr = solveReasonQuery(rs, c.args, {cs})
          }
          const wantV = r.sub === 'either_elim_yes' ? 'yes' : 'unknown'
          if (qr?.verdict !== wantV) throw Error(`Oracle check failed on upgraded ${r.id}: got ${qr?.verdict} want ${wantV}`)
          ledger.record(batch, relFile, 'G_either_or_missing_disjunction_assert', 'repaired', r.id, rows.length)
          changed = true
        }
      } else if (r.sub === 'some_most_unk' && /^Some\b/.test(say) && rList[0]?.args?.weight === 'wt.likely') {
        rList[0] = {...rList[0], args: {...rList[0].args, weight: 'wt.some'}}
        t0.reason = rList
        ledger.record(batch, relFile, 'G_some_weight_wt_some_upgrade', 'repaired', r.id, rows.length)
        changed = true
      }

      const stripped = stripSpuriousSayOnToolTurn(t0)
      if (stripped.stripped) {
        ledger.record(batch, relFile, 'spurious_dialog_say_on_tool_turn', 'repaired', r.id, rows.length)
        changed = true
      }
      out.push({...r, turns: [stripped.turn]})
    }

    ledger.finalizeFile(batch, relFile, rows.length, out.length)
    fileStats[`${batch}/${relFile}`] = {before: rows.length, after: out.length}
    if (changed && !AUDIT_ONLY) {
      writeJsonl(full, out)
      touchedBatches.add(batch)
    }
  }

  // =========================================================================
  // 2. smalltalk-coherence186/authored/type-c-unanswerable.jsonl
  // =========================================================================
  {
    const batch = 'smalltalk-coherence186'
    const relFile = 'authored/type-c-unanswerable.jsonl'
    const full = join(BATCHES_DIR, batch, relFile)
    const rows = readJsonl(full)
    const out = []
    let changed = false

    for (const r of rows) {
      const t0 = r.turns[0]
      const say = String(t0?.say ?? '')
      if (r.sub === 'kb_empty') {
        const kf = (t0.calls ?? []).find(c => c.type === 'tool.knowledge-find')
        const q = kf?.args?.query ?? ''
        // Check if query itself is a real catalog/commonsense term OR if prompt embeds a real catalog city/entity
        // inside a situational count/location question ("How many <X> trees stand near <City> right now?", "secret <X> vault inside <City>?")
        const capTokens = [...say.matchAll(/\b([A-Z][a-z]{2,})\b/g)].map(m => m[1]).filter((_, idx) => idx > 0)
        const mentionsCatalogPlace = capTokens.some(tok => isInCatalog(tok))
        if (isInCatalog(q) || mentionsCatalogPlace) {
          ledger.record(batch, relFile, 'C_unanswerable_in_catalog_kb_find', 'removed', r.id, rows.length)
          changed = true
          continue
        }
      }
      const stripped = stripSpuriousSayOnToolTurn(t0)
      if (stripped.stripped) {
        ledger.record(batch, relFile, 'spurious_dialog_say_on_tool_turn', 'repaired', r.id, rows.length)
        changed = true
      }
      out.push({...r, turns: [stripped.turn]})
    }

    ledger.finalizeFile(batch, relFile, rows.length, out.length)
    fileStats[`${batch}/${relFile}`] = {before: rows.length, after: out.length}
    if (changed && !AUDIT_ONLY) {
      writeJsonl(full, out)
      touchedBatches.add(batch)
    }
  }

  // =========================================================================
  // 3. smalltalk-coherence186/authored/coherence-s8-supplements.jsonl
  //    & type-{a,b,d,e,f}-*.jsonl
  // =========================================================================
  {
    const batch = 'smalltalk-coherence186'
    const s8Rel = 'authored/coherence-s8-supplements.jsonl'
    const s8Full = join(BATCHES_DIR, batch, s8Rel)
    const s8Rows = readJsonl(s8Full)
    const s8Out = []
    let s8Changed = false

    for (const r of s8Rows) {
      let rowChanged = false
      const newTurns = r.turns.map((origT, ti) => {
        let t = {...origT}
        // 3a. Fix multi-knowledge-get (2–3 gets) on single-turn about_place / about_animal questions -> 1 canonical get!
        const calls = Array.isArray(t.calls) ? t.calls : []
        const gets = calls.filter(c => c.type === 'tool.knowledge-get')
        if (gets.length >= 2) {
          const finds = calls.filter(c => c.type === 'tool.knowledge-find')
          const chosenGet = gets.find(g => g.args?.field === 'kb.capital') ??
            gets.find(g => g.args?.field === 'kb.country') ??
            gets.find(g => g.args?.field === 'kb.habitat') ??
            gets[0]
          t = {...t, calls: [...finds, chosenGet]}
          ledger.record(batch, s8Rel, 'E_multi_knowledge_get_single_turn', 'repaired', r.id, s8Rows.length)
          rowChanged = true
        }
        // 3b. Seed 2–4 distractor known fields on single-known-field A_visitor_memory frame-lookup rows!
        if (ti === 0 && r.family === 'A_visitor_memory') {
          const lk = (t.calls ?? []).find(c => c.type === 'tool.frame-lookup' && c.args?.subject === 'party.user')
          if (lk && t.known && typeof t.known === 'object') {
            const knownNonNull = ALL_VISITOR_FIELDS.filter(f => t.known[f] != null && String(t.known[f]).trim() !== '')
            const askedFld = String(lk.args.field ?? '').replace(/^field\./, '')
            if (knownNonNull.length <= 1) {
              t = {...t, known: seedDeterministicDistractors(r.id, t.known, [askedFld])}
              ledger.record(batch, s8Rel, 'A_visitor_memory_single_known_shortcut', 'repaired', r.id, s8Rows.length)
              rowChanged = true
            }
          }
        }
        const stripped = stripSpuriousSayOnToolTurn(t)
        if (stripped.stripped) {
          ledger.record(batch, s8Rel, 'spurious_dialog_say_on_tool_turn', 'repaired', r.id, s8Rows.length)
          rowChanged = true
          return stripped.turn
        }
        return t
      })
      if (rowChanged) s8Changed = true
      s8Out.push({...r, turns: newTurns})
    }
    ledger.finalizeFile(batch, s8Rel, s8Rows.length, s8Out.length)
    fileStats[`${batch}/${s8Rel}`] = {before: s8Rows.length, after: s8Out.length}
    if (s8Changed && !AUDIT_ONLY) {
      writeJsonl(s8Full, s8Out)
      touchedBatches.add(batch)
    }

    // Also seed distractors on single-known-field lookups in type-a-visitor-memory.jsonl & strip spurious tool say across type-{a,b,d,e,f}
    for (const fn of [
      'type-a-visitor-memory.jsonl',
      'type-b-followon-register.jsonl',
      'type-d-deductive-chains.jsonl',
      'type-e-property-contrast.jsonl',
      'type-f-calc-time-compare.jsonl'
    ]) {
      const relFile = `authored/${fn}`
      const full = join(BATCHES_DIR, batch, relFile)
      const rows = readJsonl(full)
      let fileChanged = false
      const out = rows.map(r => {
        let turns = r.turns.map(t => ({...t}))
        if (fn === 'type-a-visitor-memory.jsonl') {
          // Check if conversation only sets/seeds 1 user field before looking up that exact user field
          const setFields = new Set()
          for (const f of ALL_VISITOR_FIELDS) {
            if (turns[0]?.known?.[f] != null && String(turns[0].known[f]).trim() !== '') setFields.add(f)
          }
          for (const t of turns) {
            for (const pair of (t.facts ?? [])) {
              const fld = Array.isArray(pair) ? pair[0] : pair?.field
              if (fld) setFields.add(fld)
            }
            for (const c of (t.calls ?? [])) {
              if (c.type === 'tool.frame-set' && c.args?.subject === 'party.user' && !c.args?.role) {
                setFields.add(String(c.args.field ?? '').replace(/^field\./, ''))
              }
            }
          }
          const lkCalls = turns.flatMap(t => (t.calls ?? []).filter(c => c.type === 'tool.frame-lookup' && c.args?.subject === 'party.user' && !c.args?.role))
          if (lkCalls.length > 0 && setFields.size <= 1) {
            const askedFlds = lkCalls.map(c => String(c.args.field ?? '').replace(/^field\./, ''))
            turns[0] = {...turns[0], known: seedDeterministicDistractors(r.id, turns[0].known, [...askedFlds, ...setFields])}
            ledger.record(batch, relFile, 'A_visitor_memory_single_known_shortcut', 'repaired', r.id, rows.length)
            fileChanged = true
          }
        }
        // Astra #10 §2: Upgrade bare Turn-0 knowledge-find on sc186-b-its-* follow-on rows to canonical find+get
        if (fn === 'type-b-followon-register.jsonl' && turns.length >= 2) {
          const t0Calls = Array.isArray(turns[0]?.calls) ? turns[0].calls : []
          if (t0Calls.length === 1 && t0Calls[0]?.type === 'tool.knowledge-find') {
            const src = t0Calls[0].args?.source
            const t1Get = (turns[1]?.calls ?? []).find(c => c.type === 'tool.knowledge-get')
            const getArgs = src === 'knowledge.general'
              ? {batch: 'batch.1', field: 'kb.habitat', direction: 'direction.value'}
              : (t1Get?.args?.field === 'kb.country'
                ? {batch: 'batch.1', field: 'kb.country', direction: 'direction.out'}
                : {batch: 'batch.1', field: 'kb.capital', direction: 'direction.out'})
            turns[0] = {
              ...turns[0],
              calls: [
                {type: 'tool.knowledge-find', args: {query: t0Calls[0].args.query, source: src}},
                {type: 'tool.knowledge-get', args: getArgs}
              ]
            }
            ledger.record(batch, relFile, 'turn0_kb_anaphora_missing_get', 'repaired', r.id, rows.length)
            fileChanged = true
          }
        }
        turns = turns.map(t => {
          const st = stripSpuriousSayOnToolTurn(t)
          if (st.stripped) {
            ledger.record(batch, relFile, 'spurious_dialog_say_on_tool_turn', 'repaired', r.id, rows.length)
            fileChanged = true
          }
          return st.turn
        })
        return {...r, turns}
      })
      ledger.finalizeFile(batch, relFile, rows.length, out.length)
      fileStats[`${batch}/${relFile}`] = {before: rows.length, after: out.length}
      if (fileChanged && !AUDIT_ONLY) {
        writeJsonl(full, out)
        touchedBatches.add(batch)
      }
    }
  }

  // =========================================================================
  // 4. reasoning185/authored/*.jsonl (single-get on v42-knowledge + multi-known lookup + strip spurious tool say + dev leak scrub)
  // =========================================================================
  {
    const batch = 'reasoning185'
    for (const fn of [
      'v42-knowledge.jsonl',
      'syllogism-deductive.jsonl',
      'cold-knowledge.jsonl',
      'identity-and-anaphora.jsonl',
      'dialogue-board-safety.jsonl',
      'slice2-solver-skills.jsonl'
    ]) {
      const relFile = `authored/${fn}`
      const full = join(BATCHES_DIR, batch, relFile)
      if (!existsSync(full)) continue
      const rows = readJsonl(full)
      let fileChanged = false
      const out = []
      for (const r of rows) {
        if (devCaseLeakHashes.rowLeaks(r)) {
          ledger.record(batch, relFile, 'eval_exact_leak', 'removed', r.id, rows.length)
          fileChanged = true
          continue
        }
        const turns = (r.turns ?? []).map((origT, ti) => {
          let t = {...origT}
          const calls = Array.isArray(t.calls) ? t.calls : []
          const gets = calls.filter(c => c.type === 'tool.knowledge-get')
          if (gets.length >= 2) {
            const finds = calls.filter(c => c.type === 'tool.knowledge-find')
            const chosenGet = gets.find(g => g.args?.field === 'kb.capital') ??
              gets.find(g => g.args?.field === 'kb.country') ??
              gets.find(g => g.args?.field === 'kb.habitat') ??
              gets[0]
            t = {...t, calls: [...finds, {...chosenGet, args: {...chosenGet.args, batch: 'batch.1'}}]}
            ledger.record(batch, relFile, 'E_multi_knowledge_get_single_turn', 'repaired', r.id, rows.length)
            fileChanged = true
          } else if (gets.length === 1 && gets[0].args?.batch === 'batch.t1') {
            t = {
              ...t,
              calls: calls.map(c => c.type === 'tool.knowledge-get' && c.args?.batch === 'batch.t1'
                ? {...c, args: {...c.args, batch: 'batch.1'}}
                : c)
            }
            ledger.record(batch, relFile, 'canonicalize_kb_batch_handle', 'repaired', r.id, rows.length)
            fileChanged = true
          }
          // Astra #10 §2: Canonicalize reasoning185 Turn-0 call plans that collide with v9 / coherence186
          if (fn === 'cold-knowledge.jsonl') {
            const rArr = Array.isArray(t.reason) ? t.reason : null
            const cArr = Array.isArray(t.calls) ? t.calls : null
            if (rArr?.some(c => c.type === 'tool.reason-kb' && c.args?.domain === 'kbdom.general')) {
              t = {
                ...t,
                reason: rArr.map(c => c.type === 'tool.reason-kb' && c.args?.domain === 'kbdom.general'
                  ? {...c, args: {...c.args, domain: 'kbdom.taxonomy'}}
                  : c)
              }
              ledger.record(batch, relFile, 'canonicalize_cold_kbdom_taxonomy', 'repaired', r.id, rows.length)
              fileChanged = true
            } else if (cArr?.some(c => c.type === 'tool.reason-kb' && c.args?.domain === 'kbdom.general')) {
              t = {
                ...t,
                calls: cArr.map(c => c.type === 'tool.reason-kb' && c.args?.domain === 'kbdom.general'
                  ? {...c, args: {...c.args, domain: 'kbdom.taxonomy'}}
                  : c)
              }
              ledger.record(batch, relFile, 'canonicalize_cold_kbdom_taxonomy', 'repaired', r.id, rows.length)
              fileChanged = true
            }
          }
          if (fn === 'identity-and-anaphora.jsonl' && ti === 0 && String(r.id ?? '').startsWith('s2-id-kb_place-')) {
            const rkb = [...(t.calls ?? []), ...(t.reason ?? [])].find(c => c.type === 'tool.reason-kb' && c.args?.domain === 'kbdom.places')
            if (rkb?.args?.subject) {
              const place = rkb.args.subject
              const nextT = {...t}
              delete nextT.reason
              nextT.calls = [
                {type: 'tool.knowledge-find', args: {query: place, source: 'knowledge.places'}},
                {type: 'tool.knowledge-get', args: {batch: 'batch.1', field: 'kb.country', direction: 'direction.out'}}
              ]
              t = nextT
              ledger.record(batch, relFile, 'canonicalize_kb_place_to_knowledge_find_get', 'repaired', r.id, rows.length)
              fileChanged = true
            }
          }
          if (fn === 'identity-and-anaphora.jsonl' && ti === 0) {
            const lk = calls.find(c => c.type === 'tool.frame-lookup' && c.args?.subject === 'party.user' && !c.args?.role)
            if (lk && t.known && typeof t.known === 'object') {
              const knownNonNull = ALL_VISITOR_FIELDS.filter(f => t.known[f] != null && String(t.known[f]).trim() !== '')
              const askedFld = String(lk.args.field ?? '').replace(/^field\./, '')
              if (knownNonNull.length <= 1) {
                t = {...t, known: seedDeterministicDistractors(r.id, t.known, [askedFld])}
                ledger.record(batch, relFile, 'A_visitor_memory_single_known_shortcut', 'repaired', r.id, rows.length)
                fileChanged = true
              }
            }
          }
          const st = stripSpuriousSayOnToolTurn(t)
          if (st.stripped) {
            ledger.record(batch, relFile, 'spurious_dialog_say_on_tool_turn', 'repaired', r.id, rows.length)
            fileChanged = true
          }
          return st.turn
        })
        out.push({...r, turns})
      }
      ledger.finalizeFile(batch, relFile, rows.length, out.length)
      fileStats[`${batch}/${relFile}`] = {before: rows.length, after: out.length}
      if (fileChanged && !AUDIT_ONLY) {
        writeJsonl(full, out)
        touchedBatches.add(batch)
      }
    }
  }

  // =========================================================================
  // 5. smalltalk-plausible187/authored/visitor-facts.jsonl ("My hometown is..." -> city)
  // =========================================================================
  {
    const batch = 'smalltalk-plausible187'
    const relFile = 'authored/visitor-facts.jsonl'
    const full = join(BATCHES_DIR, batch, relFile)
    const rows = readJsonl(full)
    let fileChanged = false
    const out = rows.map(r => {
      const turns = r.turns.map(origT => {
        const say = String(origT.say ?? '').trim()
        if (!Array.isArray(origT.calls) || !origT.calls.length) return origT
        const filteredCalls = origT.calls.filter(c => {
          if (c?.type !== 'tool.frame-set') return true
          const fld = String(c.args?.field ?? '').replace(/^field\./, '')
          const val = String(c.args?.value ?? '').trim()
          const subj = c.args?.subject ?? 'party.user'
          const role = c.args?.role
          if (fld === 'city' && subj === 'party.user' && !role && ORIGIN_ONLY_RE.test(say) && !CURRENT_RESIDENCE_RE.test(say)) {
            ledger.record(batch, relFile, 'origin_hometown_writes_city', 'repaired', r.id, rows.length)
            fileChanged = true
            return false
          }
          if (fld === 'age' && !/^\d{1,3}$/.test(val)) {
            ledger.record(batch, relFile, 'non_numeric_age', 'repaired', r.id, rows.length)
            fileChanged = true
            return false
          }
          if (!isStatedInDeclarativeSentence(chunker, say, val)) {
            ledger.record(batch, relFile, 'question_writes_fact', 'repaired', r.id, rows.length)
            fileChanged = true
            return false
          }
          return true
        })
        return filteredCalls.length === origT.calls.length ? origT : {...origT, calls: filteredCalls}
      })
      return {...r, turns}
    })
    ledger.finalizeFile(batch, relFile, rows.length, out.length)
    fileStats[`${batch}/${relFile}`] = {before: rows.length, after: out.length}
    if (fileChanged && !AUDIT_ONLY) {
      writeJsonl(full, out)
      touchedBatches.add(batch)
    }
  }

  // =========================================================================
  // 6. smalltalk181/{fit/train.jsonl.gz, authored/conversations.jsonl, authored/lines.jsonl.gz}
  //    (STRICTLY leaving fit/holdout.jsonl.gz untouched!)
  // =========================================================================
  {
    const batch = 'smalltalk181'
    const inspectFact = (relFile, totalRows, rowId, say, fld, val, role = null, subj = 'party.user') => {
      const valS = String(val ?? '').trim()
      if (fld === 'age' && !/^\d{1,3}$/.test(valS)) {
        ledger.record(batch, relFile, 'non_numeric_age', 'repaired', rowId, totalRows)
        return false
      }
      if (!isStatedInDeclarativeSentence(chunker, say, valS)) {
        ledger.record(batch, relFile, 'question_writes_fact', 'repaired', rowId, totalRows)
        return false
      }
      if (!role && subj === 'party.user' && THIRD_PERSON_REL_RE.test(say) && !FIRST_PERSON_SELF_RE.test(say)) {
        ledger.record(batch, relFile, 'unroled_third_person_user_fact', 'repaired', rowId, totalRows)
        return false
      }
      if (fld === 'city' && !role && subj === 'party.user' && ORIGIN_ONLY_RE.test(say) && !CURRENT_RESIDENCE_RE.test(say)) {
        ledger.record(batch, relFile, 'origin_hometown_writes_city', 'repaired', rowId, totalRows)
        return false
      }
      if (fld === 'work' && !role && subj === 'party.user') {
        const wDef = checkWorkDefect(chunker, cs, say, valS)
        if (wDef) {
          ledger.record(batch, relFile, wDef, 'repaired', rowId, totalRows)
          return false
        }
      }
      return true
    }

    // 6a. fit/train.jsonl.gz (turn.facts array of [field, value]) & authored/balanced-r2.jsonl
    {
      const relFile = 'fit/train.jsonl.gz'
      const full = join(BATCHES_DIR, batch, relFile)
      const rows = readJsonl(full)
      let fileChanged = false
      const out = []
      for (const r of rows) {
        if (devCaseLeakHashes.rowLeaks(r)) {
          ledger.record(batch, relFile, 'eval_exact_leak', 'removed', r.id, rows.length)
          fileChanged = true
          continue
        }
        const droppedByField = new Map()
        const turns = (r.turns ?? []).map(origT => {
          let t = {...origT}
          // Scrub downstream known propagation for facts scrubbed on earlier turns of this conversation
          if (droppedByField.size > 0 && t.known && typeof t.known === 'object') {
            let kChanged = false
            const nextK = {...t.known}
            for (const [df, dv] of droppedByField.entries()) {
              if (nextK[df] === dv) {
                nextK[df] = null
                kChanged = true
              }
            }
            if (kChanged) t = {...t, known: nextK}
          }
          if (Array.isArray(t.facts) && t.facts.length > 0) {
            const say = String(t.say ?? '').trim()
            const keptFacts = t.facts.filter(pair => {
              const [fld, val, role] = Array.isArray(pair) ? pair : [pair?.field, pair?.value, pair?.role]
              const ok = inspectFact(relFile, rows.length, r.id, say, fld, val, role, 'party.user')
              if (!ok) {
                droppedByField.set(fld, val)
                fileChanged = true
              }
              return ok
            })
            if (keptFacts.length !== t.facts.length) t = {...t, facts: keptFacts}
          }
          return t
        })
        out.push({...r, turns})
      }
      ledger.finalizeFile(batch, relFile, rows.length, out.length)
      fileStats[`${batch}/${relFile}`] = {before: rows.length, after: out.length}
      if (fileChanged && !AUDIT_ONLY) {
        writeJsonl(full, out)
        touchedBatches.add(batch)
      }

      const b2Rel = 'authored/balanced-r2.jsonl'
      const b2Full = join(BATCHES_DIR, batch, b2Rel)
      if (existsSync(b2Full)) {
        const b2Rows = readJsonl(b2Full)
        const b2Out = []
        let b2Changed = false
        for (const r of b2Rows) {
          if (devCaseLeakHashes.rowLeaks(r)) {
            ledger.record(batch, b2Rel, 'eval_exact_leak', 'removed', r.id, b2Rows.length)
            b2Changed = true
            continue
          }
          b2Out.push(r)
        }
        ledger.finalizeFile(batch, b2Rel, b2Rows.length, b2Out.length)
        fileStats[`${batch}/${b2Rel}`] = {before: b2Rows.length, after: b2Out.length}
        if (b2Changed && !AUDIT_ONLY) {
          writeJsonl(b2Full, b2Out)
          touchedBatches.add(batch)
        }
      }
    }

    // 6b. authored/conversations.jsonl (r.turns = array of segment arrays) & authored/lines.jsonl.gz (r.label.segments)
    for (const relFile of ['authored/conversations.jsonl', 'authored/lines.jsonl.gz']) {
      const full = join(BATCHES_DIR, batch, relFile)
      if (!existsSync(full)) continue
      const rows = readJsonl(full)
      let fileChanged = false
      const scrubSegArray = (rowId, segs, fullSay) => {
        let segChanged = false
        const newSegs = segs.map(seg => {
          if (!Array.isArray(seg?.facts) || !seg.facts.length) return seg
          const segSay = String(seg.text ?? fullSay ?? '').trim()
          const keptF = seg.facts.filter(f => {
            const ok = inspectFact(relFile, rows.length, rowId, segSay || fullSay, f?.field, f?.value, f?.role, 'party.user')
            if (!ok) {
              segChanged = true
              fileChanged = true
            }
            return ok
          })
          return keptF.length === seg.facts.length ? seg : {...seg, facts: keptF}
        })
        return {segs: newSegs, segChanged}
      }
      const out = []
      for (const r of rows) {
        const rowId = String(r.id ?? r.card ?? '')
        if (devCaseLeakHashes.rowLeaks(r)) {
          ledger.record(batch, relFile, 'eval_exact_leak', 'removed', rowId, rows.length)
          fileChanged = true
          continue
        }
        if (Array.isArray(r.turns) && Array.isArray(r.turns[0])) {
          let rowChg = false
          const newTurns = r.turns.map(turnSegs => {
            const fullSay = turnSegs.map(s => s?.text ?? '').join('').trim()
            const {segs, segChanged} = scrubSegArray(rowId, turnSegs, fullSay)
            if (segChanged) rowChg = true
            return segChanged ? segs : turnSegs
          })
          out.push(rowChg ? {...r, turns: newTurns} : r)
          continue
        }
        if (Array.isArray(r.label?.segments)) {
          const fullSay = String(r.text ?? r.label.segments.map(s => s?.text ?? '').join('')).trim()
          const {segs, segChanged} = scrubSegArray(rowId, r.label.segments, fullSay)
          out.push(segChanged ? {...r, label: {...r.label, segments: segs}} : r)
          continue
        }
        out.push(r)
      }
      ledger.finalizeFile(batch, relFile, rows.length, out.length)
      fileStats[`${batch}/${relFile}`] = {before: rows.length, after: out.length}
      if (fileChanged && !AUDIT_ONLY) {
        writeJsonl(full, out)
        touchedBatches.add(batch)
      }
    }
  }

  // Update manifest.json on every touched batch (+ reasoning-v9-188 & smalltalk-v9-188 if present)
  if (!AUDIT_ONLY) {
    for (const b of [...touchedBatches, 'reasoning-v9-188', 'smalltalk-v9-188']) {
      const bDir = join(BATCHES_DIR, b)
      if (existsSync(join(bDir, 'manifest.json'))) updateManifest(bDir)
    }
  }

  // =========================================================================
  // 7. Reproducible Assembly of Clean Candidate runs/v54/reason-s16-train.jsonl
  // =========================================================================
  mkdirSync(OUT_DIR, {recursive: true})
  const holdoutPaths = [
    join(BATCHES_DIR, 'smalltalk181/fit/holdout.jsonl.gz'),
    join(BATCHES_DIR, 'reasoning185/fit/holdout-r185.jsonl')
  ]
  const forbidden = collectForbiddenHashes(holdoutPaths)
  const rng = makeRng(731)
  const pool = []

  // 7a. reasoning-v9-188 (all clean v9 rows — priority 0)
  const rv9 = readJsonl(join(BATCHES_DIR, 'reasoning-v9-188/authored/train.jsonl'))
  for (const r of rv9) pool.push({...r, _srcPriority: 0})

  // 7b. smalltalk-coherence186: coherence-s8-supplements + cleaned types A-G (priority 1)
  const cohDir = join(BATCHES_DIR, 'smalltalk-coherence186/authored')
  for (const r of readJsonl(join(cohDir, 'coherence-s8-supplements.jsonl'))) pool.push({...r, _srcPriority: 1})
  for (const fn of readdirSync(cohDir).sort()) {
    if (!fn.startsWith('type-') || !fn.endsWith('.jsonl')) continue
    let rows = readJsonl(join(cohDir, fn))
    if (fn.startsWith('type-e-')) {
      rows = rng.shuffle(rows).slice(0, 2500)
    } else if (fn.startsWith('type-f-')) {
      rows = rows.filter(r => !(r.turns ?? []).some(t =>
        (t.calls ?? []).some(c => c.type === 'tool.reason-calc' && (String(c.args?.op ?? '').endsWith('time_add')))
      ))
      rows = rng.shuffle(rows).slice(0, 2500)
    }
    for (const r of rows) pool.push({...r, _srcPriority: 1})
  }

  // 7c. reasoning185/authored (single-get v42-knowledge + core Slice 1 & 2 skills; priority 2)
  const r185Dir = join(BATCHES_DIR, 'reasoning185/authored')
  for (const fn of readdirSync(r185Dir).sort()) {
    if (!fn.endsWith('.jsonl')) continue
    const rows = readJsonl(join(r185Dir, fn))
    const mult = (fn === 'identity-and-anaphora.jsonl' || fn === 'dialogue-board-safety.jsonl') ? 2 : 1
    for (let k = 0; k < mult; k++) {
      for (const r of rows) pool.push({...r, id: `${r.id ?? fn}-m${k}`, _srcPriority: 2})
    }
  }

  // 7d. Pure social pass-through negatives from smalltalk181/fit/train.jsonl.gz + balanced-r2 greetings/courtesies (priority 3)
  const social = []
  for (const r of readJsonl(join(BATCHES_DIR, 'smalltalk181/fit/train.jsonl.gz'))) {
    const turns = r.turns ?? []
    if (turns.length && !turns.some(t => (t.facts?.length) || (t.calls?.length) || (t.reason?.length) || t.sketch)) {
      social.push({...r, _srcPriority: 3})
    }
  }
  const b2Social = []
  const b2Path = join(BATCHES_DIR, 'smalltalk181/authored/balanced-r2.jsonl')
  if (existsSync(b2Path)) {
    for (const r of readJsonl(b2Path)) {
      const turns = r.turns ?? []
      if (turns.length && !turns.some(t => (t.facts?.length) || (t.calls?.length) || (t.reason?.length) || t.sketch)) {
        b2Social.push({...r, _srcPriority: 3})
      }
    }
  }
  pool.push(...b2Social, ...rng.shuffle(social).slice(0, 5000))

  // Final pass over candidate pool: enforce zero leaks, align verdict pointers, and guarantee 0 spurious dialog-say on tool turns!
  const s16PreCanon = []
  let s16LeaksDropped = 0
  let s16BadVerdictDropped = 0
  let s16ToolSayStripped = 0
  for (const r of pool) {
    const turns = r.turns ?? []
    if (!turns.length) continue
    if (turns.some(t => forbidden.has(t.say))) {
      s16LeaksDropped++
      continue
    }
    let badV = false
    const cleanTurns = turns.map(origT => {
      const fv = fixVerdictRefs(origT)
      if (!fv) { badV = true; return origT }
      const st = stripSpuriousSayOnToolTurn(fv)
      if (st.stripped) s16ToolSayStripped++
      // Verify calc rows on the fly
      for (const c of (st.turn.calls ?? [])) {
        if (c.type === 'tool.reason-calc') {
          const op = String(c.args?.op ?? '').replace(/^calcop\./, '')
          const orc = computeReasonCalc(op, c.args?.a, c.args?.b)
          if (!orc.ok) badV = true
        }
      }
      return st.turn
    })
    if (badV) {
      s16BadVerdictDropped++
      continue
    }
    s16PreCanon.push({...r, turns: cleanTurns})
  }

  // Astra #10 §2: Global (say, known, drawn) Turn-0 call-sequence collision detector & canonicalizer!
  const canonKnownObj = k => {
    const base = {name: null, age: null, city: null, work: null, hobby: null, likes: null, feeling: null, goal: null}
    const merged = {...base, ...(k ?? {})}
    return Object.fromEntries(ALL_VISITOR_FIELDS.slice().sort().map(f => [f, merged[f] ?? null]))
  }
  const canonSingleCall = c => {
    const a = {...(c?.args ?? {})}
    if (c?.type === 'tool.knowledge-get' && (!a.batch || a.batch === 'batch.t1')) a.batch = 'batch.1'
    return {
      type: c?.type ?? '',
      args: Object.fromEntries(Object.keys(a).sort().map(k => [k, a[k]]))
    }
  }
  const canonToolPlan = t => {
    const list = [...(t.calls ?? []), ...(t.reason ?? [])].map(canonSingleCall)
    const seenFs = new Set(
      list
        .filter(c => c.type === 'tool.frame-set')
        .map(c => `${c.args.subject ?? 'party.user'}|${String(c.args.role ?? '').toLowerCase()}|${String(c.args.field ?? '').replace(/^field\./, '')}|${String(c.args.value ?? '').trim().toLowerCase()}`)
    )
    for (const pair of (t.facts ?? [])) {
      const [fld, val, role] = Array.isArray(pair) ? pair : [pair?.field, pair?.value, pair?.role]
      if (!fld || val == null) continue
      const fk = `party.user|${String(role ?? '').toLowerCase()}|${fld}|${String(val).trim().toLowerCase()}`
      if (seenFs.has(fk)) continue
      seenFs.add(fk)
      const a = {field: 'field.' + fld, subject: 'party.user', value: String(val)}
      if (role) a.role = String(role)
      list.push(canonSingleCall({type: 'tool.frame-set', args: a}))
    }
    for (const pair of (t.traits ?? [])) {
      const [axis, score] = Array.isArray(pair) ? pair : [pair?.axis, pair?.score]
      if (axis != null && score != null) {
        list.push(canonSingleCall({type: 'tool.profile-infer', args: {axis: 'axis.' + axis, score: 'score.' + Number(score)}}))
      }
    }
    const skList = Array.isArray(t.sketches) ? t.sketches : (t.sketch ? [t.sketch] : [])
    for (const sk of skList) {
      if (sk && String(sk).trim()) list.push(canonSingleCall({type: 'tool.draw-sketch', args: {subject: String(sk).trim()}}))
    }
    return JSON.stringify(list)
  }
  const canonFullPlan = t => JSON.stringify({
    tools: JSON.parse(canonToolPlan(t)),
    say: t.act != null ? {
      act: t.act ?? null,
      topic: t.topic ?? null,
      tone: t.tone ?? null,
      move: t.move ?? null,
      field: t.move === 'ask' ? (t.field ?? null) : null,
      kind: t.about ? (t.kind ?? 'none') : 'none',
      about: t.about ?? null
    } : null
  })
  const turn0KeyOf = t => JSON.stringify([checkBatchClean(t.say), canonKnownObj(t.known), t.drawn ?? 'nothing'])

  // Group all Turn-0 inputs across the full candidate pool
  const t0Groups = new Map()
  for (let idx = 0; idx < s16PreCanon.length; idx++) {
    const r = s16PreCanon[idx]
    const t0 = r.turns[0]
    const key = turn0KeyOf(t0)
    if (!t0Groups.has(key)) t0Groups.set(key, [])
    t0Groups.get(key).push(idx)
  }

  let turn0ToolCollisionsBefore = 0
  let turn0FullCollisionsBefore = 0
  let turn0RowsCanonicalized = 0
  const turn0CollisionSamples = []

  for (const [key, indices] of t0Groups.entries()) {
    if (indices.length <= 1) continue
    const toolPlans = new Set(indices.map(i => canonToolPlan(s16PreCanon[i].turns[0])))
    const fullPlans = new Set(indices.map(i => canonFullPlan(s16PreCanon[i].turns[0])))
    if (toolPlans.size > 1) turn0ToolCollisionsBefore++
    if (fullPlans.size <= 1) continue
    turn0FullCollisionsBefore++

    // Pick authoritative canonical Turn-0 plan: lowest _srcPriority (rv9 > coherence186 > r185 > st181), then majority count, then longer tool plan
    const planStats = new Map()
    for (const i of indices) {
      const r = s16PreCanon[i]
      const t0 = r.turns[0]
      const fp = canonFullPlan(t0)
      const prio = r._srcPriority ?? 9
      const toolLen = JSON.parse(canonToolPlan(t0)).length
      if (!planStats.has(fp)) {
        planStats.set(fp, {minPrio: prio, count: 0, toolLen, templateTurn: t0, sampleId: r.id})
      }
      const st = planStats.get(fp)
      if (prio < st.minPrio) {
        st.minPrio = prio
        st.templateTurn = t0
        st.sampleId = r.id
      }
      st.count++
    }
    const rankedPlans = [...planStats.entries()].sort((a, b) =>
      (a[1].minPrio - b[1].minPrio) ||
      (b[1].count - a[1].count) ||
      (b[1].toolLen - a[1].toolLen) ||
      a[0].localeCompare(b[0])
    )
    const [winnerPlanStr, winnerMeta] = rankedPlans[0]
    const winT0 = winnerMeta.templateTurn
    if (turn0CollisionSamples.length < 15) {
      turn0CollisionSamples.push({key, plansBefore: rankedPlans.length, chosenFrom: winnerMeta.sampleId})
    }

    for (const i of indices) {
      const r = s16PreCanon[i]
      const curT0 = r.turns[0]
      if (canonFullPlan(curT0) === winnerPlanStr) continue
      // Canonicalize Turn-0 action labels while keeping downstream Turn 1..K intact
      const nextT0 = {...curT0}
      delete nextT0.calls
      delete nextT0.reason
      delete nextT0.act
      delete nextT0.topic
      delete nextT0.tone
      delete nextT0.move
      delete nextT0.field
      delete nextT0.kind
      delete nextT0.about
      if (Array.isArray(winT0.calls)) nextT0.calls = structuredClone(winT0.calls)
      if (Array.isArray(winT0.reason)) nextT0.reason = structuredClone(winT0.reason)
      nextT0.facts = structuredClone(winT0.facts ?? [])
      nextT0.traits = structuredClone(winT0.traits ?? [])
      nextT0.sketch = winT0.sketch ?? null
      if (Array.isArray(winT0.sketches)) nextT0.sketches = structuredClone(winT0.sketches)
      else delete nextT0.sketches
      if (winT0.act != null) {
        nextT0.act = winT0.act
        nextT0.topic = winT0.topic
        nextT0.tone = winT0.tone
        nextT0.move = winT0.move
        nextT0.field = winT0.field ?? null
        nextT0.kind = winT0.kind ?? 'none'
        nextT0.about = winT0.about ?? null
      }
      const nextTurns = [...r.turns]
      nextTurns[0] = nextT0
      s16PreCanon[i] = {...r, turns: nextTurns}
      turn0RowsCanonicalized++
    }
  }

  const s16Clean = s16PreCanon.map(({_srcPriority, ...rest}) => rest)
  const s16Shuffled = rng.shuffle(s16Clean)

  // Strict post-canonicalization assertion: ZERO conflicting Turn-0 call plans for identical (say, known, drawn)!
  let turn0ToolCollisionsAfter = 0
  let turn0FullCollisionsAfter = 0
  {
    const verifyMap = new Map()
    for (const r of s16Shuffled) {
      const t0 = r.turns[0]
      const key = turn0KeyOf(t0)
      if (!verifyMap.has(key)) verifyMap.set(key, {tools: new Set(), full: new Set()})
      const entry = verifyMap.get(key)
      entry.tools.add(canonToolPlan(t0))
      entry.full.add(canonFullPlan(t0))
    }
    for (const entry of verifyMap.values()) {
      if (entry.tools.size > 1) turn0ToolCollisionsAfter++
      if (entry.full.size > 1) turn0FullCollisionsAfter++
    }
    if (turn0ToolCollisionsAfter !== 0 || turn0FullCollisionsAfter !== 0) {
      throw Error(`Astra #10 §2 assertion failed: Turn-0 collisions remaining (tool=${turn0ToolCollisionsAfter}, full=${turn0FullCollisionsAfter})`)
    }
  }

  const s16OutPath = join(OUT_DIR, 'reason-s16-train.jsonl')
  writeJsonl(s16OutPath, s16Shuffled)

  // Compute detailed class-balance & hygiene verification stats on reason-s16-train.jsonl
  const actCounts = {}
  const opCounts = {}
  const assertRels = {}
  const queryRels = {}
  let toolTurnsWithSay = 0
  let turn0LookupTotal = 0
  let turn0LookupSingleKnown = 0
  let turn0LookupMultiKnown = 0
  let cUnansTotal = 0
  let cUnansCatalogClean = 0
  let cUnansInCatalog = 0
  let multiGetTurns = 0
  let qWritesFactTurns = 0
  let doubleSameSubjAtLoc = 0

  for (const r of s16Shuffled) {
    const isC = r.family === 'C_unanswerable' || r.family === 'unanswerable_no_quantities'
    if (isC) cUnansTotal++
    let cHasCatalogFind = false
    for (const [ti, t] of r.turns.entries()) {
      if (t.act) actCounts[t.act] = (actCounts[t.act] ?? 0) + 1
      const allCalls = [...(t.calls ?? []), ...(t.reason ?? [])]
      const hasTool = allCalls.some(c =>
        c?.type?.startsWith('tool.reason-') ||
        c?.type?.startsWith('tool.knowledge-') ||
        c?.type?.startsWith('tool.frame-')
      )
      if (hasTool && t.act != null) toolTurnsWithSay++
      const gets = allCalls.filter(c => c?.type === 'tool.knowledge-get')
      if (gets.length >= 2) multiGetTurns++
      const atLocS = new Set()
      for (const c of allCalls) {
        if (!c?.type) continue
        opCounts[c.type] = (opCounts[c.type] ?? 0) + 1
        if (c.type === 'tool.reason-assert') {
          const rel = c.args?.rel ?? 'unknown'
          assertRels[rel] = (assertRels[rel] ?? 0) + 1
          if (rel === 'rel.at_loc' && c.args?.polarity !== 'mod.neg') {
            const sk = String(c.args?.subject ?? '').toLowerCase()
            if (atLocS.has(sk)) doubleSameSubjAtLoc++
            atLocS.add(sk)
          }
        } else if (c.type === 'tool.reason-query') {
          const rel = c.args?.rel ?? 'unknown'
          queryRels[rel] = (queryRels[rel] ?? 0) + 1
        } else if (c.type === 'tool.knowledge-find' && isC && r.sub === 'kb_empty') {
          if (isInCatalog(c.args?.query)) cHasCatalogFind = true
        } else if (c.type === 'tool.frame-set') {
          if (!isStatedInDeclarativeSentence(chunker, t.say, c.args?.value)) qWritesFactTurns++
        }
      }
      if ((t.facts ?? []).length > 0) {
        for (const pair of t.facts) {
          const val = Array.isArray(pair) ? pair[1] : pair?.value
          if (!isStatedInDeclarativeSentence(chunker, t.say, val)) qWritesFactTurns++
        }
      }
      if (ti === 0) {
        const lk = allCalls.find(c => c?.type === 'tool.frame-lookup' && c.args?.subject === 'party.user' && !c.args?.role)
        if (lk) {
          turn0LookupTotal++
          const knownCount = ALL_VISITOR_FIELDS.filter(f => t.known?.[f] != null && String(t.known[f]).trim() !== '').length
          const askedFld = String(lk.args?.field ?? '').replace(/^field\./, '')
          const askedIsOnlyKnown = knownCount === 1 && t.known?.[askedFld] != null
          if (askedIsOnlyKnown) turn0LookupSingleKnown++
          else if (knownCount >= 2) turn0LookupMultiKnown++
        }
      }
    }
    if (isC) {
      if (cHasCatalogFind) cUnansInCatalog++
      else cUnansCatalogClean++
    }
  }

  const report = {
    auditOnly: AUDIT_ONLY,
    datasetRoot: DS_ROOT,
    candidatePath: s16OutPath,
    catalogTermsLoaded: {sqliteTerms: sqliteTerms.size, commonsenseTerms: csTerms.size, unionTerms: allCatalogTerms.size},
    forbiddenHashesLoaded: forbidden.count,
    fileStats,
    ledger: ledger.toArray(),
    reasonS16Candidate: {
      conversations: s16Shuffled.length,
      turns: s16Shuffled.reduce((acc, r) => acc + r.turns.length, 0),
      leaksDropped: s16LeaksDropped,
      badVerdictDropped: s16BadVerdictDropped,
      toolTurnsWithSpuriousDialogSay: toolTurnsWithSay,
      multiKnowledgeGetTurns: multiGetTurns,
      questionWritesFactTurns: qWritesFactTurns,
      doubleSameSubjectAtLocTurns: doubleSameSubjAtLoc,
      turn0Collisions: {
        toolCollisionsBefore: turn0ToolCollisionsBefore,
        fullCollisionsBefore: turn0FullCollisionsBefore,
        rowsCanonicalized: turn0RowsCanonicalized,
        toolCollisionsAfter: turn0ToolCollisionsAfter,
        fullCollisionsAfter: turn0FullCollisionsAfter,
        samples: turn0CollisionSamples
      },
      actBalance: actCounts,
      plainToGreetingRatio: actCounts.greeting ? +(Number(actCounts.plain ?? 0) / actCounts.greeting).toFixed(2) : null,
      opCounts,
      assertRelationBalance: assertRels,
      queryRelationBalance: queryRels,
      frameLookupTurn0: {
        total: turn0LookupTotal,
        singleKnownShortcut: turn0LookupSingleKnown,
        singleKnownPct: turn0LookupTotal ? +(100 * turn0LookupSingleKnown / turn0LookupTotal).toFixed(2) : 0,
        multiKnown2Plus: turn0LookupMultiKnown,
        multiKnownPct: turn0LookupTotal ? +(100 * turn0LookupMultiKnown / turn0LookupTotal).toFixed(2) : 0
      },
      cUnanswerable: {
        total: cUnansTotal,
        catalogClean: cUnansCatalogClean,
        inCatalogRemaining: cUnansInCatalog
      }
    }
  }

  const reportPath = join(OUT_DIR, 'scrub-audit-report.json')
  writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify({
    reportPath,
    candidatePath: s16OutPath,
    touchedBatches: [...touchedBatches],
    ledgerEntries: report.ledger.length,
    reasonS16Summary: report.reasonS16Candidate
  }, null, 2))
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
