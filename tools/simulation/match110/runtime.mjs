// Extra trainable relations over the existing SOP atoms. This projection
// receives neither a user string, a tool name nor a candidate score.
import {seed} from '../../../models/common/encoder.mjs'

export const version='match110.draw.view.v1'
const view=seed('vdraw.view'),literal=seed('vvm.value'),evidence=seed('vvm.evidence')
const value=seed('rvalue'),current=seed('vinput'),stored=seed('vstate')
const syntax=new Set(['nominal','clause','relation','coordination'].map(k=>seed('vsyntax.'+k)))
const code=(slot,source)=>2**32+2*slot+Number(source)

function* literals(f){
  for(let j=4;j<f.length;j+=2)if(f[j][0]===value)yield [f[j-1][0],f[j][1]]
}

export function agreement(features,world,edges,constants){
  const matches=new Map(),links=[],sources=new Set()
  const refs=i=>edges(i).map(([j])=>j-constants).filter(j=>j>=0)
  for(let i=0;i<world;i++){
    const f=features[i]
    if(f[0][1]!==view)continue
    if(f[1][1]!==stored)throw Error('Expected an existing drawing view')
    for(const [slot,id] of literals(f)){
      if(!matches.has(id))matches.set(id,[])
      matches.get(id).push([i,slot])
    }
  }
  if(!matches.size)return links
  const link=(i,id,group)=>{
    for(const [j,slot] of matches.get(id)??[])links.push([i,j,code(slot,group)])
  }
  for(let i=world;i<features.length;i++){
    const f=features[i]
    if(f[0][1]!==literal)continue
    if(f[1][1]!==current)throw Error('Expected an input literal')
    for(const [,id] of literals(f))link(i,id,false)
    for(const j of refs(i)){
      if(features[j][0][1]===evidence){
        for(const k of refs(j))sources.add(k)
      }else sources.add(j)
    }
  }
  for(const i of [...sources].sort((a,b)=>a-b)){
    const f=features[i]
    if(i<world||!syntax.has(f[0][1]))continue
    const ids=new Set(Array.from(literals(f),p=>p[1]))
    for(const id of [...ids].sort((a,b)=>a-b))link(i,id,true)
  }
  return links
}

export function attachAgreement(metadata,roles,input,rep,constants){
  if(metadata.version!==version||!Array.isArray(metadata.roles)||
    metadata.roles.some(r=>!roles.has(r)||r<2**32))throw Error('Unknown learned equality relation')
  // With a hidden drawing the links come from the drawing as it is. The first decision sees only the initial wires.
  const links=agreement(rep.linkFeatures??rep.features,rep.worldCount,i=>input[i+constants].edges,constants)
  for(const [src,dst,role] of links){
    if(roles.has(role))input[constants+src].edges.push([constants+dst,role])
  }
}
