// The only classifier inputs are the boundary92 structural features of each
// neighbouring SOP pair. Labels, witnesses and family IDs stay in this ledger.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {sentences} from '../../../models/common/training/translate.mjs'
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {structure} from '../boundary92/features.mjs'
import {root,work,logs,data,sha,hash,read,json,lines,identity,pins,prior,collection,records,excluded} from './verify.mjs'

const here=join(logs,'goal98')
const check=process.argv[2]==='--check-archives'
const parts=Number(process.argv[2])
assert(check||Number.isSafeInteger(parts)&&parts>0)
const dest=join(work,'rows.jsonl.gz'),meta=join(here,'inputs.json')
if(!check)assert(!existsSync(dest)&&!existsSync(meta))
const control=json(join(logs,'boundary92/inputs.json'))
const screen=json(join(logs,'circuit91/screen.json'),pins.screen)
assert.deepEqual(screen.development,{})
assert.equal(screen.manifest,pins.circuit)
assert.equal(control.manifest,pins.circuit)
assert.equal(control.screen,pins.screen)
assert.equal(prior.overlap.matches,0)
const files=Object.fromEntries([
  'tools/simulation/goal98/collect.mjs','tools/simulation/goal98/verify.mjs',
  'tools/simulation/boundary92/features.mjs','models/common/circuits.mjs',
  'models/common/training/translate.mjs','wireVMTools/common/wires.mjs',
  'tests/lineage/simulation/boundary92/inputs.json','tests/lineage/simulation/circuit91/screen.json',
  'tests/lineage/simulation/pairs96/collection.json','tests/lineage/simulation/circuit91/assignments.jsonl.gz',
  'tests/lineage/simulation/order74/schedule.json'
].map(name=>[name,sha(read(join(root,name)))]))
for(const [key,old] of Object.entries(control.files))if(files[key])assert.equal(files[key],old)
const counts={},bySource={},byWriter={},skipped={},partials={},contrasts={},shards=[]
const episodes=new Set(),families=new Set(),oldCounts={},raw=[]
const crossFold=new Map(),repeated=new Set()
const foldOf=parent=>parseInt(sha(parent).slice(0,8),16)%5
const add=(o,key,n=1)=>{o[key]=(o[key]??0)+n}
function summary(o,name,labels){
  const group=o[name]??={examples:0,boundaries:0,masked:0,cut:0,join:0}
  group.examples++
  for(const target of labels){
    assert(target===1||target===0||target===null)
    if(target===null)group.masked++
    else{group.boundaries++;group[target?'cut':'join']++}
  }
}
function append(episode,parent,writer,source,syntax,{units,joins},labels,proof){
  assert(episode&&parent&&writer&&!excluded.has(parent))
  assert(!episodes.has(episode))
  assert.equal(labels.length,units.length-1)
  if(!labels.length){add(skipped,source+'/singleUnit/'+proof.kind);return}
  if(labels.every(t=>t===null)){add(skipped,source+'/fullyMasked');return}
  const mask=labels.map(t=>Number(t!==null))
  const label=labels.includes(null)?'uncertain':labels.every(x=>x===1)?'split':labels.every(x=>x===0)?'keep':'partial'
  const pairs=labels.map((_,i)=>structure(units,joins,i))
  const fold=foldOf(parent)
  const key=label+'-'+(fold?'train':'development')
  const signature=sha(syntax)
  if(crossFold.has(signature)&&crossFold.get(signature)!==!!fold)repeated.add(signature)
  else crossFold.set(signature,!!fold)
  const authored=writer!=='codex-grammar'
  if(!check)raw.push(JSON.stringify({episode,parent,writer,authored,fold,source,label,pairs,labels,mask,proof})+'\n')
  families.add(parent)
  episodes.add(episode)
  summary(counts,key,labels)
  summary(bySource,source,labels)
  summary(byWriter,writer,labels)
  if(source==='circuit91'){
    const old=oldCounts[key]??={examples:0,boundaries:0}
    old.examples++
    old.boundaries+=pairs.length
  }
  if(source==='contrasts96')summary(contrasts,proof.kind,labels)
}

