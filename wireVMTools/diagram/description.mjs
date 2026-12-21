// Read an explicit graph or an edit into named roles. The drawing tool binds
// names against the current scene and validates each change before publication.
import {closeWord,connections,inventoryRequest,layoutAliases,nodeSpec,normalizeRequest,shapeOf} from './node-spec.mjs'
import {nearby} from './targets.mjs'
import {objectEdit} from './object-edits.mjs'

const plain=s=>s.trim().replace(/^(?:the|a|an)\s+(?:node|box|step)\s+(?:called |named )?/i,'').trim()
const label=s=>plain(s).replace(/^(?:the|a|an)\s+/i,'').replace(/^["“](.+)["”]$/,'$1').trim()
const names=s=>s.split(/\s*(?:,\s*(?:and\s+)?|\band\b|&)\s*/i).map(label)
const arrow=/(?:->|→|=>)/
function paths(body){
  // In "A and B -> C" both A and B are sources. Once the first path is
  // complete, "and B -> C" instead starts a second, independent path.
  const parts=[]
  let current=''
  for(const piece of body.split(/\s*(?:,\s*(?:and\s+)?|\s+and\s+)\s*/i)){
    if(arrow.test(current)&&arrow.test(piece)){
      parts.push(current)
      current=''
    }
    current+=(current?' and ':'')+piece
  }
  return [...parts,current]
}
const edge=/\s+(?:connects?|links?|points?|leads?|flows?|go(?:es)?|routes?|writes?|publish(?:es)?|calls? out)\s+(?:back\s+)?(?:into|to)\s+|\s+(?:sends?|forwards?|routes?|pass(?:es)?)\s+(?:[\w-]+\s+){0,5}?(?:to|into)\s+|\s+(?:feeds?|calls?|triggers?|notifies?|uses?|invokes?|reach(?:es)?)\s+|\s*(?:->|→|=>|-->)\s*|\s*,?\s+(?:and\s+)?then\s+(?:to\s+)?|\s+to\s+/i
const lead=/^(?:please\s+)?(?:can you |could you )?(?:draw|show|sketch|create|build|diagram|map out|visualize)\s+(?:me\s+)?(?:(?:an?|the|my|our)\s+(?![-→=]))?(?:(?:system |architecture |process |data |sequence )?(?:diagram|chain|flowchart|workflow|process|flow|pipeline|architecture|graph|chart|sequence|path|route)\b\s*)?(?:(?:with|where|showing|for|of|from|in which)\s+)?[:,-]?\s*/i
const reserved=/^(?:it|them|this|that|there|here|all|both|everything|each|the others|the rest|all (?:other )?nodes?)$/i
const isName=s=>s.length>0&&s.length<=80&&!reserved.test(s)&&!/[?!;:<>{}]/.test(s)&&s.split(/\s+/).length<=8
export function description(input,scene){
  let text=normalizeRequest(input)
  if(!text)return null
  const suffix=/[.,;]\s*(?:please )?(?:draw|sketch|diagram|visualize)(?: (?:that|this|it|the flow|the diagram))?$/i
  if(suffix.test(text))text='Draw a flow from '+text.replace(suffix,'')
  if(!lead.test(text)&&!arrow.test(text)&&scene?.objects?.length&&edge.test(text)){
    const graph=pathDescription('Draw a flow from '+text,true)
    const names=new Set(scene.objects.filter(o=>o.kind==='node').map(o=>o.label.toLowerCase()))
    if(graph?.kind==='graph'&&graph.labels.every(name=>names.has(name.toLowerCase())))return graph
  }
  return nodeSpec(text,scene)??pathDescription(text)
}

