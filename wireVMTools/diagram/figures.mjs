// Layouts that are a figure: the nodes stand on an outline, along a line or in a filled shape. The editor has
// seven layouts that follow the arrows or a grid; these follow geometry only, for any number of nodes.
// Owner, 24 December: many more layouts, which the drawing tool knows how to place.
// Each figure gives, for n nodes, their places in units; cells() scales them so that no two boxes touch.
const turn=2*Math.PI
// n places at equal steps of length along a line through the points; closed comes back to its start.
function along(points,n,closed,phase=0){
  const path=closed?[...points,points[0]]:points
  const lengths=path.slice(1).map((p,i)=>Math.hypot(p[0]-path[i][0],p[1]-path[i][1]))
  const total=lengths.reduce((a,b)=>a+b,0)
  return Array.from({length:n},(_,k)=>{
    let d=total*(closed?(k+phase)/n:n>1?k/(n-1):0.5),i=0
    while(i<lengths.length-1&&d>lengths[i]){d-=lengths[i];i++}
    const t=lengths[i]?Math.min(1,d/lengths[i]):0
    return [path[i][0]+(path[i+1][0]-path[i][0])*t,path[i][1]+(path[i+1][1]-path[i][1])*t]
  })
}
const polygon=(k,stretch=1)=>Array.from({length:k},(_,i)=>[stretch*Math.sin(turn*i/k),-Math.cos(turn*i/k)])
const curve=(f,from,to,steps=240)=>Array.from({length:steps},(_,i)=>f(from+(to-from)*i/(steps-1)))
const loop=(f,steps=240)=>Array.from({length:steps},(_,i)=>f(turn*i/steps))
const outline=points=>n=>along(points,n,true)
const line=points=>n=>along(points,n,false)
// Rows of 1, 2, 3 ... nodes, each centred under the one before.
function rows(n){
  const out=[]
  for(let r=0,i=0;i<n;r++)for(let j=0;j<=r&&i<n;j++,i++)out.push([j-r/2,r*0.9])
  return out
}
export const figures={
  triangle:outline(polygon(3)),
  square:outline([[-1,-1],[1,-1],[1,1],[-1,1]]),
  diamond:outline(polygon(4)),
  pentagon:outline(polygon(5)),
  hexagon:outline(polygon(6)),
  octagon:outline(polygon(8)),
  oval:outline(loop(t=>[1.8*Math.sin(t),-Math.cos(t)])),
  heart:outline(loop(t=>[16*Math.sin(t)**3,-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))])),
  // The line crosses itself in the middle: a third of a step along, no two nodes meet there.
  eight:n=>along(loop(t=>{const s=1+Math.sin(t)**2;return [2*Math.cos(t)/s,2*Math.sin(t)*Math.cos(t)/s]}),n,true,1/3),
  arc:line(curve(t=>[-Math.cos(t),-Math.sin(t)],0,Math.PI)),
  horseshoe:line([[-1,-1],[-1,1],[1,1],[1,-1]]),
  vee:line([[-1,-1],[0,1],[1,-1]]),
  wave:n=>along(curve(t=>[t,-Math.sin(t)],0,Math.max(turn,turn*n/6)),n,false),
  spiral:n=>along(curve(t=>[(1+t)*Math.sin(t),-(1+t)*Math.cos(t)],0,Math.max(1.5*turn,turn*n/5),480),n,false),
  zigzag:n=>Array.from({length:n},(_,i)=>[i,i%2]),
  stairs:n=>Array.from({length:n},(_,i)=>[Math.ceil(i/2),Math.floor(i/2)]),
  diagonal:n=>Array.from({length:n},(_,i)=>[i,i]),
  // Rows that turn back at each end, so the order runs on without a jump.
  snake:n=>{const cols=Math.ceil(Math.sqrt(n));return Array.from({length:n},(_,i)=>{const r=Math.floor(i/cols),j=i%cols;return [r%2?cols-1-j:j,r]})},
  ladder:n=>Array.from({length:n},(_,i)=>[i%2,Math.floor(i/2)]),
  honeycomb:n=>{const cols=Math.ceil(Math.sqrt(n));return Array.from({length:n},(_,i)=>{const r=Math.floor(i/cols);return [i%cols+(r%2)/2,r*0.87]})},
  pyramid:rows,
  funnel:n=>{const cells=rows(n),deep=Math.max(...cells.map(p=>p[1]));return cells.map(([x,y])=>[x,deep-y]).reverse()},
  // The first node in the middle, the others on the four arms in turn.
  cross:n=>Array.from({length:n},(_,i)=>{if(!i)return [0,0];const d=Math.floor((i-1)/4)+1;return [[d,0],[0,d],[-d,0],[0,-d]][(i-1)%4]}),
  // The first node at the foot, the others on an arc above it.
  fan:n=>n<2?[[0,0]]:[[0,1],...along(curve(t=>[-1.6*Math.cos(t),-1.2*Math.sin(t)],0.15*Math.PI,0.85*Math.PI),n-1,false)],
  // Seeds of a sunflower: each a golden angle further and a little further out.
  sunflower:n=>Array.from({length:n},(_,i)=>{const a=i*2.39996323,r=Math.sqrt(i);return [r*Math.sin(a),-r*Math.cos(a)]})
}
// The places of n boxes of width w and height h: the figure, grown until every two boxes are apart along one axis.
export function cells(name,n,w,h){
  const points=figures[name](n)
  let scale=0
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    const dx=Math.abs(points[i][0]-points[j][0]),dy=Math.abs(points[i][1]-points[j][1])
    const need=Math.min(dx>1e-9?(w+56)/dx:Infinity,dy>1e-9?(h+48)/dy:Infinity)
    if(need!==Infinity&&need>scale)scale=need
  }
  if(!scale)scale=w+56
  const placed=points.map(([x,y])=>[Math.round(x*scale),Math.round(y*scale)])
  // Two nodes on the same spot of a figure: the later one goes one box lower.
  for(let j=1;j<n;j++)while(placed.slice(0,j).some(p=>Math.abs(p[0]-placed[j][0])<w+16&&Math.abs(p[1]-placed[j][1])<h+16))placed[j][1]+=h+48
  return placed
}

