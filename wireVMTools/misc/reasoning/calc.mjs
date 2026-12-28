// Typed calculation and comparison tool (Opus Type F):
// The learned policy chooses tool.reason-calc, the operation, and numeric/time vm.value operands.
// This tool performs exact arithmetic, comparison, or clock-time difference with zero raw-text routing.

export const CALC_OPS = Object.freeze(['add', 'sub', 'mul', 'div', 'compare', 'time_diff'])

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
  if (!m) return null
  const n = Number(m[1])
  if (!Number.isFinite(n)) return null
  return m[2] ? n / 100 : n
}

// Parse clock times ("9:30", "14:05", "9:30 am", "2:15 pm") or durations ("3 hours", "45 min") to minutes.
export function parseTimeMinutes(raw) {
  const s = String(raw ?? '').trim().toLowerCase()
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
    return h * 60 + m
  }
  const hourOnly = s.match(/^(\d{1,2})\s*(am|pm)$/)
  if (hourOnly) {
    let h = Number(hourOnly[1])
    if (h < 1 || h > 12) return null
    if (hourOnly[2] === 'pm' && h !== 12) h += 12
    if (hourOnly[2] === 'am' && h === 12) h = 0
    return h * 60
  }
  const dur = s.match(/^([+-]?\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)$/)
  if (dur) {
    const val = Number(dur[1])
    return dur[2].startsWith('h') ? val * 60 : val
  }
  return null
}

function fmtDuration(mins) {
  const abs = Math.abs(Math.round(mins))
  const h = Math.floor(abs / 60), m = abs % 60
  const sign = mins < 0 ? '-' : ''
  if (h && m) return `${sign}${h} ${h === 1 ? 'hour' : 'hours'} ${m} ${m === 1 ? 'minute' : 'minutes'}`
  if (h) return `${sign}${h} ${h === 1 ? 'hour' : 'hours'}`
  return `${sign}${m} ${m === 1 ? 'minute' : 'minutes'}`
}

export function computeReasonCalc(opRaw, aRaw, bRaw) {
  const op = String(opRaw ?? '').trim().toLowerCase().replace(/^calcop\./, '')
  if (!CALC_OPS.includes(op)) {
    return {ok: false, error: `Invalid calc op: ${String(opRaw)}`}
  }
  if (op === 'time_diff') {
    const ta = parseTimeMinutes(aRaw), tb = parseTimeMinutes(bRaw)
    if (ta === null || tb === null) return {ok: false, error: 'Invalid time operand'}
    let diff = tb - ta
    if (diff < 0 && /\b(am|pm|:)\b/i.test(String(aRaw)) && /\b(am|pm|:)\b/i.test(String(bRaw))) {
      // Same-day clock wrap only when both are clock times and end is earlier than start.
      diff += 24 * 60
    }
    const text = fmtDuration(diff)
    return {ok: true, op, a: ta, b: tb, value: diff, unit: 'minutes', text}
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
