// Typed calculation and comparison tool (Opus Type F):
// The learned policy chooses tool.reason-calc, the operation, and numeric/time vm.value operands.
// This tool performs exact arithmetic, comparison, or clock-time difference with zero raw-text routing.

import {matchWorkingMemoryAnswer} from '../../common/working-memory/replies.mjs'
import {normKey,parseNumberStr,singularizeSimple} from '../../common/working-memory/schema.mjs'
import {NUMBER_WORDS} from '../../common/knowledge-base/grammar.mjs'
import {getActiveKnowledgeBase} from '../../common/knowledge-base/index.mjs'
import {lookupDefaultMeasure,lookupDefaultComparative} from '../../common/knowledge-base/lexical.mjs'

export const CALC_OPS = Object.freeze(['add', 'sub', 'mul', 'div', 'compare', 'time_diff', 'time_add'])

const fmtNum = n => {
  if (!Number.isFinite(n)) return String(n)
  const rounded = Math.round(n * 1e6) / 1e6
  return Number.isInteger(rounded) ? String(rounded) : String(rounded)
}

function hasAsciiLetter(raw) {
  const s = String(raw ?? '')
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) return true
  }
  return false
}

function numOfCalcToken(raw) {
  const k = normKey(raw)
  if (!k) return null
  if (Object.hasOwn(NUMBER_WORDS, k)) return NUMBER_WORDS[k]
  if (hasAsciiLetter(k)) return null
  return parseNumberStr(k)
}

function resolveUnitMeasure(num, unitRaw, kb) {
  const uKey = normKey(unitRaw)
  if (!uKey || !Number.isFinite(num)) return null
  const m = (typeof kb?.measureOf === 'function' ? kb.measureOf(num, uKey) : null) ?? lookupDefaultMeasure(num, uKey)
  if (m) {
    return {
      value: num,
      rawUnit: String(unitRaw).trim(),
      unit: m.unit || uKey,
      canonicalValue: m.canonicalValue,
      quantity: m.quantity,
      scale: m.scale,
      factor: m.factor || 1,
      offset: m.offset ?? 0
    }
  }
  if (typeof kb?.durationOf === 'function') {
    const d = kb.durationOf(num, uKey)
    if (d) {
      const sec = d.days * 86400
      return {
        value: num,
        rawUnit: String(unitRaw).trim(),
        unit: d.unit || uKey,
        canonicalValue: sec,
        quantity: 'time',
        scale: 'duration',
        factor: num ? (sec / num) : 86400,
        offset: 0
      }
    }
  }
  // Cold-start fallback for time units when KB has not been opened yet (excluding bare 'm' which is metres).
  if (uKey !== 'm') {
    const tp = parseTemporalOperand(fmtNum(num) + ' ' + uKey)
    if (tp?.kind === 'duration') {
      const sec = tp.minutes * 60
      return {
        value: num,
        rawUnit: String(unitRaw).trim(),
        unit: uKey,
        canonicalValue: sec,
        quantity: 'time',
        scale: 'duration',
        factor: num ? (sec / num) : 60,
        offset: 0
      }
    }
  }
  return null
}

function extractReadingOrders(reading) {
  const out = []
  for (const rows of (Array.isArray(reading) ? reading : [])) {
    if (Array.isArray(rows?.sourceOrder) && rows.sourceOrder.length) out.push(rows.sourceOrder)
  }
  return out
}

