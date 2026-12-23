// Portable gap features. Keys name fields in the public SOP syntax schema.
// No command vocabulary, board state, writer marks or goal labels are inputs.
import {cutMask} from './project.mjs'

export const version='span99.bigru.v1'
const kinds=['nominal','clause','relation','coordination']
const forms=['imperative','declarative','interrogative','fragment','nonfinite']
const fields=['verb','auxiliary','negation','modifier','discourse','head','dependent','marker','conjunction']
const links=['subject','complement','ellipsis','from','to','conjunct']
const columns=[
  'length','location','remaining','prefix','suffix','first','last','sentenceStart','sentenceEnd',
  'width','boundary','literal','compound','symbol','owners','sourceStart','sourceEnd','sourceWidth',
  'sameOwner','sameComponent','sameClause','directArc','crossingOwners','crossingEdges',
  'priorBoundary','nextBoundary','componentSize','components','heads','prefixHeads','suffixHeads',
  'ambiguous','incoming','outgoing','priorDistance','nextDistance','tight','shared',
  ...kinds.map(k=>'type.'+k),...forms.map(k=>'form.'+k),...forms.map(k=>'root.'+k),
  ...fields.map(k=>'on.'+k),...fields.map(k=>'has.'+k),
  ...['incoming','outgoing','left','right','cross'].flatMap(s=>links.map(k=>s+'.'+k))
]
export const featureNames=Object.freeze(columns)
const index=new Map(columns.map((k,i)=>[k,i]))
const log=Math.log1p
const ref=w=>w.slots.filter(([,kind])=>kind==='ref')
const form=w=>w.slots.find(([k,kind])=>k==='form'&&kind==='atom')?.[2]
const finite=w=>w.type==='syntax.clause'&&form(w)!=='nonfinite'
const intersection=(a,b)=>a.some(t=>b.includes(t))

// Opaque IDs, used as keys in two learned embedding matrices. Character
// trigrams stay inside one reader entry. There is no retokenization.
const mix=(h,point)=>Math.imul(h^point,16777619)>>>0
export function lexicalIds(value){
  const start=2166136261
  const points=Array.from(value.normalize('NFKC').toLowerCase(),s=>s.codePointAt(0))
  const word=points.reduce(mix,start)
  const seq=[0x110000,...points,0x110001]
  const grams=points.map((_,i)=>mix(mix(mix(start,seq[i]),seq[i+1]),seq[i+2]))
  return {word,grams}
}

