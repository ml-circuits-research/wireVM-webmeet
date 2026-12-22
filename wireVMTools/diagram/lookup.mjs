// The only language input here is the value selected for draw-find.
// All candidates come from the current revision. No edit or follow-up is implicit.
import defaults from './lookup-book.mjs'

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
  for(const [term,shape] of Object.entries(c.book.shape))put(term,'shape',shape)
  // 'node' is also an alias for the default shape when creating a new object.
  for(const key of ['colour','shape','size','side','rank','ordinal','extremum','kind'])
    for(const [term,v] of Object.entries(book[key]))put(term,key,v)
  const width=Math.max(...Array.from(terms.keys(),k=>k.split(' ').length))
  return {terms,width}
}

// A longest vocabulary entry can be a multi-word property. Unrecognized
// pieces must be accounted for by a complete board label, never discarded.
function attributes(words,{terms,width}){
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
    if(!pair)return
    const [key,value]=pair
    if(key&&key in fields&&fields[key]!==value)return
    if(key)fields[key]=value
    i=stop
  }
  if(fields.rank&&fields.ordinal!==undefined)return
  return fields
}

function byPosition(rows,{side,ordinal,rank}){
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
    [rank==='last'?n-1:(ordinal??1)-1]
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

export function findObjects(c,scene,query,focus=''){
  const book=c.lookupBook??defaults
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
    if(book.focus.includes(text))record(all.filter(o=>o.id===focus),['focus'])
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
