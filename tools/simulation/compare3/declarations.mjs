// declarations.mjs OUT.json      the tools of the menu of a version, declared for the chat template of FunctionGemma, and
// as one line each, which is what the model is shown
import {writeFileSync} from 'node:fs'
import {openModel} from '../../../models/common/release.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {execution,encoder} from '../execution.mjs'
import {policy} from '../arms.mjs'
import {declarations,signatures,menuOf} from './view.mjs'
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
const run=execution(Number(process.env.WEBMEET_EXECUTION))
Object.assign(runtime.host,run.host,{nominalSpans:true,sourceOrder:true})
if(run.extensions)runtime.host.extensions=true
if(run.setTargets)runtime.host.setTargets=run.setTargets
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen',[...policyConfig.bank]),config=active.lib.config
encoder(run,runtime.host,config)
writeFileSync(process.argv[2],JSON.stringify({execution:Number(process.env.WEBMEET_EXECUTION),tools:declarations(config),signatures:signatures(config),menu:menuOf(config)},null,1)+'\n')
console.log(config.ops.length,JSON.stringify(menuOf(config)).slice(0,1500))
await runtime.lib.close();process.exit(0)
