import test from 'node:test'
import assert from 'node:assert/strict'
import {diagramBrief} from '../../wireVMTools/diagram/brief.mjs'

function plan(...lines){
  const result=diagramBrief(lines.join('\n'))
  assert.equal(result?.kind,'graph',result?.reason)
  assert.equal(result.requiresConsent,true)
  assert.equal(result.replace,true)
  return result
}

test('diagram subjects change without changing the role of a central receiver',()=>{
  for(const [center,a,b,c] of [['Aster','Marigold','Holly','Fern'],['Beacon','North Pier','South Pier','Ferry']]){
    const g=plan(
      'Draw a new diagram in a hub layout.',
      'Place a purple hexagon called '+center+' in the center.',
      'Send arrows from '+a+' and '+b+' to '+center+'.',
      'Have '+center+' point to '+c+'.',
      'Make '+c+' a blue circle.'
    )
    assert.equal(g.preset,'hub')
    assert.equal(g.labels[0],center)
    assert.deepEqual(g.edges,[[a,center],[b,center],[center,c]])
    assert.deepEqual(g.styles[0],{colour:'purple',shape:'hexagon'})
    assert.deepEqual(g.styles[g.labels.indexOf(c)],{colour:'blue',shape:'circle'})
  }
})

test('an ordered roster gives adjacent links their direction, additional edges stay separate',()=>{
  const g=plan(
    'Replace our diagram with a diagram for the lighting sequence.',
    'List Blue, Amber and Lilac in a row.',
    'Connect each pair of consecutive stages.',
    'Draw a separate arrow from Lilac to Blue.',
    'Label that arrow "restart".'
  )
  assert.deepEqual(g.edges,[['Blue','Amber'],['Amber','Lilac'],['Lilac','Blue']])
  assert.deepEqual(g.edgeLabels,[null,null,'restart'])
  assert.equal(g.preset,'row')
})

test('the current branch can supply a shared start with two independent captions',()=>{
  const g=plan(
    'Replace the drawing with a park map.',
    'Arrange Checkpoint, Trail and Bike Rack in a grid.',
    'From Checkpoint, add an arrow to Trail marked "foot" and one to Bike Rack marked "bike".',
    'Make Checkpoint a grey diamond.'
  )
  assert.deepEqual(g.edges,[['Checkpoint','Trail'],['Checkpoint','Bike Rack']])
  assert.deepEqual(g.edgeLabels,['foot','bike'])
})

test('independent path clauses retain multiple intermediate destinations',()=>{
  const g=plan(
    'Make a fresh diagram for the hike.',
    'Show two routes starting at Gate, one through Wood to Hill and another through Dale to Camp.',
    'Draw two links from Hill to Rest and Camp to Rest.',
    'Use a tree layout.'
  )
  assert.deepEqual(g.edges,[['Gate','Wood'],['Wood','Hill'],['Gate','Dale'],['Dale','Camp'],['Hill','Rest'],['Camp','Rest']])
})

test('an incomplete inventory or ambiguous instruction cannot authorize a clear',()=>{
  for(const lines of [
    ['Use six stations called One, Two and Three.','Connect One to Two and Three.'],
    ['Join each pair of consecutive stations.'],
    ['Split West into North and South.','Label that arrow "fog".'],
    ['Use a ring layout for River, Park and Cave.','Connect River to Park.'],
    ['Put Basin in the middle.','Place Field in the center.','Connect Field to Basin.']
  ]){
    const g=diagramBrief(['Start a new diagram.',...lines].join('\n'))
    assert.equal(g.kind,'incomplete',lines.join(' '))
    assert.equal(g.requiresConsent,undefined)
  }
})
