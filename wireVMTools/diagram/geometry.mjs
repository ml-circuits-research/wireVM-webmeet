// Geometry is shared by the committed SVG and the pointer preview. Angles follow SVG y-down.
import {round} from './scene.mjs'

export function polygon(o,custom){
  const [w,h]=o.extent
  if(custom)return custom.split(' ').map(p=>{
    const [x,y]=p.split(',').map(Number)
    return [round(o.x+w*(x-50)/100),round(o.y+h*(y-50)/100)]
  })
  const n={star:10,triangle:3,diamond:4,pentagon:5,hexagon:6,octagon:8}[o.shape]
  if(!n)throw Error('Unknown shape')
  return Array.from({length:n},(_,i)=>{
    const a=2*Math.PI*i/n,r=o.shape==='star'&&i%2?.51:1
    return [round(o.x+w/2*r*Math.sin(a)),round(o.y-h/2*r*Math.cos(a))]
  })
}
export const rect=(o,pad=0)=>[o.x-o.extent[0]/2-pad,o.y-o.extent[1]/2-pad,o.x+o.extent[0]/2+pad,o.y+o.extent[1]/2+pad]
const inside=([x,y],[l,t,r,b])=>l<x&&x<r&&t<y&&y<b
const same=(p,q)=>p[0]===q[0]&&p[1]===q[1]
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
const cross=(x,y,u,v)=>x*v-y*u

// Intersect the actual outline, including a star's notches, with the ray from its centre.
function port(o,degrees,outlines){
  const angle=degrees*Math.PI/180,dx=Math.cos(angle),dy=Math.sin(angle)
  const [w,h]=o.extent,a=w/2,b=h/2
  const edge=Math.min(a/Math.abs(dx),b/Math.abs(dy))
  let t=edge
  if(o.primitive==='oval')t=1/Math.hypot(dx/a,dy/b)
  if(o.shape==='rounded'){
    const r=Math.min(14,a,b),x=a-r,y=b-r
    if(Math.abs(dx)*edge>x&&Math.abs(dy)*edge>y){
      const m=x*Math.abs(dx)+y*Math.abs(dy)
      t=m+Math.sqrt(Math.max(0,m*m-x*x-y*y+r*r))
    }
  }
  if(o.primitive==='polygon'){
    const points=polygon(o,outlines[o.shape])
    t=0
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i],[u,v]=points[(i+1)%points.length]
      const d=cross(dx,dy,u-x,v-y)
      if(Math.abs(d)<1e-8)continue
      const f=cross(x-o.x,y-o.y,dx,dy)/d
      if(f>=-1e-7&&f<=1.0000001)t=Math.max(t,cross(x-o.x,y-o.y,u-x,v-y)/d)
    }
  }
  const at=d=>[round(o.x+dx*d),round(o.y+dy*d)]
  return [at(t),at(edge+26)]
}

