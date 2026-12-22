import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {all} from '../../../wireVMTools/common/wires.mjs'
import {render,verifyImage} from '../../../wireVMTools/diagram/svg.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {encodeCircuit} from '../../../models/common/encoder.mjs'
import {menu,classes,catalog,lineage} from '../drawPlans38/menu.mjs'
import {specimen,tool,withValue} from '../drawPlans38/world.mjs'
import {board,goal} from '../drawPlans38/briefs.mjs'
import {rng,shuffled,digest} from '../backward31/core.mjs'

const cfg={...menu,classes,public:catalog}
const rows=readFileSync(new URL('drawPlans38/rows.jsonl',lineage),'utf8').trimEnd().split('\n').map(JSON.parse)
const valid=rows.filter(row=>row.valid&&!['startcap','endcap','routing'].includes(row.subtype.property))
const pool=Map.groupBy(valid,row=>row.key)
const selector=new Set(['all','pair','include'])
const question=new Set(['find','count','inventory','help','examples','inspect','export','ask','ask-link'])
const pick=(a,r)=>a[r(a.length)]
function requireThat(ok,msg){
  if(!ok)throw Error(msg)
}
const visual=scene=>digest([scene.objects,scene.bars])
const lookup=(scene,id)=>scene.objects.find(o=>o.id===id)
const choices=['plain and direct','polite question','give some context','speaking on a call',
               'casual fragment','brief design note','rushed teammate','say it in two sentences']
const manner=['name the objects','try a unique colour','try a position or endpoints','refer to the active object',
  'quote the exact name','quote the exact name','use your own phrasing','use a pronoun if clear']
