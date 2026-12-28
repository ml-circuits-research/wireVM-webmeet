// An external language model as the policy of the page. It has the tools, the menu, the splitter and the rules of the
// local policies, and is asked for one call at a time, each carried out before the next is chosen. It is told in words
// what they learned from examples (instructions.mjs). Loaded only when the visitor selected it.
import {request} from '../../wireVMTools/common/inference.mjs'
import {atom,ref,serialize,str,turn,wire} from '../../wireVMTools/common/wires.mjs'
import {situation,clean,wiresOf,spanOf,fromText} from './tool-text.mjs'
import {CHUNK_WIRES,POLICY,toolsFor,stop} from './instructions.mjs'
import {browserClient} from './transport.mjs'

// Each step is a request that somebody pays for: a message ends after this many, whatever its length.
export const most=40
// Answers in a row that are no call, or name a value that is not there, before the part is given up.
const tries=3
// Wires that say nothing a later call could use.
const quiet=new Set(['draw.revision','draw.view','draw.focus','draw.layout','draw.history'])

// The drawing with what can be seen of it, the facts the visitor gave, and the interview.
function world(tx,scene,story){
  const lines=scene.objects.filter(o=>o.kind==='edge').map(e=>e.id+' '+e.start+' -> '+e.end+(e.label?' '+clean(e.label):''))
  const looks=scene.objects.filter(o=>o.kind==='node').map(n=>n.id+' '+[n.colour,n.shape,n.size].filter(Boolean).join(' '))
  const facts=tx.stateWires.filter(w=>w.type==='dialog.entity'||w.type==='dialog.claim').map(serialize)
  return [...situation(tx,scene),...(looks.length?['Looks: '+looks.join('; ')]:[]),...(lines.length?['Arrows: '+lines.join('; ')]:[]),
    ...(facts.length?['Facts:',...facts]:[]),...(story?.off?['Auto-draw is off.']:[])]
}
const shown=({name,args})=>name+'('+Object.entries(args).map(([k,v])=>k+'='+JSON.stringify(v)).join(', ')+')'
const said=e=>String(e?.message??e)

export function createStrategy({runtime,api,stage=()=>{},client}){
  if(!client&&!api?.key)throw Error('Open API settings and save a key and model first.')
  const link=client??browserClient(api),config=runtime.lib.config,tools=toolsFor(config)
  const redact=text=>api?.key?String(text).replaceAll(api.key,'[redacted]'):String(text)
  let message='',steps=0,lines=[],spent={requests:0,inputTokens:0,outputTokens:0,cachedInputTokens:0},from=new WeakMap()

  // The words of the part, as typed. A part follows the one before it in the message.
  function partOf(reading){
    const whole=reading.completeReading
    if(!whole)return message
    const order=reading.flatMap(u=>u.sourceOrder),span=spanOf(message,order,{from:from.get(whole)??0})??spanOf(message,order)
    if(!span)return order.map(p=>p.value).join(' ')
    from.set(whole,span.end)
    return span.text
  }
  const chunkWire=(c,order)=>wire(c.id,'syntactic-chunk',
    str('text',c.parts&&order?c.parts.map(i=>order[i].value).join(' '):c.text),
    atom('kind',c.kind),
    ...(c.request!=null?[atom('request',c.request)]:[]),
    ...(c.verb?[ref('verb',c.verb)]:[]),
    ...(c.role?[atom('role',c.role)]:[]),
    ...(c.marker?[str('marker',c.marker)]:[]),
    ...(c.negated?[atom('negated','true')]:[]),
    ...(c.form?[atom('form',c.form)]:[]))
  const chunked=reading=>reading.some(u=>u.chunks)
  const asWires=reading=>chunked(reading)
    ?reading.flatMap(u=>(u.chunks??[]).map(c=>chunkWire(c,u.sourceOrder))).map(serialize).join('\n')
    :reading.flatMap((u,i)=>turn(u,i,'user').slice(1)).map(serialize).join('\n')

  async function run(_,state,reading){
    const tx=request(runtime,state,reading),mem=wiresOf(config,tx),done=[]
    const isChunked=chunked(reading)
    const part=api?.syntax?null:partOf(reading)
    const system=part===null&&isChunked?POLICY+'\n\n'+CHUNK_WIRES:POLICY
    const opening=[...world(tx,state.scene,state.story),...(part!==null&&part.trim()!==message.trim()?['The whole message: '+clean(message)]:[]),
      part===null?(isChunked?'The part to carry out, as syntactic-chunk wires:\n':'The part to carry out, as SOP syntax:\n')+asWires(reading):'The part to carry out: '+clean(part)].join('\n')
    let heard=0,revision='rev'
    async function choose(enc){
      const rows=tx.observations.slice(heard);heard=tx.observations.length
      for(const w of rows){mem.set(w.id,w);if(w.type==='draw.revision')revision=w.id}
      const result=rows.filter(w=>!w.type.startsWith('tool.')&&!quiet.has(w.type)).map(serialize)
      if(done.length&&rows.length){done.push(...result);lines.push(...result)}
      for(let miss=0;miss<tries;miss++){
        if(++steps>most)throw Error('Stopped after '+most+' requests to the provider.')
        stage('External · '+(api?.model??link.model)+' · step '+steps)
        const reply=await link.step({system,tools,maxTokens:4096,
          text:opening+(done.length?'\n\nCalls so far\n'+done.join('\n'):'')+'\n\nThe next call:'})
        spent.requests++
        for(const k of ['inputTokens','outputTokens','cachedInputTokens'])spent[k]+=reply.usage?.[k]??0
        const {pick}=reply
        let why
        if(!pick)why='No single tool call in the answer.'
        else if(pick.name===stop.name){lines.push('Step '+steps+' · stop');return null}
        else try{
          if(Object.values(pick.args).some(v=>typeof v!=='string'))throw Error('Every argument is a text.')
          const call=fromText(config,mem,enc,{name:pick.name,args:Object.fromEntries(Object.entries(pick.args).map(([k,v])=>[k,clean(v)]))},revision)
          done.push(shown(pick));lines.push('Step '+steps+' · '+shown(pick))
          return call
        }catch(e){why=said(e)}
        const line=(pick?shown(pick):'(no call)')+' was not carried out: '+why
        done.push(line);lines.push('Step '+steps+' · '+line)
      }
      throw Error('The external model gave no call that can be carried out.')
    }
    return tx.predict({begin:()=>choose})
  }
  const model={mode:'apiLLM',run,close(){}}
  // Called once the splitter is installed: a message starts here, and its parts go through run above.
  model.whole=()=>{
    const parted=model.run
    model.run=async(at,state,reading,text)=>{
      message=String(text??'');steps=0;lines=[];from=new WeakMap()
      spent={requests:0,inputTokens:0,outputTokens:0,cachedInputTokens:0}
      let result
      try{result=await parted(at,state,reading)}
      catch(e){result={error:redact(said(e)),session:state,calls:[],observations:[],decisions:steps}}
      const identity=['apiLLM',api?.label??link.model,api?.syntax?(runtime.host?.syntacticChunker?'syntactic-chunk wires':'SOP syntax'):'NL Direct',api?.menu].filter(Boolean).join(' · ')
      return {...result,...(result.error?{error:redact(result.error)}:{}),usage:spent,apiLines:[identity,...(api?.profile?['Profile SHA-256 · '+api.profile]:[]),...lines,
        'Provider requests · '+spent.requests+' · '+spent.inputTokens+' input tokens, '+spent.cachedInputTokens+' of them cached · '+spent.outputTokens+' output tokens'].map(redact)}
    }
    return model
  }
  return {runtime,model}
}
