// The only language input here is the value selected for draw-find.
// All candidates come from the current revision. No edit or follow-up is implicit.
import defaults from './lookup-book.mjs'
import references from './reference-book.mjs'

const normalize=s=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ')
const unquote=s=>s.replace(/^["'“‘](.*)["'”’]$/u,'$1')
const axes={left:'x',right:'x',top:'y',bottom:'y'}
const orientation=side=>side==='right'||side==='bottom'?-1:1

function vocabulary(c,book){
  const terms=new Map()
  const put=(term,key,v)=>terms.set(term,[key,v])
  for(const term of book.ignore)put(term,'',null)
  for(const term of Object.keys(c.ink))put(term,'colour',term)
  for(const term of Object.keys(c.book.scale))put(term,'size',term)
  // A shape in the plural names the nodes of that shape: "all the circles".
  for(const [term,shape] of Object.entries(c.book.shape)){
    put(term,'shape',shape)
    if(c.setTargets&&!terms.has(term+'s'))put(term+(term.endsWith('s')||term.endsWith('x')?'es':'s'),'shape',shape)
  }
  // 'node' is also an alias for the default shape when creating a new object.
  for(const key of ['colour','shape','size','side','rank','ordinal','extremum','kind'])
    for(const [term,v] of Object.entries(book[key]))put(term,key,v)
  if(c.discussionFocus){
    for(const key of ['reverse','distanceFromEnd','extremum','size'])
      for(const [term,value] of Object.entries(references[key]))put(term,key,value)
  }
  const width=Math.max(...Array.from(terms.keys(),k=>k.split(' ').length))
  return {terms,width}
}

// A multi-word property takes priority. A strict pass rejects unknown words.
// A second pass may skip them, with a receipt for every dropped token.
function attributes(words,{terms,width},skipped){
  const fields=Object.create(null)
  for(let i=0;i<words.length;){
    let pair,stop=Math.min(i+width,words.length)
    while(stop>i){
      pair=terms.get(words.slice(i,stop).join(' '))
      if(pair)break
      stop--
    }
    if(!pair&&/^\d+$/u.test(words[i])){
      pair=['ordinal',Number(words[i])]
      stop=i+1
    }
    if(!pair){
      if(!skipped)return
      skipped.push(words[i++])
      continue
    }
    const [key,value]=pair
    if((key&&key in fields&&fields[key]!==value)||
       (key==='ordinal'&&fields.rank)||(key==='rank'&&fields.ordinal!==undefined)){
      if(!skipped)return
      skipped.push(...words.slice(i,stop))
      i=stop
      continue
    }
    if(key)fields[key]=value
    i=stop
  }
  if(fields.reverse||fields.distanceFromEnd){
    if(fields.rank&&fields.rank!=='first')return
    if(fields.distanceFromEnd&&fields.ordinal&&fields.distanceFromEnd!==fields.ordinal)return
    fields.ordinal=fields.distanceFromEnd??fields.ordinal??1
    fields.reverse=true
    delete fields.distanceFromEnd
    delete fields.rank
  }
  if(fields.rank&&fields.ordinal!==undefined)return
  return fields
}

function byPosition(rows,{side,ordinal,rank,reverse}){
  if(!rows.length||!side&&!rank&&ordinal===undefined)return rows
  if(ordinal!==undefined&&(!Number.isSafeInteger(ordinal)||ordinal<1||ordinal>rows.length))return []
  if(!side){
    if(rows.every(o=>o.y===rows[0].y))side='left'
    else if(rows.every(o=>o.x===rows[0].x))side='top'
    else return rows // No unambiguous axis.
  }
  const coordinate=o=>o[axes[side]]*orientation(side)
  const ordered=rows.map(coordinate).sort((a,b)=>a-b)
  const n=rows.length
  const positions=rank==='middle'?[Math.floor((n-1)/2),Math.floor(n/2)]:
    [reverse?n-ordinal:rank==='last'?n-1:(ordinal??1)-1]
  return rows.filter(o=>positions.some(pos=>coordinate(o)===ordered[pos]))
}

function filter(c,objects,fields){
  const {kind,shape,colour,size,extremum,side,ordinal,rank}=fields
  const geometric=shape||size||extremum||side||ordinal!==undefined||rank
  let rows=objects.filter(o=>(!kind||kind===o.kind)&&(!geometric||o.kind==='node')&&
    (!shape||shape===o.shape)&&(!size||size===o.size)&&(!colour||o.colour===colour||
      Object.hasOwn(c.ink,o.colour)&&c.ink[o.colour]===c.ink[colour]))
  if(extremum&&rows.length){
    const scale=o=>Number(c.book.scale[o.size])
    const best=(extremum==='smallest'?Math.min:Math.max)(...rows.map(scale))
    rows=rows.filter(o=>scale(o)===best)
  }
  return byPosition(rows,fields)
}

// What a description says of the look of a thing, its other words left aside: "all the red nodes" gives the
// objects that are red. Undefined where it says nothing of colour, shape or size: "every node", "all of them".
export function describedObjects(c,scene,query){
  const words=unquote(normalize(query)).split(' ').filter(Boolean)
  const said=attributes(words,vocabulary(c,defaults),[])
  if(!said||!(said.colour||said.shape||said.size))return
  return filter(c,scene.objects,{colour:said.colour,shape:said.shape,size:said.size}).map(o=>o.id)
}

// For the lookup of a description (parameters/described.mjs): what its words say, or undefined where one is not
// known; the nodes of a look; and nodes in their order, by the axis on which they stand in a line, else as drawn.
export const descriptionFields=(c,words)=>attributes(words,vocabulary(c,defaults))
export const nodesThatFit=(c,rows,{colour,shape,size,extremum})=>filter(c,rows,{colour,shape,size,extremum})
export function inOrder(rows,side){
  side??=rows.every(o=>o.y===rows[0].y)?'left':rows.every(o=>o.x===rows[0].x)?'top':undefined
  if(!side)return rows
  return rows.slice().sort((a,b)=>(a[axes[side]]-b[axes[side]])*orientation(side))
}

// Retain the strict primitive for historical audits and the first lookup pass.
export function findObjects(c,scene,query,focus=''){
  const book=defaults
  const vocab=vocabulary(c,book)
  const all=scene.objects
  const reference=normalize(query)
  function resolve(raw,relative){
    const hits=new Map()
    let conflict=false
    function record(rows,fields){
      for(const row of rows){
        if(!hits.has(row))hits.set(row,new Set())
        for(const f of fields)hits.get(row).add(f)
      }
    }
    if(!raw)return {hits,conflict}
    const text=unquote(raw)
    const words=text.split(' ')
    const fields=attributes(words,vocab)
    if(fields&&Object.keys(fields).length)record(filter(c,all,fields),Object.keys(fields))
    if(book.focus.includes(text)||c.discussionFocus&&references.focus.includes(text))record(all.filter(o=>o.id===focus),['focus'])
    for(const row of all){
      const label=normalize(row.label)
      if(!label)continue
      if(label===text){
        if(fields?.colour||hits.has(row))conflict=true
        record([row],['label'])
        continue
      }
      const before=' '+text+' ',idx=before.indexOf(' '+label+' ')
      if(idx<0)continue
      const rest=(before.slice(0,idx)+' '+before.slice(idx+label.length+2)).trim()
      const more=attributes(rest.split(' '),vocab)
      if(more){
        const found=filter(c,[row],more)
        if(found.length&&hits.has(row))conflict=true
        record(found,['label',...Object.keys(more)])
      }
    }
    if(relative){
      // A relative description has two independently constrained sets. The
      // anchor must be available in the supplied value or the current focus.
      const padded=' '+text+' '
      for(const [phrase,side] of Object.entries(book.relative)){
        const i=padded.indexOf(' '+phrase+' ')
        if(i<0)continue
        const left=padded.slice(0,i).trim()
        const right=padded.slice(i+phrase.length+2).trim()
        const anchor=resolve(right,false)
        const attrs=attributes(left?left.split(' '):[],vocab)
        if(!attrs)break
        const axis=axes[side]
        for(const node of anchor.hits.keys()){
          if(node.kind!=='node')continue
          const candidates=all.filter(o=>o.kind==='node'&&(o[axis]-node[axis])*orientation(side)<0)
          record(filter(c,candidates,attrs),[...Object.keys(attrs),'relative','anchor'])
        }
        if(hits.size&&(anchor.conflict||anchor.hits.size>1))conflict=true
        break
      }
    }
    return {hits,conflict}
  }
  const {hits,conflict}=resolve(reference,true)
  const rows=all.filter(o=>hits.has(o))
  const status=!rows.length?'missing':conflict||rows.length>1?'ambiguous':'found'
  return {status,objects:rows.map(o=>o.id),basis:rows.map(o=>[...hits.get(o)].sort().join(' '))}
}

// Resolve a complete label before treating a colour or shape as a property.
// Keep findObjects unchanged for reproducing the old strict experiments.
export function findTarget(c,scene,query,focus=''){
  const text=unquote(normalize(query))
  const names=scene.objects.filter(o=>text&&o.label&&normalize(o.label)===text)
  if(names.length){
    // A reference may name a different object than the previous discussion.
    // Keep both readings of a bare reference. A quoted label is explicit.
    if(c.discussionFocus&&focus&&normalize(query)===text&&references.focus.includes(text)&&
       !names.some(o=>o.id===focus)&&scene.objects.some(o=>o.id===focus)){
      return findObjects(c,scene,query,focus)
    }
    return {status:names.length===1?'found':'ambiguous',
      objects:names.map(o=>o.id),basis:names.map(()=>'label')}
  }
  return findObjects(c,scene,query,focus)
}

// Resolve a confirmed visitor name to the live speaker node ("Me") unless a separate
// distinct node on the board also carries that label, in which case ambiguity is preserved.
export function speakerAliasResult(scene,query,speakerInfo){
  const speakerId=speakerInfo?.speakerId
  const aliases=speakerInfo?.aliases
  if(!speakerId||!aliases?.length)return null
  const speakerNode=scene.objects.find(o=>o.kind==='node'&&o.id===speakerId)
  if(!speakerNode)return null
  const text=unquote(normalize(query))
  if(!text)return null
  const foldedAliases=new Set(aliases.map(normalize).filter(Boolean))
  if(!foldedAliases.has(text))return null
  const distinct=scene.objects.filter(o=>o.kind==='node'&&o.id!==speakerId&&o.label&&normalize(o.label)===text)
  if(distinct.length){
    return {status:'ambiguous',objects:[speakerId,...distinct.map(o=>o.id)],basis:['speaker-alias',...distinct.map(()=>'label')]}
  }
  return {status:'found',objects:[speakerId],basis:['speaker-alias']}
}

// Default draw-find. Only the model-selected argument is available here.
export function lookupObjects(c,scene,query,focus='',speakerInfo=undefined){
  const alias=speakerAliasResult(scene,query,speakerInfo)
  if(alias)return alias
  const strict=findTarget(c,scene,query,focus)
  if(strict.status!=='missing')return strict
  const words=unquote(normalize(query)).split(' ').filter(Boolean)
  if(!words.length)return strict
  const ignored=[]
  const attrs=attributes(words,vocabulary(c,defaults),ignored)
  // An inconsistent rank has no well-defined set of remaining constraints.
  if(!attrs)return strict
  const keys=Object.keys(attrs)
  const guessed=(rows,method,basis,skipped)=>({
    status:rows.length===1?'found':'ambiguous',
    objects:rows.map(o=>o.id),basis,guessed:method,skipped
  })
  let unconstrained
  if(ignored.length&&keys.length){
    const rows=filter(c,scene.objects,attrs)
    if(rows.length){
      const result=guessed(rows,'attributes',rows.map(()=>keys.slice().sort().join(' ')),ignored)
      // A side shared by every node on a flat axis supplies no positional
      // information. Preserve the tied set unless a label gives evidence.
      if(rows.length===1||!keys.includes('side')||rows.length!==scene.objects.filter(o=>o.kind==='node').length)return result
      unconstrained=result
    }
  }
  const tokens=s=>new Set(normalize(s).match(/[\p{L}\p{N}\p{M}]+/gu)??[])
  const queryTokens=tokens(query)
  let best=0
  const matches=[]
  for(const node of scene.objects){
    if(node.kind!=='node'||!node.label)continue
    const shared=[...tokens(node.label)].filter(w=>queryTokens.has(w))
    if(!shared.length||shared.length<best)continue
    if(shared.length>best){
      best=shared.length
      matches.length=0
    }
    matches.push({node,shared})
  }
  if(!matches.length)return unconstrained??{...strict,skipped:ignored}
  const used=new Set(matches.flatMap(m=>m.shared))
  return guessed(matches.map(m=>m.node),'overlap',matches.map(()=> 'label'),
    [...queryTokens].filter(w=>!used.has(w)))
}
