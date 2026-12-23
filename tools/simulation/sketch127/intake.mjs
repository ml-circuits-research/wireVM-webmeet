// Extend the signed register for incomplete, individually keyed CLI outputs.
import {withPartial} from '../author38/partial.mjs'
import {registry as complete} from './submitted.mjs'
import * as design from './design.mjs'
export const registry=()=>withPartial(complete(),design)