// The arrows that a layout suggests between its n nodes, as pairs of places in the order of the layout
// (owner, 24 December: connect automatically). An outline closes on itself, a line is a chain, a hub and a fan
// spread from their first node, a pyramid and a funnel go down row by row, a grid joins neighbours.
const closed=new Set(['ring','triangle','square','diamond','pentagon','hexagon','octagon','oval','heart','eight'])
const spread=new Set(['hub','fan'])
const lattice=new Set(['grid','ladder','honeycomb'])
const near=1e-6
export function links(name,n){
  if(n<2)return []
  const chain=Array.from({length:n-1},(_,i)=>[i,i+1])
  if(closed.has(name))return n>2?[...chain,[n-1,0]]:chain
  if(spread.has(name))return chain.map(([,j])=>[0,j])
  // A tree with no arrows yet: two children under each node, in order.
  if(name==='tree')return chain.map(([,j])=>[Math.floor((j-1)/2),j])
  // Out from the middle along each of the four arms.
  if(name==='cross')return chain.map(([,j])=>[j<5?0:j-4,j])
  const points=name==='grid'?Array.from({length:n},(_,i)=>{const cols=Math.ceil(Math.sqrt(n));return [i%cols,Math.floor(i/cols)]}):
    Object.hasOwn(figures,name)?figures[name](n):null
  if(!points)return chain
  const distance=(i,j)=>Math.hypot(points[i][0]-points[j][0],points[i][1]-points[j][1])
  if(lattice.has(name)){
    let least=Infinity
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)least=Math.min(least,distance(i,j))
    const out=[]
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(distance(i,j)<=least*1.1)out.push([i,j])
    return out
  }
  if(name==='pyramid'||name==='funnel'){
    // Each node takes an arrow from the nearest node of the row above; two when they are equally near.
    const rows=[...new Set(points.map(p=>p[1]))].sort((a,b)=>a-b).map(y=>points.flatMap((p,i)=>Math.abs(p[1]-y)<near?[i]:[]))
    const out=[]
    for(let r=1;r<rows.length;r++)for(const j of rows[r]){
      const least=Math.min(...rows[r-1].map(i=>distance(i,j)))
      for(const i of rows[r-1])if(distance(i,j)<=least+near)out.push([i,j])
    }
    return out
  }
  return chain
}