function graphFeatures(rows){
  const tokens=rows.sourceOrder
  const table=new Map(rows.map(w=>[w.id,{w,edges:[],cohort:undefined,lo:Infinity,hi:-1}]))
  for(const [i,t] of tokens.entries())for(const id of t.wires){
    const b=table.get(id)
    if(!b)throw Error('Unbound source coordinate')
    b.lo=Math.min(i,b.lo)
    b.hi=i
  }
  for(const b of table.values())for(const [role,,id] of ref(b.w)){
    const other=table.get(id)
    if(!other)throw Error('Open syntax wire')
    b.edges.push({other,role,dir:'outgoing'})
    other.edges.push({other:b,role,dir:'incoming'})
  }
  // Resolve the extent of unvoiced governors without reading a string.
  const support=(b,active=new Set())=>{
    if(b.hi>=0||active.has(b))return
    active.add(b)
    for(const {other,dir,role} of b.edges)if(dir==='outgoing'&&role!=='ellipsis'){
      support(other,active)
      b.lo=Math.min(b.lo,other.lo)
      b.hi=Math.max(b.hi,other.hi)
    }
    active.delete(b)
  }
  const bridges=tokens.map(()=>[])
  let components=0
  for(const b of table.values()){
    support(b)
    if(b.cohort)continue
    components++
    const group={members:new Set([b]),heads:[]}
    for(const member of group.members){
      member.cohort=group
      if(finite(member.w))group.heads.push(member)
      for(const {other} of member.edges){
        if(member.w.type!=='syntax.coordination'&&other.w.type!=='syntax.coordination')
          group.members.add(other)
      }
    }
  }
  const heads=[]
  for(const b of table.values()){
    support(b)
    if(b.hi<0)continue
    if(finite(b.w))heads.push(b)
    for(const {other,role,dir} of b.edges)if(dir==='outgoing'&&other.hi>=0){
      const start=Math.min(b.hi,other.hi),stop=Math.max(b.lo,other.lo)
      for(let i=start+1;i<=stop;i++)bridges[i].push(role)
    }
  }
  let next=tokens.length
  const suffix=Array(tokens.length)
  for(let i=tokens.length-1;i>=0;i--){
    suffix[i]=next-i
    if(tokens[i].boundary)next=i
  }
  let prior=-1
  return tokens.map((p,i)=>{
    const x=new Array(columns.length).fill(0)
    const set=(k,v=1)=>{x[index.get(k)]=v}
    const plus=k=>{x[index.get(k)]++}
    const now=p.wires.map(k=>table.get(k))
    const previous=i?tokens[i-1].wires.map(k=>table.get(k)):[]
    const cohorts=new Set(now.map(b=>b.cohort))
    set('sentenceStart',Number(!i))
    set('sentenceEnd',Number(i+1===tokens.length))
    set('boundary',Number(!!p.boundary))
    set('literal',Number(!!p.literal))
    set('compound',Number(p.literal==='compound'))
    set('symbol',Number(!!p.symbol))
    set('width',log(p.last-p.first+1))
    set('owners',log(now.length))
    set('sameOwner',Number(intersection(now,previous)))
    set('sameComponent',Number(previous.some(b=>cohorts.has(b.cohort))))
    set('sameClause',Number(previous.some(b=>cohorts.has(b.cohort)&&b.cohort.heads.length===1)))
    set('directArc',Number(now.some(b=>b.edges.some(e=>previous.includes(e.other)))))
    set('crossingEdges',log(bridges[i].length))
    for(const role of bridges[i])plus('cross.'+role)
    set('priorBoundary',log(i-prior))
    set('nextBoundary',log(suffix[i]))
    if(p.boundary)prior=i
    set('components',log(components))
    set('heads',log(heads.length))
    set('prefixHeads',log(heads.filter(t=>t.lo<i).length))
    set('suffixHeads',log(heads.filter(t=>t.lo>=i).length))
    for(const group of cohorts){
      set('componentSize',Math.max(x[index.get('componentSize')],log(group.members.size)))
      for(const b of group.heads)set('root.'+form(b.w))
    }
    let left=Infinity,right=Infinity
    for(const {lo,hi,w,edges} of now){
      if(lo===i)set('sourceStart')
      if(hi===i)set('sourceEnd')
      if(lo<i)plus('crossingOwners')
      set('sourceWidth',Math.max(x[index.get('sourceWidth')],log(hi-lo+1)))
      set('type.'+w.type.slice('syntax.'.length))
      if(form(w))set('form.'+form(w))
      for(const [key,kind,v] of w.slots){
        if(key==='attachment'&&kind==='atom')set('ambiguous')
        if(kind==='str'){
          set('has.'+key)
          // Attach a coordinate to the role already supplied by SOP only.
          if(v===p.value)set('on.'+key)
        }
      }
      for(const {other,role,dir} of edges){
        plus(dir)
        plus(dir+'.'+role)
        if(other.hi<0)continue
        if(other.hi<i){plus('left.'+role);left=Math.min(left,i-other.hi)}
        if(other.lo>i){plus('right.'+role);right=Math.min(right,other.lo-i)}
      }
    }
    if(Number.isFinite(left))set('priorDistance',log(left))
    if(Number.isFinite(right))set('nextDistance',log(right))
    return x
  })
}

export function features(reading,{lexical=true}={}){
  const input=reading.sourceOrder?[reading]:reading
  const tight=cutMask(input,{mode:'tight'}),shared=cutMask(input,{mode:'shared'})
  const x=input.flatMap(graphFeatures)
  const word=[],grams=[]
  const n=x.length
  if(!n)throw Error('No ordered SOP coordinates')
  const tokens=input.flatMap(r=>r.sourceOrder)
  for(let i=0;i<n;i++){
    const pos=i/Math.max(1,n-1)
    x[i][index.get('length')]=log(n)
    x[i][index.get('location')]=pos
    x[i][index.get('remaining')]=1-pos
    x[i][index.get('prefix')]=log(i)
    x[i][index.get('suffix')]=log(n-1-i)
    x[i][index.get('first')]=Number(i===0)
    x[i][index.get('last')]=Number(i===n-1)
    x[i][index.get('tight')]=Number(tight[i])
    x[i][index.get('shared')]=Number(shared[i])
    if(lexical){
      const entry=lexicalIds(tokens[i].value)
      word.push(entry.word)
      grams.push(entry.grams)
    }
  }
  return {x,word,grams,tight,shared}
}
