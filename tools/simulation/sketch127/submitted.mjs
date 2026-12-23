import {resolve} from 'node:path'
import * as verified from '../author38/verified-packets.mjs'
import * as design from './design.mjs'
import * as writer from './assign.mjs'

export const registry=()=>verified.registry(design,writer,new URL('./assign.mjs',import.meta.url))
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)
  verified.status(process.argv.slice(2),registry,design)
