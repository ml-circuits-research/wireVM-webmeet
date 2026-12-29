// Public state and immutable transitions. All coordinates refer to the centres of nodes.
import {endDefaults,validEnd} from './ends.mjs'
import {figures,cells as figureCells} from './figures.mjs'
const step=320
const maxExtent=2**24-1 // float32 viewport retains pixel precision
export function requireThat(valid,reason){if(!valid)throw Error(reason)}
const require=requireThat
const lower=s=>s.toLowerCase()
export const round=x=>Number.isInteger(x-.5)?2*Math.round(x/2):Math.round(x)
export const nodes=scene=>scene.objects.filter(o=>o.kind==='node')
export const lookup=(scene,id,kind)=>{
  const o=scene.objects.find(q=>q.id===id&&(!kind||q.kind===kind))
  require(o,'Missing or stale object')
  return o
}
export function measure(c,text,size){
  let length=0,prev=''
  for(const s of text){
    length+=(c.widths[s]??32)+(c.kern[prev+s]??0)
    prev=s
  }
  return Math.ceil(length*size/32)
}
export function dimensions(c,o){
  const ratio=Number(c.book.scale[o.size]),size=o.font||round(17*ratio)
  let w=Math.max(round(156*ratio),measure(c,o.label,size)+42)
  if(Object.hasOwn(c.book.wide,o.shape))w*=2
  const h=Object.hasOwn(c.book.equal,o.shape)?w:round(86*ratio)
  return [o.width||w,o.height||h,size]
}
function number(s,min,max,integer=true){
  const v=Number(s)
  require(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s.trim())&&v>=min&&v<=max&&(!integer||Number.isInteger(v)),'Number outside range')
  return v
}
// A name is unique on the drawing. The label of an arrow may stand on other arrows too, "gave" on two arrows of a
// story: it says what the arrow means and is not what the arrow is called.
function label(scene,name,id='',kind=''){
  require(name.trim()&&[...name].length<=80&&!/[\p{C}\p{Zl}\p{Zp}]/u.test(name),'Invalid label')
  require(!scene.objects.some(o=>o.id!==id&&lower(o.label)===lower(name)&&!(kind==='edge'&&o.kind==='edge')),'Duplicate name')
}
export function fresh(scene,base){
  const used=new Set(scene.objects.map(o=>lower(o.label)))
  for(let n=1;;n++){
    const name=base+(n===1?'':' '+n)
    if(!used.has(lower(name)))return name
  }
}
export function add(scene,kind,name,attrs={}){
  if(kind!=='edge'||name)label(scene,name,'',kind)
  const id='obj'+(scene.serial+1),list=nodes(scene)
  const x=kind!=='node'||!list.length?0:Math.max(...list.map(o=>o.x))+step
  const item={id,kind,label:name,colour:'grey',background:'',size:'medium',shape:'rounded',style:'solid',
    ...(kind==='edge'?endDefaults:{}),members:[],tail:null,tip:null,route:'',start:'',end:'',x,y:0,width:0,height:0,font:0,...attrs}
  return [{...scene,objects:[...scene.objects,item],serial:scene.serial+1,revision:scene.revision+1},id]
}
export function initial(list){
  let scene={objects:[],serial:0,revision:0,bars:[]}
  for(const [name,colour] of list)[scene]=add(scene,'node',name,{colour})
  // Interactive boards carry their own layout. Training fixtures with fixed coordinates
  // have no layout metadata and continue to replay exactly as recorded.
  return {...scene,revision:0,layout:{axis:'row',order:nodes(scene).map(o=>o.id),manual:false}}
}
export function start(scene){
  return {scene,initial:scene,focus:'',back:[],forward:[],pending:null,names:[],last:'',index:0}
}
// Coordinates are relative to the first node. Use the largest actual box for spacing.
// Seven layouts follow the arrows or a grid; a figure is a layout too. The board offers all of them as buttons
// and a visitor can ask for any by its word (owner, 24 December: the added layouts in the menu of the page).
export const layouts=['row','column','grid','ring','hub','tree','flow',...Object.keys(figures)]
export const arrangements=layouts
function arrange(c,seq,objects,axis){
  const n=seq.length,rects=seq.map(o=>dimensions(c,o))
  const w=Math.max(...rects.map(r=>r[0])),h=Math.max(...rects.map(r=>r[1]))
  let cells
  if(axis==='row')cells=seq.map((_,i)=>[i*Math.max(step,w+48),0])
  else if(axis==='column')cells=seq.map((_,i)=>[0,i*Math.max(step,h+48)])
  else if(axis==='grid'){
    const cols=Math.ceil(Math.sqrt(n))
    cells=seq.map((_,i)=>[(i%cols)*(w+96),Math.floor(i/cols)*(h+88)])
  }else if(axis==='ring'||axis==='hub'){
    const hub=Number(axis==='hub'),count=n-hub,gap=Math.sqrt(w*w+h*h)+68
    const radius=Math.ceil(Math.max(hub*gap,count>1?gap/(2*Math.sin(Math.PI/count)):gap))
    cells=hub?[[0,0]]:[]
    for(let i=0;i<count;i++){
      const angle=2*Math.PI*i/count
      cells.push([round(radius*Math.sin(angle)),-round(radius*Math.cos(angle))])
    }
  }else if(axis==='tree'||axis==='flow'){
    const children=new Map(seq.map(o=>[o.id,[]])),incoming=new Set()
    for(const {start,end} of objects)if(children.has(start)&&children.has(end)){
      children.get(start).push(end)
      incoming.add(end)
    }
    let queue=[...children.keys()].filter(k=>!incoming.has(k))
    const levels=new Map(queue.map(k=>[k,0]))
    for(const root of [null,...children.keys()]){
      if(root){
        if(levels.has(root))continue
        queue=[root]
        levels.set(root,0)
      }
      for(const node of queue)for(const child of children.get(node))if(!levels.has(child)){
        levels.set(child,levels.get(node)+1)
        queue.push(child)
      }
    }
    const rows=[],positions=new Map()
    for(const [key,depth] of levels)(rows[depth]??=[]).push(key)
    // Where the version of execution asks for it (owner, 24 December: arrows should run over each other as little
    // as possible): going down, every row is put in the order of the mean place of the nodes it is linked to in
    // the row above, so that the children of the left node stand left. A node without such a link keeps its place.
    if(c.layoutOrder){
      const linked=new Map(seq.map(o=>[o.id,[]]))
      for(const {start,end} of objects)if(linked.has(start)&&linked.has(end)){linked.get(start).push(end);linked.get(end).push(start)}
      const place=new Map()
      rows.forEach((row,d)=>{
        const own=i=>(2*i-row.length+1)/2
        const mean=(k,i)=>{
          const above=linked.get(k).filter(q=>levels.get(q)===d-1).map(q=>place.get(q))
          return above.length?above.reduce((x,y)=>x+y,0)/above.length:own(i)
        }
        if(d)row.splice(0,row.length,...row.map((k,i)=>[k,mean(k,i),i]).sort((x,y)=>x[1]-y[1]||x[2]-y[2]).map(x=>x[0]))
        row.forEach((k,i)=>place.set(k,own(i)))
      })
    }
    rows.forEach((row,d)=>row.forEach((k,i)=>{
      const offset=2*i-row.length+1
      positions.set(k,axis==='tree'?[Math.floor(offset*(w+76)/2),d*(h+112)]:[d*(w+128),Math.floor(offset*(h+76)/2)])
    }))
    cells=seq.map(o=>positions.get(o.id))
  }else if(Object.hasOwn(figures,axis))cells=figureCells(axis,n,w,h)
  else throw Error('Unknown layout')
  const x=seq[0].x-cells[0][0],y=seq[0].y-cells[0][1]
  return seq.map((o,i)=>({...o,x:x+cells[i][0],y:y+cells[i][1]}))
}
// Which node stands where in a layout of fixed places: a ring, a row, a grid, a hub, a figure (owner, 24 December:
// when the layout changes, the arrows should run over each other as little as possible). The places are those of
// the layout. Counted for an order: every two arrows that cross, and twice every arrow that runs over a node it
// does not end at. Two nodes change places only where that count gets strictly lower, so a drawing without arrows,
// or one that is already clear, keeps its order. A tree and a flow take their places from the arrows themselves.
const overNode=2
function crosses([ax,ay],[bx,by],[cx,cy],[dx,dy]){
  const side=(px,py,qx,qy,rx,ry)=>Math.sign((qx-px)*(ry-py)-(qy-py)*(rx-px))
  return side(ax,ay,bx,by,cx,cy)*side(ax,ay,bx,by,dx,dy)<0&&side(cx,cy,dx,dy,ax,ay)*side(cx,cy,dx,dy,bx,by)<0
}
function apart([px,py],[ax,ay],[bx,by]){
  const dx=bx-ax,dy=by-ay,length=dx*dx+dy*dy
  const t=length?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/length)):0
  return Math.hypot(px-ax-t*dx,py-ay-t*dy)
}
function untangled(c,seq,objects,axis){
  const n=seq.length
  if(axis==='tree'||axis==='flow'||n<3||n>48)return seq
  const index=new Map(seq.map((o,i)=>[o.id,i]))
  const arrows=objects.filter(o=>o.kind==='edge'&&index.has(o.start)&&index.has(o.end)&&o.start!==o.end).map(o=>[index.get(o.start),index.get(o.end)])
  if(!arrows.length)return seq
  const places=arrange(c,seq,objects,axis).map(o=>[o.x,o.y])
  const rects=seq.map(o=>dimensions(c,o)),near=Math.min(Math.max(...rects.map(r=>r[0])),Math.max(...rects.map(r=>r[1])))/2
  // at[i]: the place of node i.
  const at=seq.map((_,i)=>i)
  const count=()=>{
    let total=0
    for(const [a,[s,e]] of arrows.entries()){
      const from=places[at[s]],to=places[at[e]]
      for(let k=0;k<n;k++)if(k!==s&&k!==e&&apart(places[at[k]],from,to)<near)total+=overNode
      for(const [u,v] of arrows.slice(a+1))if(u!==s&&u!==e&&v!==s&&v!==e&&crosses(from,to,places[at[u]],places[at[v]]))total++
    }
    return total
  }
  let best=count()
  for(let pass=0;pass<8&&best;pass++){
    let better=false
    for(let i=0;i<n;i++)for(let j=i+1;j<n&&best;j++){
      [at[i],at[j]]=[at[j],at[i]]
      const now=count()
      if(now<best){best=now;better=true}
      else [at[i],at[j]]=[at[j],at[i]]
    }
    if(!better)break
  }
  const order=[]
  seq.forEach((o,i)=>{order[at[i]]=o})
  return order
}
// The arranged nodes, all moved by the same step, to the nearest place where none of them stands on a node that
// was not arranged: straight down first, then right, up, left and the diagonals, further at every round.
function cleared(c,placed,objects){
  const ids=new Set(placed.map(o=>o.id)),box=(o,dx=0,dy=0)=>{
    const [w,h]=dimensions(c,o)
    return [o.x+dx-Math.floor(w/2),o.y+dy-Math.floor(h/2),o.x+dx+Math.ceil(w/2),o.y+dy+Math.ceil(h/2)]
  }
  const others=objects.filter(o=>o.kind==='node'&&!ids.has(o.id)).map(o=>box(o))
  const free=(dx,dy)=>placed.every(o=>{const p=box(o,dx,dy);return others.every(q=>p[2]+8<=q[0]||q[2]+8<=p[0]||p[3]+8<=q[1]||q[3]+8<=p[1])})
  if(free(0,0))return placed
  for(let k=1;k<=120;k++)for(const [sx,sy] of [[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]){
    const dx=sx*k*60,dy=sy*k*60
    if(free(dx,dy))return placed.map(o=>({...o,x:o.x+dx,y:o.y+dy}))
  }
  return placed
}
// The preset is part of the scene, so a failed transaction, undo or redo restores
// both geometry and placement policy. Never feed a hidden action to the predictor.
function positionNew(c,scene,ordered,item){
  const fixed=ordered.filter(o=>o!==item)
  if(!fixed.length)return item
  const {axis}=scene.layout
  const [w,h]=dimensions(c,item)
  const boxes=fixed.map(o=>[o,...dimensions(c,o)])
  const free=p=>boxes.every(([o,a,b])=>
    2*Math.abs(o.x-p.x)>=a+w+16||2*Math.abs(o.y-p.y)>=b+h+16)
  if(axis!=='row'&&axis!=='column'){
    const candidates=arrange(c,[...fixed,item],scene.objects,axis)
    for(const p of candidates.reverse())if(free(p))return {...item,x:p.x,y:p.y}
  }
  // After a drag, keep every existing position. Extend the outer row or column
  // with enough room for wide shapes even when their centre gap exceeds a grid step.
  const vertical=axis==='column'||axis==='flow'
  const edge=vertical?'y':'x',cross=vertical?'x':'y'
  const bound=([o,a,b])=>o[edge]+(vertical?b:a)/2
  const outside=boxes.reduce((a,b)=>bound(a)>=bound(b)?a:b)
  const size=Math.max(vertical?h:w,...boxes.map(([,a,b])=>vertical?b:a))
  const centre=outside[0][edge]+Math.max(step,size+48)
  return {...item,[edge]:centre,[cross]:outside[0][cross]}
}
export function edit(config,scene,op,a,newInTurn=false){
  const [next,focus]=apply(config,scene,op,a)
  if(!scene.layout||op==='layout')return [next,focus]
  const {axis,manual}=scene.layout
  const remaining=new Map(nodes(next).map(o=>[o.id,o]))
  const order=scene.layout.order.filter(k=>remaining.has(k))
  const known=new Set(order)
  for(const k of remaining.keys())if(!known.has(k))order.push(k)
  const moved=['at','shift','move','swap','place','together'].includes(op)||
    op==='stretch'&&remaining.get(focus)&&['x','y'].some(k=>remaining.get(focus)[k]!==lookup(scene,focus)[k])
  const added=['node','shape','copy'].includes(op)
  const reshaped=newInTurn&&op==='set'&&a.property==='shape'
  const graphChange=['tree','flow'].includes(axis)&&['arrow','redirect','reconnect','reverse'].includes(op)
  const layout={axis,order,manual:!!(manual||moved)}
  // From version 10 of execution: a shape or a size that makes a node stand on another lays the drawing out
  // again by its layout, where the visitor has not placed the nodes by hand. Before, the change was refused:
  // "Turn Old Pell into a star." "Old Pell and Ines would overlap."
  const crowded=config.reshapeArranges&&!layout.manual&&['set','scale','stretch','dimensions'].includes(op)&&(()=>{
    const boxes=[...remaining.values()].map(o=>{const [w,h]=dimensions(config,o);return [o.x-Math.floor(w/2),o.y-Math.floor(h/2),o.x+Math.ceil(w/2),o.y+Math.ceil(h/2)]})
    return boxes.some((p,i)=>boxes.slice(0,i).some(q=>!(p[2]+8<=q[0]||q[2]+8<=p[0]||p[3]+8<=q[1]||q[3]+8<=p[1])))
  })()
  let objects=next.objects
  if(order.length>=2&&(added||reshaped||crowded||graphChange&&!layout.manual)){
    const seq=order.map(k=>remaining.get(k))
    const appendOnly=!crowded&&(layout.manual||axis==='row'||axis==='column')
    const positions=appendOnly?[positionNew(config,next,seq,remaining.get(focus))]:
      arrange(config,seq,objects,axis)
    const placed=new Map(positions.map(o=>[o.id,o]))
    objects=objects.map(o=>placed.get(o.id)??o)
  }
  return [{...next,objects,layout},focus]
}
function apply(config,scene,op,a){
  const {book,ink,cat}=config
  const {objects}=scene
  const find=(id,kind)=>lookup(scene,id,kind)
  const node=k=>find(k,'node')
  const next=patch=>({...scene,...patch,revision:scene.revision+1})
  function update(changes){
    return [next({objects:objects.map(o=>changes.find(c=>c.id===o.id)??o)}),changes[0].id]
  }
  function change(o,patch){
    if(!Object.entries(patch).some(([k,v])=>v!==o[k])){
      const target=o.kind==='edge'?node(o.start).label+' → '+node(o.end).label:o.label
      if(op==='redirect'||op==='reconnect')throw Error('That arrow already runs from '+node(o.start).label+' to '+node(o.end).label+'.')
      throw Object.assign(Error(target+' already has that '+(a.property||Object.keys(patch)[0])+'.'),{already:true})
    }
    return update([{...o,...patch}])
  }
  if(op==='together'){
    // Several nodes moved as one: each by the way that a node alone would go, further where it would land on a node
    // that stays. To an edge of the drawing the nearest of them goes one step beyond it.
    const list=a.moves.map(m=>node(m.target)),stay=nodes(scene).filter(o=>!list.includes(o)),{direction,position,distance}=a.moves[0]
    const [dx,dy]=(book.direction[direction??position]??'0 0').split(' ').map(Number)
    let x=0,y=0
    if(a.op==='shift'){
      const n=number(distance,1,100000)
      require(dx||dy,'Unknown direction')
      x=n*dx;y=n*dy
    }else if(dx||dy){
      do{x+=dx*step;y+=dy*step}while(list.some(o=>stay.some(q=>q.x===o.x+x&&q.y===o.y+y)))
    }else{
      const all=nodes(scene),most=(f,k,rows)=>Math[f](...rows.map(o=>o[k]))
      const edge={bottom:['y',most('max','y',all)+step-most('min','y',list)],top:['y',most('min','y',all)-step-most('max','y',list)],
        farleft:['x',most('min','x',all)-step-most('max','x',list)],farright:['x',most('max','x',all)+step-most('min','x',list)]}
      require(Object.hasOwn(edge,position),'Unknown direction')
      if(edge[position][0]==='x')x=edge[position][1]
      else y=edge[position][1]
    }
    return update(list.map(o=>({...o,x:number(String(o.x+x),-100000,100000),y:number(String(o.y+y),-100000,100000)})))
  }
  if(op==='shift'||op==='bend'){
    const n=number(a.distance,1,100000)
    const [dx,dy]=(book.direction[a.direction]??'0 0').split(' ').map(Number)
    require(dx||dy,'Unknown direction')
    if(op==='shift'){
      const o=node(a.target)
      return apply(config,scene,'at',{target:o.id,x:String(o.x+n*dx),y:String(o.y+n*dy)})
    }
    const e=find(a.edge,'edge')
    require(!e.route.includes(' '),'Choose a bend first')
    const start=node(e.start),end=node(e.end)
    const [x,y]=e.route?e.route.split(',').map(Number):[Math.round((start.x+end.x)/2),Math.round((start.y+end.y)/2)]
    return apply(config,scene,'set',{target:e.id,property:'route',value:(x+n*dx)+','+(y+n*dy)})
  }
  if(op==='stretch'){
    const n=number(a.distance,1,100000),o=node(a.target)
    require(Object.hasOwn(book.stretch,a.change),'Unknown resize')
    const [dw,dh,anchor]=book.stretch[a.change].split(' ').map(Number)
    const [w,h]=dimensions(config,o)
    const [s]=apply(config,scene,'dimensions',{target:o.id,width:String(w+n*dw),height:String(h+n*dh)})
    const x=number(String(o.x+Math.round(anchor*n*dw/2)),-100000,100000)
    const y=number(String(o.y+Math.round(anchor*n*dh/2)),-100000,100000)
    return update([{...lookup(s,o.id),x,y}])
  }
  if(op==='node')return add(scene,'node',a.name)
  if(op==='shape'){
    const k=lower(a.shape)
    require(Object.hasOwn(book.shape,k),'Unknown shape')
    return add(scene,'node',fresh(scene,k[0].toUpperCase()+k.slice(1)),{shape:book.shape[k]})
  }
  if(op==='arrow'){
    node(a.from);node(a.to)
    require(a.from!==a.to,'Two different nodes required')
    // A tool that draws several arrows gives each its label: the next automatic one, or the verb of a clause.
    return add(scene,'edge',a.label??'',{start:a.from,end:a.to})
  }
  if(['redirect','reverse','reconnect'].includes(op)){
    const edge=find(a.edge,'edge')
    const nextStart=op==='reverse'?edge.end:op==='redirect'?edge.start:node(a.start).id
    const nextEnd=op==='reverse'?edge.start:op==='redirect'?node(a.to).id:edge.end
    require(nextStart!==nextEnd,'Self link')
    if(config.reuseArrows&&objects.some(o=>o.kind==='edge'&&o.id!==edge.id&&o.start===nextStart&&o.end===nextEnd))
      throw Error('An arrow from “'+node(nextStart).label+'” to “'+node(nextEnd).label+'” is already on the drawing.')
    if(op==='reverse')return change(edge,{start:edge.end,end:edge.start,tail:edge.tip,tip:edge.tail,
      route:edge.route?.split(' ').reverse().join(' ')})
    return change(edge,{start:nextStart,end:nextEnd})
  }
  if(op==='layout'||op==='group'){
    const seq=a.members.map(node)
    const whole=op==='layout'&&scene.layout&&seq.length===nodes(scene).length
    require((whole||seq.length>=2)&&new Set(a.members).size===seq.length,'Distinct members required')
    if(op==='group'){
      require(!objects.some(o=>o.members.some(k=>a.members.includes(k))),'Already grouped')
      return add(scene,'group',a.name,{members:[...a.members].sort()})
    }
    require(arrangements.includes(a.axis),'Unknown layout')
    // The whole drawing laid out anew takes the order with the fewest arrows over each other; a part of it that
    // the request names keeps the order of the request.
    const members=whole&&config.layoutOrder?untangled(config,seq,objects,a.axis):seq
    // From version 10: a part of the drawing arranged where other nodes stand is moved, as it is, to the nearest
    // free place. Before, "put Kiln and Orders in a row" was refused whenever the row met a node left out.
    const placed=seq.length<2?[]:!whole&&config.reshapeArranges?cleared(config,arrange(config,members,objects,a.axis),objects):
      arrange(config,members,objects,a.axis)
    const [result,focus]=seq.length<2?[next({}),seq[0]?.id??'']:update(placed)
    if(!scene.layout)return [result,focus]
    const layout=whole?{axis:a.axis,order:members.map(o=>o.id),manual:false}:{...scene.layout,manual:true}
    return [{...result,layout},focus]
  }
  if(op==='clear'||op==='clear-chart')return [next({bars:[],objects:op==='clear'?[]:objects}),'']
  if(op==='bar'){
    const bars=new Map(scene.bars),key=a.label.trim()
    require(key&&[...key].length<=40&&!/\p{C}/u.test(key),'Bad bar label')
    bars.set(key,number(a.amount,0,1e9,false))
    return [next({bars:[...bars]}),'']
  }
  const item=find(a.target),id=item.id
  if(a.measurement||op==='scale'||op==='dimensions'){
    node(id)
    const metric=a.measurement??a
    if(metric.size){
      require(Object.hasOwn(book.scale,metric.size),'Unknown size')
      return change(item,{size:metric.size,width:0,height:0})
    }
    if(metric.direction!==undefined){
      const steps=metric.steps??1
      require(Number.isInteger(steps)&&steps>=1,'Invalid step count')
      const delta=Number(book.delta[metric.direction])*steps
      require(delta,'Invalid direction')
      const sizes=Object.keys(book.scale),size=sizes[sizes.indexOf(item.size)+delta]
      if(!item.width&&size)return change(item,{size})
      const [width,height]=dimensions(config,item).slice(0,2).map(v=>round(v*1.25**delta))
      require(Math.max(width,height)<=maxExtent,'SVG pixel precision exceeded')
      return change(item,{width,height})
    }
    let {width,height}=metric
    if(metric.factor!==undefined||metric.offset!==undefined){
      const [w,h]=dimensions(config,item)
      const adjust=v=>round(v*(metric.factor??1)+(metric.offset??0))
      width=String(metric.axis==='height'?w:adjust(w))
      height=String(metric.axis==='width'?h:adjust(h))
    }
    width=number(width,1,maxExtent)
    height=number(height,1,maxExtent)
    require(!['circle','square'].includes(item.shape)||width===height,'Equal sides required')
    return change(item,{width,height})
  }
  if(op==='delete'){
    const kept=[]
    for(let o of objects){
      if(o===item||o.start===id||o.end===id)continue
      if(o.members.includes(id)){
        o={...o,members:o.members.filter(k=>k!==id)}
        if(o.members.length<2)continue
      }
      kept.push(o)
    }
    return [next({objects:kept}),'']
  }
  if(op==='remove'||op==='ungroup'){
    require(op!=='ungroup'||item.kind==='group','Expected a group')
    require(!objects.some(o=>o.members.includes(id)||o.start===id||o.end===id),'Object still referenced')
    return [next({objects:objects.filter(o=>o!==item)}),'']
  }
  if(op==='rename'||op==='set'&&a.property==='label'){
    const name=op==='rename'?a.name:a.value
    if(name!==''||item.kind!=='edge'||op==='rename')label(scene,name,id,item.kind)
    return change(item,{label:name})
  }
  if(op==='set'){
    const key=a.property,v=lower(a.value)
    if(item.kind==='edge'&&Object.hasOwn(endDefaults,key)){
      require(validEnd(key,v),'Unknown connector setting')
      return change(item,{[key]:v})
    }
    if(item.kind==='edge'&&['tail','tip','route'].includes(key)){
      if(v==='auto')return change(item,{[key]:key==='route'?'':null})
      if(key!=='route')return change(item,{[key]:number(book.compass?.[v]??v,0,359)})
      require(/^-?\d+,-?\d+( -?\d+,-?\d+)*$/.test(v),'Use x,y pairs for the bends.')
      for(const n of v.split(/[ ,]/))number(n,-100000,100000)
      for(const point of v.split(' ')){
        const [x,y]=point.split(',').map(Number)
        require(!nodes(scene).some(n=>2*Math.abs(n.x-x)<dimensions(config,n)[0]&&2*Math.abs(n.y-y)<dimensions(config,n)[1]),'Place bends outside nodes.')
      }
      return change(item,{route:v})
    }
    if(key==='font'&&item.kind==='node')return change(item,{font:v==='auto'?0:number(v,1,maxExtent)})
    if(key==='background'&&item.kind!=='edge'&&v==='auto')return change(item,{background:''})
    if(key==='shape'&&item.kind==='node'&&Object.hasOwn(book.shape,v))
      return change(item,{shape:book.shape[v],width:0,height:0})
    if((key==='colour'||key==='background')&&Object.hasOwn(ink,v)){
      require(item.kind!=='edge'||key==='colour','No background on edges')
      return change(item,{[key]:v})
    }
    if(key==='size'&&item.kind==='node'&&Object.hasOwn(book.scale,v))
      return change(item,{size:v,width:0,height:0})
    require(key==='style'&&item.kind==='edge'&&Object.hasOwn(cat.style,v),'Cannot set '+key+' to '+a.value+' on '+(item.label||item.kind)+'.')
    return change(item,{style:v})
  }
  node(id)
  if(op==='copy'){
    const {shape,colour,background,size,width,height,y,font}=item
    return add(scene,'node',fresh(scene,item.label+' copy'),{shape,colour,background,size,width,height,y,font})
  }
  if(op==='at')return change(item,{x:number(a.x,-100000,100000),y:number(a.y,-100000,100000)})
  if(op==='swap'){
    const other=node(a.other)
    require(item!==other,'Expected distinct nodes')
    return update([{...item,x:other.x,y:other.y},{...other,x:item.x,y:item.y}])
  }
  require(op==='move'||op==='place','Unknown action')
  const origin=op==='place'?node(a.anchor):item,rel=a.relation??a.position
  require(op==='move'||origin!==item,'Cannot place a node relative to itself')
  const ns=nodes(scene)
  if(op==='move'&&!Object.hasOwn(book.direction,rel)){
    const xs=ns.map(o=>o.x),ys=ns.map(o=>o.y)
    const edge={bottom:{y:Math.max(...ys)+step},top:{y:Math.min(...ys)-step},farleft:{x:Math.min(...xs)-step},farright:{x:Math.max(...xs)+step}}
    require(Object.hasOwn(edge,rel),'Unknown direction')
    return change(item,edge[rel])
  }
  require(Object.hasOwn(book.direction,rel),'Unknown direction')
  const [dx,dy]=book.direction[rel].split(' ').map(Number)
  require(dx||dy||op==='place'&&['row','column'].includes(rel),'Unknown direction')
  let x=rel==='row'?item.x:origin.x+dx*step,y=rel==='column'?item.y:origin.y+dy*step
  while(ns.some(o=>o!==item&&o.x===x&&o.y===y)){
    x+=(dx||Number(rel==='row'))*step
    y+=(dy||Number(rel==='column'))*step
  }
  return change(item,{x,y})
}
