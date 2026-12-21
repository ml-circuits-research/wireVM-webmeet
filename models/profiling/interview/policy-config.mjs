// Node loader for the versioned, single-menu interview policy.
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {dataset} from '../../common/release.mjs'
import {config} from './config.mjs'
const read=file=>readFile(join(dataset,file),'utf8')
export const policyConfig={...config,
  context:await read('schemas/profiling/worlds/editor/interview-context/profile.sop'),
  questions:JSON.parse(await read('worlds/profiling/editor/interview/questions-rvss.json'))}
