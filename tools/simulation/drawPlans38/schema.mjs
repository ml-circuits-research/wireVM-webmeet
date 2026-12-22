// A regression probe, separate from every training input and model evaluation.
// --comparison exercises the archived version and a one-line proposed change in a local module copy.
// Without that flag the installed loader itself must pass the regression.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,symlinkSync,writeFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {openModel,dataset} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {validateWire} from '../../../wireVMTools/common/sop-world-instance.mjs'
import stateSchema from '../../../wireVMTools/common/state-profile.mjs'
import {policy} from '../arms.mjs'
import {readReply,closeReader} from '../exchanges/reader.mjs'
import {digest,load,file} from '../backward31/core.mjs'
import {lineage} from './menu.mjs'
import {publish,runRoot} from './pool.mjs'

process.env.DRAW_STUDY='schema'
const {valid,source}=await import('./records.mjs')
const compare=process.argv.includes('--comparison')
const root=fileURLToPath(new URL('../../../',import.meta.url))
const schema=new URL('drawFill39/',lineage)
const filename=join(root,'wireVMTools/common/restore-menu.mjs')
const installed=readFileSync(filename,'utf8')
const before='[data.catalog?.sessionProfile,data.host?.sessionProfile]'
const after='[data.catalog?.sessionProfile,data.host?.sessionProfile,data.initial?.profile]'
const archived=installed.replace(after,before)
const proposed=archived.replace(before,after)
const keys=['startcap','endcap','routing']
const issues=Object.fromEntries(keys.map(k=>[k,0]))
const labels=existsSync(file(source+'messages.jsonl'))?new Map(load(source+'messages.jsonl').map(m=>[m.id,m])):null
function moduleCopy(loader){
  // Only the imports linking release -> runtime -> restore-menu need local copies.
  // Each other import is a link to the original source, with no download or file changes.
  assert.notEqual(proposed,archived)
  const local=fileURLToPath(new URL('../drawSchema39/isolated-'+digest(loader).slice(0,12)+'/',runRoot))
  function tree(dir,modified){
    const src=join(root,dir),dest=join(local,dir)
    mkdirSync(dest,{recursive:true})
    for(const file of readdirSync(src)){
      const path=join(dest,file)
      if(modified.includes(file)){
        const code=file==='restore-menu.mjs'?loader:readFileSync(join(src,file),'utf8')
        if(!existsSync(path))writeFileSync(path,code,{flag:'wx'})
        assert.equal(readFileSync(path,'utf8'),code)
      }else if(!existsSync(path))symlinkSync(join(src,file),path)
    }
  }
  tree('models/common',['release.mjs','runtime.mjs'])
  tree('wireVMTools/common',['restore-menu.mjs'])
  for(const peer of ['models/index.mjs','wireVMTools/index.mjs','wireVMTools/profiling']){
    if(!existsSync(join(local,peer)))symlinkSync(join(root,peer),join(local,peer))
  }
  process.env.SOP_LLM_DATASET=dataset
  return import(pathToFileURL(join(local,'models/common/release.mjs')))
}
function validate(active,w){
  const c=active.host
  let state=start(w.scene)
  for(const turn of w.history){
    const tx=begin(c,active.parse,state,[],turn.provided)
    for(const call of turn.calls)tx.step(call)
    state=tx.finish().session
  }
  const tx=begin(c,active.parse,state,[],w.provided)
  const events=tx.step(w.call)
  const result=tx.finish()
  assert.deepEqual(result.session.scene,w.direct.goal)
  const map=new Map([...active.lib.config.public,...tx.inputs,...tx.state,...events].map(w=>[w.id,w]))
  try{
    for(const event of events)validateWire(active.lib.profile,event,map)
    return null
  }catch(e){return e.message}
}
async function actual(active,w){
  const m=labels.get(w.id)
  if(!m.say||(m.prior??[]).length!==w.history.length)return 'missing'
  const plans=[...w.history,w.direct],turns=[...m.prior??[],m.say]
  let state=start(w.scene)
  for(const [k,say] of turns.entries()){
    let remembered
    try{
      const syntax=sentences(await readReply(say))
      const calls=plans[k].calls
      const tx=request(active,state,syntax)
      for(const c of calls){
        wireTarget(active.lib.config,tx.enc,c)
        await tx.step(c)
      }
      wireTarget(active.lib.config,tx.enc,null)
      remembered=await active.remember({...tx.finish(),observations:tx.observations,calls})
    }catch(error){return error.message}
    assert.deepEqual(remembered.session.scene,plans[k].goal)
    assert.equal(remembered.presentation.text,plans[k].reply)
    state=remembered.session
  }
  return null
}
async function check(loader,expectLegacy){
  const {runtime}=await loader('wireVSS',{weights:false,observer:'typed'})
  runtime.inputCondition='input4'
  const active=await policy(runtime,'frozen')
  try{
    const schema=active.lib.profile.fields['draw.view']
    for(const k of keys){
      assert(!stateSchema.fields['draw.view'][k].required)
      if(expectLegacy)assert.equal(schema[k],undefined)
      else assert.deepEqual(schema[k],stateSchema.fields['draw.view'][k])
    }
    const results=[]
    for(const w of valid){
      const invalid=validate(active,w)
      if(expectLegacy){
        assert(keys.some(k=>invalid==='Invalid field '+k))
        issues[invalid.split(' ').at(-1)]++
      }else assert.equal(invalid,null)
      results.push({id:w.id,typed:invalid,...(labels?{author:await actual(active,w)}:{})})
    }
    const {ops,slots,domain,classes,public:catalog,dataset}=active.lib.config
    return {menu:digest({ops,slots,domain,classes,catalog,dataset}),results}
  }finally{await runtime.lib.close()}
}
try{
  const first=await check(compare?(await moduleCopy(archived)).openModel:openModel,compare)
  if(compare){
    const second=await check((await moduleCopy(proposed)).openModel,false)
    assert.equal(first.menu,second.menu)
    assert.equal(readFileSync(filename,'utf8'),installed)
    const summary={menu:first.menu,source:digest(archived),candidate:digest(proposed),blocked:issues,typed:valid.length}
    const rows=first.results.map((row,i)=>{
      const other=second.results[i]
      assert.equal(row.id,other.id)
      return {id:row.id,original:row.typed,isolated:other.typed,before:row.author,after:other.author}
    })
    if(labels){
      const known=rows.filter(r=>r.before?.startsWith('Invalid field '))
      assert(known.length)
      assert(known.every(r=>r.after===null))
      assert(rows.filter(r=>!r.before?.startsWith('Invalid field ')).every(r=>r.before===r.after))
      summary.eligible=known.length
      summary.unreachable=rows.length-known.length
    }
    const name=labels?'schema-probe':'schema-probe-typed'
    publish(name+'.json',JSON.stringify({summary,rows},null,2)+'\n',schema)
    console.log(summary)
  }else{
    const expected=JSON.parse(readFileSync(new URL('schema-probe.json',schema),'utf8'))
    assert.equal(expected.summary.menu,first.menu)
    assert.equal(expected.summary.typed,first.results.length)
    assert.deepEqual(first.results,expected.rows.map(r=>({id:r.id,typed:r.isolated,author:r.after})))
    console.log('Installed loader matches all recorded typed and author results.',valid.length)
  }
}finally{await closeReader()}
