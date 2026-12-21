import {profilePolicy} from '../../../models/profiling/policy.mjs'
import {ratingNetwork,scoringModel} from '../../../models/profiling/inference.mjs'
import {axisPolicy} from '../../../models/profiling/axes.mjs'
import {proposeWires} from './observe.mjs'
import {conversation} from './conversation.mjs'
import {discovery} from './session.mjs'

export async function openDiscovery(load,random,mode='toolVSS',options={}){
  const json=async key=>JSON.parse(new TextDecoder().decode(await load(key+'.json')))
  const weights='models/profiling/weights/',world='wireVMTools/profiling/discovery/'
  const [groups,prompts,links,reflections,ratings,wasm,contract]=await Promise.all([
    json(world+'axes'),json(world+'prompts'),json(world+'links'),json(world+'reflections'),
    json(weights+'ratings'),load('build/kernels.wasm'),json(world+'policy')
  ])
  const axes=groups.flatMap(g=>g.axes.map(a=>({...a,group:g.id})))
  const model={axes,estimate:observed=>ratingNetwork(ratings,observed)}
  const game=discovery({mode,contract,groups,prompts,links,reflections,model,random})
  const goals=[]
  const snapshot=game.snapshot,control=game.control
  game.snapshot=()=>({...snapshot(),goals:[...goals]})
  game.control=action=>{
    const result=control(action)
    if(action.action==='clear')goals.length=0
    result.profile.goals=[...goals]
    return result
  }
  const predictors=new Map()
  async function prepare(strategy){
    if(predictors.has(strategy))return predictors.get(strategy)
    let predict
    if(strategy==='mini'){
      const local=mode==='apiLLM'?'toolVSS':mode
      const [semantics,encoder,zip]=await Promise.all([
        json(weights+'semantics'),load(weights+'encoder.zip'),load('models/'+local+'/weights/discovery.zip')
      ])
      game.install(await scoringModel({encoder,wasm,semantics,ratings,groups}),await profilePolicy(local,zip,wasm,contract))
      predict=()=>undefined
    }else if(strategy==='apiLLM'){
      if(!options.api||mode!=='apiLLM')throw Error('Configure apiLLM and enable API profiling first.')
      const {apiDiscovery}=await import('../../../models/apiLLM/discovery.mjs')
      const external=await apiDiscovery(options.api,axes)
      predict=async text=>external(text,game.snapshot())
    }else{
      const {reader,version}=options
      if(!['rvss','brainvss'].includes(reader)||!['toolVSS','wireVSS'].includes(strategy))throw Error('Unsupported profile strategy')
      const [zip,terms]=await Promise.all([load('models/'+strategy+'/weights/axes-'+reader+'.zip'),json(weights+'terms-'+reader)])
      const policy=await axisPolicy(zip,wasm,strategy,version,axes)
      predict=(text,wires)=>proposeWires(wires,policy,terms,text)
    }
    predictors.set(strategy,predict)
    return predict
  }
  if(!options.lazy)await prepare('mini')
  game.message=async(text,strategy='mini',wires=[])=>{
    const cue=strategy!=='apiLLM'&&conversation(text,game.snapshot())
    const proposal=cue?{op:'tool.profile-assess',proposals:[],question:cue.question,intro:cue.intro}:
      await (await prepare(strategy))(text,wires)
    const answer=game.respond(text,proposal,strategy)
    if(!answer)return null
    if(cue?.goal&&!goals.includes(cue.goal)){
      goals.push(cue.goal)
      if(goals.length>5)goals.shift()
    }
    answer.profile.goals=[...goals]
    answer.profile.strategy=strategy
    return answer
  }
  return game
}
