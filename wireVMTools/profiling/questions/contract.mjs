export default {
  "name": "questions",
  "owner": "questions",
  "imports": [
    "dialogue",
    "drawing",
    "vm"
  ],
  "fields": {
    "questions.argument": {
      "slot": {
        "kind": [
          "string"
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
          "string"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      },
      "key": {
        "kind": [
          "string"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      },
      "label": {
        "kind": [
          "string"
        ],
        "required": [
          "true"
        ]
      },
      "turn": {
        "kind": [
          "integer"
        ],
        "min": [
          "0"
        ],
        "required": [
          "true"
        ]
      }
    },
    "questions.issue": {
      "author": {
        "enum": [
          "user",
          "assistant"
        ],
        "required": [
          "true"
        ]
      },
      "turn": {
        "kind": [
          "integer"
        ],
        "min": [
          "0"
        ],
        "required": [
          "true"
        ]
      },
      "reason": {
        "enum": [
          "missing",
          "clarify",
          "confirm"
        ],
        "required": [
          "true"
        ]
      },
      "operation": {
        "kind": [
          "string"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      },
      "missing": {
        "kind": [
          "string"
        ],
        "required": [
          "true"
        ],
        "present": [
          "true"
        ]
      },
      "argument": {
        "kind": [
          "ref"
        ],
        "to": [
          "questions.argument"
        ],
        "many": [
          "true"
        ],
        "required": [
          "true"
        ]
      },
      "candidate": {
        "kind": [
          "ref"
        ],
        "to": [
          "questions.argument"
        ],
        "many": [
          "true"
        ]
      },
      "status": {
        "enum": [
          "open",
          "resolved",
          "cancelled",
          "stale"
        ],
        "required": [
          "true"
        ]
      },
      "closed": {
        "kind": [
          "integer"
        ],
        "min": [
          "0"
        ]
      }
    },
    "questions.topic": {
      "domain": {
        "enum": [
          "drawing",
          "dialogue"
        ],
        "required": [
          "true"
        ]
      },
      "turn": {
        "kind": [
          "integer"
        ],
        "min": [
          "0"
        ],
        "required": [
          "true"
        ]
      },
      "member": {
        "kind": [
          "ref"
        ],
        "to": [
          "questions.argument"
        ],
        "required": [
          "true"
        ]
      }
    },
    "questions.selection": {
      "turn": {
        "kind": [
          "integer"
        ],
        "min": [
          "0"
        ],
        "required": [
          "true"
        ]
      },
      "ordered": {
        "enum": [
          "true",
          "false"
        ],
        "required": [
          "true"
        ]
      },
      "member": {
        "kind": [
          "ref"
        ],
        "to": [
          "questions.argument"
        ],
        "required": [
          "true"
        ],
        "many": [
          "true"
        ]
      }
    },
    "questions.change": {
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
      "question": {
        "kind": [
          "ref"
        ],
        "to": [
          "questions.issue"
        ],
        "required": [
          "true"
        ]
      },
      "status": {
        "enum": [
          "open",
          "resolved",
          "cancelled",
          "stale"
        ],
        "required": [
          "true"
        ]
      }
    },
    "tool.question-link": {
      "problem": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.issue"
        ],
        "required": [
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
        ]
      }
    },
    "tool.question-ask": {
      "address": {
        "kind": [
          "ref"
        ],
        "to": [
          "dialog.address"
        ],
        "required": [
          "true"
        ]
      }
    },
    "tool.question-user": {
      "address": {
        "kind": [
          "ref"
        ],
        "to": [
          "dialog.address"
        ],
        "required": [
          "true"
        ]
      }
    },
    "tool.question-resume": {
      "question": {
        "kind": [
          "ref"
        ],
        "to": [
          "questions.issue"
        ],
        "required": [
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
        ]
      }
    },
    "tool.question-pick": {
      "question": {
        "kind": [
          "ref"
        ],
        "to": [
          "questions.issue"
        ],
        "required": [
          "true"
        ]
      },
      "choice": {
        "kind": [
          "ref"
        ],
        "to": [
          "questions.argument"
        ],
        "required": [
          "true"
        ]
      }
    },
    "tool.question-permission": {
      "target": {
        "kind": [
          "ref"
        ],
        "to": [
          "draw.object"
        ],
        "required": [
          "true"
        ]
      }
    },
    "tool.question-confirm": {
      "question": {
        "kind": [
          "ref"
        ],
        "to": [
          "questions.issue"
        ],
        "required": [
          "true"
        ]
      }
    },
    "tool.question-cancel": {
      "question": {
        "kind": [
          "ref"
        ],
        "to": [
          "questions.issue"
        ],
        "required": [
          "true"
        ]
      }
    },
    "tool.session-selection": {
      "selection": {
        "kind": [
          "ref"
        ],
        "to": [
          "questions.selection"
        ],
        "required": [
          "true"
        ]
      }
    }
  },
  "bases": {
    "questions.argument": [
      "questions.argument"
    ],
    "questions.issue": [
      "questions.issue"
    ],
    "questions.topic": [
      "questions.topic"
    ],
    "questions.selection": [
      "questions.selection"
    ],
    "questions.change": [
      "questions.change"
    ],
    "tool.question-link": [
      "tool.question-link",
      "tool.call"
    ],
    "tool.question-ask": [
      "tool.question-ask",
      "tool.call"
    ],
    "tool.question-user": [
      "tool.question-user",
      "tool.call"
    ],
    "tool.question-resume": [
      "tool.question-resume",
      "tool.call"
    ],
    "tool.question-pick": [
      "tool.question-pick",
      "tool.call"
    ],
    "tool.question-permission": [
      "tool.question-permission",
      "tool.call"
    ],
    "tool.question-confirm": [
      "tool.question-confirm",
      "tool.call"
    ],
    "tool.question-cancel": [
      "tool.question-cancel",
      "tool.call"
    ],
    "tool.session-selection": [
      "tool.session-selection",
      "tool.call"
    ]
  },
  "ops": [
    "tool.question-link",
    "tool.question-ask",
    "tool.question-user",
    "tool.question-resume",
    "tool.question-pick",
    "tool.question-permission",
    "tool.question-confirm",
    "tool.question-cancel",
    "tool.session-selection"
  ],
  "constants": [
    {
      "id": "question.permission",
      "type": "vm.entry",
      "slots": [
        [
          "category",
          "str",
          "question"
        ],
        [
          "name",
          "str",
          "permission"
        ],
        [
          "content",
          "str",
          "May I delete {label}?"
        ]
      ]
    },
    {
      "id": "question.cancel",
      "type": "vm.entry",
      "slots": [
        [
          "category",
          "str",
          "question"
        ],
        [
          "name",
          "str",
          "cancel"
        ],
        [
          "content",
          "str",
          "Cancelled."
        ]
      ]
    },
    {
      "id": "question.selection",
      "type": "vm.entry",
      "slots": [
        [
          "category",
          "str",
          "question"
        ],
        [
          "name",
          "str",
          "selection"
        ],
        [
          "content",
          "str",
          "The previous selection included {label}."
        ]
      ]
    }
  ],
  "effects": {
    "tool.question-link": {
      "must": [
        "draw.result",
        "questions.issue",
        "questions.change"
      ],
      "may": [],
      "many": [
        "questions.argument"
      ],
      "writes": [
        "questions"
      ]
    },
    "tool.question-ask": {
      "must": [
        "vm.result",
        "questions.issue",
        "questions.change"
      ],
      "may": [],
      "many": [
        "questions.argument"
      ],
      "writes": [
        "questions",
        "memory"
      ]
    },
    "tool.question-user": {
      "must": [
        "dialog.finding",
        "vm.result"
      ],
      "may": [
        "questions.issue",
        "questions.change"
      ],
      "many": [
        "questions.argument"
      ],
      "writes": [
        "questions",
        "memory"
      ]
    },
    "tool.question-resume": {
      "must": [
        "vm.result",
        "questions.change"
      ],
      "may": [
        "dialog.finding"
      ],
      "many": [],
      "writes": [
        "questions",
        "memory"
      ]
    },
    "tool.question-pick": {
      "must": [
        "questions.change"
      ],
      "may": [
        "dialog.finding",
        "vm.result",
        "draw.revision",
        "draw.edge",
        "draw.focus",
        "draw.result",
        "questions.issue",
        "questions.change"
      ],
      "many": [
        "draw.view",
        "questions.argument"
      ],
      "writes": [
        "questions",
        "memory",
        "document"
      ]
    },
    "tool.question-permission": {
      "must": [
        "vm.result",
        "questions.issue",
        "questions.change"
      ],
      "may": [],
      "many": [
        "questions.argument"
      ],
      "writes": [
        "questions"
      ]
    },
    "tool.question-confirm": {
      "must": [
        "draw.revision",
        "draw.result",
        "questions.change"
      ],
      "may": [
        "draw.focus"
      ],
      "many": [
        "draw.view"
      ],
      "writes": [
        "questions",
        "document"
      ]
    },
    "tool.question-cancel": {
      "must": [
        "vm.result",
        "questions.change"
      ],
      "may": [],
      "many": [],
      "writes": [
        "questions"
      ]
    },
    "tool.session-selection": {
      "must": [
        "draw.selection",
        "vm.result"
      ],
      "may": [],
      "many": [],
      "writes": []
    }
  },
  "scopes": {
    "questions": [
      "questions.argument",
      "questions.issue",
      "questions.topic",
      "questions.selection"
    ]
  },
  "producers": [
    "tool.session-selection"
  ],
  "sha256": "982adfec389586a6091e7bb6580ec7e6bdcb16c272c93e59e45100a1a8ca773f"
}