// Open interiors are blocked. Border travel lets adjacent segments share a lane.
export function clear(p,q,boxes){
  return !boxes.some(box=>{
    let enter=0,leave=1
    for(let k=0;k<2;k++){
      const d=q[k]-p[k]
      if(!d){
        if(p[k]<=box[k]||p[k]>=box[k+2])return false
      }else{
        const a=(box[k]-p[k])/d,b=(box[k+2]-p[k])/d
        enter=Math.max(enter,Math.min(a,b))
        leave=Math.min(leave,Math.max(a,b))
      }
    }
    return enter<leave
  })
}
function between(p,q,boxes,manual){
  if((manual||p[0]===q[0]||p[1]===q[1])&&clear(p,q,boxes))return [p,q]
  // Fast path for a single elbow, then search the visibility grid around obstructing nodes.
  for(const m of [[p[0],q[1]],[q[0],p[1]]])if(clear(p,m,boxes)&&clear(m,q,boxes))return [p,m,q]
  const axes=[0,1].map(i=>[...new Set([p[i],q[i],...boxes.flatMap(b=>[b[i],b[i+2]])])].sort((a,b)=>a-b))
  const open=[{p,cost:0,score:0,axis:-1,path:[p]}],best=new Map()
  while(open.length){
    open.sort((a,b)=>b.score-a.score)
    const cur=open.pop()
    if(same(cur.p,q))return cur.path
    const key=cur.p+':'+cur.axis
    if(best.has(key))continue
    best.set(key,cur.cost)
    for(let i=0;i<2;i++)for(const step of [-1,1]){
      const n=cur.p.slice(),axis=axes[i]
      n[i]=axis[axis.indexOf(n[i])+step]
      if(n[i]==null||best.has(n+':'+i)||!clear(cur.p,n,boxes))continue
      const cost=cur.cost+distance(cur.p,n)+(cur.axis<0||i===cur.axis?0:16)
      open.push({p:n,axis:i,cost,score:cost+distance(n,q),path:[...cur.path,n]})
    }
  }
  return null
}
export const bends=o=>o.route?o.route.split(' ').map(s=>s.split(',').map(Number)):[]
const centre=o=>[o.x,o.y]
const sides=[0,90,180,270]
const axis=angle=>angle%180===0?0:1
const sign=angle=>angle===0||angle===90?1:-1
const towards=(o,p)=>Math.atan2(p[1]-o.y,p[0]-o.x)*180/Math.PI
// Slide a socket along a side, intersecting the outer silhouette at that
// coordinate. This also handles the indentations of a star or a document.
function socket(o,angle,shift,outlines){
  if(!shift||!sides.includes(angle))return port(o,angle,outlines)
  const i=axis(angle),j=1-i,d=sign(angle),a=o.extent[i]/2,b=o.extent[j]/2
  const p=centre(o)
  p[j]+=shift
  let x=a
  if(o.primitive==='oval')x=a*Math.sqrt(1-(shift/b)**2)
  if(o.shape==='rounded'){
    const r=Math.min(14,a,b),f=Math.max(0,Math.abs(shift)-b+r)
    x=a-r+Math.sqrt(Math.max(0,r*r-f*f))
  }
  if(o.primitive==='polygon'){
    x=-Infinity
    const pts=polygon(o,outlines[o.shape])
    for(let k=0;k<pts.length;k++){
      const u=pts[k],v=pts[(k+1)%pts.length]
      if(u[j]===v[j])continue
      const t=(p[j]-u[j])/(v[j]-u[j])
      if(t>=0&&t<=1)x=Math.max(x,d*(u[i]+t*(v[i]-u[i])-p[i]))
    }
    if(x===-Infinity)return port(o,angle,outlines)
  }
  const exit=p.slice()
  p[i]+=d*x
  exit[i]+=d*(a+26)
  return [p.map(round),exit.map(round)]
}
function simplify(points){
  const path=[]
  for(const p of points){
    const u=path.at(-2),v=path.at(-1)
    if(v&&same(v,p))continue
    if(u&&cross(v[0]-u[0],v[1]-u[1],p[0]-v[0],p[1]-v[1])===0){
      if((v[0]-u[0])*(p[0]-v[0])+(v[1]-u[1])*(p[1]-v[1])<0)return null
      path.pop()
    }
    path.push(p)
  }
  return path
}
// Give a shared segment a much larger cost than an isolated crossing.
function interference(a,b,used){
  const i=a[0]===b[0]?1:0,j=1-i
  let cost=0
  for(const [p,q] of used){
    if(p[j]===q[j]){
      const gap=Math.abs(a[j]-p[j])
      if(gap>=12)continue
      const n=Math.min(Math.max(a[i],b[i]),Math.max(p[i],q[i]))-Math.max(Math.min(a[i],b[i]),Math.min(p[i],q[i]))
      if(n>0)cost+=(12-gap)*(8+n/4)
    }else if((a[i]-p[i])*(b[i]-p[i])<0&&(p[j]-a[j])*(q[j]-a[j])<0)cost+=46
  }
  return cost
}
function price(path,used){
  let cost=(path.length-2)*43
  for(let k=1;k<path.length;k++){
    const p=path[k-1],q=path[k],n=distance(p,q)
    cost+=n+Math.max(0,24-n)*4+interference(p,q,used)
  }
  return cost
}
// Halve the clearance only if the neighbouring node is too close. A
// pinned connector must leave its own shape before turning in any case.
function outlet(o,angle,offset,context){
  const {outlines,nodes,tight}=context
  const [p,u]=socket(o,angle,offset,outlines)
  const other=tight.filter((_,i)=>nodes[i]!==o)
  if(clear(p,u,other))return [p,u]
  for(const n of [20,12,6,2]){
    const q=p.map((v,k)=>v+(u[k]-v)*n/distance(p,u))
    if(clear(p,q,other))return [p,q]
  }
  return null
}
function bridge(p,q,context,manual=false){
  for(const boxes of [context.boxes,context.tight]){
    if(!clear(p,p,boxes)||!clear(q,q,boxes))continue
    const path=between(p,q,boxes,manual)
    if(path)return path
  }
  return null
}
function choose(edge,context,assigned){
  const {byId,nodes,outlines,tight,boxes,used}=context
  const a=byId.get(edge.start),b=byId.get(edge.end)
  const others=tight.filter((_,i)=>nodes[i]!==a&&nodes[i]!==b)
  const turns=bends(edge).filter(p=>!tight.some(box=>inside(p,box)))
  const left=edge.tail??assigned?.left,right=edge.tip??assigned?.right
  const start=turns[0]??centre(b),finish=turns.at(-1)??centre(a)
  if(!turns.length&&edge.routing==='straight'&&edge.tail==null&&edge.tip==null){
    const [p]=port(a,towards(a,start),outlines),[q]=port(b,towards(b,finish),outlines)
    if(clear(p,q,others)&&distance(p,q)>=22)return {path:[p,q]}
  }
  // Manual bends are real waypoints. Keep them, including diagonal
  // segments, but still go around obstacles moved into their path.
  if(turns.length){
    const ends=[[a,left,start],[b,right,finish]].map(([o,pin,goal])=>{
      const angle=pin??towards(o,goal)
      const pair=outlet(o,angle,0,context)
      if(!pair)return null
      const [p,u]=pair
      if(pin==null&&clear(p,goal,tight.filter((_,i)=>nodes[i]!==o)))return [p,goal]
      const part=bridge(u,goal,context,true)
      return part?[p,...part]:null
    })
    if(ends.every(Boolean)){
      const path=ends[0]
      for(let i=1;i<turns.length;i++){
        const part=bridge(turns[i-1],turns[i],context,true)
        if(part)path.push(...part.slice(1))
      }
      path.push(...ends[1].reverse().slice(1))
      return {path:path.filter((p,i)=>!i||!same(p,path[i-1]))}
    }
  }
  let best=null
  const opts=(o,pin,slot)=> (pin==null?sides:[pin]).map(angle=>({
    angle,pair:outlet(o,angle,slot??0,context)
  })).filter(e=>e.pair)
  const source=opts(a,left,assigned?.from),dest=opts(b,right,assigned?.to)
  const candidates=[]
  for(const l of source)for(const r of dest){
    const i=axis(l.angle),j=1-i
    let [p,u]=l.pair,[q,v]=r.pair
    // Near alignment only needs a single straight line. Keep the two
    // endpoints level, even if one centre moved a few pixels.
    if((l.angle+180)%360===r.angle&&sides.includes(l.angle)&&sign(l.angle)*(q[i]-p[i])>0){
      const delta=q[j]-p[j]
      if(!delta||Math.abs(delta)<=Math.min(32,a.extent[j]*.36,b.extent[j]*.36)&&
          edge.tail==null&&edge.tip==null&&(!assigned?.from||!assigned?.to)){
        const t=assigned?.from?p[j]:assigned?.to?q[j]:round((q[j]+p[j])/2)
        const x=delta?socket(a,l.angle,t-centre(a)[j],outlines)[0]:p
        const y=delta?socket(b,r.angle,t-centre(b)[j],outlines)[0]:q
        if(x[j]===y[j]&&clear(x,y,others)&&sign(l.angle)*(y[i]-x[i])>0){
          const cost=price([x,y],used)+(distance(x,y)<20?420:0)
          if(!best||cost<best.cost)best={path:[x,y],left:l.angle,right:r.angle,cost}
        }
      }
    }
    const test=(via,relaxed=false)=>{
      const path=simplify([p,u,...via,v,q])
      if(!path||path.length<2)return
      const cost=price(path,used)+(relaxed?90:0)
      if(best&&cost>=best.cost)return
      let prev=u
      for(const point of [...via,v]){
        if(!clear(prev,point,relaxed?tight:boxes))return
        prev=point
      }
      best={path,cost,left:l.angle,right:r.angle}
    }
    const mid=u.map((x,k)=>round((x+v[k])/2))
    const via=(k,x)=>[u.map((z,d)=>d===k?x:z),v.map((z,d)=>d===k?x:z)]
    // Prefer centred elbows over short hooks at the arrowheads.
    if(u[0]===v[0]||u[1]===v[1])test([])
    else{
      test(via(i,mid[i]))
      test(via(j,mid[j]))
      test([[u[0],v[1]]])
      test([[v[0],u[1]]])
    }
    candidates.push({u,v,test,estimate:distance(p,u)+distance(q,v)+distance(u,v)})
  }
  // If all simple routes are obstructed, search along the edges of
  // expanded obstacles. Only drop the margin in a narrow corridor.
  if(!best){
    for(const {u,v,test} of candidates.sort((a,b)=>a.estimate-b.estimate)){
      const path=bridge(u,v,context)
      if(path)test(path.slice(1,-1),true)
      if(best)break
    }
  }
  if(!best&&assigned)return choose(edge,context)
  if(!best){
    // Dragging may temporarily overlap two nodes. Do not send a line
    // through the rest of the diagram while the preview is invalid.
    const p=port(a,towards(a,start),outlines)[0],q=port(b,towards(b,finish),outlines)[0]
    return {path:between(p,q,others,true)??[p,q]}
  }
  return best
}
function environment(nodes,outlines){
  return {nodes,outlines,byId:new Map(nodes.map(o=>[o.id,o])),
    tight:nodes.map(o=>rect(o)),boxes:nodes.map(o=>rect(o,14)),used:[]}
}
export function connector(edge,nodes,outlines={}){
  return choose(edge,environment(nodes,outlines)).path
}
export function routesFor(edges,nodes,outlines={}){
  const context=environment(nodes,outlines)
  const routes=new Map(),groups=new Map(),choices=new Map()
  for(const edge of edges){
    const choice=choose(edge,context)
    choices.set(edge,choice)
    for(const [id,angle,key,pin,other] of [[edge.start,choice.left,'from',edge.tail,edge.end],[edge.end,choice.right,'to',edge.tip,edge.start]]){
      if(!sides.includes(angle))continue
      const tag=id+':'+angle
      if(!groups.has(tag))groups.set(tag,[])
      const j=1-axis(angle)
      groups.get(tag).push({choice,key,pin,limit:context.byId.get(id).extent[j],position:centre(context.byId.get(other))[j]})
    }
  }
  for(const group of groups.values()){
    if(group.length===1)continue
    const fixed=group.some(s=>s.pin!=null)
    const slots=group.filter(s=>s.pin==null).sort((a,b)=>a.position-b.position)
    const gap=Math.min(26,group[0].limit*.68/Math.max(1,group.length-1))
    slots.forEach(({choice,key},i)=>{
      const offset=i-(slots.length-1)/2
      choice[key]=round((offset+(fixed?(offset<0?-.65:.65):0))*gap)
    })
  }
  for(const edge of edges){
    const hint=choices.get(edge)
    const split=hint.from!=null||hint.to!=null
    let best=split?choose(edge,context,hint):hint
    if(context.used.length&&best.cost!=null&&price(best.path,context.used)>price(best.path,[])+65){
      const alternative=choose(edge,context)
      if(alternative.cost<price(best.path,context.used))best=alternative
    }
    routes.set(edge.id,best.path)
    for(let i=1;i<best.path.length;i++)context.used.push([best.path[i-1],best.path[i]])
  }
  return routes
}
export function midpoint(points){
  let half=points.slice(1).reduce((s,p,i)=>s+distance(p,points[i]),0)/2
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],length=distance(a,b)
    if(half<=length&&length)return a.map((v,k)=>round(v+(b[k]-v)*half/length))
    half-=length
  }
  return points[0]
}
