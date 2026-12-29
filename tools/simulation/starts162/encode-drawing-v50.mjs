// encode-drawing-v50.mjs MODE IN.jsonl OUT_DIR SKIPPED.jsonl [SHARDS=2]
// MODE: 'same-again' | 'large' | 'delegate'
// Executes drawing-v50-189 requests in the real executor under WEBMEET_EXECUTION=20 + syntacticChunker
// (preserving authentic lastEdit/lastSet/mentions/last state directly on Turn-2 rows).
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createReadStream, createWriteStream, mkdirSync, readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {openModel} from '../../../models/common/release.mjs'
import {withCourtesy} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {initial, start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {execution, encoder as versionEncoder} from '../execution.mjs'
import {policy} from '../arms.mjs'
import {aligned, close} from './chunker-reader.mjs'
import {sentences} from './translate.mjs'

if (!process.env.WEBMEET_CHUNKER) throw Error('WEBMEET_CHUNKER must be set')
const [mode, inFile, outDir, skipFile, shardsArg = '2'] = process.argv.slice(2)
const nShards = Math.max(1, Number(shardsArg) || 2)
const sha = x => createHash('sha256').update(JSON.stringify(x)).digest('hex')
const low = s => String(s ?? '').trim().toLowerCase()

const run = execution(Number(process.env.WEBMEET_EXECUTION ?? 20), process.env.WEBMEET_SHOWN ? JSON.parse(readFileSync(process.env.WEBMEET_SHOWN, 'utf8')) : undefined)
const {runtime} = await openModel('wireVSS', {weights: false, tools: withCourtesy, observer: 'typed'})
Object.assign(runtime.host, run.host, {nominalSpans: true, sourceOrder: true, discussionFocus: true, partialResults: true, syntacticChunker: true})
if (run.extensions) runtime.host.extensions = true
if (run.setTargets) runtime.host.setTargets = run.setTargets
runtime.readReply = async () => ''
runtime.inputCondition = 'input4'
const questionOrder = [...policyConfig.bank]
const active = await policy(runtime, 'frozen', questionOrder)
const cfg = active.lib.config
versionEncoder(run, cfg)

mkdirSync(outDir, {recursive: true})
const outs = Array.from({length: nShards}, (_, i) => createWriteStream(join(outDir, `rows-${i}.jsonl`)))
const skipped = createWriteStream(skipFile)
const writeLine = (stream, line) => stream.write(line + '\n') ? Promise.resolve() : new Promise(r => stream.once('drain', r))

let seen = 0, kept = 0, dropped = 0
const reasons = {}
const tally = (m, k) => { m[k] = (m[k] ?? 0) + 1 }

function makeRow({id, parent, kind, state, say, read, calls, r}) {
  return {
    id, parent, writer: 'drawing-v50-189', kind, history: [],
    reply: r.response || 'Done.', split: 'train', say, calls,
    focus: state.focus ?? '',
    scene: state.scene,
    ...(state.mentions?.length ? {mentions: state.mentions} : {}),
    ...(state.last ? {last: state.last} : {}),
    ...(state.lastSet ? {lastSet: state.lastSet} : {}),
    ...(state.lastEdit ? {lastEdit: state.lastEdit} : {}),
    syntax: read.syntax,
    sourceOrder: read.sourceOrder,
    chunks: read.chunks,
    expectedInput: r.expectedInput,
    after: r.session.scene,
    afterDigest: sha(r.session.scene),
    afterFocus: r.session.focus ?? '',
    replySyntax: ''
  }
}

function findVal(tx, text) {
  const vals = tx.inputWires.filter(w => w.type === 'vm.value')
  const exact = vals.find(w => get(w, 'text') === text)
  if (exact) return exact.id
  const fold = low(text)
  return vals.find(w => low(get(w, 'text')) === fold)?.id
}

async function execTurn(state, read, buildCalls) {
  active.host.sourceOrder = true
  active.host.discussionFocus = true
  active.host.composeKnowledge = false
  const reading = sentences(read.syntax, read.sourceOrder, read.chunks)
  const tx = request(active, state, reading)
  const expectedInput = sha([tx.enc.features])
  const calls = []
  const stepCall = async call => {
    wireTarget(cfg, tx.enc, call)
    await tx.step(call)
    calls.push(call)
  }
  await buildCalls(tx, stepCall)
  wireTarget(cfg, tx.enc, null)
  const r = {...tx.finish(), observations: tx.observations, calls, expectedInput}
  return {r, calls}
}

for await (const line of createInterface({input: createReadStream(inFile)})) {
  if (!line.trim()) continue
  const row = JSON.parse(line)
  const shardIdx = seen % nShards
  seen++
  try {
    if (mode === 'same-again') {
      let state = {...start(initial(row.board)), focus: ''}
      if (row.t1) {
        const read1 = await aligned(row.t1.say)
        const {r: r1, calls: c1} = await execTurn(state, read1, async (tx, step) => {
          const q = findVal(tx, row.t1.target)
          assert.ok(q, `t1 target missing: ${row.t1.target}`)
          await step({type: 'tool.draw-find', args: {query: q}})
          const id = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(row.t1.target))?.id
          assert.ok(id, 't1 node id missing')
          if (row.t1.op === 'delete') {
            await step({type: 'tool.draw-delete', args: {target: id}})
          } else {
            const v = findVal(tx, row.t1.value)
            assert.ok(v, `t1 value missing: ${row.t1.value}`)
            await step({type: 'tool.draw-set', args: {target: id, property: 'p.' + row.t1.property, value: v}})
          }
        })
        assert.equal(r1.changed, true, 't1 did not change board')
        assert.ok(r1.session.lastEdit, 't1 did not set lastEdit')
        await writeLine(outs[shardIdx], JSON.stringify(makeRow({id: `${row.id}-t0-w`, parent: row.id, kind: row.kind + '-t1', state, say: row.t1.say, read: read1, calls: c1, r: r1})))
        kept++
        state = {
          ...start(r1.session.scene),
          focus: r1.session.focus ?? '',
          mentions: r1.session.mentions ?? [],
          last: r1.session.last ?? '',
          ...(r1.session.lastSet ? {lastSet: r1.session.lastSet} : {}),
          ...(r1.session.lastEdit ? {lastEdit: r1.session.lastEdit} : {})
        }
      }
      if (row.t2) {
        const read2 = await aligned(row.t2.say)
        const {r: r2, calls: c2} = await execTurn(state, read2, async (tx, step) => {
          assert.ok(tx.inputWires.some(w => w.id === 'register.last.op'), 'register.last.op missing on t2')
          const q = findVal(tx, row.t2.target)
          assert.ok(q, `t2 target missing: ${row.t2.target}`)
          await step({type: 'tool.draw-find', args: {query: q}})
          const id = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(row.t2.target))?.id
          assert.ok(id, 't2 node id missing')
          if (row.t2.op === 'delete') {
            await step({type: 'tool.draw-delete', args: {target: id}})
          } else {
            assert.ok(tx.inputWires.some(w => w.id === 'register.last.value'), 'register.last.value missing on t2 set')
            await step({type: 'tool.draw-set', args: {target: id, property: 'p.' + row.t2.property, value: 'register.last.value'}})
          }
        })
        assert.equal(r2.changed, true, 't2 did not change board')
        if (row.t2.op === 'delete') {
          assert.equal(r2.session.scene.objects.some(o => o.kind === 'node' && low(o.label) === low(row.t2.target)), false, 't2 node not deleted')
        } else {
          const obj = r2.session.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(row.t2.target))
          assert.equal(String(obj?.[row.t2.property]).toLowerCase(), String(row.t2.value).toLowerCase(), `t2 ${row.t2.property} mismatch`)
        }
        await writeLine(outs[shardIdx], JSON.stringify(makeRow({id: `${row.id}-t1-w`, parent: row.id, kind: row.kind + '-t2', state, say: row.t2.say, read: read2, calls: c2, r: r2})))
        kept++
      }
      if (row.contrast) {
        const readC = await aligned(row.contrast.say)
        const {r: rC, calls: cC} = await execTurn(state, readC, async (_tx, step) => {
          await step({type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}})
        })
        assert.equal(rC.changed, false, 'contrast changed board')
        await writeLine(outs[shardIdx], JSON.stringify(makeRow({id: `${row.id}-c-w`, parent: row.id, kind: row.kind, state, say: row.contrast.say, read: readC, calls: cC, r: rC})))
        kept++
      }
    } else if (mode === 'large') {
      const state = {...start(initial([])), focus: ''}
      const read = await aligned(row.say)
      const {r, calls} = await execTurn(state, read, async (tx, step) => {
        const created = new Map()
        for (const name of row.nodes) {
          const v = findVal(tx, name)
          assert.ok(v, `node literal missing: ${name}`)
          await step({type: 'tool.draw-node', args: {name: v}})
          // Find newly created node id from tx.observations (last draw.node wire)
          const obs = tx.observations ?? []
          const createdId = obs.findLast(w => w.type === 'draw.node')?.id
          assert.ok(createdId, `created id missing for ${name}`)
          created.set(low(name), createdId)
          if (row.style?.colour) {
            const cv = findVal(tx, row.style.colour)
            assert.ok(cv, `colour missing: ${row.style.colour}`)
            await step({type: 'tool.draw-set', args: {target: createdId, property: 'p.colour', value: cv}})
          }
          if (row.style?.shape) {
            const sv = findVal(tx, row.style.shape)
            assert.ok(sv, `shape missing: ${row.style.shape}`)
            await step({type: 'tool.draw-set', args: {target: createdId, property: 'p.shape', value: sv}})
          }
        }
        for (const [u, v] of row.edges) {
          const uid = created.get(low(u)), vid = created.get(low(v))
          assert.ok(uid && vid, `edge endpoints missing: ${u} -> ${v}`)
          await step({type: 'tool.draw-arrow', args: {from: uid, to: vid}})
        }
      })
      assert.equal(r.changed, true, 'large drawing did not change board')
      assert.equal(r.session.scene.objects.filter(o => o.kind === 'node').length, row.nodes.length, 'node count mismatch')
      assert.equal(r.session.scene.objects.filter(o => o.kind === 'edge').length, row.edges.length, 'edge count mismatch')
      await writeLine(outs[shardIdx], JSON.stringify(makeRow({id: `${row.id}-t0-w`, parent: row.id, kind: row.kind, state, say: row.say, read, calls, r})))
      kept++
    } else if (mode === 'delegate') {
      const state = {...start(initial(row.board)), focus: ''}
      const read = await aligned(row.say)
      const {r, calls} = await execTurn(state, read, async (_tx, step) => {
        await step({type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}})
      })
      assert.deepEqual(r.session.scene.objects, state.scene.objects, 'board mutated')
      assert.equal(r.session.focus ?? '', state.focus ?? '', 'focus changed')
      await writeLine(outs[shardIdx], JSON.stringify(makeRow({id: `${row.id}-t0-w`, parent: row.id, kind: row.kind, state, say: row.say, read, calls, r})))
      kept++
    } else {
      throw Error('Unknown mode: ' + mode)
    }
  } catch (e) {
    const msg = String(e.message ?? e).split('\n')[0].slice(0, 120)
    dropped++
    tally(reasons, msg)
    await writeLine(skipped, JSON.stringify({id: row.id, say: row.say ?? row.t2?.say ?? row.contrast?.say, why: msg}))
  }
}

await Promise.all([...outs.map(s => new Promise(r => s.end(r))), new Promise(r => skipped.end(r))])
await close()
await runtime.lib.close()
console.log(JSON.stringify({mode, in: seen, kept, dropped, reasons}))
process.exit(0)
