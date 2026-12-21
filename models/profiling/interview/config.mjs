import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {dataset} from '../../common/release.mjs'
const read=file=>readFile(join(dataset,file),'utf8')
export const home=join(dataset,'datasets/profiling/interview-v1')
export const config={
  base:await read('schemas/common/wirevm.sop'),
  ops:await read('schemas/profiling/tools/extensions/interview/ops.sop'),
  state:await read('schemas/profiling/worlds/editor/interview/profile.sop'),
  constants:await read('worlds/profiling/editor/interview/constants.sop'),
  bank:JSON.parse(await read('worlds/profiling/discovery/axes.json')).flatMap(g=>
    g.axes.map(({id,question})=>({id,question,group:g.id})))
}
