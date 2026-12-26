# A call predicted as one vector and cleaned by likeness

The first idea of the project, asked for again by the owner on 26 December 2026, 21:03: the syntax as a VSA vector, the policy predicts the
VSA vector of a tool call, not clean, and the vector is cleaned by likeness while the schema of the tool says which fields it may hold.
The policies of today take VSA vectors in, one for each wire, and choose a tool and point at wires.

| Policy | In | Between | Out |
| --- | --- | --- | --- |
| A, wireVSS of today | one vector a wire | five layers of attention | a tool chosen, wires pointed at |
| B | the same | the same | one vector for the whole call, cleaned under the schema |
| C | one vector for the request, each wire bound to its place | keys predicted by a small network, applied by binding | as B |

B against A tests the way out alone; C against B tests the way in. C stands where toolVSS stands, which adds the wires up with nothing that tells
one from another. Same rows, same held-out requests, same tools for all.

A network cannot be asked to write the code of a name it never saw. It predicts the key, the place and the field to read, and the binding
takes the code of the name out of the request exactly.

`capacity.py` asks, with no learning, what one vector can hold. 600 requests of round 23, 2,291 values, half of the requests above 30 fields:

| Numbers in the vector | Requests read back whole | Calls read back whole |
| --- | --- | --- |
| 1,024 | 57.5% | 100% |
| 2,048 | 90.8% | 100% |
| 4,096 | 99.8% | 100% |
| 8,192 | 100% | 100% |

Status: capacity measured; B and C are not written.