function brief(id,parent,scene,focus,goals,mode,primary,newObject){
  const initial=board(scene)
  if(focus)initial.active=lookup(scene,focus).label
  const ref=primary?manner[mode]:'natural language'
  const voice=pick(choices,rng(id+'/voice'))
  return {id,parent,board:initial,goals,brief:voice+', '+ref,
    ...(newObject?{also:'The second part concerns the item just created. Use a natural reference to it.'}:{})}
}
function choose(pattern,letter,rowKey,r){
  const candidates=pool.get(rowKey)
  const groups=Map.groupBy(candidates,row=>row.subtype.property)
  const options=pick([...groups.values()],r)
  const action=options[0].op.slice('tool.draw-'.length)
  const same=new Set(Object.entries(pattern.ids).filter(([k])=>k[0]===letter).map(([,i])=>i)).size===1
  const allowed=options.filter(row=>{
    if(['arrow','pair','swap','place'].includes(action))return (row.identity==='same')===same
    if(action==='find'&&letter==='a')return row.subtype.query==='several'
    if(action==='ask-link')return ['to','from'].includes(row.subtype.problem)
    if(action==='ask'&&pattern.first==='find')return row.subtype.problem==='which'
    if(action==='ask'&&pattern.first!=='find')return row.subtype.problem!=='which'
    return true
  })
  assert(allowed.length)
  return pick(allowed,r)
}
export function attempt(runtime,p,index,v,trial,log){
  const c=runtime.host
  const parent=p.id,id=parent+'-'+v
  const r=rng(id+'/'+trial)
  const pattern=[p.first,p.second]
  const mode=v
  const selected=p.types.map((key,j)=>choose(p,'ab'[j],key,r))
  const recipes=selected.map((row,j)=>{
    const seed=100000+(index*1000+trial*16+j*8+v)
    return specimen(c,row,seed)
  })
  const scene=recipes[0].scene
  log.recipes=recipes.map(x=>x.id)
  if(!scene.bars.length&&recipes[1].scene.bars.length)scene.bars=recipes[1].scene.bars
  if(p.first==='all'&&p.second==='group')scene.objects=scene.objects.filter(o=>o.kind!=='group')
  const grouped=new Set(scene.objects.flatMap(o=>o.members??[]))
  const free=shuffled(scene.objects.filter(o=>o.kind==='node'&&!grouped.has(o.id)),r)
  const nodes=shuffled(scene.objects.filter(o=>o.kind==='node'),r)
  const nodeOrder=trial%2===0?[...free,...nodes.filter(o=>grouped.has(o.id))]:nodes
  const options={'draw.node':nodeOrder,'draw.group':shuffled(scene.objects.filter(o=>o.kind==='group'),r),
    'draw.edge':shuffled(scene.objects.filter(o=>o.kind==='edge'),r)}
  const bindings=new Map(),kinds=new Map()
  const entry=(j,slot)=>p.ids['ab'[j]+'.'+slot]
  for(const [key,idx] of Object.entries(p.ids)){
    const [letter,slot]=key.split('.')
    const row=selected['ab'.indexOf(letter)]
    const kind=row.types[row.slots.indexOf(slot)]
    if(kinds.has(idx))assert.equal(kinds.get(idx),kind)
    else{
      kinds.set(idx,kind)
      if(kind!=='draw.selection'){
        const candidate=options[kind].find(o=>![...bindings.values()].includes(o.id))
        requireThat(candidate,'not enough distinct objects')
        bindings.set(idx,candidate.id)
      }
    }
  }
  const primary=lookup(scene,bindings.values().next().value)
  const focus=mode===3&&primary&&p.first!=='select'?primary.id:''
  if(primary&&(mode===4||mode===5)){
    const source=Object.keys(mode===4?c.ink:c.book.primitives).filter(n=>!scene.objects.some(o=>o.label===n))
    primary.label=pick(source,r)
  }
  if(p.first==='find'){
    const two=free.filter(o=>o.id!==primary?.id)
    two[1].colour=two[0].colour
  }
  const controls=new Map()
  for(const item of recipes)for(const w of item.provided)if(w.type==='vm.value')controls.set(w.id,w)
  for(const j of [0,1])if(pattern[j]==='find'){
    const item=recipes[j]
    const kind=selected[j].subtype.query
    if(kind==='none')continue
    const chosen=free.find(o=>o.id!==primary?.id)
    const w=withValue(kind==='label'?chosen.label:chosen.colour)
    controls.delete(item.call.args.query)
    item.call.args.query=w.id
    controls.set(w.id,w)
  }
  const provided=[...controls.values()]
  log.scene=digest(scene)
  log.stage='start'
  verifyImage(c,scene,render(c,scene))
  const state={...start(scene),focus}
  const tx=begin(c,runtime.parse,state,[],provided)
  const enc=encodeCircuit(cfg,tx.state,tx.inputs)
  const calls=[],goals=[],indices=[],selections=new Map()
  log.calls=calls
  function step(q,row){
    log.stage='pointers'
    calls.push(q)
    const tgt=wireTarget(cfg,enc,q)
    const kinds=tgt.slice(2).filter(i=>i>=0).map(i=>classes[enc.types[i]])
    if(row)assert.deepEqual(kinds,row.types)
    log.stage='step'
    const events=tx.step(q)
    enc.add(events)
    const out=events.find(w=>w.type==='draw.selection')
    if(out)selections.set(out.id,{scope:q.type==='tool.draw-all'?'all':'pair',members:all(out,'member')})
    return out?.id
  }
  // Prepare any independent selection arguments before the two adjacent target operations.
  let carry=null
  for(const [idx,kind] of kinds){
    if(kind!=='draw.selection')continue
    if(selector.has(p.first)&&(entry(1,'members')===idx||entry(1,'selection')===idx)){
      requireThat(idx!==entry(0,'selection'),'second reuses prior selection, leaving first unused')
      carry=idx
      continue
    }
    const omit=[entry(0,'member'),entry(1,'member')].map(k=>bindings.get(k))
    const two=shuffled(free.filter(o=>!omit.includes(o.id)),r)
    requireThat(two.length>=2,'not enough free members')
    let [first,second]=two.map(o=>o.id)
    if([...selections.values()].some(s=>s.members.includes(first)&&s.members.includes(second))){
      requireThat(two.length>=3,'not enough distinct subsets')
      second=two[2].id
    }
    bindings.set(idx,step(tool('pair',{first,second})))
  }
  let added=null
  for(const j of [0,1]){
    const item=recipes[j],row=selected[j],op=pattern[j]
    // Some singleton recipes reuse a constant revision object. Each step owns its arguments.
    const q=structuredClone(item.call)
    const before=tx.projection
    const args=q.args
    if(args.revision)args.revision=before.revision
    for(const key of row.slots){
      const i=entry(j,key)
      if(i!==undefined){
        assert(bindings.get(i))
        args[key]=bindings.get(i)
      }
    }
    if(op==='arrow')requireThat(!before.scene.objects.some(o=>o.start===args.from&&o.end===args.to),'duplicate directed arrow')
    indices.push(calls.length)
    const sel=step(q,row)
    const next=tx.projection
    if(j===0&&carry!==null)bindings.set(carry,sel)
    if(sel){
      if(j===1){
        const axis=pick(['row','column','grid','ring','hub'],r)
        const members=selections.get(sel)
        step(tool('layout',{members:sel,axis:'p.'+axis}))
        goals.push({arrangement:axis,nodes:members.scope==='all'?'all':members.members.map(id=>lookup(next.scene,id).label)})
      }
      continue
    }
    if(!question.has(op)&&op!=='select')requireThat(visual(before.scene)!==visual(next.scene),'unchanged drawing')
    if(op==='select')requireThat(before.focus!==next.focus,'already active')
    if(j===0&&v%2===1){
      const created=next.scene.objects.find(o=>!lookup(before.scene,o.id))
      if(created){
        const used=new Set(Object.entries(p.ids).filter(([k])=>k.startsWith('a.')).map(([,idx])=>idx))
        const targets=[...kinds.keys()].filter(i=>!used.has(i)&&kinds.get(i)==='draw.'+created.kind)
        if(targets.length){
          added=created.id
          bindings.set(pick(targets,r),added)
        }
      }
    }
    log.stage='objective'
    const data={before,call:q,provided,selection:selections.get(args.members),direct:{goal:next.scene,calls:[q]}}
    goals.push(goal(data,row))
  }
  log.stage='finish'
  const result=tx.finish()
  const {scene:after,focus:afterFocus,pending}=result.session
  assert.equal(indices[1],indices[0]+1)
  assert.equal(new Set(bindings.values()).size,kinds.size)
  if(p.first==='find'){
    requireThat(pending?.[2]?.length>1,'no ambiguity')
    const criterion=goals.shift().criterion
    goals[0].ambiguousColour=criterion
  }
  if(!selector.has(p.first)&&!question.has(p.first)&&p.first!=='select'){
    log.stage='effect'
    requireThat(visual(scene)!==visual(after),'no net effect')
    if(!added&&!question.has(p.second)){
      let alt
      try{
        const omit=begin(c,runtime.parse,state,[],provided)
        for(const [i,q] of calls.entries()){
          if(i===indices[0])continue
          const a=structuredClone(q)
          if(a.args.revision)a.args.revision=omit.projection.revision
          omit.step(a)
        }
        alt=omit.projection.scene
      }catch{}
      requireThat(!alt||visual(alt)!==visual(after),'first change superseded')
    }
  }
  if(p.first==='select')requireThat(afterFocus===calls[indices[0]].args.target,'selection not retained')
  if(selector.has(p.second))requireThat(visual(after)!==visual(scene),'no net layout')
  const visible=brief(id,parent,scene,focus,goals,mode,primary,added)
  const form=calls.length===2?'direct':'extended'
  return {id,parent,split:'train',form,trial,provided,scene,focus,history:[],calls,indices,added,
      after,afterFocus,pending,reply:result.response,image:result.svg?digest(result.svg):null,brief:visible}
}