function parseOperandWithUnit(rawOperand, kb, readingOrders, usedTokenSlots) {
  const clean = String(rawOperand ?? '').trim()
  if (!clean) return null
  const parts = clean.split(' ').map(t => t.trim()).filter(Boolean)
  if (parts.length === 2) {
    const num = numOfCalcToken(parts[0])
    if (num !== null) {
      const m = resolveUnitMeasure(num, parts[1], kb)
      if (m) return {hasUnit: true, rawLabel: clean, ...m}
      if (hasAsciiLetter(parts[1])) {
        return {hasUnit: true, unknownUnit: normKey(parts[1]), rawLabel: clean, value: num}
      }
    }
  }
  if (parts.length === 1 && !hasAsciiLetter(parts[0])) {
    const num = numOfCalcToken(parts[0])
    if (num !== null && readingOrders.length) {
      for (let rIdx = 0; rIdx < readingOrders.length; rIdx++) {
        const order = readingOrders[rIdx]
        for (let i = 0; i + 1 < order.length; i++) {
          const slotKey = rIdx + ':' + i
          if (usedTokenSlots.has(slotKey)) continue
          const tokNum = numOfCalcToken(order[i]?.value)
          if (tokNum !== num) continue
          const nextRaw = String(order[i + 1]?.value ?? '').trim()
          const m = resolveUnitMeasure(num, nextRaw, kb)
          if (m) {
            usedTokenSlots.add(slotKey)
            return {hasUnit: true, rawLabel: String(order[i].value) + ' ' + nextRaw, ...m}
          }
        }
      }
    }
    if (num !== null) return {hasUnit: false, value: num, rawLabel: clean}
  }
  return null
}

function describeConvertedUnit(q, common) {
  if (!common || q.unit === common.unit || normKey(q.rawUnit) === normKey(common.unit)) return q.rawLabel
  const conv = (common.offset === 0 && q.offset === 0 && common.factor > 0)
    ? (q.canonicalValue / common.factor)
    : q.canonicalValue
  return q.rawLabel + ' (' + fmtNum(conv) + ' ' + common.unit + ')'
}

function readingComparativeInfo(readingOrders, kb) {
  let comp = null
  let isSelect = false
  let isAsk = false
  for (const order of readingOrders) {
    for (const tok of order) {
      if (tok?.ask || tok?.value === '?') isAsk = true
      const w = normKey(tok?.value)
      if (!w) continue
      if (w === 'which' || w === 'what') isSelect = true
      if (!comp) {
        comp = (typeof kb?.comparativeOf === 'function' ? kb.comparativeOf(w) : null) ?? lookupDefaultComparative(w)
      }
    }
  }
  return {comp, isSelect, isAsk}
}

export function parseNumberValue(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  const s = String(raw ?? '').trim().replaceAll(',', '')
  if (!s) return null
  const m = s.match(/^([+-]?\d+(?:\.\d+)?)\s*(%)?$/)
  if (m) {
    const n = Number(m[1])
    if (!Number.isFinite(n)) return null
    return m[2] ? n / 100 : n
  }
  if (!s.includes(':')) {
    const matches = s.match(/[+-]?\d+(?:\.\d+)?\s*%?/g)
    if (matches && matches.length === 1) {
      const mm = matches[0].match(/^([+-]?\d+(?:\.\d+)?)\s*(%)?$/)
      if (mm) {
        const n = Number(mm[1])
        if (Number.isFinite(n)) return mm[2] ? n / 100 : n
      }
    }
  }
  return null
}