function pathDescription(text,explicitLink=false){
  const intro=text.match(lead)
  if(!intro&&(!arrow.test(text)||/\b(i|my|we|you|they)\b/i.test(text)))return null
  let body=text.slice(intro?.[0].length??0).replace(/^[.:\s]+/,'')
  // Protect quoted names before recognizing separators and relations.
  const quoted=[]
  body=body.replace(/["“]([^"”\n]+)["”]/g,(_,value)=>{
    quoted.push(value)
    return '\u0001'+quoted.length+'\u0002'
  })
  const title=body.match(/^([^.;:\n]{1,90})[.:]\s+(.+)$/s)
  if(intro&&title&&!edge.test(title[1])&&edge.test(title[2])&&
    /\b(?:process|diagram|sequence|workflow|flow|graph|map|chart|pipeline|architecture|design|steps|stages|tasks|nodes|boxes)\b/i.test(title[1])&&
    !/\bin (?:a )?(?:row|chain|sequence)$/i.test(title[1]))body=title[2]
  const sequence=body.match(/^(?:(?:\d+|two|three|four|five|six)\s+)?(?:nodes|steps|boxes)\s+(?:connected\s+)?in (?:a )?(?:row|chain|sequence)\s*:\s*(.+)$/i)
  if(sequence)body=sequence[1].replace(/(?:,\s*(?:and\s+)?|\s+and\s+)/gi,' → ')
  body=body.replace(/,?\s+(?:and then|and|then)\s+(?=(?:(?:a|an|the)\s+)?[\w-]+\s+(?:connects|sends|feeds|calls|links|points|writes|publishes|triggers|notifies|routes|goes|flows)\b)/gi,'; ')
  if(!edge.test(body)||!explicitLink&&/^(?:an? |the )?(?:line|arrow|link|connection|node|box|circle|star)\b/i.test(body))return null
  const namesByKey=new Map(),edges=[]
  const remember=token=>{
    const name=token.replace(/\u0001(\d+)\u0002/g,(_,n)=>quoted[n-1]??'')
    if(!isName(name))throw Error('Give each step a short, distinct name.')
    const key=name.toLowerCase()
    if(!namesByKey.has(key))namesByKey.set(key,name)
    return namesByKey.get(key)
  }
  try{
    for(const clause of body.split(/\s*(?:[;\n]+|\.\s+|,\s+(?=(?:and\s+)?[\w-]+\s+(?:connects|sends|feeds|calls|links|points|writes|publishes)\b))\s*/i).filter(Boolean).flatMap(paths)){
      const seq=clause.replace(/^(?:from|then|and)\s+/i,'').split(edge)
      if(seq.length<2)throw Error('I need both ends of each connection.')
      let from=names(seq[0]).map(remember)
      for(const part of seq.slice(1)){
        const to=names(part).map(remember)
        if(from.length*to.length>40)throw Error('Please split this graph into smaller groups.')
        for(const a of from)for(const b of to){
          if(a===b)throw Error('An arrow needs two different nodes.')
          if(!edges.some(([x,y])=>x===a&&y===b))edges.push([a,b])
        }
        from=to
      }
    }
    if(!edges.length)return null
    if(namesByKey.size>24||edges.length>40)throw Error('Use up to 24 nodes and 40 connections in one description.')
    return {kind:'graph',labels:[...namesByKey.values()],edges}
  }catch(error){
    return {kind:'incomplete',reason:error.message+' Try “Draw a flow from Start to Review to Finish”.'}
  }
}

