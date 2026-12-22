// Author briefs describe a visible before state, goal delta and voice. Calls and identifiers stay private.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {rng,shuffled,digest} from '../backward31/core.mjs'
import {byId,valid,publish,text} from './pool.mjs'

const object=(scene,key)=>scene.objects.find(o=>o.id===key)
const label=(scene,key)=>object(scene,key).label
const kind=(s,k)=>s.objects.filter(o=>o.kind===k)
export function board(scene){
  const nodes=kind(scene,'node').sort((a,b)=>a.x-b.x).map(o=>[o.label,o.colour,o.shape,o.size])
  const arrows=kind(scene,'edge').map(o=>[o.label,o.colour,label(scene,o.start),label(scene,o.end)])
  const groups=kind(scene,'group').map(o=>[o.label,o.colour,...o.members.map(k=>label(scene,k))])
  return {nodes,arrows,groups,...(scene.bars.length?{bars:scene.bars}:{})}
}
const issue={
  to:'destination of an arrow',from:'starting point of an arrow',target:'target object for a change',
  which:'which of several plausible objects is intended',name:'name of a proposed new node',
  data:'names and values for a bar chart'
}
export function goal(w,suppliedRow=null){
  const {subtype:t,op}=suppliedRow??byId.get(w.parent)
  const result=w.composed??w.direct
  const s=w.before.scene,n=result.goal,args=w.call.args
  const obj=id=>object(s,id),name=id=>label(s,id)
  const literal=key=>get(w.provided.find(x=>x.id===args[key]),'text')
  const old=obj(args.target??args.edge),target=old?.label
  const created=n.objects.find(o=>!obj(o.id))
  const after=old&&object(n,old.id)
  const item=old&&{[old.kind]:target}
  const changed=result.calls.at(-1)
  switch(op.slice('tool.draw-'.length)){
    case 'all':case 'pair':case 'include':case 'layout':
      return {arrangement:t.axis??'row',nodes:changed.args.members&&(
        w.selection?.scope==='all'||op==='tool.draw-all'?'all':
        w.selection?[...w.selection.members.map(name),...(args.member?[name(args.member)]:[])]:[name(args.first),name(args.second)])}
    case 'group':return {newGroup:created.label,members:created.members.map(name)}
    case 'arrow':case 'complete-link':return {newArrow:[label(n,created.start),label(n,created.end)]}
    case 'node':return {newNode:created.label}
    case 'shape':return {newShape:t.shape,name:'automatic'}
    case 'ask':case 'ask-link':return {incomplete:true,missing:issue[t.problem],
      ...(args.anchor?{knownNode:name(args.anchor)}:{})}
    case 'at':return {...item,newCentre:[after.x,after.y]}
    case 'bar':return {newBar:literal('label'),amount:Number(literal('amount'))}
    case 'shift':case 'bend':return {...item,displacement:t.direction,pixels:Number(literal('distance'))}
    case 'cancel':return {withdraw:'the unresolved request'}
    case 'clear':return {picture:'empty canvas including chart'}
    case 'clear-chart':return {picture:'only the bars disappear'}
    case 'copy':return {duplicateNode:target}
    case 'count':return {question:'how many',kind:t.kind}
    case 'delete':case 'remove':return {...item,absent:true,alsoGone:s.objects.filter(o=>o!==old&&!object(n,o.id)).map(o=>o.label)}
    case 'dimensions':return {...item,width:after.width,height:after.height}
    case 'examples':return {question:'examples of things to draw'}
    case 'explain':return {question:'what changed most recently'}
    case 'export':return {deliverable:'SVG file of this drawing'}
    case 'find':return {question:'locate nodes matching',criterion:literal('query')}
    case 'help':return {question:'how to use this diagram editor'}
    case 'inspect':return {...item,question:'details of this object'}
    case 'inventory':return {question:'what the whole board contains'}
    case 'move':return {...item,displacement:t.position,amount:'one standard step or the indicated extreme'}
    case 'place':return {...item,newPosition:t.relation,relativeTo:name(args.anchor)}
    case 'reconnect':return {...item,newStart:name(after.start)}
    case 'redirect':return {...item,newEnd:name(after.end)}
    case 'reverse':return {...item,direction:'reversed'}
    case 'reset':return {restore:'original picture'}
    case 'undo':return {restore:'previous picture'}
    case 'redo':return {restore:'reapply the change just undone'}
    case 'rename':return {...item,newName:after.label}
    case 'scale':return {...item,relativeSize:t.direction==='grow'?'one size larger':'one size smaller'}
    case 'select':return {...item,active:true}
    case 'set':{
      const value=t.value==='number'||['new','single','multi'].includes(t.value)?literal('value'):t.value
      return {...item,newAppearance:{[t.property]:value}}
    }
    case 'stretch':{
      const [resize,fixedSide]=t.change.split('.')
      return {...item,resize,pixels:Number(literal('distance')),fixedSide}
    }
    case 'swap':return {exchangePositions:[target,name(args.other)]}
    case 'ungroup':return {disbandGroup:target,keepContents:true}
    default:throw Error(op)
  }
}
function earlier(w){
  return w.history.map(h=>{
    const {type,args}=h.calls[0],name=args.target&&label(w.scene,args.target)
    const objective={
      'tool.draw-inspect':{detailsOf:name},'tool.draw-select':{active:name},
      'tool.draw-node':{newNode:h.goal.objects.at(-1).label},'tool.draw-undo':{restore:'previous picture'},
      'tool.draw-ask':{incomplete:true,missing:'which object to change'},
      'tool.draw-ask-link':{incomplete:true,knownNode:args.anchor&&label(w.scene,args.anchor),
        missing:args.problem&&issue[args.problem.slice(6)]}
    }[type]
    assert(objective)
    return {goal:objective,reply:h.reply}
  })
}
const voice=['brisk fragment','polite and conversational','short informal note','busy teammate','explain the reason in passing',
  'plain everyday words','gentle request','hesitant, natural','a designer on a call','slightly rushed','precise without jargon','casual question']
export function brief(w){
  const p=w.primary&&object(w.scene,w.primary)
  const history=earlier(w)
  const manner=p&&{
    name:'use name',colour:'point by unique colour',position:p.kind==='node'?'refer by left-to-right position':'use members or endpoints',
    inspected:history.length?'refer back with a pronoun':'be concise',
    selected:history.length?'refer to the active object':'say the name',
    'colour-label':'quote the name, even if a colour','shape-label':'quote the name, even if a shape'
  }[w.mode]
  const tone=voice[rng('voice/'+w.id)(voice.length)]
  const result={id:w.id,parent:w.parent,board:board(w.scene),goal:goal(w),brief:manner?tone+', '+manner:tone}
  if(history.length)result.history=history
  return result
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const prompts=shuffled(valid.map(brief),rng('drawPlans38/author-order'))
  const body=text(prompts)
  const system=readFileSync(new URL('prompt.txt',import.meta.url),'utf8').trimEnd()
  publish('system.txt',system)
  publish('briefs.jsonl',body)
  console.log({prompts:prompts.length,digest:digest(body),system:digest(system),bytesPerPrompt:body.length/prompts.length})
}
