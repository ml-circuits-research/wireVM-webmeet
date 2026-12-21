// A replacement is a single graph proposal. Resolve and validate all lines
// against a fresh set of names before asking the VM to stage a clear.
import {nodeSpec,shapeOf,layoutAliases} from './node-spec.mjs'
import {layouts,requireThat as check} from './scene.mjs'
import {placement,explicitRoutes} from './brief-roles.mjs'

const drawing=/\b(?:canvas|board|drawing|diagram|chart|flowchart|graph|map|workflow|network|sketch)\b/i
const starter=/^(?:(?:please|could you|would you|can you|let's|i want|i need|i'd like)\s+)*(?:replace|clear|empty|erase|wipe|discard|swap|remove|start (?:again|over|from scratch)|begin again)\b/i
const creation=/^(?:(?:please|could (?:you|we)|would you|can (?:you|we)|let's)\s+)*(?:create|prepare|make|draw|sketch|build|start|begin|set up|open|give me|i want|i need|i'd like|on a|using a)\b/i
// "A map of New York" describes the subject, not permission to replace.
const fresh=/\bfrom scratch\b|\b(?:brand[- ]new|new|fresh|clean|blank|empty) (?:network |flow |route |process |system |architecture )?(?:canvas|board|drawing|diagram|chart|flowchart|graph|map|workflow|network|sketch)\b/i
const doubtful=/\b(?:maybe|perhaps|keep (?:the |my )?(?:current|existing|previous|old)|do not|don't|don’t|without (?:clearing|replacing)|instead of|not sure)\b/i
const preamble=/^(?:(?:please|now|finally|next|then|also|after that|and|we can|we should|i'd like to)\b[, ]+)+/i
const separate=/\s*(?:,\s*(?:(?:or|and)\s+)?|\b(?:and|or)\b|&)\s*/i
const names=text=>text.replace(/^(?:both|either|all|the two)\s+/i,'').split(separate)
const key=name=>name.toLowerCase()
const invalid='Give each step a short, distinct name and connect it to another step.'
const palette='black blue green red orange purple yellow white pink grey gray teal brown cyan magenta navy gold violet'.split(' ')
const defaultInk=Object.fromEntries(palette.map(k=>[k,true]))

function appearance(value,ink){
  const words=value.toLowerCase().replace(/^(?:an? |the |in )/,'').replace(/ (?:symbol|shape|icon)$/,'').trim().split(/\s+/)
  const style={}
  if(Object.hasOwn(ink,words[0]))style.colour=words.shift()
  if(words.length){
    const word=words.join(' ').replace(/^rounded rectangles?$/,'box').replace(/^boxes$/,'box')
    const shape=shapeOf(word)??shapeOf(word.replace(/s$/,''))
    if(!shape)return null
    style.shape=shape
  }
  return Object.keys(style).length?style:null
}

// A style may describe a list of objects, or one of several attributes
// requested in the same sentence. Keep it separate from graph topology.
function styleClause(text,ink,apply){
  text=text.replace(/ would work for /i,' for ').replace(/^(an? [\w-]+ [\w-]+ for )/i,'Use $1')
  const lead=text.match(/^(?:please )?(?:use|choose|show|draw|put|place|display|make|turn|give|mark|paint|shade|highlight|represent|let|render|colou?r|keep|i want|i'd like)\s+(?!(?:is|should be) )/i)
  if(!lead&&!/\b(?:is|are|should be|needs? a|to be)\b/i.test(text))return false
  let body=text.slice(lead?.[0].length??0).replace(/^the central /i,'')
  body=body.replace(/^(?:both|the (?:two|three|four)) [^,]+, (.+), (.+)$/i,'$1 $2')
  const items=body.split(separate)
  const queue=[],pending=[]
  let previous
  for(const item of items){
    const before=item.match(/^(.+?) (?:to mark|for|around) (.+)$/i)
    const prefix=before&&appearance(before[1],ink)
    if(prefix){
      queue.push([before[2],prefix])
      previous=prefix
      continue
    }
    const words=item.split(/\s+/)
    let found
    for(let i=Math.max(1,words.length-4);i<words.length;i++){
      const style=appearance(words.slice(i).join(' '),ink)
      if(!style)continue
      const subject=words.slice(0,i).join(' ').replace(/ (?:as|be|to be|should be|into|with|is|are|in|on|needs?|to)$/,'').trim()
      if(!subject)continue
      found=[subject,style]
      break
    }
    if(!found){
      if(previous)queue.push([item,previous])
      else pending.push(item)
      continue
    }
    for(const name of pending.splice(0))queue.push([name,found[1]])
    queue.push(found)
    previous=null
  }
  if(!queue.length||pending.length)return false
  for(const [name,style] of queue)apply(name,style)
  return true
}

function layoutClause(text){
  const center=text.match(/^(?:put|place|keep) (.+?) (?:at the cent(?:er|re)|in the cent(?:er|re)|in the middle)\b/i)??
    text.match(/^cent(?:er|re) (?:the |this )?(?:diagram|drawing|layout) on (.+)$/i)??
    text.match(/^use (.+?) as (?:the |a )?hub$/i)
  if(center)return {axis:'hub',center:center[1]}
  if(/\b(?:arrow|branches?|bring|represent|feeds?|links?|connects?|sends?|points?|goes|calls?|leads?|through|into)\b/i.test(text))return null
  if(!/\b(?:layout|arrange|organize|stack|line them up|lay (?:this |it |them )?out|read|flow|tree|grid|column|row|ring|horizontal|vertical|left[- ]to[- ]right|top[- ]to[- ]bottom|around a circle)\b/i.test(text))return null
  const requested=text.toLowerCase().match(/\b(?:tree|grid|ring|circular|radial|hub|column|row|hierarchy|hierarchical)\b/g)??[]
  check(new Set(requested.map(word=>layoutAliases[word]??word)).size<=1,'Choose one arrangement for the drawing.')
  const axis=requested[0]
  if(axis)return {axis:layoutAliases[axis]??axis}
  if(/\b(?:left[- ]to[- ]right|flow layout|layout to flow)\b/i.test(text))return {axis:'flow'}
  if(/\b(?:top[- ]to[- ]bottom)\b/i.test(text))return {axis:'tree'}
  if(/\b(?:horizontal|horizontally)\b/i.test(text))return {axis:'row'}
  if(/\b(?:vertical|vertically|stack)\b/i.test(text))return {axis:'column'}
  if(/\b(?:around|in) a circle\b/i.test(text))return {axis:'ring'}
  return null
}

function compile(lines,ink,heading){
  const quoted=[]
  const protect=text=>text.replace(/["“]([^"”\n]+)["”]/g,(_,value)=>{
    quoted.push(value.trim())
    return '\uE000'+quoted.length+'\uE001'
  })
  const restore=text=>text.replace(/\uE000(\d+)\uE001/g,(_,n)=>quoted[n-1]??'')
  const labels=new Map(),styles=new Map(),edges=[],captions=[]
  let preset,center,styled,frontier=[],roster=[],last=[]
  const parents=[]
  const clean=raw=>{
    const token=raw.trim().replace(/^(?:an?|the)\s+/i,'')
    const name=restore(token).trim()
    check(name&&name.length<=80&&!/[\p{C}\p{Zl}\p{Zp}]/u.test(name),invalid)
    if(!token.startsWith('\uE000')){
      check(!/[?!<>:;=,]|\b(?:it|this|there|these|them|those|something|someone|whatever|somewhere|others?|etc|then|from|into|to|with|which|either|both|or|if|instead|somehow)\b/i.test(token),invalid)
      check(token.split(/\s+/).length<=6,invalid)
    }
    return name
  }
  const decorate=(token,attrs)=>{
    if(/^it$/i.test(token)&&styled)token=styled
    styled=token
    const name=key(clean(token))
    const existing=styles.get(name)??{}
    for(const [prop,value] of Object.entries(attrs)){
      if(!value)continue
      check(!existing[prop]||existing[prop]===value,'The same node has conflicting styles.')
      existing[prop]=value
    }
    styles.set(name,existing)
  }
  const remember=raw=>{
    let token=raw.trim()
    if(/\b(?:called|named|labeled|labelled)\b/i.test(token)){
      const spec=nodeSpec('Add '+token,{ink})
      check(spec?.kind==='node',invalid)
      token=spec.label
      decorate(token,{shape:spec.shape,colour:spec.colour})
    }
    const name=clean(token),id=key(name)
    if(!labels.has(id))labels.set(id,name)
    check(labels.size<=24,'Keep the drawing to 24 nodes or fewer.')
    return labels.get(id)
  }
  function arrange({axis,center:root,list,count}){
    if(axis){
      axis=layoutAliases[axis]??axis
      check(layouts.includes(axis)&&(!preset||preset===axis),'Choose one arrangement for the drawing.')
      preset=axis
    }
    if(root){
      const label=remember(root)
      check(!center||center===key(label),'Name just one central node.')
      styled=label
      center=key(label)
    }
    if(list){
      roster=names(list).map(remember)
      check(new Set(roster).size===roster.length&&(!count||count===roster.length),'Check the number and names of the listed nodes.')
      frontier=roster
    }
  }
  const proposal=placement(heading,true)
  if(proposal)arrange(proposal)
  function group(raw){
    if(/^(?:it|there|here|that point|the result)$/i.test(raw.trim())){
      check(frontier.length===1,'Give the starting node by name.')
      return frontier
    }
    if(/^(?:(?:the )?(?:two|both|all)(?: [\w-]+)?|they|these branches)$/i.test(raw.trim())){
      check(frontier.length>=2,'Name the branches that meet.')
      return frontier
    }
    return names(raw).map(remember)
  }
  function connect(from,to){
    check(from.length&&to.length,'Name both endpoints of each arrow.')
    for(const a of from)for(const b of to){
      check(a!==b,'Name two different ends for an arrow.')
      if(!edges.some(([x,y])=>x===a&&y===b))edges.push([a,b])
      check(edges.length<=40,'Keep the drawing to 40 arrows or fewer.')
    }
    frontier=to
  }
  function route(from,rest,serial=false){
    let previous=from
    for(const part of rest.replace(/ and (?:also |another )?(?:up |back )?to /gi,' and ').replace(/ or to /gi,' or ')
      .replace(/,?\s+(?:and )?(?:then|finally) (?:by |(?:back |on )?to |reach |go to |move to |continue to |proceed to )?/gi,' to ')
      .replace(/ (?:before reaching|before|into|up to|through) /gi,' to ')
      .replace(/ (?:in sequence|in order|to close the (?:cycle|loop))$/i,'').split(/\s+(?:back )?to\s+|\s*(?:--?>|→|=>)\s*/i)){
      const destinations=group(part.replace(/^(?:also |on |directly |either |both )/i,'').replace(/\s+also to /i,' '))
      if(serial)for(const node of destinations){
        connect(previous,[node])
        previous=frontier
      }else{
        connect(previous,destinations)
        previous=frontier
      }
    }
  }
  function chain(items){
    const sequence=names(items.replace(/,? (?:and )?then /gi,', ')).map(remember)
    check(sequence.length>1,invalid)
    for(let i=1;i<sequence.length;i++)connect([sequence[i-1]],[sequence[i]])
  }
  function caption(from,to,value){
    const name=restore(value).trim()
    check(name&&name.length<=80&&!/\p{C}/u.test(name),'Use a short caption for each arrow.')
    captions.push([from&&key(clean(from)),key(clean(to)),name])
  }
  function relation(text){
    let s=text.trim().replace(/^if [^,]{1,90},\s*/i,'')
    const annotation=!/^(?:label|mark|name) /i.test(s)&&s.match(/\s+(?:labeled|labelled|marked|with the label)\s+(\uE000\d+\uE001)$/i)
    if(annotation)s=s.slice(0,annotation.index)
    const edgeStart=edges.length
    const explicit=explicitRoutes(text)
    if(explicit){
      for(const {from,to,label} of explicit){
        const start=edges.length
        const source=/^(?:each|each one|all of them)$/i.test(from)?roster:group(from)
        route(source,to)
        if(label){
          check(edges.length===start+1,'Name exactly one arrow for this caption.')
          captions.push([...edges.at(-1).map(key),restore(label)])
        }
      }
      return
    }
    read(s)
    if(annotation){
      check(edges.length===edgeStart+1,'Label one arrow at a time.')
      captions.push([...edges.at(-1).map(key),restore(annotation[1])])
    }
  }
  function read(s){
    let m
    if((m=s.match(/^(.+?) (?:follows|comes after) (.+?), followed by (.+)$/i)))return route(group(m[2]),m[1]+' then '+m[3],true)
    if((m=s.match(/^(?:from|at) (.+?)(?:, | )(?:go through|pass through) (.+)$/i)))return route(group(m[1]),m[2],true)
    s=s.replace(/^(?:finish|close|complete) (?:the |this )?(?:loop|cycle|circuit) by (?:linking|connecting) /i,'Connect ')
      .replace(/^use (?:the )?(?:caption|label) (.+?) for /i,'Write $1 on ')
      .replace(/^the (?:two|three|four) (?:inputs|sources|branches), (.+?), /i,'$1 ')
      .replace(/, (?:followed by|then on to) /i,', then ')
      .replace(/, so (?:the|this) [^,]+$/i,'')
    if((m=s.match(/^(?:write|put) (.+?) on (?:the )?(?:arrow|link|line|path|connection) from (.+?) to (.+)$/i)))return caption(m[2],m[3],m[1])
    if((m=s.match(/^(?:label|mark|name) (?:the )?(?:arrow|link|line|path|route|one) (?:from (.+?) )?to (.+?) (?:as |labeled |labelled )?(\uE000\d+\uE001)$/i)))
      return caption(m[1],m[2],m[3])
    if((m=s.match(/^(?:start|begin|the cycle starts|the process starts) (?:with|at) (.+?)(?:,? (?:and |then )?(?:go through|continue to|continues through|proceed to|point it to) (.+))?$/i))){
      frontier=group(m[1])
      if(m[2])route(frontier,m[2],true)
      return
    }
    if((m=s.match(/^at (.+?) (?:the )?[\w-]+ starts,? (?:then )?(?:goes|moves|leads) to (.+)$/i)))return route(group(m[1]),m[2],true)
    if((m=s.match(/^(?:draw|add|run|make|put|close|finish|show) (?:an? |the |another |\w+ )?(?:separate |return |outbound )?(?:arrows?|lines?|loop|links?|shortcut|connections?|routes?|paths?) from (.+?) (?:back |directly )?to (.+)$/i)))return route(group(m[1]),m[2])
    if((m=s.match(/^(?:connect|link|join|send|take|route) (.+?) (?:back |directly )?(?:to|into|with) (.+)$/i)))return route(group(m[1]),m[2])
    if((m=s.match(/^(?:follow|continue after) (.+?) with (.+)$/i)))return route(group(m[1]),m[2],true)
    if((m=s.match(/^(?:feed|supply|reach) (.+?) from (.+)$/i)))return connect(group(m[2]),group(m[1]))
    if((m=s.match(/^bring (.+?) together at (.+)$/i)))return connect(group(m[1]),group(m[2]))
    if((m=s.match(/^(?:branch|split|fork|continue|return|loop|divide|distribute|go|move)(?: [\w-]+){0,4}? from (.+?) (?:back )?(?:to|into) (.+)$/i)))return route(group(m[1]),m[2])
    if((m=s.match(/^from (.+?) there are (?:arrows|links|lines) (?:to|into) (.+)$/i)))return route(group(m[1]),m[2])
    if((m=s.match(/^from (.+?) there are \w+ (?:paths|routes|options|branches), (.+)$/i)))return route(group(m[1]),m[2])
    if((m=s.match(/^(?:from|at|after) (.+?)(?:, | )(?:we )?(?:go|proceed|run|draw|split|branch|divide|continue|send|the process splits|the path forks)(?: [\w-]+){0,4}? (?:to|into|between) (.+)$/i)))return route(group(m[1]),m[2])
    if((m=s.match(/^the remaining (?:steps|stages|stops) are (.+)$/i)))return route(frontier,m[1].replace(/,? in that order$/i,''),true)
    if((m=s.match(/^(?:the )?(?:first )?(?:steps|stages|stops|stations)(?: in order)? are (.+)$/i)))return chain(m[1])
    if((m=s.match(/^there are \w+ [\w-]+ in order, (.+)$/i)))return chain(m[1])
    if((m=s.match(/^(.+?) are the first \w+ (?:steps|stages|stops),? in order$/i)))return chain(m[1])
    if((m=s.match(/^(?:the )?(?:[\w-]+ )?(?:flows?|moves?|go(?:es)?|travels?|runs?) from (.+?) (?:through|to|into|back to) (.+)$/i)))return route(group(m[1]),m[2],/ through /i.test(s))
    if((m=s.match(/^(.+?) goes from (.+?) back to (.+)$/i)))return route(group(m[2]),m[1]+' to '+m[3])
    if((m=s.match(/^after (.+?) (?:come|comes|is|are) (.+)$/i)))return route(group(m[1]),m[2],true)
    if((m=s.match(/^after (.+?), (?:the )?[\w-]+ (?:goes|flows|moves) (?:into|to) (.+)$/i)))return route(group(m[1]),m[2])
    if((m=s.match(/^(?:next comes|the next (?:\w+ )?(?:stops|steps|stages) are) (.+)$/i)))return route(frontier,m[1].replace(/, in that order$/i,'').replace(/, followed by /i,' and '),true)
    if((m=s.match(/^(.+?) (?:follows|comes after|is the last (?:stop|stage|step) after) (.+)$/i)))return route(group(m[2]),m[1],true)
    if((m=s.match(/^(.+?) (?:gets?|receives?|accepts?|picks? up) (?:[\w-]+ ){0,4}from (.+)$/i)))return connect(group(m[2]),group(m[1]))
    if((m=s.match(/^(.+?) receives? (.+)$/i)))return connect(group(m[2]),group(m[1]))
    if((m=s.match(/^(.+?) (?:is followed by|comes first, then|must come before|comes before|passes through|continues through) (.+)$/i)))return route(group(m[1]),m[2],true)
    if((m=s.match(/^(.+?) (?:chooses between|heads for|heads to) (.+)$/i)))return route(group(m[1]),m[2])
    if((m=s.match(/^(.+?) (?:both |all |each )?(?:has (?:two|three|four) (?:possible )?(?:outcomes|outputs),|produces?|issues?|feeds?|supplies|triggers?|calls?|notifies?|reaches?|serves?) (?!into |to )(.+)$/i)))return route(group(m[1]),m[2])
    if((m=s.match(/^(.+?) (?:each |both |all |also )?(?:connects?|links?|go(?:es)?|flows?|points?|passes?|sends?|forwards?|writes?|transfers?|hands?|routes?|reports?|leads?|returns?|circles?|loops?|feeds?|branches|splits?|meet|merge|rejoin|ends?|continues?|distributes?|takes?)(?: [\w-]+){0,5}? (?:to|into|at|in) (.+)$/i)))return route(group(m[1]),m[2])
    if((m=s.match(/^(?:then |and )?(?:split|branch|go|continue|send the result|proceed)(?: on)? (?:to|into) (.+)$/i)))return route(frontier,m[1])
    if((m=s.match(/^(.+?)\s*(?:--?>|→|=>)\s*(.+)$/)))return route(group(m[1]),m[2])
    throw Error('Give the names of the steps and say how they connect.')
  }
  function clause(raw){
    const text=raw.trim()
    const command=/^next comes /i.test(text)?text:text.replace(preamble,'')
    const label=command.match(/^(?:label|mark|name) (?:it|(?:the|this|that) (?:arrow|link|edge|connection)) (?:as )?(\uE000\d+\uE001)$/i)
    if(label){
      check(last.length===1,'Name both ends of the arrow to label.')
      captions.push([...last[0].map(key),restore(label[1])])
      return
    }
    if(/\b(?:arrows?|lines?|connect|join|link)\b/i.test(command)&&
       /\b(?:adjacent|neighbou?ring|consecutive|next one|immediately below|one below|each pair|in order)\b/i.test(command)){
      check(roster.length>1,'List the nodes in order first.')
      const order=/\b(?:upward|leftward|right to left|bottom to top)\b/i.test(command)?roster.slice().reverse():roster
      for(let i=1;i<order.length;i++)connect([order[i-1]],[order[i]])
      return
    }
    if(/^(?:draw|use|show) (?:(?:both|one|all|separate) )?arrows?(?: for (?:each|both [\w-]+))?$/i.test(command)){
      check(last.length>0&&(!/\bboth\b/i.test(command)||last.length>=2),'Identify the arrows first.')
      return
    }
    const parent=command.match(/^(?:only )?(.+?) (?:needs?|has) (?:another|a new|an extra) (?:level|layer)$/i)
    if(parent){
      parents.push(remember(parent[1]))
      return
    }
    const declared=placement(command)
    if(declared&&!(declared.noun&&shapeOf(declared.noun.replace(/s$/i,''))))return arrange(declared)
    const layout=layoutClause(command)
    if(layout)return arrange(layout)
    // A declaration does not imply arrows. Check it against the completed
    // graph later, so a user can describe the objects before the routes.
    if(/^(?:add|draw|put|insert|create|make)\s+.*\b(?:called|named|labels?|labelled|labeled)\b/i.test(command)&&
       !/\b(?:arrow|edge|connection|link|from|to)\b/i.test(command)){
      const declared=nodeSpec(command,{ink})
      if(declared?.kind==='node'){
        remember(declared.label)
        decorate(declared.label,{shape:declared.shape,colour:declared.colour})
        return
      }
      if(declared?.kind==='graph'&&!declared.edges.length){
        declared.labels.forEach((label,i)=>{
          remember(label)
          decorate(label,declared.styles[i])
        })
        return
      }
      throw Error('Name each shape and explain its connections separately.')
    }
    if(/^it is a decision(?: point)?$/i.test(command)&&frontier.length===1)return decorate(frontier[0],{shape:'diamond'})
    const property=command.match(/^(?:set|change) (?:(?:the )?(?:shape|colou?r) of )?(.+) to (.+)$/i)
    const attributes=property&&appearance(property[2],ink)
    if(attributes)return decorate(property[1],attributes)
    const hasPath=/\bfrom\b|\b(?:link|connect|join|arrows?|edges?|point)\b.+\b(?:to|into)\b/i.test(command)
    if(!hasPath&&styleClause(command,ink,decorate))return
    relation(command)
  }
  for(const [i,line] of lines.entries()){
    try{
      const text=protect(line).replace(/^\s*(?:[-*•]|\d+[.)])\s*/,'').replace(/[.!]+$/,'').trim()
      check(text&&!/["“”]/.test(text)&&!doubtful.test(text),'Give one clear instruction per line.')
      for(const sentence of text.split(/[.;]\s+/)){
        const sentenceStart=edges.length
        const parts=sentence
          .replace(/(?:, | and )a (\w+ layout)$/i,';Use a $1')
          .replace(/(\b(?:gets?|receives?|accepts?) [^,]+), then (?=(?:goes|continues|leads|returns) to )/gi,'$1;It ')
          .replace(/^use (.+?) as (?:the |a )?hub,? with arrows (?:going )?out to /i,'Use $1 as the hub;Connect $1 to ')
          .replace(/,?\s+and another from /gi,';Draw a line from ')
          .replace(/,?\s+(?:and the one|with the route) to /gi,';Label the arrow to ')
          .replace(/, (?=(?:highlight|colou?r|shade|paint|set|make) )/g,';')
          .replace(/,?\s+(?:and|then|while)\s+(?=(?:highlight|colou?r|shade|arrange|organize|let|link|draw|add|connect|place|make|label|mark|give|branch|split|show|run|send|put|set|use)\b)/gi,';')
          .replace(/,?\s+(?:and|while)\s+(?=(?:[\w-]+ ){1,3}(?:connects|returns|leads|goes|feeds|follows|points|sends|runs|loops)\b)/gi,';')
          .replace(/,\s+(?:which |who |then it )/gi,';It ').replace(/, where we /gi,';')
          .split(';')
        for(const part of parts){
          const before=edges.length
          clause(part)
          if(edges.length>before)last=edges.slice(before)
        }
        if(edges.length>sentenceStart)last=edges.slice(sentenceStart)
      }
    }catch(error){
      throw Error('On line '+(i+2)+', '+error.message.charAt(0).toLowerCase()+error.message.slice(1))
    }
  }
  check(edges.length&&labels.size>1,'Describe at least one connection between two named steps.')
  const ordered=[...labels.values()]
  const linked=new Set(edges.flat())
  check(ordered.every(label=>linked.has(label)),invalid)
  check(parents.every(name=>edges.some(([from])=>from===name)),'Name a child for each branch.')
  for(const name of styles.keys())check(labels.has(name),'The style for “'+name+'” needs a matching step.')
  if(center){
    check(labels.has(center),'Name a step in the graph as the center.')
    ordered.unshift(...ordered.splice(ordered.indexOf(labels.get(center)),1))
  }
  const used=new Set(labels.keys()),edgeLabels=edges.map(()=>null)
  for(const [a,b,label] of captions){
    const matches=edges.map(([x,y],i)=>(!a||key(x)===a)&&key(y)===b?i:-1).filter(i=>i>=0)
    check(matches.length===1&&!used.has(key(label))&&!edgeLabels[matches[0]],'Choose one arrow and a unique caption.')
    edgeLabels[matches[0]]=label
    used.add(key(label))
  }
  return {kind:'graph',replace:true,requiresConsent:true,labels:ordered,edges,edgeLabels,
    styles:ordered.map(name=>styles.get(key(name))??{}),preset:preset??'flow'}
}

export function diagramBrief(text,scene={}){
  const lines=text.trim().split(/\r?\n/).map(line=>line.trim()).filter(Boolean)
  if(lines.length<2)return null
  const heading=lines.shift().replace(/^leave (?:the |my )?(?:old |previous )?\w+ behind and /i,'')
  if(!drawing.test(heading)||!starter.test(heading)&&!(creation.test(heading)&&fresh.test(heading)))return null
  try{
    check(!doubtful.test(heading),'Say whether to replace the current drawing or keep it.')
    check(lines.length<=20&&text.length<=4000,'Split the description into a smaller drawing.')
    return compile(lines,scene.ink??defaultInk,heading)
  }catch(error){
    return {kind:'incomplete',reason:error.message}
  }
}
