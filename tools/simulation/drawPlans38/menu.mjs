// Training-plan census only. Enumerate formal signatures before choosing any language.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {layouts} from '../../../wireVMTools/diagram/scene.mjs'
import {caps,endDefaults} from '../../../wireVMTools/diagram/ends.mjs'
import {digest} from '../backward31/core.mjs'

export const lineage=new URL('../../../tests/lineage/simulation/',import.meta.url)
const read=file=>JSON.parse(readFileSync(new URL(file,lineage),'utf8'))
export const {menu}=read('order32/scene/input1.json')
export const {classes,catalog}=read('coverage/classes.json')
export const contract=digest({menu,classes,catalog})
export const width=8
export const slotsOf=op=>menu.slots[menu.ops.indexOf(op)]
const cross=axes=>axes.reduce((rows,axis)=>rows.flatMap(row=>axis.map(v=>[...row,v])),[[]])
const keys=Object.keys

function details(c,{op,types,slots}){
  const result=[]
  function row(subtype={},identity='',constraint=''){
    result.push({subtype,identity,constraint})
  }
  const target=types[slots.indexOf('target')]
  const action=op.slice('tool.draw-'.length)
  if(types.includes('draw.object')){
    row({},'','draw.object is a supertype. Board handles only identify draw.node, draw.edge and draw.group.')
    return result
  }
  const directions=keys(c.book.direction)
  const distinct=field=>{row(field,'different');row(field,'same')}
  switch(action){
    case 'arrow':case 'pair':case 'swap':case 'at':case 'bar':case 'dimensions':
      distinct({});break
    case 'place':
      for(const relation of directions)distinct({relation})
      break
    case 'shift':case 'bend':
      for(const direction of directions)row({direction},'different')
      row({direction:'distance'},'same')
      break
    case 'stretch':
      for(const change of keys(c.book.stretch))row({change},'different')
      row({change:'distance'},'same')
      break
    case 'move':
      for(const position of [...directions,'top','bottom','farleft','farright'])row({position})
      break
    case 'include':
      for(const identity of ['new','first','second'])row({},identity)
      break
    case 'group':
      for(const membership of ['free','overlap'])row({membership})
      break
    case 'layout':
      for(const axis of layouts)for(const scope of ['pair','all'])row({axis,scope})
      break
    case 'redirect':case 'reconnect':
      for(const identity of ['new','start','end'])row({},identity)
      break
    case 'complete-link':
      for(const problem of keys(c.book.issue))distinct({problem})
      row({problem:null})
      break
    case 'ask':case 'ask-link':
      for(const problem of keys(c.book.issue))row({problem})
      break
    case 'find':
      for(const query of ['label','unique','several','none'])row({query})
      break
    case 'remove':case 'delete':
      if(target==='draw.node')for(const relation of ['isolated','grouped','connected'])row({relation})
      else row()
      break
    case 'count':
      for(const kind of keys(c.book.category))row({kind})
      break
    case 'shape':
      for(const shape of keys(c.book.shape))row({shape})
      break
    case 'scale':
      for(const direction of keys(c.book.delta))row({direction})
      break
    case 'set':{
      const properties={
        colour:keys(c.ink),background:[...keys(c.ink),'auto'],shape:keys(c.book.shape),label:['new'],
        size:keys(c.book.scale),font:['number','auto'],style:keys(c.cat.style),
        route:['single','multi','auto'],tip:[...keys(c.book.compass),'number','auto'],
        tail:[...keys(c.book.compass),'number','auto'],startcap:keys(caps),endcap:keys(caps),routing:['auto','straight']
      }
      for(const [property,values] of Object.entries(properties)){
        const compatible=property==='colour'||property==='label'||
          (property==='background'&&target!=='draw.edge')||
          (['shape','size','font'].includes(property)&&target==='draw.node')||
          (['style','route','tip','tail',...keys(endDefaults)].includes(property)&&target==='draw.edge')
        for(const value of compatible?values:values.slice(0,1))row({property,value},'different')
        row({property,value:property},'same')
      }
      break
    }
    default:row()
  }
  return result
}
export function enumerate(c){
  const rows=[]
  for(const [i,op] of menu.ops.entries()){
    if(!op?.startsWith('tool.draw-'))continue
    assert(c.ops.includes(op))
    const slots=menu.slots[i]
    assert.deepEqual(slots,c.slots[c.ops.indexOf(op)])
    const domains=slots.map((_,j)=>classes.filter((t,k)=>menu.domain[i][j][k]))
    assert(domains.every(axis=>axis.length&&axis.every(Boolean)))
    for(const types of cross(domains)){
      const key=op+'('+slots.map((s,k)=>s+'='+types[k]).join(',')+')'
      const base={key,op,slots,types}
      for(const detail of details(c,base)){
        const row={...base,...detail}
        rows.push({id:'dp38-'+digest(row).slice(0,16),...row})
      }
    }
  }
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
  assert.equal(new Set(rows.map(r=>r.op)).size,c.ops.filter(op=>op?.startsWith('tool.draw-')).length)
  return rows
}