// Parse clock times ("9:30", "14:05", "9:30 am", "2:15 pm") or durations ("3 hours", "45 min", "2 days")
// with explicit type separation so durations are never misread as clock times (e.g. "45 minutes" != 00:45).
export function parseTemporalOperand(raw) {
  const s = String(raw ?? '').trim().toLowerCase().replace(/^(?:at|from|until|by|for|about|in|after)\s+/, '')
  if (!s) return null
  const clock = s.match(/^(\d{1,2}):(\d{2})(?:\s*(am|pm))?$/)
  if (clock) {
    let h = Number(clock[1]), m = Number(clock[2])
    const ap = clock[3]
    if (m < 0 || m >= 60 || h < 0 || h > 23) return null
    if (ap) {
      if (h < 1 || h > 12) return null
      if (ap === 'pm' && h !== 12) h += 12
      if (ap === 'am' && h === 12) h = 0
    }
    return {kind: 'clock', minutes: h * 60 + m, use12h: Boolean(ap)}
  }
  const hourOnly = s.match(/^(\d{1,2})\s*(am|pm)$/)
  if (hourOnly) {
    let h = Number(hourOnly[1])
    if (h < 1 || h > 12) return null
    if (hourOnly[2] === 'pm' && h !== 12) h += 12
    if (hourOnly[2] === 'am' && h === 12) h = 0
    return {kind: 'clock', minutes: h * 60, use12h: true}
  }
  const durUnit = u => (u.startsWith('d') ? 1440 : u.startsWith('h') ? 60 : 1)
  const dur = s.match(/^([+-]?\d+(?:\.\d+)?)\s*(d|day|days|h|hr|hrs|hour|hours|m|min|mins|minute|minutes)$/)
  if (dur) {
    const val = Number(dur[1])
    if (!Number.isFinite(val)) return null
    return {kind: 'duration', minutes: val * durUnit(dur[2])}
  }
  if (!s.includes(':')) {
    let total = 0, found = false
    for (const m of s.matchAll(/([+-]?\d+(?:\.\d+)?)\s*(d|day|days|h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\b/g)) {
      const val = Number(m[1])
      if (Number.isFinite(val)) {
        total += val * durUnit(m[2])
        found = true
      }
    }
    if (found) return {kind: 'duration', minutes: total}
  }
  return null
}

export function parseTimeMinutes(raw) {
  return parseTemporalOperand(raw)?.minutes ?? null
}

function fmtClock(totalMinutes, use12h = false) {
  const mod = ((Math.round(totalMinutes) % 1440) + 1440) % 1440
  let h = Math.floor(mod / 60), m = mod % 60
  const mm = String(m).padStart(2, '0')
  if (use12h) {
    const ap = h >= 12 ? 'pm' : 'am'
    const h12 = h % 12 === 0 ? 12 : h % 12
    return `${h12}:${mm} ${ap}`
  }
  return `${String(h).padStart(2, '0')}:${mm}`
}

function fmtDuration(mins) {
  const abs = Math.abs(Math.round(mins))
  const h = Math.floor(abs / 60), m = abs % 60
  const sign = mins < 0 ? '-' : ''
  if (h && m) return `${sign}${h} ${h === 1 ? 'hour' : 'hours'} ${m} ${m === 1 ? 'minute' : 'minutes'}`
  if (h) return `${sign}${h} ${h === 1 ? 'hour' : 'hours'}`
  return `${sign}${m} ${m === 1 ? 'minute' : 'minutes'}`
}

export function computeReasonCalc(opRaw, aRaw, bRaw, options = {}) {
  const op = String(opRaw ?? '').trim().toLowerCase().replace(/^calcop\./, '')
  if (!CALC_OPS.includes(op)) {
    return {ok: false, error: `Invalid calc op: ${String(opRaw)}`}
  }
  if (op === 'compare' && options?.workingMemory) {
    const wmHit = matchWorkingMemoryAnswer(options.workingMemory, {
      toolType: 'tool.reason-calc',
      operandTexts: [String(aRaw ?? ''), String(bRaw ?? '')]
    })
    if (wmHit?.body) {
      if (wmHit.item?.verdict === 'incompatible') {
        return {
          ok: false, incompatible: true, op, a: aRaw, b: bRaw,
          error: wmHit.body,
          text: wmHit.body
        }
      }
      return {
        ok: true, op, a: aRaw, b: bRaw,
        value: wmHit.item?.answer ?? wmHit.body,
        text: wmHit.body,
        sources: wmHit.citations ?? [],
        fromWorkingMemory: true
      }
    }
  }
  const kb = options?.kb ?? getActiveKnowledgeBase() ?? null
  const readingOrders = extractReadingOrders(options?.reading)
  const usedSlots = new Set()
  const qa = parseOperandWithUnit(aRaw, kb, readingOrders, usedSlots)
  const qb = parseOperandWithUnit(bRaw, kb, readingOrders, usedSlots)
  if (op === 'compare' && (qa?.hasUnit || qb?.hasUnit)) {
    if (!qa?.hasUnit || !qb?.hasUnit) {
      const errMsg = 'Cannot compare a unit quantity with a bare number.'
      return {ok: false, incompatible: true, error: errMsg}
    }
    if (qa.unknownUnit || qb.unknownUnit) {
      if (qa.unknownUnit && qb.unknownUnit && singularizeSimple(qa.unknownUnit) === singularizeSimple(qb.unknownUnit)) {
        const cA = qa.value, cB = qb.value
        const relation = cA < cB ? 'less' : cA > cB ? 'greater' : 'equal'
        const text = relation === 'less'
          ? `${qa.rawLabel} is less than ${qb.rawLabel}.`
          : relation === 'greater'
            ? `${qa.rawLabel} is greater than ${qb.rawLabel}.`
            : `${qa.rawLabel} equals ${qb.rawLabel}.`
        return {ok: true, op, a: cA, b: cB, unit: qa.unknownUnit, value: cA - cB, relation, text}
      }
      const errMsg = 'Unrecognized unit in quantity comparison.'
      return {ok: false, incompatible: true, error: errMsg}
    }
    if (qa.quantity !== qb.quantity) {
      const errBody = 'Cannot compare ' + qa.rawLabel + ' (' + qa.quantity + ') and ' + qb.rawLabel + ' (' + qb.quantity + ') because they measure different physical quantities.'
      return {ok: false, incompatible: true, error: errBody, text: errBody}
    }
    const common = (qa.offset === 0 && qb.offset === 0)
      ? (qa.factor <= qb.factor ? qa : qb)
      : {unit: qa.unit, factor: 1, offset: 0}
    const cA = qa.canonicalValue
    const cB = qb.canonicalValue
    const dispA = describeConvertedUnit(qa, common)
    const dispB = describeConvertedUnit(qb, common)
    const relation = cA < cB ? 'less' : cA > cB ? 'greater' : 'equal'
    const {comp, isSelect, isAsk} = readingComparativeInfo(readingOrders, kb)
    let text
    if (comp && !isSelect && (isAsk || readingOrders.length > 0)) {
      const holds = comp.way === 'down' ? (cA < cB) : (cA > cB)
      text = holds
        ? 'Yes — ' + dispA + ' is ' + comp.label + ' than ' + dispB + '.'
        : (cA === cB
          ? 'No — ' + dispA + ' is equal to ' + dispB + '.'
          : 'No — ' + dispA + ' is not ' + comp.label + ' than ' + dispB + '.')
    } else if (comp && isSelect) {
      if (cA === cB) {
        text = 'It is a tie — ' + dispA + ' equals ' + dispB + '.'
      } else {
        const aWins = comp.way === 'down' ? (cA < cB) : (cA > cB)
        text = (aWins ? dispA : dispB) + ' is ' + comp.label + ' than ' + (aWins ? dispB : dispA) + '.'
      }
    } else {
      text = relation === 'less'
        ? `${dispA} is less than ${dispB}.`
        : relation === 'greater'
          ? `${dispA} is greater than ${dispB}.`
          : `${dispA} equals ${dispB}.`
    }
    return {ok: true, op, a: cA, b: cB, unit: common.unit, value: cA - cB, relation, text}
  }
  if (op === 'time_diff') {
    const oa = parseTemporalOperand(aRaw), ob = parseTemporalOperand(bRaw)
    if (!oa || !ob) return {ok: false, error: 'Invalid time operand'}
    if (oa.kind !== ob.kind) {
      return {ok: false, error: 'Incompatible time and duration operands'}
    }
    let diff = ob.minutes - oa.minutes
    if (diff < 0 && oa.kind === 'clock' && ob.kind === 'clock') {
      // Same-day clock wrap only when both operands are clock times and end is earlier than start.
      diff += 24 * 60
    }
    const text = fmtDuration(diff)
    return {ok: true, op, a: oa.minutes, b: ob.minutes, value: diff, unit: 'minutes', text}
  }
  if (op === 'time_add') {
    const oa = parseTemporalOperand(aRaw), ob = parseTemporalOperand(bRaw)
    if (oa?.kind === 'clock' && ob?.kind === 'clock') {
      return {ok: false, error: 'Incompatible time and duration operands'}
    }
    let clockOp = null, durMins = null
    if (oa?.kind === 'clock') {
      clockOp = oa
      durMins = ob?.kind === 'duration' ? ob.minutes : parseNumberValue(bRaw)
    } else if (ob?.kind === 'clock') {
      clockOp = ob
      durMins = oa?.kind === 'duration' ? oa.minutes : parseNumberValue(aRaw)
    } else if (oa?.kind === 'duration' && ob?.kind === 'duration') {
      const sum = oa.minutes + ob.minutes
      return {ok: true, op, a: oa.minutes, b: ob.minutes, value: sum, unit: 'minutes', text: fmtDuration(sum)}
    }
    if (!clockOp || durMins === null) return {ok: false, error: 'Invalid time operand'}
    const total = ((Math.round(clockOp.minutes + durMins) % 1440) + 1440) % 1440
    const text = fmtClock(total, clockOp.use12h)
    return {ok: true, op, a: clockOp.minutes, b: durMins, value: total, unit: 'clock', text}
  }
  if ((op === 'add' || op === 'sub') && qa?.hasUnit && qb?.hasUnit) {
    if (qa.unknownUnit || qb.unknownUnit) {
      if (qa.unknownUnit && qb.unknownUnit && singularizeSimple(qa.unknownUnit) === singularizeSimple(qb.unknownUnit)) {
        const value = op === 'add' ? (qa.value + qb.value) : (qa.value - qb.value)
        return {ok: true, op, a: qa.value, b: qb.value, unit: qa.unknownUnit, value, text: fmtNum(value)}
      }
      return {ok: false, incompatible: true, error: 'Incompatible units in arithmetic operation.'}
    }
    if (qa.quantity !== qb.quantity) {
      return {ok: false, incompatible: true, error: 'Incompatible units in arithmetic operation.'}
    }
    const common = (qa.offset === 0 && qb.offset === 0)
      ? (qa.factor <= qb.factor ? qa : qb)
      : {unit: qa.unit, factor: 1, offset: 0}
    const vA = common.factor > 0 ? (qa.canonicalValue / common.factor) : qa.canonicalValue
    const vB = common.factor > 0 ? (qb.canonicalValue / common.factor) : qb.canonicalValue
    const value = op === 'add' ? (vA + vB) : (vA - vB)
    return {ok: true, op, a: vA, b: vB, unit: common.unit, value, text: fmtNum(value)}
  }
  if (op === 'compare' && (hasAsciiLetter(aRaw) || hasAsciiLetter(bRaw))) {
    return {ok: false, incompatible: true, error: 'Invalid numeric operand'}
  }
  const a = parseNumberValue(aRaw), b = parseNumberValue(bRaw)
  if (a === null || b === null) return {ok: false, error: 'Invalid numeric operand'}
  if (op === 'add') {
    const value = a + b
    return {ok: true, op, a, b, value, text: fmtNum(value)}
  }
  if (op === 'sub') {
    const value = a - b
    return {ok: true, op, a, b, value, text: fmtNum(value)}
  }
  if (op === 'mul') {
    const value = a * b
    return {ok: true, op, a, b, value, text: fmtNum(value)}
  }
  if (op === 'div') {
    if (b === 0) return {ok: false, error: 'Division by zero'}
    const value = a / b
    return {ok: true, op, a, b, value, text: fmtNum(value)}
  }
  if (op === 'compare') {
    const relation = a < b ? 'less' : a > b ? 'greater' : 'equal'
    const text = relation === 'less'
      ? `${fmtNum(a)} is less than ${fmtNum(b)}.`
      : relation === 'greater'
        ? `${fmtNum(a)} is greater than ${fmtNum(b)}.`
        : `${fmtNum(a)} equals ${fmtNum(b)}.`
    return {ok: true, op, a, b, value: a - b, relation, text}
  }
  return {ok: false, error: `Unsupported calc op: ${op}`}
}
