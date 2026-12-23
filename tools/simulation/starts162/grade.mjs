// One case against the drawing that came out: used on the loader path and on the staged page alike.
const norm=s=>(s??'?').toLowerCase().trim().replace(/^(the|a|an) /,'')
export function grade(q,objects,shapes){
  const nodes=objects.filter(o=>o.kind==='node')
  const names=new Map(objects.map(o=>[o.id,norm(o.label)]))
  const got=new Set(nodes.map(o=>norm(o.label)))
  const links=new Set(objects.filter(o=>o.kind==='edge').map(o=>names.get(o.start)+'>'+names.get(o.end)))
  const N=new Set(q.nodes.map(norm)),E=new Set(q.edges.map(e=>e.map(norm).join('>')))
  const old=new Set(q.board.nodes.map(norm))
  const m={requests:1,exact:0,missingNode:0,extraNode:0,edges:E.size,right:0,reversed:0,extraEdge:0,lostNode:0}
  m.missingNode=+[...N].some(n=>!got.has(n));m.extraNode=+[...got].some(n=>!N.has(n)&&!old.has(n))
  m.lostNode=+[...old].some(n=>N.has(n)&&!got.has(n))
  m.right=[...E].filter(e=>links.has(e)).length
  m.reversed=[...E].filter(e=>!links.has(e)&&links.has(e.split('>').reverse().join('>'))).length
  m.extraEdge=+[...links].some(e=>!E.has(e))
  // A case may also state the colour and the shape that some nodes must end with; every other node keeps its own.
  const look=Object.fromEntries(nodes.map(o=>[norm(o.label),[o.colour,o.shape]]))
  const wanted=new Map([...N].map(n=>[n,['grey','rounded']]))
  for(const [n,v] of Object.entries(q.colours??{}))wanted.get(norm(n))[0]=v
  for(const [n,v] of Object.entries(q.shapes??{}))wanted.get(norm(n))[1]=shapes[v]??v
  const looks=!q.colours&&!q.shapes||[...wanted].every(([n,w])=>!look[n]||look[n][0]===w[0]&&look[n][1]===w[1])
  m.exact=+(N.size===got.size&&!m.missingNode&&links.size===E.size&&m.right===E.size&&looks)
  return {m,got:[...got],links:[...links],look,wanted:Object.fromEntries(wanted)}
}

// A change to a prepared drawing judged by its steps: each requested change, and everything that changed
// without being asked.
export function editSteps(host,scene,after,expected){
  const was=new Map(scene.objects.map(o=>[o.id,o])),now=new Map(after.objects.map(o=>[o.id,o])),byName=new Map(scene.objects.map(o=>[o.label,o]))
  const sizes=Object.keys(host.book.scale),asked=new Set(),links=new Set()
  let done=0,ignored=0,wrong=0
  for(const {op,target,value} of expected){
    const item=byName.get(target),o=now.get(item.id)
    if(op==='connect'){
      const end=byName.get(value).id,edge=after.objects.find(e=>e.kind==='edge'&&!was.has(e.id)&&e.start===item.id&&e.end===end)
      if(edge){done++;links.add(edge.id)}else ignored++
      continue
    }
    const field=op==='rename'?'label':op==='grow'||op==='shrink'?'size':op
    const want=op==='shape'?host.book.shape[value]:field==='size'?sizes[sizes.indexOf(item.size)+(op==='grow'?1:-1)]:value
    asked.add(item.id+'/'+field)
    if(!o)continue
    if(o[field]===want)done++;else if(o[field]===item[field])ignored++;else wrong++
  }
  for(const [id,o] of was){
    const n=now.get(id)
    if(!n){wrong++;continue}
    for(const field of ['label','colour','shape','size','start','end'])if(n[field]!==o[field]&&!asked.has(id+'/'+field))wrong++
  }
  for(const [id] of now)if(!was.has(id)&&!links.has(id))wrong++
  return {done,ignored,wrong}
}
