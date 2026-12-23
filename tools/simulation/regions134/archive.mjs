// The control used the identical runner and editor. Only the variant
// declarations, one inactive switch and unused gate files may differ.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {load,header,sha,hash,json,packets,study,split,collection}
  from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/networks115/io.mjs'
import {hashObject,paths100,bench,project} from './files.mjs'

const registry='tools/simulation/shared93/variants.mjs'
const original='3ecb9ddb59e18e85d22168c5cdc223c0bb2f1585f5e93a92b6c6c5680227baf1'
const updated='66de21fa8e4fe863ddaf1ef1edd474d0f33eb4c32d655bbf43048c2a58132c34'
const controlKey='1cfd1c5d64da98b0f85ea3fa7811e9420d534becbc99876029f0f98ecba040df'
const inputProof='30ac82a1ce75073e1d0e1c4dda314d180ca6da988289e268ccb85801700a4f7f'
const active=path=>new URL('wireVM-webmeet/'+path,project)
const names={B:'joint93',I:'regionwhole134',C:'regionparts134',N:'barelabels135'}
const directories={B:'paths100-joint93-control123',I:'paths100-regionwhole134',
  C:'paths100-regionparts134',N:'paths100-barelabels135'}
const gate=['tools/simulation/boundary92/project.mjs','tools/simulation/boundary92/features.mjs',
  'tools/simulation/boundary92/scorer.mjs','tests/lineage/simulation/boundary92/inputs.json',
  'tests/lineage/simulation/boundary92/fit.json','tests/lineage/simulation/boundary92/weights.json']

export function diff(){
  const additions=[
    "    regionwhole134:{base:'intact',lookup:true},",
    "    regionparts134:{base:'components',lookup:true},",
    "    barelabels135:{base:'boundary',lookup:true,name:false},",
    '  if(description.name===false)runtime.host.parameterRules.name=false']
  const raw=readFileSync(active(registry),'utf8')
  assert.equal(sha(raw),updated,'Use the archived registry revision')
  let reduced=raw
  for(const line of additions){
    assert.equal(reduced.split(line+'\n').length,2)
    reduced=reduced.replace(line+'\n','')
  }
  assert.equal(sha(reduced),original)
  return {registry,original,updated,additions}
}

function expected(control,k){
  const e=structuredClone(control)
  if(k!=='B')e.sources[registry]=updated
  if(k==='I'||k==='C'){
    for(const path of gate){
      assert(e.sources[path])
      delete e.sources[path]
    }
    e.projection={base:k==='I'?'intact':'components',lookup:true}
    e.circuits=k==='C'
  }
  if(k==='N'){
    e.rules=e.rules.filter(rule=>rule!=='name')
    e.projection.name=false
  }
  e.variant=names[k]
  return e
}