// Use the exact name first. Ordinals and shape descriptions are useful
// before the user has given their nodes meaningful labels.
const ordinal='first second third fourth fifth sixth seventh eighth ninth tenth'.split(' ')
function references(ns,raw,allowTypo=true){
  const value=label(raw).toLowerCase()
  const exact=ns.filter(o=>o.label.toLowerCase()===value)
  if(exact.length)return exact
  const ref=value.replace(/^(?:node|box|shape) (?:named |called |labelled |labeled )?/,'')
  const byName=ns.filter(o=>o.label.toLowerCase()===ref)
  if(byName.length)return byName
  const suffix=ref.match(/^(.+) ([a-z]+)$/)
  if(suffix){
    const shape=shapeOf(suffix[2])
    const typed=ns.filter(o=>o.label.toLowerCase()===suffix[1]&&
      (['node','shape','step'].includes(suffix[2])||shape===o.shape))
    if(typed.length)return typed
  }
  const index=ref.replace(/ (?:node|box|shape|one)$/,'').replace(/^(?:number |#)/,'')
  if(index==='last')return ns.slice(-1)
  if(ordinal.includes(index))return ns.slice(ordinal.indexOf(index),ordinal.indexOf(index)+1)
  if(/^\d+(?:st|nd|rd|th)?$/.test(index)){
    const i=parseInt(index,10)-1
    return i<0?[]:ns.slice(i,i+1)
  }
  if(allowTypo&&closeWord(ref,'label')){
    const literal=ns.filter(o=>o.label.toLowerCase().replace(/[1i]/g,'l')===ref.replace(/[1i]/g,'l'))
    return literal.length?literal:ns
  }
  if(ref==='node'||ref==='shape')return ns
  const shape=shapeOf(ref)
  if(shape)return ns.filter(o=>o.shape===shape)
  return []
}
const unresolved=(name,ns)=>({
  kind:'incomplete',
  reason:ns.length?'Which node do you mean by “'+name+'”? Use its name, for example “'+ns[0].label+'”.':'Add a named node first.'
})

function linkCommand(text,ns,scene){
  const ink=scene.ink??{}
  const all=text.match(/^(?:connect|link|join)\s+(?:them|(?:all |both |the |two |these )*(?:nodes|boxes|shapes))(?: together)?(?: (?:in|as) (?:a )?(chain|line|ring|circle|tree|sequence))?$/i)
  if(all){
    if(ns.length<2)return {kind:'incomplete',reason:'Give me two node names to connect.'}
    if(ns.length!==2&&/\b(?:both|two)\b/i.test(text))return unresolved('the two nodes',ns)
    if(ns.length>24)return {kind:'incomplete',reason:'Use up to 24 nodes at a time.'}
    const labels=ns.map(o=>o.label),key=all[1]?.toLowerCase()
    const preset=layoutAliases[key]??key
    return {kind:'graph',labels,edges:connections(labels,preset),preset}
  }
  const prefix=text.match(/^(?:(?:connect|link|join)(?: from)?|(?:draw|create|add) (?:an? |the )?(?:arrow|line|link|edge|connection) (?:from|between))\s+/i)
  if(!prefix)return null
  // Resolve existing endpoints, or let a named connection introduce new
  // nodes. Keep references and incomplete arrows for the clarification path.
  let body=text.slice(prefix[0].length)
  if(!/\s+(?:to|with|and)\s+|->|→|=>/i.test(body))return null
  const quotes=[]
  body=body.replace(/["“]([^"”\n]+)["”]/g,(_,v)=>{
    quotes.push(v)
    return '\u0001'+quotes.length+'\u0002'
  })
  const annotation=body.match(/\s+(?:labeled|labelled|with (?:the |a )?(?:label|text|caption)|marked|titled)\s*:?\s+(.+)$/i)
  let edgeLabel
  if(annotation){
    body=body.slice(0,annotation.index)
    edgeLabel=annotation[1].replace(/\u0001(\d+)\u0002/g,(_,n)=>quotes[n-1]??'').trim()
    if(!isName(edgeLabel))return {kind:'incomplete',reason:'Give the arrow a short label.'}
  }
  body=body.replace(/\s+(?:with|using|by)\s+(?:an? |the )?(?:arrow|line|link|edge)$/i,'')
    .replace(/\s+back\s+to\s+/i,' to ').replace(/\s+with\s+/i,' to ')
  if(!/\s+to\s+|->|→|=>/i.test(body))body=body.replace(/\s+and\s+/i,' to ')
  if(/\b(?:all|every|each|them|it|both|other|others|everything)\b/i.test(body))return null
  const unmask=body.replace(/\u0001(\d+)\u0002/g,(_,n)=>'"'+quotes[n-1]+'"')
  const graph=pathDescription('Draw a flow from '+unmask,true)
  if(!graph||graph.kind!=='graph')return graph
  const resolved=new Map()
  for(const name of graph.labels){
    let matches=references(ns,name)
    const attr=name.toLowerCase().replace(/ (?:node|one|box)$/,'')
    const colour=Object.hasOwn(ink,attr)&&!quotes.includes(name)
    if(!matches.length&&colour)matches=ns.filter(o=>o.colour===attr)
    if(matches.length>1||!matches.length&&(colour||/^(?:(?:the )?(?:first|second|third|last|this|that|node|left|right|selected)\b|#\d)/i.test(name)))
      return unresolved(name,matches.length?matches:ns)
    resolved.set(name,matches[0]?.label??name)
  }
  const edges=graph.edges.map(pair=>pair.map(k=>resolved.get(k)))
  if(edges.some(([a,b])=>a.toLowerCase()===b.toLowerCase()))return {kind:'incomplete',reason:'An arrow needs two different nodes.'}
  if(edgeLabel&&edges.length!==1)return {kind:'incomplete',reason:'Name a single arrow at a time.'}
  if(edges.length===1){
    const [target,to]=edges[0].map(name=>ns.find(o=>o.label===name)?.id)
    if(target&&to){
      const matches=scene.objects.filter(o=>o.kind==='edge'&&o.start===target&&o.end===to)
      if(matches.length){
        if(!edgeLabel||matches.some(o=>o.label===edgeLabel))return {kind:'inspect',target:matches[0].id,already:true}
        if(matches.length===1)return {kind:'properties',target:matches[0].id,fields:{label:edgeLabel}}
        return {kind:'incomplete',reason:'Select one of the arrows first.'}
      }
      return edgeLabel?{kind:'arrow',target,to,label:edgeLabel}:{kind:'arrow',target,to}
    }
  }
  const result={kind:'graph',labels:[...new Set(resolved.values())],edges}
  if(edgeLabel)result.edgeLabels=[edgeLabel]
  return result
}

export function editCommand(input,scene){
  if(!scene)return null
  const text=normalizeRequest(input)
  if(scene.pending&&/^undo(?: that)?$/i.test(text))return {kind:'cancel'}
  if(/^(?:undo|redo)(?: (?:that|the last|my last|last|the))?(?: (?:move|change|edit|action|layout|arrangement|rename|addition|deletion|removal|reset))?$/i.test(text))return {kind:text.split(' ')[0].toLowerCase()}
  const inventory=inventoryRequest(text)
  if(inventory)return inventory
  const ns=scene.objects.filter(o=>o.kind==='node')
  const target=(name,allowTypo=true)=>{
    if(/^(?:it|this|that|the selected (?:node|shape|box))$/i.test(name)&&ns.some(o=>o.id===scene.focus))return scene.focus
    const matches=references(ns,name,allowTypo)
    return matches.length===1?matches[0].id:null
  }
  const pending=scene.pending
  if(pending){
    if(/^(?:cancel|never mind|stop|forget it)$/i.test(text))return {kind:'cancel'}
    const name=text.replace(/^(?:to|from|into)\s+/i,'')
    const choice=target(name)
    if(choice&&['from','to'].includes(pending[0]))return {kind:'complete-link',choice}
  }
  // Corrections are limited to reversible edits, never deletion or a new label.
  const editable=name=>{
    const exact=target(name,false)
    if(exact)return exact
    if(/["“”]|\b(?:it|that|this|selected|all|each|both|every|first|last)\b/i.test(name)||references(ns,name,false).length)return
    const found=nearby(ns,label(name))
    return found.length===1?found[0].id:null
  }
  const edit=objectEdit(text,scene,name=>target(name,false),editable)
  if(edit)return edit
  const partial=text.match(/^(?:draw|create|add) (?:an? |the )?(?:arrow|line|edge|link|connection) (from|to) (.+)$/i)
  if(partial){
    const anchor=target(partial[2])
    if(anchor)return {kind:'ask-link',anchor,problem:partial[1].toLowerCase()==='from'?'to':'from'}
  }
  const change=(name,key,value)=>{
    const id=key==='label'?target(name):editable(name)
    return id?{kind:'properties',target:id,fields:{[key]:value}}:null
  }
  let m=text.match(/^(?:(?:rename|relabel|label)\s+|(?:change|set)\s+(?:the\s+)?(?:name|label)\s+(?:of|on|for)\s+)(.+?)\s+(?:to|as)\s+(.+)$/i)
  if(m&&isName(label(m[2]))&&!/\b(?:arrow|edge|group)\b/i.test(m[1])){
    const renamed=change(m[1],'label',label(m[2]))
    const existing=ns.find(o=>o.label.toLowerCase()===label(m[2]).toLowerCase())
    if(existing&&existing.label!==label(m[2])&&(renamed?.target===existing.id||!renamed&&closeWord(m[1].toLowerCase(),'label'))&&
      ns.filter(o=>o.label.toLowerCase()===existing.label.toLowerCase()).length===1)
      return {kind:'properties',target:existing.id,fields:{label:label(m[2])}}
    if(existing&&(!renamed||existing.id===renamed.target))return {kind:'inspect',target:existing.id,already:true}
    return renamed??unresolved(m[1],ns)
  }
  m=text.match(/^(?:label|name) (?:the |this )?(?:arrow|link|edge|line|connection) (?:as )?(.+)$/i)
  if(m&&isName(label(m[1]))&&!/^(?:from|to|between)\b/i.test(m[1])){
    const edges=scene.objects.filter(o=>o.kind==='edge')
    const chosen=edges.length===1?edges[0]:edges.find(o=>o.id===scene.focus)
    if(chosen)return {kind:'properties',target:chosen.id,fields:{label:label(m[1])}}
  }
  const group=ref=>/\b(?:and|all|both|each|every|them|nodes|boxes|shapes|arrows|edges|group)\b/i.test(ref)
  const size=text.match(/^(?:make|resize)\s+(.+?)\s+(?:a little |much |slightly )?(bigger|larger|smaller)(?: and ([a-z]+))?$/i)??
    text.replace(/^(grow|enlarge|shrink) (.+)$/i,(_,verb,name)=>'make '+name+(/^shrink$/i.test(verb)?' smaller':' larger')).match(/^make (.+?) (larger|smaller)$/i)
  if(size&&!group(size[1])){
    const id=editable(size[1]),colour=size[3]?.toLowerCase()
    if(!id)return unresolved(size[1],ns)
    if(colour&&!Object.hasOwn(scene.ink??{},colour))return {kind:'incomplete',reason:'Choose a colour from the palette.'}
    return {kind:'scale',target:id,direction:/smaller/i.test(size[2])?'shrink':'grow',...(colour?{colour}:{})}
  }
  m=text.match(/^(?:make|turn|change)\s+(.+?)\s+(?:(?:to|into)\s+)?(?:an?\s+)?([a-z]+)\s+([a-z]+)$/i)
  if(m){
    const id=editable(m[1]),shape=shapeOf(m[3].toLowerCase()),colour=m[2].toLowerCase()
    if(!id&&shape&&Object.hasOwn(scene.ink??{},colour)&&!group(m[1]))return unresolved(m[1],ns)
    if(id&&shape&&Object.hasOwn(scene.ink??{},colour)){
      const current=ns.find(o=>o.id===id)
      const fields={}
      if(current.shape!==shape)fields.shape=shape
      if(current.colour!==colour)fields.colour=colour
      return Object.keys(fields).length?{kind:'properties',target:id,fields}:{kind:'incomplete',reason:current.label+' already has that shape and colour.'}
    }
  }
  m=text.match(/^(?:paint|make|colou?r|turn|change)\s+(.+?)\s+(?:(?:to|into)\s+)?(?:an?\s+)?([a-z]+)$/i)
  if(m){
    const value=m[2].toLowerCase()
    if(!group(m[1])||target(m[1],false)){
      if(Object.hasOwn(scene.ink??{},value))return change(m[1],'colour',value)??unresolved(m[1],ns)
      if(shapeOf(value)&&!/^an?$/i.test(m[1]))return change(m[1],'shape',shapeOf(value))??unresolved(m[1],ns)
    }
  }
  m=text.match(/^(?:move|place|put)\s+(.+?)\s+(?:to the )?(below|above|under|left of|right of)\s+(.+)$/i)
  if(m){
    const id=editable(m[1]),anchor=editable(m[3]),where=m[2].toLowerCase().split(' ')[0]
    if(id&&anchor)return {kind:'place',target:id,anchor,relation:where==='under'?'below':where}
    if(!group(m[1]))return unresolved(id?m[3]:m[1],ns)
  }
  return linkCommand(text,ns,scene)
}
