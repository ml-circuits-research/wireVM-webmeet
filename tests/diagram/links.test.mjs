// The arrows that each layout suggests between its nodes.
import test from 'node:test'
import assert from 'node:assert/strict'
import {links} from '../../wireVMTools/diagram/figures.mjs'
import {layouts} from '../../wireVMTools/diagram/scene.mjs'

test('every layout links every node, with no arrow twice and none to itself',()=>{
  for(const name of layouts)for(const n of [2,3,5,8,10,13]){
    const pairs=links(name,n),seen=new Set(),touched=new Set()
    for(const [i,j] of pairs){
      assert.ok(i!==j&&i>=0&&j>=0&&i<n&&j<n,name+' '+n)
      const key=Math.min(i,j)+'-'+Math.max(i,j)
      assert.ok(!seen.has(key),name+' '+n+' repeats '+key)
      seen.add(key);touched.add(i);touched.add(j)
    }
    assert.equal(touched.size,n,name+' '+n+' leaves a node alone')
    // One piece: every node is reached from the first.
    const reached=new Set([0])
    for(let k=0;k<n;k++)for(const [i,j] of pairs){if(reached.has(i))reached.add(j);if(reached.has(j))reached.add(i)}
    assert.equal(reached.size,n,name+' '+n+' falls apart')
  }
})
test('an outline closes, a line does not, a hub spreads from its first node',()=>{
  assert.deepEqual(links('ring',4),[[0,1],[1,2],[2,3],[3,0]])
  assert.deepEqual(links('heart',3),[[0,1],[1,2],[2,0]])
  assert.deepEqual(links('ring',2),[[0,1]])
  assert.deepEqual(links('row',4),[[0,1],[1,2],[2,3]])
  assert.deepEqual(links('spiral',3),[[0,1],[1,2]])
  assert.deepEqual(links('hub',4),[[0,1],[0,2],[0,3]])
  assert.deepEqual(links('fan',3),[[0,1],[0,2]])
  assert.deepEqual(links('row',1),[])
})
test('a pyramid goes down row by row, a grid joins its neighbours, a tree has two children a node',()=>{
  assert.deepEqual(links('pyramid',6),[[0,1],[0,2],[1,3],[1,4],[2,4],[2,5]])
  assert.deepEqual(links('grid',4),[[0,1],[0,2],[1,3],[2,3]])
  assert.deepEqual(links('ladder',4),[[0,1],[0,2],[1,3],[2,3]])
  assert.deepEqual(links('tree',5),[[0,1],[0,2],[1,3],[1,4]])
  assert.deepEqual(links('cross',6),[[0,1],[0,2],[0,3],[0,4],[1,5]])
  const funnel=links('funnel',6)
  assert.equal(funnel.length,6)
  assert.ok(funnel.every(([i,j])=>i<j))
})
