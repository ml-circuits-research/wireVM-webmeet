// atoms.mjs DIM < names.json: the fixed code of each name, +1 or -1 in every place, made as the encoder makes those of words.
import {readFileSync} from 'node:fs'
import {seed,atomBytes} from '../../../models/common/encoder.mjs'
const dim=+process.argv[2],names=JSON.parse(readFileSync(0,'utf8'))
process.stdout.write(Buffer.concat(names.map(n=>Buffer.from(atomBytes(seed('call '+n),dim)))))
