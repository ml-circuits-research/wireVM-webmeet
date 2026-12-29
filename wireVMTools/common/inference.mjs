// Same transaction boundaries and tool calls for the browser and the test panels.
import {inputValues} from '../../models/common/encoder.mjs'
import {begin,parseProgram} from './vm.mjs'
import {represent,serialize,get,all} from './wires.mjs'
import {checkAction} from './policy-contract.mjs'
import {rejection,record,summarize,failedLines} from './receipts.mjs'
import {open,modelInputs} from '../profiling/frames.mjs'
import {getCachedWorkingMemory} from './working-memory/index.mjs'
import {summarizeWorkingMemory} from './working-memory/schema.mjs'

const sameCall=(a,b)=>a.type===b.type&&Object.keys(a.args).length===Object.keys(b.args).length&&
  Object.entries(b.args).every(([k,v])=>Object.hasOwn(a.args,k)&&a.args[k]===v)

export function request(runtime,state,reading,text){
  const {host,lib}=runtime
  const base=lib?open(host,lib,runtime.parse,state,reading):begin(host,runtime.parse,state,reading)
  const tx=runtime.decorate?runtime.decorate(base,state):base
  const wm=host?.groundedContext===true?(runtime.workingMemory??runtime.grounded??getCachedWorkingMemory(state,reading)):null
  if(wm){tx.workingMemory=wm;tx.inferred=wm;tx.attachInferred?.(wm)}
  const inferredSummary=wm&&host?.inferredSummary===true?summarizeWorkingMemory(wm):[]
  if(inferredSummary.length)tx.inferredSummary=inferredSummary
  const menu=lib?.config??host
  const {enc,board}=runtime.projection?{enc:runtime.projection.encode(tx)}:lib?modelInputs(lib,state,text,tx):{enc:represent(host,tx.state,tx.inputs)}
  // Lazily encode the current typed reading only for archives requesting this layer.
  Object.defineProperty(enc,'currentValues',{get:()=>inputValues(reading,menu.bins)})
  // The wires of the message, its words in order and whether a pause stands before each, for a policy that reads words (models/textVSA).
  Object.defineProperty(enc,'message',{get:()=>{
    const order=reading.flatMap(rows=>(rows.sourceOrder??[]).map((o,k)=>[String(o.value),!k||!!o.boundary,o.literal==='quote']))
    const quotedWords=tx.quotedInside??null
    const quoted=tx.quoted??order.map(([,,q])=>q)
    return {wires:tx.inputs,markers:tx.markers??[],words:order.map(([word])=>word),pauses:order.map(([,pause])=>pause),quoted,...(quotedWords?{quotedWords}:{}),...(inferredSummary.length?{summary:inferredSummary}:{})}
  }})
  const calls=[],observations=[]
  async function step(item){
    calls.push(item)
    if(calls.length>menu.limit)throw Error('Operation limit exceeded')
    runtime.tools.check(item.type)
    checkAction(menu,item)
    const start=tx.published?.length
    const result=await tx.step(item)
    const added=lib?tx.published.slice(start):result
    observations.push(...added)
    enc.add(added)
  }
  async function predict(model){
    let raw='',decisions=0
    const independent=host.partialResults===true
    const receipts=[],unavailable=new Set()
    // The last call, when it was refused, and the last one that was accepted and gave nothing back but itself.
    let refusedCall,emptyCall
    const result=()=>({decisions,calls,observations,raw})
    // A failed decision occupies its own position. It grants no handle. Never
    // infer which other call depended on it from order or from the input.
    function reject(item,issue,status,missing){
      refusedCall={type:item.type,args:{...item.args}}
      const row=rejection(calls.length,item,issue,status,missing)
      unavailable.add(row.id)
      receipts.push(record(calls.length,item.type,[row]))
      if(item.intent)receipts.at(-1).intent=item.intent
      observations.push(row)
      tx.reject(row)
      enc.add([row])
    }
    async function attempt(item){
      if(!independent)return step(item)
      if(calls.length>=menu.limit)throw Error('Operation limit exceeded')
      const restore=tx.savepoint()
      const offset=tx.published.length
      const logged=tx.parameterLog?.length
      const missing=Object.values(item.args).filter(id=>unavailable.has(id))
      emptyCall=undefined
      calls.push(item)
      if(missing.length){
        reject(item,'Unavailable result '+missing.join(', ')+'.','skipped',missing)
        return
      }
      try{
        runtime.tools.check(item.type)
        checkAction(menu,item)
        await tx.step(item)
      }catch(error){
        const resolution=error.resolution??tx.parameterLog?.[logged]
        restore()
        reject(item,error.message,'failed')
        if(resolution)receipts.at(-1).resolution=resolution
        return
      }
      const rows=tx.published.slice(offset)
      for(const w of rows)if(w.type==='draw.outcome'&&['missing','ambiguous','conflict'].includes(get(w,'status')))
        unavailable.add(w.id)
      receipts.push(record(calls.length,item.type,rows))
      if(item.intent)receipts.at(-1).intent=item.intent
      if(tx.parameterLog?.[logged])receipts.at(-1).resolution=tx.parameterLog[logged]
      refusedCall=undefined
      emptyCall=rows.every(w=>w.type===item.type)?{type:item.type,args:{...item.args}}:undefined
      observations.push(...rows)
      enc.add(rows)
    }
    let finishing=false
    function commit(){
      finishing=true
      const finished={...tx.finish(),...result()}
      return independent?summarize(finished,receipts):finished
    }
    try{
      if(independent&&(!tx.reject||!tx.savepoint))throw Error('Missing independent call contract')
      if(model.generate){
        decisions++
        raw=await model.generate(board)
        for(const item of parseProgram(raw))await attempt(item)
      }else{
        const choose=model.begin()
        for(;;){
          decisions++
          const next=await choose(enc)
          if(!next)break
          // A refusal rolled the call back. Only an immediately repeated
          // selection by the live decoder is deterministic on that world.
          // A precomputed program may still have independent calls to run.
          if(independent&&emptyCall&&sameCall(next,emptyCall))
            // Nothing came back the last time and nothing would now, so the policy would choose it for ever: toolVSS closed one
            // question of the profile 240 times in a replay story (27 December). What was done stays, and the record says why it ended.
            return {...commit(),repeatedCall:calls.length+1}
          if(independent&&calls.length<menu.limit&&refusedCall&&sameCall(next,refusedCall)){
            const position=calls.length+1
            const reason='Stopped at request '+position+'. It repeats the rejected request '+(position-1)+'.'
            calls.push(next)
            reject(next,reason,'skipped',[])
            const stopped={partial:true,interrupted:reason,repeatedRejection:position}
            if(receipts.every(r=>r.issue)){
              const response=failedLines(receipts).join('\n')
              return {session:state,...result(),receipts,response,error:response,...stopped}
            }
            return {...commit(),...stopped}
          }
          await attempt(next)
        }
      }
      if(independent&&receipts.length&&receipts.every(r=>r.issue))
        throw Error(failedLines(receipts).join('\n'))
      return commit()
    }catch(err){
      if(independent&&!finishing&&receipts.some(r=>!r.issue)){
        // No STOP is credited when the decoder cannot complete a decision.
        if(err.attempt){
          const {type,args,slot}=err.attempt
          const row=rejection(calls.length+1,{type,args},err.message,'incomplete',[slot])
          observations.push(row)
          receipts.push(record(calls.length+1,type,[row]))
          if(err.attempt.intent)receipts.at(-1).intent=err.attempt.intent
        }
        try{
          const saved=commit()
          if(!err.attempt)saved.response=[saved.response,err.message].filter(Boolean).join('\n')
          return {...saved,partial:true,interrupted:err.message}
        }catch(failure){
          err=failure
        }
      }
      // silent: the decoder could not complete a decision, or its calls made no finished program, and nothing was
      // done. That is not said to the visitor ("Missing argument for question", "Unfinished program"); it stays in
      // the record of the part.
      const refused={session:state,decisions,error:err.message,response:'',raw,calls,observations,...err.attempt||finishing?{silent:true}:{}}
      if(independent)refused.receipts=receipts
      if(receipts.some(r=>r.resolution)&&receipts.every(r=>r.issue))
        refused.response=failedLines(receipts).join('\n')
      return refused
    }
  }
  return {board,enc,markers:tx.markers??[],stateWires:tx.state,inputWires:tx.inputs,...(wm?{workingMemory:wm,inferred:wm}:{}),...(inferredSummary.length?{inferredSummary}:{}),step,predict,observations,finish:tx.finish}
}

export function evidence(result){
  if(result.error)return ['Rejected by the executor. State unchanged.']
  const rows=result.observations
  const answers=rows.filter(w=>w.type==='knowledge.answer')
  if(answers.length){
    const ids=new Set(answers.flatMap(w=>all(w,'proof')))
    return rows.filter(w=>ids.has(w.id)).map(w=>[get(w,'record'),...all(w,'source')].join(' · '))
  }
  const facts=rows.filter(w=>w.type==='dialog.finding')
  if(facts.length)return facts.map(w=>{
    const turn=get(w,'turn')
    return ['Session',get(w,'subject'),get(w,'field'),get(w,'status'),turn!==''?'stored turn '+turn:''].filter(Boolean).join(' · ')
  })
  const labels=result.calls.map(({type,args},i)=>result.receipts?.[i]?.issue?
    'Rejected · '+type+' · '+result.receipts[i].issue:type==='tool.dialog-reply'?'Reply catalogue · '+args.choice:
    type.startsWith('tool.draw-')?'Drawing · '+type:'Session · '+type)
  return [...new Set(labels)]
}
