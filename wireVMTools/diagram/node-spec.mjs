// Parse explicit node lists separately from paths. Keep the user's labels
// opaque while looking for quantities, shapes, colours and layout requests.
const counts='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four'.split(' ')
const quantity='(?:-?\\d+|'+counts.slice().reverse().join('|')+')'
const countOf=s=>/^[-\d]/.test(s)?Number(s):counts.indexOf(s.toLowerCase())
const shapes='node box rectangle square rounded star circle disk ellipse oval diamond rhombus triangle pentagon hexagon octagon parallelogram trapezoid chevron note document callout shield cross database cloud terminator'.split(' ')
const aliases={box:'rounded',node:'rounded',oval:'ellipse',disk:'circle',rhombus:'diamond'}
export const shapeOf=word=>shapes.includes(word)?aliases[word]??word:null
const plural=word=>word+(/(?:x|ss)$/.test(word)?'es':'s')
const nouns=new Map(shapes.flatMap(k=>[[k,k],[plural(k),k]]))
for(const [word,key] of [['vertices','node'],['vertex','node'],['steps','node'],['shapes','node'],['shape','node']])nouns.set(word,key)
const noun='(?:'+[...nouns.keys()].join('|')+')'
const part=new RegExp('^(?:('+quantity+'|a|an|the)\\s+)?(?:(?:is|as|should be|being)\\s+)?(?:an?\\s+)?(?:(random|connected|isolated|unconnected)\\s+)?(?:([a-z]+)\\s+)?('+noun+')\\b(.*)$','i')
const edgeCount=new RegExp('(?:,?\\s+(?:and|with)\\s+|,\\s*)('+quantity+')\\s+(?:edges?|arrows?|links?|connections?)$','i')
const heading=/^(?:(?:a|an|the|my)\s+)?(?:(?:new|basic|simple|small|random|directed|connected|sample|example|empty|blank)\s+)*(graph|diagram|flowchart|workflow|chain|tree|ring|network|flow)\b(?:\s+(?:of|with|containing|including|that has|made of|consisting of|using|showing))?\s*[:,]?\s*/i
const intro=/^(?:please\s+)?(?:add|create|draw|build|generate|make|insert|show|sketch|give|put|plot|construct|start with|begin with|i (?:need|want|would like)|i['’]d like|also|sorry)\s+(?:me\s+)?/i
const labelIntro=/^(?:(?:with\s+(?:the\s+)?)?(?:labels?|names?|text|titles?)|called|named|labelled|labeled|titled)\b\s*(?:of\s+|as\s+)?[:=]?\s*|^:\s*|^(?:for|representing|showing)\s+(?:the\s+)?/i
const separate=/\s*(?:,\s*(?:and\s+)?|\band\b|&)\s*/i
const bad=reason=>({kind:'incomplete',reason})
const hint='Try “Draw a graph with three nodes named Plan, Test and Ship”.'
const sample=list=>list[Math.floor(Math.random()*list.length)]
export const layoutAliases={horizontal:'row',horizontally:'row',vertical:'column',vertically:'column',circle:'ring',circular:'ring',radial:'hub',hierarchy:'tree',hierarchical:'tree',chain:'flow',sequence:'flow',line:'row'}
const layoutTail=/\s+(?:arranged\s+|laid out\s+)?(?:in|as|using|with)\s+(?:an? |the )?(grid|column|row|ring|circle|tree|hub|flow|chain|sequence|line|horizontal|vertical|circular|radial)(?: layout)?$/i

export function closeWord(a,b){
  if(a===b)return true
  if(Math.min(a.length,b.length)<4||Math.abs(a.length-b.length)>1)return false
  let k=0
  while(k<a.length&&a[k]===b[k])k++
  if(a.length!==b.length)return a.slice(k+(a.length>b.length))===b.slice(k+(a.length<b.length))
  return a.slice(k+1)===b.slice(k+1)||(a[k]===b[k+1]&&b[k]===a[k+1]&&a.slice(k+2)===b.slice(k+2))
}
const commands='create draw add build generate sketch insert rename relabel connect arrange layout diagram graph'.split(' ')
export function normalizeRequest(input){
  return input.trim().replace(/^\//,'').replace(/[.!?]+$/,'').trim()
    .replace(/^(?:(?:actually|then|next|now|i mean|i meant|after that)[, ]+)+/i,'')
    .replace(/^(?:also|sorry)[, ]+(?=(?:draw|add|create|make|rename|relabel|connect|move|put)\b)/i,'')
    .replace(/^(also|sorry),\s*/i,'$1 ')
    .replace(/^(?:please[, ]+)?(?:(?:(?:can|could|would|will) (?:you|we)|i(?: want you to| would like you to|'d like you to))\s+)?(?:please[, ]+)?/i,'')
    .replace(/,?\s+(?:please|thanks)$/i,'')
    .replace(/^[a-z]+\b/i,word=>commands.find(c=>closeWord(c,word.toLowerCase()))??word)
}

export function inventoryRequest(text){
  if(/^what(?:['’]s| is) (?:on|in) (?:the |my |our )?(?:board|diagram|drawing|canvas|graph)$/i.test(text))return {kind:'inventory'}
  const m=text.match(/^how many ([a-z]+)(?: (?:are there|are here|are on (?:the|my) (?:canvas|board)|do (?:i|we) have|now))?(?: now)?$/i)
  if(!m)return null
  if(/^(?:arrows|edges|links|connections|connectors)$/i.test(m[1]))return {kind:'count',category:'edge'}
  const singular=nouns.get(m[1].toLowerCase())
  if(!singular)return null
  return {kind:'shape-count',shape:singular==='node'?null:shapeOf(singular),singular,plural:plural(singular)}
}

// Correct the noun in a declaration only. Never spell-check a label or infer
// an edit from an ordinary mention of a shape.
const typoPosition=new RegExp('^((?:'+quantity+'|a|an|the)\\s+)([a-z]+)(?=\\s+(?:called|named|labelled|labeled|with)\\b|$)','i')
function correctShape(body){
  return body.replace(typoPosition,(all,prefix,token)=>{
    const word=token.toLowerCase()
    if(nouns.has(word))return all
    const candidates=[...nouns.keys()].filter(k=>closeWord(word,k))
    return candidates.length===1?prefix+candidates[0]:all
  })
}
const more=new RegExp('^(?:another(?: one)?|('+quantity+') more(?: of (?:those|them))?)$','i')
const additional=new RegExp('^('+quantity+')\\s+(?:more|additional)\\s+','i')

export function connections(labels,topology,amount){
  const edges=[],n=labels.length
  const add=(i,j)=>{
    if(i!==j&&!edges.some(([a,b])=>a===labels[i]&&b===labels[j]))edges.push([labels[i],labels[j]])
  }
  if(amount>40||amount<0||amount>n*(n-1))return null
  for(let j=1;j<n;j++)add(topology==='hub'?0:topology==='tree'?Math.floor((j-1)/2):j-1,j)
  if(topology==='ring'&&n>2)add(n-1,0)
  if(amount==null)return edges
  for(let gap=2;gap<=n&&edges.length<amount;gap++)
    for(let i=0;i<n&&edges.length<amount;i++)add(i,(i+gap-1)%n)
  return edges.slice(0,amount)
}

function group(spec,ink){
  const source=spec.trim().replace(/^(an? |the |\d+ )?(?:more|new|additional)\s+/i,'$1')
    .replace(/^(?:an?|the) (?:first|second|third|fourth|fifth|last)\s+/i,'a ')
    .replace(/^half (?:a )?dozen\b/i,'six')
    .replace(/^(?:a )?dozen\b/i,'twelve')
    .replace(/^(?:a )?couple of\b/i,'two')
    .replace(/^another\s+/i,'a ')
    .replace(additional,'$1 ')
    .replace(/^twenty (one|two|three|four)\b/i,'twenty-$1')
    .replace(/^(\S+ )?rounded rectangles?\b/i,'$1box')
  const m=source.match(part)
  if(!m)return null
  const [,qty,modifier,colour,type,tail]=m
  if(colour&&!Object.hasOwn(ink,colour.toLowerCase()))return null
  const base=nouns.get(type.toLowerCase())
  const total=qty&&!/^(?:an?|the)$/i.test(qty)?countOf(qty):null
  const rest=tail.trim()
  const names=rest.match(labelIntro)
  const multiple=type.toLowerCase()===plural(base)||/^(?:vertices|shapes|steps)$/i.test(type)
  return {base,shape:shapeOf(base),colour:colour?.toLowerCase(),total,rest,names,modifier:modifier?.toLowerCase(),multiple}
}

function detailItem(piece){
  return piece.replace(/^(?:the )?(?:other|second|first|third|last)(?: one| node)?\b/i,'one')
}

export function nodeSpec(input,scene={}){
  const prefix=input.match(intro)
  if(!prefix&&!/^(?:graph|diagram|flowchart)\s+with\b/i.test(input))return null
  const indirect=/^(?:i |i['’]d |also |sorry )/i.test(input)
  const quotes=[]
  let body=input.slice(prefix?.[0].length??0).replace(/["“]([^"”\n]+)["”]|(?:^|(?<=\s))'([^'\n]+)'/g,(_,a,b)=>{
    quotes.push((a??b).trim())
    return '\u0001'+quotes.length+'\u0002'
  })
  const restore=s=>s.trim().replace(/\u0001(\d+)\u0002/g,(_,n)=>quotes[n-1]??'')
  const existing=(scene.objects??[]).filter(o=>o.kind==='node')
  body=body.replace(/,?\s+(?:too|as well)$/i,'').replace(/\s+(?:on|in|onto|to) (?:the |my |our )?(?:page|canvas|board|drawing|diagram)$/i,'')
  const repeat=body.match(more)
  if(repeat){
    const last=existing.at(-1)
    if(!last)return bad('Which shape should I add? '+hint)
    body=(repeat[1]??'one')+' '+(last.shape==='rounded'?'box':last.shape)
  }
  const targetTotal=/^make (?:that|it) /i.test(input)||/ (?:altogether|in total|in all)$/i.test(body)
  if(targetTotal)body=body.replace(/^(?:that|it) /i,'').replace(/ (?:altogether|in total|in all)$/i,'')
  const assortment=/^(?:a )?(?:random )?(?:assortment|mix|collection|set) of /i
  const varied=/^(?:a )?random /i.test(body)
  body=body.replace(assortment,'')
  if(/->|=>|→|\b(?:connects|points|leads|feeds|sends|calls|triggers|routes|flows|writes|publishes|to)\b/i.test(body))return null
  const head=body.match(heading)
  if(head)body=body.slice(head[0].length)
  if(!indirect)body=correctShape(body)
  // A named sequence such as "steps in a row: A, B, C" is a path.
  if(/\b(?:nodes|steps|boxes)\s+(?:connected\s+)?in (?:a )?(?:row|chain|sequence)\s*:/i.test(body))return null
  const type=head?.[1].toLowerCase()
  const layout=body.match(layoutTail)
  const axis=layout?.[1].toLowerCase()??(['tree','ring','chain'].includes(type)?type:null)
  const preset=layoutAliases[axis]??axis
  if(layout)body=body.slice(0,layout.index)
  const link=body.match(/(?:,?\s+and\s+|,\s*)(?:then\s+)?(?:connect|link)(?:\s+(?:them|all|the nodes|them all|each one))?(?:\s+(?:together|in order))?$|,?\s+(?:connected|linked)(?: (?:together|in order|by (?:an arrow|arrows)))?$/i)
  if(link)body=body.slice(0,link.index)
  const links=body.match(edgeCount)
  if(links)body=body.slice(0,links.index)
  const ink=scene.ink??{}
  const first=group(body,ink)
  if(!first){
    if(indirect)return null
    if(head&&/^\s*(?:-?\d+\b|nodes?\b|$)/i.test(body))return bad(hint)
    if(/^(?:(?:an?|the)\s+)?(?:\w+\s+){1,4}(?:nodes|boxes|vertices|shapes)$/i.test(body))return bad(hint)
    return null
  }
  if(indirect&&!head&&(!first.names||/^for\b/i.test(first.rest))){
    // "I need a circle of friends" is not a request for a named circle.
    if(first.rest&&!/^(?:,|and\b|&|\u0001)/i.test(first.rest))return null
    if(!first.total&&!first.rest&&['note','document','database','cloud','network'].includes(first.base))return null
  }
  if(targetTotal&&first.total!=null&&!first.rest){
    const matching=existing.filter(o=>(first.base==='node'||o.shape===first.shape)&&(!first.colour||o.colour===first.colour))
    const delta=first.total-matching.length
    if(delta===0)return {kind:'inventory'}
    if(delta<0)return bad('The drawing already has '+matching.length+'. Which ones should I remove?')
    first.total=delta
  }
  const slots=[]
  const different='Give each node a different name.'
  const mismatch='The number of items does not match the requested node count. '+hint
  const range='Use between 1 and 24 nodes at a time.'
  const add=(spec,labels=[])=>{
    if(spec.multiple&&spec.total==null&&!labels.length)throw Error('How many nodes would you like? '+hint)
    const count=spec.total??(labels.length||1)
    if(count<1||slots.length+count>24)throw Error(range)
    if(labels.length&&labels.length!==count)throw Error(mismatch)
    for(let i=0;i<count;i++)slots.push({...spec,label:labels[i]})
  }
  try{
    // A list can specify named nodes, or refine a total with individual shapes.
    const detailText=first.rest.replace(/^(?:[:,;.-]\s*|(?:including|with|where|of which)\s+)/i,'')
    const details=first.base==='node'&&first.total!=null&&
      (!first.names||first.rest.startsWith(':'))&&group(detailItem(detailText),ink)
    const items=details
      ?detailText.split(separate).flatMap(piece=>piece.split(/\s+(?=the other (?:is|a|an)\b)/i)).map(detailItem)
      :body.split(separate)
    const plain=first.rest.split(separate)
    const simpleNames=!first.names&&plain.every(name=>/^[\p{L}\d][\p{L}\d_-]*$/u.test(name)&&!group(name,ink))&&
      !Object.hasOwn(ink,plain[0].toLowerCase())&&
      !/^(?:connected|disconnected|together|below|above|left|right|here|now|please|bigger|smaller|all)$/i.test(plain[0])
    const namedShape=item=>{
      const entry=group(item,ink)
      return entry?.names||entry?.rest.startsWith('\u0001')
    }
    if(!first.rest){
      add(first)
    }else if(simpleNames){
      add(first,plain)
    }else if(!details&&(first.names||first.rest.startsWith('\u0001'))&&!items.slice(1).some(namedShape)){
      const labels=first.rest.slice(first.names?.[0].length??0).split(separate).map(restore)
      if(labels.some(l=>!l))return bad(different)
      add(first,labels)
    }else{
      for(const piece of items){
        const spec=group(piece,ink)
        if(!spec||spec.rest&&!spec.names&&!spec.rest.startsWith('\u0001'))return bad(hint)
        const value=restore(spec.rest.slice(spec.names?.[0].length??0))
        if(spec.names&&!value)return bad(different)
        add(spec,value?[value]:[])
      }
      if(details&&slots.length!==first.total)return bad(mismatch)
    }
  }catch(error){return bad(error.message)}
  const taken=new Set((scene.objects??[]).map(o=>o.label.toLowerCase()))
  const labels=[],styles=[]
  for(const slot of slots)if(slot.label)taken.add(slot.label.toLowerCase())
  for(const slot of slots){
    let name=slot.label
    if(!name){
      const base=slot.base[0].toUpperCase()+slot.base.slice(1)
      let n=slots.filter(o=>o.base===slot.base).length>1?1:0
      do{name=base+(n?' '+n:'');n++}while(taken.has(name.toLowerCase()))
      taken.add(name.toLowerCase())
    }
    if(name.length>80||labels.some(l=>l.toLowerCase()===name.toLowerCase()))return bad(different)
    labels.push(name)
    const random=varied||slot.modifier==='random'||/\brandom\b/i.test(head?.[0]??'')
    const shape=random&&slot.base==='node'?sample(['circle','diamond','hexagon','rounded','square','ellipse']):slot.shape
    const colour=slot.colour??(random?sample(['blue','teal','orange','purple','green','red']):null)
    styles.push({shape,colour})
  }
  const amount=links?countOf(links[1]):null
  // A named inventory in a diagram does not imply a relationship. A graph,
  // workflow, or unnamed sample can use an initial chain as a starting point.
  const listOnly=type==='diagram'&&slots.every(slot=>slot.label)&&!/(?:connected|directed)\b/i.test(head[0])
  const connected=link||first.modifier==='connected'||head&&!listOnly||['chain','sequence'].includes(axis)
  const isolated=['isolated','unconnected'].includes(first.modifier)
  const edges=connections(labels,preset,amount??(connected&&!isolated?null:0))
  if(!edges)return bad('Choose at most 40 arrows between distinct nodes.')
  if(labels.length===1&&!preset){
    const present=existing.find(o=>o.label.toLowerCase()===labels[0].toLowerCase())
    if(present&&present.shape===styles[0].shape&&(!styles[0].colour||present.colour===styles[0].colour))
      return {kind:'inspect',target:present.id,already:true}
    return {kind:'node',label:labels[0],...styles[0]}
  }
  return {kind:'graph',labels,styles,edges,preset}
}
