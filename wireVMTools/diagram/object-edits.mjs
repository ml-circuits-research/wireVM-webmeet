// Look up existing objects before describing a new path. Never resolve a
// destructive edit by similarity or by silently picking the first match.
import {shapeOf} from './node-spec.mjs'

const edgeNoun=/^(?:(?:the|this|that|selected) )?(?:arrow|edge|line|link|connection|connector)\b\s*/i
const unquote=value=>value.trim().replace(/^["“](.+)["”]$/,'$1')
const missingEdge=()=>({kind:'incomplete',reason:'Which arrow do you mean? Give its start and end, or select one on the canvas.'})
const missingNode=()=>({kind:'incomplete',reason:'I need the name of a node on the canvas.'})
const remove=target=>({kind:'delete',target,requiresConsent:true})

function edgeReference(scene,target,description){
  const edges=scene.objects.filter(o=>o.kind==='edge')
  const rest=description.replace(edgeNoun,'')
  if(!rest){
    if(edges.length===1)return edges[0].id
    return edges.find(o=>o.id===scene.focus)?.id
  }
  const pair=rest.match(/^(?:from )?(.+?) (?:to|->|→) (.+)$/i)??rest.match(/^between (.+?) and (.+)$/i)
  if(!pair)return edges.find(o=>o.label&&o.label.toLowerCase()===unquote(rest).toLowerCase())?.id
  const a=target(pair[1]),b=target(pair[2]),either=/^between /i.test(rest)
  const matches=edges.filter(o=>o.start===a&&o.end===b||either&&o.start===b&&o.end===a)
  return matches.length===1?matches[0].id:null
}

function propertyEdit(text){
  const of=text.match(/^(?:change|set|switch) (?:the )?(colou?r|shape|background|fill|style) (?:of|on|for) (.+?) (?:to|as) (?:an? )?([a-z]+)$/i)
  if(of)return [of[2],of[1],of[3]]
  const possessive=text.match(/^(?:change|set|switch) (.+?)['’]s (colou?r|shape|background|fill|style) (?:to|as) (?:an? )?([a-z]+)$/i)
  if(possessive)return possessive.slice(1)
  const named=text.match(/^(?:make|set|change) (.+?)(?:['’]s)? (background|fill|colou?r|shape) (?:to )?([a-z]+)$/i)
  if(named)return named.slice(1)
  const fill=text.match(/^fill (.+?) with ([a-z]+)$/i)
  if(fill)return [fill[1],'background',fill[2]]
  const edge=text.match(/^(?:make|paint|colou?r) (.+?) (?:to )?([a-z]+)$/i)
  if(edge&&edgeNoun.test(edge[1]))return [edge[1],/^(?:dotted|dashed|solid)$/i.test(edge[2])?'style':'colour',edge[2]]
  return null
}

export function objectEdit(text,scene,target,editable=target){
  const findEdge=ref=>edgeReference(scene,target,ref)
  // Whole-scene requests must never become a change to just the focused
  // node. A filtered set (all red boxes, all edges) is a separate operation.
  const whole=/^(?:clear|empty|erase) (?:the |my |this |our )?(?:entire |whole )?(?:diagram|drawing|canvas|board|graph)$/i
  const contents=/^(?:delete|remove|clear|erase) (?:everything|all (?:the )?(?:elements|objects|items|shapes and arrows))(?: (?:on|in|from) (?:the |this |my |our )?(?:diagram|drawing|canvas|board|graph))?$/i
  if(whole.test(text)||contents.test(text))
    return {kind:'clear',requiresConsent:true}
  const deletion=text.match(/^(?:delete|remove|erase) (.+)$/i)
  if(deletion){
    const ref=deletion[1]
    if(edgeNoun.test(ref)){
      const id=findEdge(ref)
      return id?remove(id):missingEdge()
    }
    // Leave set operations and other domains to their own tools.
    if(/\b(?:all|every|each|both|group|label|arrows|nodes|boxes|shapes)\b/i.test(ref))return null
    const id=target(ref)
    if(id)return remove(id)
    if(/\b(?:node|shape|box)\b/i.test(ref)||scene.objects.some(o=>o.kind==='node')&&!/\b(?:bar|chart|selection|drawing|diagram|canvas|board|last|label|name|fact|profile)\b/i.test(ref))return missingNode()
  }
  const direction=text.match(/^(reverse|flip|disconnect|unlink) (.+)$/i)
  if(direction){
    const disconnect=/^(?:disconnect|unlink)$/i.test(direction[1])
    if(!edgeNoun.test(direction[2])&&(!disconnect||!scene.objects.some(o=>o.kind==='edge')))return null
    const id=findEdge(disconnect?direction[2].replace(/ from /i,' to '):direction[2])
    if(!id)return missingEdge()
    return disconnect?remove(id):{kind:'reverse',target:id}
  }
  const label=text.match(/^(?:label|name|rename|relabel) (.+?) (?:as |to )?(["“].+["”])$/i)??
    text.match(/^(?:label|name|rename|relabel) (.+) (?:as|to) (.+)$/i)
  if(label&&edgeNoun.test(label[1])){
    const id=findEdge(label[1])
    if(!id)return missingEdge()
    return {kind:'properties',target:id,fields:{label:unquote(label[2])}}
  }
  const props=propertyEdit(text)
  if(!props)return null
  const [ref,field,value]=props.map(s=>s.toLowerCase())
  const edge=edgeNoun.test(ref)
  const id=edge?findEdge(ref):editable(ref)
  if(!id)return edge?missingEdge():missingNode()
  const fields={}
  if(field==='shape'&&!edge&&shapeOf(value))fields.shape=shapeOf(value)
  else if(field==='style'&&edge&&['solid','dotted','dashed'].includes(value))fields.style=value
  else if(Object.hasOwn(scene.ink??{},value)&&/^colou?r$/.test(field))fields.colour=value
  else if(!edge&&Object.hasOwn(scene.ink??{},value)&&/^(?:fill|background)$/.test(field))fields.background=value
  else return {kind:'incomplete',reason:'Choose a supported '+field+' from the object properties.'}
  return {kind:'properties',target:id,fields}
}
