// Generated from the optional diagram SOP contract by tools/simulation/connect87/declarations.mjs.
export default {
  "operation": "tool.draw-connect",
  "intent": {
    "intent": "connect",
    "form": "by-hints"
  },
  "fields": {
    "from": {
      "kind": [
        "ref"
      ],
      "to": [
        "vm.value"
      ],
      "required": [
        "true"
      ],
      "present": [
        "true"
      ]
    },
    "to": {
      "kind": [
        "ref"
      ],
      "to": [
        "vm.value"
      ],
      "required": [
        "true"
      ],
      "present": [
        "true"
      ]
    }
  },
  "bases": [
    "tool.draw-connect",
    "tool.call"
  ],
  "effect": {
    "must": [
      "draw.revision",
      "draw.edge",
      "draw.result"
    ],
    "may": [
      "draw.focus"
    ],
    "many": [
      "draw.view"
    ],
    "writes": [
      "document"
    ]
  }
}