export function open(root){
  const cache=join(root,'cache')
  const proof={study,split,collection,inputProof,diff:diff(),runs:{}}
  let control,source
  const runs={}
  for(const [symbol,run] of Object.entries(directories)){
    const location=join(root,run)
    const scores=join(root,'report-'+run)
    const file=join(scores,'summary.json'),s=json(file)
    assert(s.study===study&&s.split===split&&s.collection===collection)
    assert(s.allPackets&&s.oneCurrent&&!s.incomplete)
    assert.equal(s.assigned,2307)
    assert.equal(s.families,69)
    assert.equal(s.markdown,hash(join(scores,'report.md')))
    assert.equal(s.packets.length,100)
    assert.equal(hashObject(s.packets.map(p=>[p.input,p.label])),inputProof)
    const policies=Object.entries(s.policies.current)
    assert.equal(policies.length,1)
    const [[digest,policy]]=policies
    assert.equal(hashObject(policy),digest)
    if(symbol==='B'){
      assert.equal(digest,controlKey)
      assert.equal(policy.stage,'paths100')
      assert.equal(policy.weights,paths100)
      assert(policy.mode==='wireVSS'&&policy.actualPredictions&&!policy.teacherForcing)
      assert.equal(policy.sources[registry],original)
      assert.deepEqual(policy.rules,['arrow','lookup','name','property','size'])
      assert.deepEqual(policy.projection,{base:'boundary',lookup:true})
      control=proof.control=policy
      source=proof.scorer=s.source
      for(const [path,pin] of Object.entries(source.dependencies))assert.equal(hash(active(path)),pin,path)
      for(const [path,pin] of Object.entries({...policy.code,...source.code}))
        assert.equal(hash(new URL('networks115/'+path,bench)),pin,path)
    }
    assert.deepEqual(policy,expected(control,symbol),symbol+' policy diff')
    assert.deepEqual(s.source,source)
    proof.runs[symbol]={run,report:hash(file),policy:digest,rules:policy.rules,
      projection:policy.projection,absentGateFiles:gate.filter(path=>!policy.sources[path])}
    runs[symbol]={location,scores,s,digest,policy}
  }
  function* rows(){
    const seen=new Set()
    for(const index of packets()){
      const input=load(cache,index,'input'),label=load(cache,index,'grade')
      const ih=hash(header(cache,index,'input')),lh=hash(header(cache,index,'grade'))
      assert.equal(input.meta.grade,label.meta.raw)
      for(const m of [input.meta,label.meta]){
        assert.equal(m.study,study)
        assert.equal(m.split,split)
        assert.equal(m.collection,collection)
        assert.deepEqual(m.reader,control.reader)
      }
      assert.equal(input.rows.length,label.rows.length)
      const packet={}
      for(const [k,{location,scores,s,digest,policy}] of Object.entries(runs)){
        const pi=s.packets[index]
        assert.equal(index,pi.index)
        assert.equal(pi.input,ih)
        assert.equal(pi.label,lh)
        assert.equal(pi.policy,digest)
        assert.equal(pi.run,hash(header(location,index,'actual')))
        assert.equal(pi.score,hash(header(scores,index,'score')))
        const a=load(location,index,'actual'),g=load(scores,index,'score')
        for(const {meta:m,rows} of [a,g]){
          assert.equal(m.study,study)
          assert.equal(m.split,split)
          assert.equal(m.input,ih)
          assert.equal(rows.length,pi.n)
          assert.equal(rows.length,input.rows.length)
        }
        assert.deepEqual(a.meta.policy,policy)
        assert.deepEqual(g.meta.source,source)
        assert.equal(g.meta.label,lh)
        assert.equal(g.meta.run,pi.run)
        assert.equal(g.meta.policy,digest)
        assert.equal(g.meta.raw,pi.raw)
        packet[k]={a:a.rows,g:g.rows}
      }
      for(const [offset,q] of input.rows.entries()){
        const p=label.rows[offset]
        assert.equal(p.id,q.id)
        assert(!seen.has(p.id))
        seen.add(p.id)
        const runs={}
        for(const [k,{a,g}] of Object.entries(packet)){
          const s=g[offset],r=a[offset]
          assert.equal(q.id,r.id)
          for(const key of ['id','family','program','kind','edits','graph','parts'])assert.equal(s[key],p[key])
          if(s.current.observed)assert(r.whole.invoked&&r.whole.scene&&r.whole.steps.length)
          runs[k]={actual:r.whole,grade:s.current}
        }
        yield {index,offset,q,p,runs}
      }
    }
    assert.equal(seen.size,2307)
  }

  function verify(tables){
    for(const [k,{s}] of Object.entries(runs)){
      for(const group of ['all','edit','noEdit']){
        const t=tables[group],saved=s.current[group]
        assert.equal(t.assigned,saved.assigned)
        for(const [field,n] of Object.entries(t.totals[k])){
          if(Object.hasOwn(saved,field))assert.equal(n,saved[field],group+' '+k+' '+field)
        }
      }
    }
  }
  return {proof,rows,verify}
}
