// Read an explicit graph or an edit into named roles. The drawing tool binds
// names against the current scene and validates each change before publication.
const plain=s=>s.trim().replace(/^(?:the|a|an)\s+(?:node|box|step)\s+(?:called |named )?/i,'').trim()
const label=s=>plain(s).replace(/^(?:the|a|an)\s+/i,'').replace(/^["“](.+)["”]$/,'$1').trim()
const names=s=>s.split(/\s*(?:,\s*(?:and\s+)?|\band\b|&)\s*/i).map(label)
const arrow=/(?:->|→|=>)/
function paths(body){
  // In "A and B -> C" both A and B are sources. Once the first path is
  // complete, "and B -> C" instead starts a second, independent path.
  const parts=[]
  let current=''
  for(const piece of body.split(/\s+and\s+/i)){
    if(arrow.test(current)&&arrow.test(piece)){
      parts.push(current)
      current=''
    }
    current+=(current?' and ':'')+piece
  }
  return [...parts,current]
}
const edge=/\s+(?:connects?|links?|points?|leads?|flows?|goes?|routes?|writes?|publishes?|calls? out)\s+(?:into|to)\s+|\s+(?:sends?|forwards?|routes?|passes?)\s+(?:[\w-]+\s+){0,5}?(?:to|into)\s+|\s+(?:feeds?|calls?|triggers?|notifies?|uses?|invokes?|reaches?)\s+|\s*(?:->|→|=>|-->)\s*|\s*,?\s+(?:and\s+)?then\s+(?:to\s+)?|\s+to\s+/i
const lead=/^(?:please\s+)?(?:can you |could you )?(?:draw|show|sketch|create|build|diagram|map out|visualize)\s+(?:me\s+)?(?:(?:an?|the|my|our)\s+(?![-→=]))?(?:(?:system |architecture |process |data |sequence )?(?:diagram|chain|flowchart|workflow|process|flow|pipeline|architecture|graph|chart|sequence)\b\s*)?(?:(?:with|where|showing|for|of|from|in which)\s+)?[:,-]?\s*/i
const reserved=/^(?:it|them|this|that|there|here|all|both|everything|each|the others|the rest|all (?:other )?nodes?)$/i
const isName=s=>s.length>0&&s.length<=80&&!reserved.test(s)&&!/[?!;:<>{}]/.test(s)&&s.split(/\s+/).length<=8
export function description(input){
  const text=input.trim().replace(/[.!?]+$/,'').trim()
  if(!text)return null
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
    /\b(?:process|diagram|sequence|workflow|flow|graph|map|chart|pipeline|architecture|design)\b/i.test(title[1]))body=title[2]
  const sequence=body.match(/^(?:(?:\d+|two|three|four|five|six)\s+)?(?:nodes|steps|boxes)\s+(?:connected\s+)?in (?:a )?(?:row|chain|sequence)\s*:\s*(.+)$/i)
  if(sequence)body=sequence[1].replace(/(?:,\s*(?:and\s+)?|\s+and\s+)/gi,' → ')
  body=body.replace(/,?\s+(?:and|then)\s+(?=(?:(?:a|an|the)\s+)?[\w-]+\s+(?:connects|sends|feeds|calls|links|points|writes|publishes|triggers|notifies|routes)\b)/gi,'; ')
  if(!edge.test(body)||/^(?:an? |the )?(?:line|arrow|link|connection|node|box|circle|star)\b/i.test(body))return null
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

export function editCommand(input,scene){
  if(!scene)return null
  const text=input.trim().replace(/^(?:please\s+)?(?:can you |could you )?/i,'').replace(/[.!?]+$/,'').trim()
  if(/^(?:undo|redo)(?: (?:that|the last|my last|last)(?: (?:move|change|edit|action))?)?$/i.test(text))return {kind:text.split(' ')[0].toLowerCase()}
  const lookup=s=>scene.objects.find(o=>o.kind==='node'&&o.label.toLowerCase()===label(s).toLowerCase())?.id
  const change=(name,key,value)=>{
    const target=lookup(name)
    return target?{kind:'properties',target,fields:{[key]:value}}:null
  }
  let m=text.match(/^(?:add|create|insert)\s+(?:a\s+)?(?:node|box)\s+(?:called|named|labeled|labelled)\s+(.+)$/i)
  if(m&&isName(label(m[1]))&&!/\s+and\s+/i.test(m[1]))return {kind:'node',label:label(m[1])}
  m=text.match(/^(?:rename|relabel)\s+(.+?)\s+(?:to|as)\s+(.+)$/i)
  if(m&&isName(label(m[2])))return change(m[1],'label',label(m[2]))
  m=text.match(/^(?:paint|make|colou?r|turn)\s+(.+?)\s+(?:to\s+)?([a-z]+)$/i)
  if(m&&Object.hasOwn(scene.ink,m[2].toLowerCase()))return change(m[1],'colour',m[2].toLowerCase())
  m=text.match(/^(?:move|place|put)\s+(.+?)\s+(?:to the )?(below|above|under|left of|right of)\s+(.+)$/i)
  if(m){
    const target=lookup(m[1]),anchor=lookup(m[3]),where=m[2].toLowerCase().split(' ')[0]
    if(target&&anchor)return {kind:'place',target,anchor,relation:where==='under'?'below':where}
  }
  m=text.match(/^(?:connect|link|draw an arrow from)\s+(.+?)\s+(?:to|with)\s+(.+)$/i)
  if(m){
    const target=lookup(m[1]),to=lookup(m[2])
    if(target&&to)return {kind:'arrow',target,to}
  }
  return null
}
