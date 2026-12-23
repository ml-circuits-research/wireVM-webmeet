"""Compare JS pre-decision hashes with an earlier physical training pack, without a reader."""
from pathlib import Path
import json
import sys
import subprocess

if not __package__:
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from clauses99.collect import digest, read, root, runs, sha
from rounds131.replay_exposure import fingerprints


def main():
    source = runs/'sketch127/probe-pack-first'
    meta = source/'collection.json'
    assert digest(meta)=='49ab955ee52b47c13127b5ce04ad0a76dc01db0df32459f280aa74ac01231ca3'
    assert digest(source/'encoded/input4.npz')=='1a49f225ce4f6a1010973d94740a9f5cc82bb4475349a5473a19ea77eb745f1a'
    data = read(meta)
    scene = source/'whole.jsonl'
    assert data['probe']==4 and data['shards']['whole']['accepted']==digest(scene)
    script = """
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {openModel} from './models/common/release.mjs'
import {withAcknowledgement} from './wireVMTools/misc/acknowledgement.mjs'
import {request} from './wireVMTools/common/inference.mjs'
import {sentences} from './models/common/training/translate.mjs'
import {trainingSession} from './tools/simulation/live55/world.mjs'
import {policy} from './tools/simulation/arms.mjs'
import {digest} from './tools/simulation/backward31/core.mjs'
import {fingerprint} from './tools/simulation/rounds131/transaction.mjs'
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
try{
  Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
  Object.assign(runtime,{inputCondition:'input4',readReply:async()=>{throw Error('No inference')}})
  const active=await policy(runtime,'frozen')
  for(const r of readFileSync(process.argv[1],'utf8').trimEnd().split('\\n').map(JSON.parse)){
    assert(r.split==='train'&&!r.history.length)
    const state=trainingSession(r.scene,r.focus)
    const {enc}=request(active,state,sentences(r.syntax,r.sourceOrder))
    assert.equal(digest([enc.features,enc.handles]),r.expectedStart)
    const input=fingerprint(active.lib.config,enc)
    // Future events cannot change an earlier physical prefix.
    enc.add([])
    assert.deepEqual(fingerprint(active.lib.config,enc,input.length),input)
    console.log(JSON.stringify(input))
  }
}finally{await runtime.lib.close()}
"""
    raw = subprocess.check_output(['node','--input-type=module','-e',script,scene],cwd=root)
    actual = list(map(json.loads,raw.splitlines()))
    assert len(actual)==data['shards']['whole']['rows']==68
    for i,(worker,physical) in enumerate(zip(actual,fingerprints(source/'encoded'),strict=True)):
        assert worker==physical,(i,worker,physical)
    print('Matched all linked pre-decision prefixes',len(actual),sha(raw))


if __name__=='__main__':
    main()