function projection(turn){
  assert(turn.syntax&&turn.sourceOrder?.length)
  const {original}=syntaxCircuits(sentences(turn.syntax,turn.sourceOrder))
  assert.equal(original.length,1)
  return original[0]
}
function existing(){
  for(const suffix of '0123456789abcdef'){
    const key='episodes/'+suffix+'.jsonl.gz'
    const pin=prior.archives[key]
    const bytes=gunzipSync(read(join(data,'circuit91',key),pin.sha256))
    assert.equal(sha(bytes),pin.raw)
    const rows=lines(bytes)
    assert.equal(rows.length,pin.rows)
    for(const line of rows){
      const {episode,parent,writer,split,origin,original,replay}=JSON.parse(line)
      assert(split==='train'&&original.split===split&&replay.accepted&&replay.phase==='verified')
      assert(original.id===origin.id&&replay.id===original.id)
      assert(original.parent===parent&&parent===replay.family&&writer===original.writer)
      assert(origin.input===replay.input&&origin.source===replay.source&&origin.index===replay.index)
      assert.equal(hash(original),origin.input)
      assert.equal(hash(replay),origin.receipt)
      const p=projection(original)
      assert(['split','keep'].includes(replay.label)&&p.units.length>1)
      if(replay.label==='split'){
        assert.equal(replay.units.length,p.units.length)
        assert.equal(replay.units.at(-1).after,replay.reference.after)
      }else assert.equal(replay.units.length,0)
      const labels=Array(p.units.length-1).fill(Number(replay.label==='split'))
      append(episode,parent,writer,'circuit91',original.syntax,p,labels,
        {kind:replay.label,pack:origin.source,row:origin.index,input:origin.input,receipt:origin.receipt})
    }
  }
  assert.equal(episodes.size,control.examples)
  assert.equal(families.size,control.families)
  assert.deepEqual(oldCounts,control.counts)
}

function pairs96(){
  const base=join(data,'contrasts96')
  const replay=join(base,'replay')
  const journal=json(join(replay,'manifest.json'),collection.replay)
  assert(journal.forced&&!journal.policyInference)
  assert.deepEqual(journal.reader,prior.provenance.reader)
  const pairs=lines(gunzipSync(read(join(replay,'pairs.jsonl.gz'),journal.files['pairs.jsonl.gz']))).map(JSON.parse)
  const roster=new Map(pairs.map(p=>[p.pair,p]))
  assert.equal(roster.size,pairs.length)
  const plans=gunzipSync(read(join(base,'plans.jsonl.gz'),journal.sourceFiles['plans.jsonl.gz']))
  assert.equal(sha(plans),journal.plans)
  const planned=lines(plans)
  const rawHash=createHash('sha256'),seen=new Set(),byKind={}
  let count=0
  for(const packet of journal.packets){
    const index=packet.packet
    const name='contrast-'+index
    const header=json(join(replay,name+'.json'),journal.files[name+'.json'])
    assert.equal(packet.sourceHash,header.sourceHash)
    const bytes=gunzipSync(read(join(replay,name+'.jsonl.gz'),journal.files[name+'.jsonl.gz']))
    assert.equal(sha(bytes),packet.raw)
    assert.equal(sha(bytes),header.raw)
    rawHash.update(bytes)
    const rows=lines(bytes)
    assert.equal(rows.length,100)
    let kept=0
    for(const [offset,line] of rows.entries()){
      const record=JSON.parse(line)
      const {id,kind,parent,writer,accepted}=record
      const plan=JSON.parse(planned[index*100+offset]),pair=roster.get(record.pair)
      assert(!seen.has(id))
      seen.add(id)
      assert(writer===packet.writer&&id===plan.id&&kind===plan.kind&&parent===plan.family)
      assert(pair.packet===index&&pair.family===parent&&id===pair[kind+'Id']&&accepted===pair[kind])
      assert(['remark','edit'].includes(kind)&&plan.split==='train')
      if(!accepted){add(skipped,'contrasts96/rejected/'+kind);continue}
      kept++
      if(pair.split!=='train'){add(skipped,'contrasts96/reserved/'+kind);continue}
      const [turn]=record.turns
      assert(record.turns.length===1&&turn.verified&&turn.syntax&&turn.start&&turn.exchange)
      assert.equal(turn.focus,plan.focus)
      const tx=plan.proof.transaction
      assert.equal(turn.after,tx.effect)
      assert.equal(turn.nextFocus,tx.focus)
      assert.equal(plan.trail.length,1)
      assert.deepEqual(turn.calls.map(c=>c.type),tx.calls.map(c=>c.type))
      assert.equal(tx.changed,kind==='edit')
      if(kind==='remark'){
        assert.equal(tx.before,tx.effect)
        assert.equal(turn.focus,turn.nextFocus)
        assert.deepEqual(turn.calls,[{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}])
      }else{
        assert.notEqual(tx.before,tx.effect)
        assert(turn.calls.at(-1).type.startsWith('tool.draw-'))
        assert(turn.calls.slice(0,-1).every(c=>c.type==='tool.draw-find'))
        assert.equal(plan.trail[0].intents.length,1)
      }
      const p=projection(turn)
      add(byKind,kind)
      count++
      append('contrasts96/'+id,parent,writer,'contrasts96',turn.syntax,p,Array(p.units.length-1).fill(0),
        {kind,pair:pair.pair,complete:pair.status==='complete',packet:index,offset,receipt:sha(line),effect:turn.after})
    }
    assert.equal(kept,packet.verified)
  }
  assert.equal(seen.size,planned.length)
  assert.equal(rawHash.digest('hex'),journal.raw)
  assert.equal(count,collection.rows)
  assert.deepEqual(byKind,collection.counts.byKind)
}

