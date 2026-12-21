// Compose the support assistant here. Training and the demo share this list.
import {registry} from './common/registry.mjs'
import diagram from './diagram/index.mjs'
import profiling from './profiling/index.mjs'
import knowledge from './knowledge/index.mjs'

export const support=registry([diagram,profiling,knowledge])
