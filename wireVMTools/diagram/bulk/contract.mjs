export default {
  "name": "bulk",
  "owner": "drawing",
  "imports": [
    "channel",
    "syntax",
    "vm"
  ],
  "fields": {
    "draw.kind": {
      "name": {
        "enum": [
          "node",
          "edge",
          "group",
          "object"
        ],
        "required": [
          "true"
        ]
      }
    },
    "draw.direction": {
      "name": {
        "enum": [
          "in",
          "out",
          "both"
        ],
        "required": [
          "true"
        ]
      }
    },
    "draw.list": {
      "source": {
        "kind": [
          "ref"
        ],
        "to": [
          "tool.draw-list"
        ],
        "required": [
          "true"
        ]
      },
      "item": {
        "kind": [
          "ref"
        ],
        "to": [
          "vm.value"
        ],
        "required": [
          "true"
        ],
        "many": [
          "true"
        ]
      }
    },
    "draw.changes": {
      "by": {
        "kind": [
          "ref"
        ],
        "to": [
          "tool.call"
        ],
        "required": [
          "true"
        ]
      },
      "revision": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.revision"
        ],
        "required": [
          "true"
        ]
      },
      "created": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.object"
        ],
        "many": [
          "true"
        ]
      },
      "updated": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.object"
        ],
        "many": [
          "true"
        ]
      },
      "omitted": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.object"
        ],
        "many": [
          "true"
        ]
      },
      "removed": {
        "kind": [
          "string"
        ],
        "many": [
          "true"
        ]
      },
      "bar": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.bar"
        ],
        "many": [
          "true"
        ]
      },
      "skipped": {
        "kind": [
          "ref"
        ],
        "to": [
          "vm.value"
        ],
        "many": [
          "true"
        ]
      }
    },
    "tool.draw-kind": {
      "kind": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.kind"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      }
    },
    "tool.draw-filter": {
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
      },
      "property": {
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
      "value": {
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
    "tool.draw-near": {
      "anchor": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.node"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      },
      "direction": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.direction"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      },
      "kind": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.kind"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      }
    },
    "tool.draw-members": {
      "group": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.group"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      }
    },
    "tool.draw-except": {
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
      },
      "target": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.object"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      }
    },
    "tool.draw-list": {
      "first": {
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
      "last": {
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
    "tool.draw-named": {
      "list": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.list"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      }
    },
    "tool.draw-nodes": {
      "list": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.list"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      }
    },
    "tool.draw-bars": {
      "list": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.list"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      }
    },
    "tool.draw-arrows": {
      "anchor": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.node"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      },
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
      },
      "direction": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.direction"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      }
    },
    "tool.draw-chain": {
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
    "tool.draw-many-set": {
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
      },
      "property": {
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
      "value": {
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
    "tool.draw-many-copy": {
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
    "tool.draw-many-delete": {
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
    "tool.draw-many-scale": {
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
      },
      "direction": {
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
    "tool.draw-many-move": {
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
      },
      "position": {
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
    "tool.draw-many-place": {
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
      },
      "relation": {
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
      "anchor": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.node"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      }
    },
    "tool.draw-many-shift": {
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
      },
      "direction": {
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
      "distance": {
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
    "tool.draw-translate": {
      "target": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.node"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      },
      "x": {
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
      "y": {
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
    "tool.draw-resize-by": {
      "target": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.node"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      },
      "width": {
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
      "height": {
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
    }
  },
  "bases": {
    "draw.kind": [
      "draw.kind"
    ],
    "draw.direction": [
      "draw.direction"
    ],
    "draw.list": [
      "draw.list"
    ],
    "draw.changes": [
      "draw.changes"
    ],
    "tool.draw-kind": [
      "tool.draw-kind",
      "tool.call"
    ],
    "tool.draw-filter": [
      "tool.draw-filter",
      "tool.call"
    ],
    "tool.draw-near": [
      "tool.draw-near",
      "tool.call"
    ],
    "tool.draw-members": [
      "tool.draw-members",
      "tool.call"
    ],
    "tool.draw-except": [
      "tool.draw-except",
      "tool.call"
    ],
    "tool.draw-list": [
      "tool.draw-list",
      "tool.call"
    ],
    "tool.draw-named": [
      "tool.draw-named",
      "tool.call"
    ],
    "tool.draw-nodes": [
      "tool.draw-nodes",
      "tool.call"
    ],
    "tool.draw-bars": [
      "tool.draw-bars",
      "tool.call"
    ],
    "tool.draw-arrows": [
      "tool.draw-arrows",
      "tool.call"
    ],
    "tool.draw-chain": [
      "tool.draw-chain",
      "tool.call"
    ],
    "tool.draw-many-set": [
      "tool.draw-many-set",
      "tool.call"
    ],
    "tool.draw-many-copy": [
      "tool.draw-many-copy",
      "tool.call"
    ],
    "tool.draw-many-delete": [
      "tool.draw-many-delete",
      "tool.call"
    ],
    "tool.draw-many-scale": [
      "tool.draw-many-scale",
      "tool.call"
    ],
    "tool.draw-many-move": [
      "tool.draw-many-move",
      "tool.call"
    ],
    "tool.draw-many-place": [
      "tool.draw-many-place",
      "tool.call"
    ],
    "tool.draw-many-shift": [
      "tool.draw-many-shift",
      "tool.call"
    ],
    "tool.draw-translate": [
      "tool.draw-translate",
      "tool.call"
    ],
    "tool.draw-resize-by": [
      "tool.draw-resize-by",
      "tool.call"
    ]
  },
  "ops": [
    "tool.draw-kind",
    "tool.draw-filter",
    "tool.draw-near",
    "tool.draw-members",
    "tool.draw-except",
    "tool.draw-list",
    "tool.draw-named",
    "tool.draw-nodes",
    "tool.draw-bars",
    "tool.draw-arrows",
    "tool.draw-chain",
    "tool.draw-many-set",
    "tool.draw-many-copy",
    "tool.draw-many-delete",
    "tool.draw-many-scale",
    "tool.draw-many-move",
    "tool.draw-many-place",
    "tool.draw-many-shift",
    "tool.draw-translate",
    "tool.draw-resize-by"
  ],
  "constants": [
    {
      "id": "draw.kind.node",
      "type": "draw.kind",
      "slots": [
        [
          "name",
          "atom",
          "node"
        ]
      ]
    },
    {
      "id": "draw.kind.edge",
      "type": "draw.kind",
      "slots": [
        [
          "name",
          "atom",
          "edge"
        ]
      ]
    },
    {
      "id": "draw.kind.group",
      "type": "draw.kind",
      "slots": [
        [
          "name",
          "atom",
          "group"
        ]
      ]
    },
    {
      "id": "draw.kind.object",
      "type": "draw.kind",
      "slots": [
        [
          "name",
          "atom",
          "object"
        ]
      ]
    },
    {
      "id": "draw.direction.out",
      "type": "draw.direction",
      "slots": [
        [
          "name",
          "atom",
          "out"
        ]
      ]
    },
    {
      "id": "draw.direction.in",
      "type": "draw.direction",
      "slots": [
        [
          "name",
          "atom",
          "in"
        ]
      ]
    },
    {
      "id": "draw.direction.both",
      "type": "draw.direction",
      "slots": [
        [
          "name",
          "atom",
          "both"
        ]
      ]
    }
  ],
  "effects": {
    "tool.draw-kind": {
      "must": [
        "draw.selection",
        "draw.result"
      ],
      "may": [],
      "many": [],
      "writes": []
    },
    "tool.draw-filter": {
      "must": [
        "draw.selection",
        "draw.result"
      ],
      "may": [],
      "many": [],
      "writes": []
    },
    "tool.draw-near": {
      "must": [
        "draw.selection",
        "draw.result"
      ],
      "may": [],
      "many": [],
      "writes": []
    },
    "tool.draw-members": {
      "must": [
        "draw.selection",
        "draw.result"
      ],
      "may": [],
      "many": [],
      "writes": []
    },
    "tool.draw-except": {
      "must": [
        "draw.selection",
        "draw.result"
      ],
      "may": [],
      "many": [],
      "writes": []
    },
    "tool.draw-named": {
      "must": [
        "draw.selection",
        "draw.result"
      ],
      "may": [],
      "many": [],
      "writes": []
    },
    "tool.draw-list": {
      "must": [
        "draw.list"
      ],
      "may": [],
      "many": [],
      "writes": []
    },
    "tool.draw-nodes": {
      "must": [
        "draw.selection",
        "draw.changes",
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view",
        "draw.node"
      ],
      "writes": [
        "document"
      ]
    },
    "tool.draw-many-copy": {
      "must": [
        "draw.selection",
        "draw.changes",
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view",
        "draw.node"
      ],
      "writes": [
        "document"
      ]
    },
    "tool.draw-arrows": {
      "must": [
        "draw.selection",
        "draw.changes",
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view",
        "draw.edge"
      ],
      "writes": [
        "document"
      ]
    },
    "tool.draw-chain": {
      "must": [
        "draw.selection",
        "draw.changes",
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view",
        "draw.edge"
      ],
      "writes": [
        "document"
      ]
    },
    "tool.draw-bars": {
      "must": [
        "draw.changes",
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view",
        "draw.bar"
      ],
      "writes": [
        "document"
      ]
    },
    "tool.draw-many-set": {
      "must": [
        "draw.changes",
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view"
      ],
      "writes": [
        "document"
      ]
    },
    "tool.draw-many-delete": {
      "must": [
        "draw.changes",
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view"
      ],
      "writes": [
        "document"
      ]
    },
    "tool.draw-many-scale": {
      "must": [
        "draw.changes",
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view"
      ],
      "writes": [
        "document"
      ]
    },
    "tool.draw-many-move": {
      "must": [
        "draw.changes",
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view"
      ],
      "writes": [
        "document"
      ]
    },
    "tool.draw-many-place": {
      "must": [
        "draw.changes",
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view"
      ],
      "writes": [
        "document"
      ]
    },
    "tool.draw-many-shift": {
      "must": [
        "draw.changes",
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view"
      ],
      "writes": [
        "document"
      ]
    },
    "tool.draw-translate": {
      "must": [
        "draw.changes",
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view"
      ],
      "writes": [
        "document"
      ]
    },
    "tool.draw-resize-by": {
      "must": [
        "draw.changes",
        "draw.result"
      ],
      "may": [
        "draw.revision",
        "draw.focus"
      ],
      "many": [
        "draw.view"
      ],
      "writes": [
        "document"
      ]
    }
  },
  "scopes": {},
  "producers": [
    "tool.draw-kind",
    "tool.draw-filter",
    "tool.draw-near",
    "tool.draw-members",
    "tool.draw-except",
    "tool.draw-named",
    "tool.draw-nodes",
    "tool.draw-many-copy",
    "tool.draw-arrows",
    "tool.draw-chain"
  ],
  "sha256": "491fe50e2b59360c0ed59150189b2dafb12dc75c746571f46cedfdcced24e246"
}
