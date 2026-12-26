// A small language model as the policy of the drawing: FunctionGemma 270M, fitted on the rows of the two others. It is
// asked for one call at a time, each carried out before the next is chosen, with the text of text.mjs.
//
// What it writes is taken as it is: a text that is no call, a tool or an argument that does not exist, a value that the
// request does not offer or an id that is not there ends the part, as an unfinished decision does for the two others.
// What was done before it stays.
//
// link      {generate(prompt)}: what the model writes after the tools and this text, up to the end of a call or of its turn
// words     the words of a part as they were typed
// note      told of each decision, for the measures: {call}, {end:true} or {wrong:kind,text,why}
import {request} from '../../wireVMTools/common/inference.mjs'
import {wiresOf,spanOf,inputText,answerText,parseCall,fromText,endText} from './text.mjs'

export const opened='<start_function_call>',closed='<end_function_call>'

// The words of each part of a message in turn: a part follows the one before it.
export function partWords(textOf){
  const ends=new WeakMap()
  return reading=>{
    const whole=reading.completeReading??reading,text=textOf(whole)
    if(!reading.completeReading)return text
    const part=reading.flatMap(u=>u.sourceOrder),span=spanOf(text,part,{from:ends.get(whole)??0})??spanOf(text,part)
    if(!span)return part.map(p=>p.value).join(' ')
    ends.set(whole,span.end)
    return span.text
  }
}
export function createStrategy({runtime,link,words,note=()=>{},stage=()=>{}}){
  const config=runtime.lib.config
  let message=''
  const wordsOf=words??partWords(()=>message)
  function wrong(kind,text,why){
    note({wrong:kind,text,why})
    return Error('The model wrote no usable call: '+why)
  }
  async function run(_,state,reading){
    const tx=request(runtime,state,reading),mem=wiresOf(config,tx)
    let said=inputText(tx,state.scene,wordsOf(reading)),heard=0,last,revision='rev'
    note({part:true})
    const choose=async enc=>{
      const rows=tx.observations.slice(heard);heard=tx.observations.length
      for(const w of rows){mem.set(w.id,w);if(w.type==='draw.revision')revision=w.id}
      if(last)said+=answerText(last,rows)
      stage('FunctionGemma is choosing')
      const text=(await link.generate(said)).trim()
      if(!text||text===endText){note({end:true});return null}
      const full=text+(text.startsWith(opened)&&!text.endsWith(closed)?closed:'')
      const call=parseCall(full)
      if(!call)throw wrong('not a call',text,'not a call')
      let next
      try{next=fromText(config,mem,enc,call,revision)}catch(e){throw wrong(e.message.split(/ of |: /)[0].replace(/ [a-z_]+$/,''),text,e.message)}
      said+=full;last=call.name;note({call})
      return next
    }
    return tx.predict({begin:()=>choose})
  }
  const model={mode:'toolLLM',run,async close(){await link.close?.()}}
  // Called once the splitter is installed: a message starts here, with its text, and its parts go through run above.
  model.whole=()=>{
    const parted=model.run
    model.run=(at,state,reading,text)=>{message=String(text??'');return parted(at,state,reading)}
    return model
  }
  return {runtime,model}
}
