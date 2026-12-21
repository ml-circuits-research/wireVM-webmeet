// Match a single explicit node name against the live drawing. Only small
// spelling errors in longer names qualify. Never guess between neighbours.
const fold=s=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ')
function distance(a,b){
  let older,prev=Array.from({length:b.length+1},(_,i)=>i)
  for(let i=1;i<=a.length;i++){
    const row=[i]
    for(let j=1;j<=b.length;j++){
      row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+Number(a[i-1]!==b[j-1]))
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])row[j]=Math.min(row[j],older[j-2]+1)
    }
    older=prev
    prev=row
  }
  return prev[b.length]
}
export function nearby(nodes,name){
  const a=fold(name)
  if(a.length<4||a.length>80||/[\d"“”]/.test(a))return []
  let best=Infinity,found=[]
  for(const node of nodes){
    const b=fold(node.label)
    const limit=Math.min(a.length,b.length)>=6&&a[0]===b[0]?2:1
    if(b.length<4||Math.abs(a.length-b.length)>limit||/\d/.test(b))continue
    let d=distance(a,b)
    if(limit===2&&d>2&&Math.abs(a.length-b.length)===1){
      // A transposition can straddle a missing letter.
      const [long,short]=a.length>b.length?[a,b]:[b,a]
      for(let k=0;k<long.length;k++)if(distance(short,long.slice(0,k)+long.slice(k+1))===1){d=2;break}
    }
    if(d>limit||d>best)continue
    if(d<best)found=[]
    best=d
    found.push(node)
  }
  return found
}

// Reject a predicted edit to an unrelated object before the transaction
// can become the current world. Only constrain single, named node edits.
export function verifyNamedEdit(scene,text,calls){
  if(!/^(?:please\s+)?(?:make|move|enlarge|shrink|resize|paint|colou?r|fill|stretch|rotate|delete|remove|erase|rename|change|set|turn|copy|duplicate|select)\b/i.test(text.trim()))return
  if(/\b(?:arrows?|edges?|links?|groups?|all|every|both|each|them|and|then)\b|[;\n]/i.test(text))return
  const words=' '+fold(text).replace(/[^\p{L}\p{N}]+/gu,' ')+' '
  const names=scene.objects.filter(o=>o.kind==='node'&&o.label&&
    words.includes(' '+fold(o.label).replace(/[^\p{L}\p{N}]+/gu,' ')+' '))
  if(names.length!==1)return
  const name=names[0]
  for(const {type,args} of calls){
    if(!type.startsWith('tool.draw-')||!args.target||args.target===name.id)continue
    const actual=scene.objects.find(o=>o.id===args.target)
    if(actual?.kind==='node')throw Error('I could not match that edit to “'+name.label+'”. Please select the node or rephrase the change.')
  }
}
