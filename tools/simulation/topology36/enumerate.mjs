// Offline feasibility, using one typed program for every labelled graph in the bounded universe.
import assert from 'node:assert/strict'
import {writeFile,readFile} from 'node:fs/promises'
import {openModel} from '../../../models/common/release.mjs'
import {empty,execute,call} from '../backward31/core.mjs'
const out=new URL('../../../tests/lineage/simulation/topology36/graphs.jsonl',import.meta.url)
const {runtime}=await openModel('wireVSS',{weights:false})
const records=[]
try {
  for(let n=1;n<=5;n++){
    const labels=['Aster','Berry','Cedar','Dune','Elk'].slice(0,n)
    const nodes=labels.map((_,i)=>({id:'obj'+(i+1)}))
    const added=labels.map(v=>call(null,'add',v))
    const edges=nodes.flatMap((a,i)=>nodes.flatMap((b,j)=>i===j?[]:[[i,j]]))
    const selected=[]
    function visit(start){
      const links=selected.map(([i,j])=>call(nodes[i],'arrow',nodes[j]))
      const row={n,edges:selected.slice()}
      try {
        const state=execute(runtime,empty(),added.concat(links),labels).session
        assert(!state.pending)
        const objects=state.scene.objects
        assert.deepEqual(objects.slice(0,n).map(o=>o.label),labels)
        const addresses=new Map(objects.slice(0,n).map((o,i)=>[o.id,i]))
        assert.deepEqual(objects.slice(n).map(o=>[addresses.get(o.start),addresses.get(o.end)]),selected)
      }catch(e){
        if(e.code==='ERR_ASSERTION')throw e
        row.rejected=e.message
      }
      records.push(JSON.stringify(row))
      if(n+links.length===9)return
      for(let k=start;k<edges.length;k++){
        selected.push(edges[k])
        visit(k+1)
        selected.pop()
      }
    }
    visit(0)
    console.log(n,records.length)
  }
  const body=records.join('\n')+'\n'
  if(process.argv.includes('--check'))assert.equal(await readFile(out,'utf8'),body)
  else await writeFile(out,body,{flag:'wx'})
}finally{await runtime.lib.close()}
