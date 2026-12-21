// Loaded only when an API mode was explicitly selected. No API key belongs
// to the world, the retained transcript, the model manifest or a diagnostic.
import {apiRequest,browserClient} from './engine.mjs'
import {singleWireClient} from './single.mjs'
import {applyProfile} from '../../wireVMTools/common/profile.mjs'
import {questionState} from '../../wireVMTools/profiling/questions/provider.mjs'
import {history} from '../../wireVMTools/profiling/questions/state.mjs'
import {openState} from '../../wireVMTools/common/state.mjs'
import {turn,serialize} from '../../wireVMTools/common/wires.mjs'

// The executor always derives its available values from the same reading.
// Only the request field sent to the external policy changes between modes.
export function visibleRequest(reading,text,syntax){
  if(!syntax)return text
  const wires=reading.flatMap((sentence,i)=>turn(sentence,i,'user').slice(1))
  if(!wires.length||wires.some(w=>!w.type.startsWith('syntax.')))throw Error('Missing syntax wires')
  return 'SOP syntax for the current user request\n'+wires.map(serialize).join('\n')
}

export function createStrategy({runtime,api,stage=()=>{},client}){
  return {runtime:applyProfile(runtime),model:apiPolicy(api,stage,client)}
}

function apiPolicy(config,stage,transport){
  if(!transport&&!config?.key)throw Error('Open API settings and save a key and model first.')
  const client=singleWireClient(transport??browserClient(config))
  const identity=['apiLLM',config.label??config.model,config.syntax?'SOP syntax':'NL Direct',config.menu].filter(Boolean).join(' · ')
  const clean=text=>config.key?String(text).replaceAll(config.key,'[redacted]'):String(text)
  return {mode:'apiLLM',
    // History controls rebuild the document projection. Retain the durable
    // questions, then check all offered identities against the edited board.
    reconcile(runtime,next,before){
      let current=openState(runtime.host,next)
      if(!runtime.extensions.includes('questions'))return {...next,current}
      if(before&&!next.current)current=current.replace('questions',history(before.current))
      return questionState(runtime,{...next,current})
    },
    async run(runtime,state,reading,text){
      const attempts=[]
      const onStep=step=>{
        attempts.push(step)
        stage('External · '+config.model+' · step '+attempts.length)
      }
      let result
      try{
        // Permission to compute a private proposal only. Neither worker
        // adopts the resulting world before confirmModelReset returns it.
        result=await apiRequest({...runtime,approvedDelete:true},state,reading,visibleRequest(reading,text,config.syntax),{client,onStep})
      }catch(error){
        // The transport suppresses provider error bodies and credentials.
        result={error:clean(error.message||'Provider request failed.'),session:state,calls:[],observations:[],trace:attempts}
      }
      const trace=result.trace??attempts
      const details=trace.map((step,i)=>{
        const {call,error,result:wires,raw}=step
        // Keep SOP text for parsed proposals. Arbitrary provider prose,
        // malformed responses and request headers stay out of transcripts.
        const proposal=call||raw?.trim()==='STOP'?raw.trim():'[invalid response omitted]'
        return clean(['Step '+(i+1)+' · '+proposal,
          ...(error?['Rejected · '+error]:[]),...(wires??[])].join('\n'))
      })
      const lines=[identity,...(config.profile?['Profile SHA-256 · '+config.profile]:[]),...details]
      if(result.usage){
        const u=result.usage
        lines.push('Provider requests · '+u.requests+' · '+u.inputTokens+' input tokens · '+u.outputTokens+' output tokens')
      }
      if(result.error)lines.push('Rolled back · '+clean(result.error))
      else if(result.repaired)lines.push('Committed after a correction')
      return {...result,apiLines:lines}
    }}
}
