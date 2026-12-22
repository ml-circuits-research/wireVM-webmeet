// Offline training only. Never imported by a runtime policy. Match against the
// annotated object, never infer an action from a visitor's utterance.
import {isDeepStrictEqual as equal} from 'node:util'
import {createHash} from 'node:crypto'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {all,get} from '../../../wireVMTools/common/wires.mjs'
import {dump} from '../../../wireVMTools/common/state.mjs'
import {guard} from '../relabel57/guard.mjs'
import {findObjects} from '../../../wireVMTools/diagram/lookup.mjs'
const digest=calls=>createHash('sha256').update(JSON.stringify(calls)).digest('hex')
const find='tool.draw-find'
const unique=(hit,id)=>hit.status==='found'&&equal(hit.objects,[id])
export async function relabel(active,state,syntax,calls,original,utterance){
  const objects=new Map(state.scene.objects.map(o=>[o.id,o]))
  const refs=calls.flatMap(({args},i)=>Object.entries(args).filter(([,v])=>objects.has(v)).map(([role,id])=>({i,role,id})))
  const originalLabels=digest(calls)
  if(!refs.length)return {audit:{originalLabels,refs:0},...original}
  const reject=reason=>({...original,audit:{originalLabels,refs:refs.length,reason}})
  const tx=request(active,state,syntax),cfg=active.lib.config
  const queries=tx.inputWires.filter(w=>w.type==='vm.value').map(w=>({query:w.id,text:get(w,'text')}))
  // A value already assigned to a different role (e.g. destination colour)
  // is not evidence for selecting the subject of an edit.
  // An earlier fit is reproducible through the explicitly named archive option.
  // All new training labels require the original utterance for the offline checks.
  const historical=utterance===undefined&&process.env.RELABEL54
  if(!historical&&!utterance)return reject('missing training evidence')
  const checks=historical?null:guard(active.host,state.scene,state.focus,calls,queries,utterance)
  const used=new Set(calls.filter(c=>c.type!==find).flatMap(c=>Object.values(c.args)))
  const choices=new Map(),bindings=[],targets=[],plan=[],hits=new Map()
  const select=id=>{
    if(choices.has(id))return choices.get(id)
    if(checks)return checks.select(id)
    const object=objects.get(id)
    const options=queries.filter(q=>!used.has(q.query)).map(q=>({...q,exact:object.label&&q.text.toLowerCase()===object.label.toLowerCase()}))
    options.sort((a,b)=>Number(!!b.exact)-Number(!!a.exact)||b.text.length-a.text.length)
    for(const q of options){
      const hit=findObjects(active.host,state.scene,q.text,state.focus)
      if(unique(hit,id)){
        choices.set(id,q.query)
        return q.query
      }
    }
  }
  async function step(c){
    targets.push(wireTarget(cfg,tx.enc,c))
    const start=tx.observations.length
    await tx.step(c)
    plan.push(c)
    if(c.type===find){
      const w=tx.observations.slice(start).findLast(w=>w.type==='draw.outcome')
      if(w&&get(w,'status')==='found'&&!get(w,'guessed')&&all(w,'object').length===1){
        hits.set(get(w,'object'),{query:c.args.query,at:plan.length-1,object:get(w,'object')})
      }
    }
  }
  const rebind=!!checks||process.env.RELABEL54==='bind'
  const mapped=new Map(),prepared=new Map()
  try{
    // Resolve the original subjects before an earlier edit can move or rename them.
    if(rebind&&!calls.some(c=>c.type===find)&&new Set(refs.map(r=>r.i)).size>1){
      for(const ref of refs){
        const query=select(ref.id)
        if(!query)return reject('no unique offered description')
        await step({type:find,args:{query}})
        if(!hits.has(ref.id))return reject('lookup did not confirm the annotated object')
        prepared.set(ref,hits.get(ref.id))
        hits.delete(ref.id)
      }
    }
    for(const [i,c] of calls.entries()){
      const args=Object.fromEntries(Object.entries(c.args).map(([k,id])=>[k,mapped.get(id)??id]))
      for(const ref of refs.filter(r=>r.i===i)){
        const {id,role}=ref
        if(prepared.has(ref))hits.set(id,prepared.get(ref))
        if(!hits.has(id)){
          const query=select(id)
          if(!query)return reject('no unique offered description')
          await step({type:find,args:{query}})
        }
        const match=hits.get(id)
        if(!match)return reject('lookup did not confirm the annotated object')
        if(checks){
          const errors=checks.reasons(id,match.query)
          if(errors.length)return reject(errors.join(', '))
        }
        args[role]=match.object
        bindings.push({...ref,lookup:match.at,query:match.query})
        hits.delete(id)
      }
      const start=tx.enc.handles.length
      await step({type:c.type,args})
      if(rebind&&i+1<calls.length){
        // New lookup outcomes shift the IDs of subsequent selections and
        // revisions. Remap by call and emitted wire, never by the numeric suffix.
        const left=cfg.public.length+original.targets[i][0]+1
        const right=cfg.public.length+original.targets[i+1][0]
        const old=original.enc.handles.slice(left,right)
        const now=tx.enc.handles.slice(start,-1)
        if(old.length!==now.length)return reject('changed output arity')
        for(const [j,id] of old.entries()){
          if(tx.enc.types[start+j]!==original.enc.types[left+j])return reject('changed output type')
          mapped.set(id,now[j])
        }
      }
    }
    targets.push(wireTarget(cfg,tx.enc,null))
    const end=tx.finish()
    if(dump(active.host,end.session)!==dump(active.host,original.session)||
       end.session.interview?.toSOP()!==original.session.interview?.toSOP()||
       end.response!==original.response||end.interviewQuestion!==original.interviewQuestion)
      return reject('different state or reply')
    return {...original,enc:tx.enc,targets,audit:{originalLabels,refs:refs.length,bindings,labels:digest(plan),
      added:plan.length-calls.length,plan}}
  }catch(error){return reject('replay '+error.message)}
}
