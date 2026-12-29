// Typed calculation and comparison tool (Opus Type F):
// The learned policy chooses tool.reason-calc, the operation, and numeric/time vm.value operands.
// This tool performs exact arithmetic, comparison, or clock-time difference with zero raw-text routing.

import {matchWorkingMemoryAnswer} from '../../common/working-memory/replies.mjs'

export const CALC_OPS = Object.freeze(['add', 'sub', 'mul', 'div', 'compare', 'time_diff', 'time_add'])

const fmtNum = n => {
  if (!Number.isFinite(n)) return String(n)
  const rounded = Math.round(n * 1e6) / 1e6
  return Number.isInteger(rounded) ? String(rounded) : String(rounded)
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
      return {
        ok: true, op, a: aRaw, b: bRaw,
        value: wmHit.item?.answer ?? wmHit.body,
        text: wmHit.body,
        sources: wmHit.citations ?? [],
        fromWorkingMemory: true
      }
    }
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