function partial(){
  const checked=new Map()
  let menu
  for(let part=0;part<parts;part++){
    const prefix='verified-'+part+'-'+parts
    const head=read(join(work,prefix+'.json'))
    const info=JSON.parse(head)
    assert(info.part===part&&info.parts===parts&&info.script===identity)
    assert.deepEqual(info.reader,prior.provenance.reader)
    assert.deepEqual(info.pins,pins)
    menu??=info.menu
    assert.equal(info.menu,menu)
    const bytes=gunzipSync(read(join(work,prefix+'.jsonl.gz'),info.compressed))
    assert.equal(sha(bytes),info.raw)
    const rows=lines(bytes)
    assert.equal(rows.length,info.records)
    let verified=0,attempts=0,passed=0
    for(const [offset,line] of rows.entries()){
      const proof=JSON.parse(line)
      assert.equal(proof.index,part+offset*parts)
      assert(!checked.has(proof.index))
      assert.equal(proof.verified,proof.paths.some(p=>p.verified))
      for(const path of proof.paths){
        attempts++
        if(path.verified)passed++
        else assert(path.error)
      }
      if(proof.verified)verified++
      checked.set(proof.index,{proof,receipt:sha(line)})
    }
    assert(verified===info.verified&&attempts===info.attempts&&passed===info.passed)
    shards.push({prefix,header:sha(head),raw:info.raw,compressed:info.compressed,
      records:info.records,verified,attempts,passed})
  }
  for(const {a,row,schema,source} of records()){
    const {proof,receipt}=checked.get(source.index)
    checked.delete(source.index)
    for(const [field,value] of Object.entries(source))assert.deepEqual(proof[field],value)
    add(partials,'candidates')
    add(partials,'partitions',source.choices.length)
    add(partials,'gaps',source.labels.length)
    add(partials,'uncertain',source.labels.filter(x=>x===null).length)
    if(proof.intact){
      assert.equal(proof.intact.start,row.expectedStart)
      assert.equal(proof.intact.after,row.afterDigest??hash(row.after))
      assert.deepEqual(proof.paths.map(p=>p.cuts),source.choices)
    }else assert(proof.error&&!proof.verified)
    if(!proof.verified){
      add(skipped,proof.intact?'partial98/noEquivalentPath':'partial98/intactFailed')
      add(partials,'unverifiedGaps',source.labels.length)
      continue
    }
    const valid=proof.paths.filter(p=>p.verified)
    for(const path of valid){
      assert.equal(path.groups.length,a.goals.length)
      let first=0
      for(const [j,g] of path.groups.entries()){
        assert.equal(g.first,first)
        assert.equal(g.last,path.cuts[j]??a.units)
        assert.deepEqual(g.indices,a.goals[j].calls)
        assert(g.events&&g.reply&&g.after&&g.start)
        assert(g.context.condition==='input4'&&!!g.context.history===!!first)
        first=g.last
      }
      assert.equal(path.groups.at(-1).after,proof.intact.after)
      assert.equal(path.groups.at(-1).focus,proof.intact.focus)
    }
    add(partials,'verified')
    add(partials,'verifiedPaths',valid.length)
    // A disputed cut remains unlabelled even if one possible execution failed.
    // Failure to rebind a pointer in a fragment is not a semantic annotation.
    if(source.labels.every(t=>t===null))add(partials,'allMaskedGaps',source.labels.length)
    const id='partial98-'+hash([a.source,a.index,row.id])
    append(id,row.parent,row.writer,'partial98',row.syntax,schema,source.labels,
      {kind:'ordered-edits',pack:a.source,row:a.index,index:source.index,receipt,
        assignment:source.assignment,input:source.input,candidates:source.choices.length,verified:valid.length})
  }
  assert.equal(checked.size,0)
}

existing()
pairs96()
if(!check)partial()
const report={manifest:pins.circuit,screen:pins.screen,pins,files,examples:episodes.size,families:families.size,
  counts,bySource,byWriter,contrasts,partials,skipped,shards,
  exactSyntaxAcrossInternalFolds:repeated.size,
  method:'SOP neighbours from syntaxCircuits. Only boundary92 structure enters the classifier. Masked gaps have no target.',
  fold:'First eight SHA-256 hex digits of the original parent family modulo five. Zero is internal development.',
  scope:'Committed training witnesses. No model predictions. Authored means recorded free writer rather than codex-grammar.'}
if(!check){
  assert.equal(raw.length,episodes.size)
  const bytes=gzipSync(raw.join(''))
  report.raw=sha(bytes)
  mkdirSync(here,{recursive:true})
  writeFileSync(dest,bytes,{flag:'wx'})
  writeFileSync(meta,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}
console.log({examples:report.examples,families:report.families,bySource,contrasts,partials,
  skipped,exactSyntaxAcrossInternalFolds:repeated.size,raw:report.raw})
