// Fixed training roster only. The inherited schedule contains earlier
// exposure to development themes. Do not reuse those families in this study.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {join,dirname,basename} from 'node:path'
import {fileURLToPath} from 'node:url'

export const root=fileURLToPath(new URL('../../../',import.meta.url))
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
export const digest=obj=>sha(JSON.stringify(obj))
export const hash=path=>sha(readFileSync(path))
export function immutable(file,bytes){
  mkdirSync(dirname(file),{recursive:true})
  if(existsSync(file))assert.equal(hash(file),sha(bytes),'Frozen output differs '+file)
  else writeFileSync(file,bytes,{flag:'wx'})
  return sha(bytes)
}

const sources={
  'pairs96/packs.json':'7d76527d93cbf3a40f8074967609eeea6a4cc4d851e392068173010652aef6ea',
  'sketch127/packs.json':'d586ce490a5068bf77dce50fb659fec8860fef963e9c5b6e5020d0c8d0bce4c8',
  'sketch127/schedule.json':'c851906817202c3164a23b1f92e63ffc95b5c4407b1707ee84d62dcd2b815c57'
}

export function roster(){
  const inputs={}
  const load=(key,expected)=>{
    const raw=readFileSync(join(root,key))
    assert.equal(sha(raw),expected,key)
    inputs[key]=expected
    return raw.toString()
  }
  const [origin,fold,schedule]=Object.entries(sources).map(([id,hash])=>
    JSON.parse(load('tests/lineage/simulation/'+id,hash)))
  assert.equal(origin.header,fold.header)
  assert.deepEqual(origin.reader,fold.reader)
  const eligible=new Set(Object.keys(fold.families))
  const excluded=new Set([...fold.excludedParents,...fold.developmentParents])
  const report={retained:0,all:0,excludedFamilies:0,singleton:0,blank:0,nonempty:0}
  const pairs=new Map()
  let config
  for(const [key,source] of Object.entries(origin.sources)){
    assert.deepEqual(source,schedule.sources[key])
    const current=JSON.parse(load('runs/'+key+'/input4.json',source.metadata))
    if(config)assert.deepEqual(config,current.menu)
    config=current.menu
    const sourceName='runs/'+basename(key)+'/scene.jsonl'
    const rows=load(sourceName,source.accepted).trimEnd().split('\n')
    assert.equal(rows.length,source.rows)
    for(const [line,s] of rows.entries()){
      const r=JSON.parse(s)
      assert.equal(r.split,'train')
      if(!r.cell.startsWith('node/'))continue
      report.all++
      if(excluded.has(r.parent)){report.excludedFamilies++;continue}
      assert(eligible.has(r.parent))
      if(!r.pairComplete){report.singleton++;continue}
      assert.equal(r.pairStatus,'complete')
      assert.equal(r.calls.length,1)
      assert(!r.history.length&&r.sourceOrder.length&&r.expectedStart)
      assert(['edit','remark'].includes(r.kind))
      if(!pairs.has(r.pair))pairs.set(r.pair,{id:r.pair,parent:r.parent})
      const group=pairs.get(r.pair)
      assert(!group[r.kind]&&group.parent===r.parent)
      group[r.kind]={row:r,source:{key,line,id:r.id,hash:sha(s)}}
      report.retained++
    }
  }
  for(const {edit:{row:e},remark:{row:r}} of pairs.values()){
    assert.equal(e.calls[0].type,'tool.draw-node')
    assert.deepEqual(r.calls,[{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}])
    assert.equal(e.focus,r.focus)
    assert.deepEqual(e.scene,r.scene)
    assert.equal(e.cell,r.cell)
    report[e.scene.objects.length?'nonempty':'blank']++
  }
  assert.deepEqual(report,{retained:182,all:255,excludedFamilies:72,singleton:1,blank:24,nonempty:67})
  assert.equal(pairs.size,91)
  assert.equal(config.currentSlots,undefined)
  const domains=['tool.draw-find','tool.draw-node'].map(k=>config.domain[config.ops.indexOf(k)][0])
  assert.deepEqual(domains[0],domains[1])
  return {inputs,reader:origin.reader,config,pairs:[...pairs.values()],report}
}
