// Generated from the SOP declarations of the dataset by tools/extensions.mjs.
export default [
  {
    "name": "links",
    "operation": "tool.draw-links",
    "intent": {
      "intent": "connect",
      "form": "by-layout"
    },
    "fields": {
      "members": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.selection"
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
      "tool.draw-links",
      "tool.call"
    ],
    "effect": {
      "must": [
        "draw.revision",
        "draw.result"
      ],
      "may": [
        "draw.focus"
      ],
      "many": [
        "draw.view",
        "draw.edge"
      ],
      "writes": [
        "document"
      ]
    }
  },
  {
    "name": "sketch",
    "operation": "tool.draw-sketch",
    "intent": {
      "intent": "sketch",
      "form": "by-subject"
    },
    "fields": {
      "subject": {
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
      "tool.draw-sketch",
      "tool.call"
    ],
    "effect": {
      "must": [
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view",
        "draw.node",
        "draw.edge"
      ],
      "writes": [
        "document"
      ]
    }
  },
  {
    "name": "discussion",
    "operation": "tool.draw-discussion",
    "intent": {
      "intent": "setting",
      "form": "discussion"
    },
    "fields": {
      "revision": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.revision"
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
      "tool.draw-discussion",
      "tool.call"
    ],
    "effect": {
      "must": [
        "draw.result"
      ],
      "may": [],
      "many": [],
      "writes": []
    }
  }
]
