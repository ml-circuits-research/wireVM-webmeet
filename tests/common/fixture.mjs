// Exercise the entire frozen menu, including the optional misc provider.
import {after} from 'node:test'
import {openModel} from '../../models/common/release.mjs'
import {registry} from '../../wireVMTools/common/registry.mjs'
import diagram from '../../wireVMTools/diagram/index.mjs'
import profiling from '../../wireVMTools/profiling/index.mjs'
import knowledge from '../../wireVMTools/knowledge/index.mjs'
import misc from '../../wireVMTools/misc/index.mjs'

export const tools=registry([diagram,profiling,knowledge,misc])
export const {runtime}=await openModel('wireVSS',{weights:false,tools})
after(()=>runtime.lib.close())
