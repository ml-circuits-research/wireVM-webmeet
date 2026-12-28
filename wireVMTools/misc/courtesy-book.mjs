// Generated from worlds/misc/editor/courtesies.json by npm run lookup-book.
export default {
  "greet": {
    "alone": {
      "wording": [
        "Hello! Nice to see you.",
        "Hi there! Good to have you here.",
        "Hey, hello! Glad you stopped by.",
        "Hi! Lovely to see you.",
        "Hello there! Ready when you are.",
        "Hi! Good to see you.",
        "Hello, and welcome!",
        "Hey there! Nice to have you.",
        "Hi, welcome! Take your time.",
        "Hello! It's good to hear from you.",
        "Hi! Happy to see you here.",
        "Hello! I'm all ears.",
        "Hi there! Whenever you're ready.",
        "Hi! Welcome aboard.",
        "Hey there, welcome!",
        "Hello! Glad you're here.",
        "Hi! The board is all yours.",
        "Hello! Pull up a chair."
      ],
      "reading": [
        "@w1 syntax.clause form=fragment discourse=\"Hello\" @w2 syntax.clause form=fragment modifier=\"Nice\" @w3 syntax.relation marker=\"to\" from=$w2 to=$w4 @w4 syntax.clause form=nonfinite verb=\"see\" complement=$w5 @w5 syntax.nominal head=\"you\"",
        "@w1 syntax.clause form=fragment discourse=\"Hi\" modifier=\"there\" @w2 syntax.clause form=fragment modifier=\"Good\" @w3 syntax.relation marker=\"to\" from=$w2 to=$w4 @w4 syntax.clause form=nonfinite verb=\"have\" modifier=\"here\" complement=$w5 @w5 syntax.nominal head=\"you\"",
        "@w1 syntax.clause form=fragment discourse=\"Hey\" discourse=\"hello\" @w2 syntax.clause form=declarative modifier=\"Glad\" verb=\"stopped\" modifier=\"by\" subject=$w3 @w3 syntax.nominal head=\"you\"",
        "@w1 syntax.clause form=fragment discourse=\"Hi\" @w2 syntax.clause form=fragment modifier=\"Lovely\" @w3 syntax.relation marker=\"to\" from=$w2 to=$w4 @w4 syntax.clause form=nonfinite verb=\"see\" complement=$w5 @w5 syntax.nominal head=\"you\"",
        "@w1 syntax.clause form=fragment discourse=\"Hello\" modifier=\"there\" @w2 syntax.clause form=fragment modifier=\"Ready\" @w3 syntax.relation marker=\"when\" from=$w2 to=$w5 @w4 syntax.nominal head=\"you\" @w5 syntax.clause form=declarative verb=\"are\" subject=$w4",
        "@w1 syntax.clause form=fragment discourse=\"Hi\" @w2 syntax.clause form=fragment modifier=\"Good\" @w3 syntax.relation marker=\"to\" from=$w2 to=$w4 @w4 syntax.clause form=nonfinite verb=\"see\" complement=$w5 @w5 syntax.nominal head=\"you\"",
        "@x0 syntax.clause form=fragment discourse=\"Hello\" discourse=\"and\" modifier=\"welcome\"",
        "@w1 syntax.clause form=fragment discourse=\"Hey\" modifier=\"there\" @w2 syntax.clause form=fragment modifier=\"Nice\" @w3 syntax.relation marker=\"to\" from=$w2 to=$w4 @w4 syntax.clause form=nonfinite verb=\"have\" complement=$w5 @w5 syntax.nominal head=\"you\"",
        "@w1 syntax.clause form=fragment discourse=\"Hi\" modifier=\"welcome\" @w2 syntax.clause form=imperative verb=\"Take\" complement=$w3 @w3 syntax.nominal dependent=\"your\" head=\"time\"",
        "@w1 syntax.clause form=fragment discourse=\"Hello\" @w2 syntax.nominal head=\"It\" @w3 syntax.clause form=declarative verb=\"'s\" modifier=\"good\" subject=$w2 @w4 syntax.relation marker=\"to\" from=$w3 to=$w5 @w5 syntax.clause form=nonfinite verb=\"hear\" @w6 syntax.relation marker=\"from\" from=$w5 to=$w7 @w7 syntax.nominal head=\"you\"",
        "@w1 syntax.clause form=fragment discourse=\"Hi\" @w2 syntax.clause form=fragment modifier=\"Happy\" @w3 syntax.relation marker=\"to\" from=$w2 to=$w4 @w4 syntax.clause form=nonfinite verb=\"see\" modifier=\"here\" complement=$w5 @w5 syntax.nominal head=\"you\"",
        "@w1 syntax.clause form=fragment discourse=\"Hello\" @w2 syntax.nominal head=\"I\" @w3 syntax.clause form=declarative verb=\"'m\" subject=$w2 complement=$w4 @w4 syntax.nominal dependent=\"all\" head=\"ears\"",
        "@w1 syntax.clause form=fragment discourse=\"Hi\" modifier=\"there\" @w2 syntax.relation marker=\"Whenever\" from=$w5 to=$w4 @w3 syntax.nominal head=\"you\" @w4 syntax.clause form=declarative verb=\"'re\" modifier=\"ready\" subject=$w3 @w5 syntax.clause form=fragment",
        "@w1 syntax.clause form=fragment discourse=\"Hi\" @w2 syntax.clause form=fragment modifier=\"Welcome\" modifier=\"aboard\"",
        "@x0 syntax.clause form=fragment discourse=\"Hey\" modifier=\"there\" modifier=\"welcome\"",
        "@w1 syntax.clause form=fragment discourse=\"Hello\" @w2 syntax.clause form=declarative modifier=\"Glad\" verb=\"'re\" modifier=\"here\" subject=$w3 @w3 syntax.nominal head=\"you\"",
        "@w1 syntax.clause form=fragment discourse=\"Hi\" @w2 syntax.nominal dependent=\"The\" head=\"board\" @w3 syntax.clause form=declarative verb=\"is\" subject=$w2 complement=$w4 @w4 syntax.nominal dependent=\"all\" head=\"yours\"",
        "@w1 syntax.clause form=fragment discourse=\"Hello\" @w2 syntax.clause form=imperative verb=\"Pull\" modifier=\"up\" complement=$w3 @w3 syntax.nominal dependent=\"a\" head=\"chair\""
      ]
    },
    "beside": {
      "wording": [
        "Hello!",
        "Hi!",
        "Hi there!",
        "Hey!",
        "Hello there!",
        "Hi, welcome!",
        "Hey there!",
        "Hello, welcome!"
      ],
      "reading": [
        "@x0 syntax.clause form=fragment discourse=\"Hello\"",
        "@x0 syntax.clause form=fragment discourse=\"Hi\"",
        "@x0 syntax.clause form=fragment discourse=\"Hi\" modifier=\"there\"",
        "@x0 syntax.clause form=fragment discourse=\"Hey\"",
        "@x0 syntax.clause form=fragment discourse=\"Hello\" modifier=\"there\"",
        "@x0 syntax.clause form=fragment discourse=\"Hi\" modifier=\"welcome\"",
        "@x0 syntax.clause form=fragment discourse=\"Hey\" modifier=\"there\"",
        "@x0 syntax.clause form=fragment discourse=\"Hello\" modifier=\"welcome\""
      ]
    }
  },
  "thanks": {
    "alone": {
      "wording": [
        "You're welcome!",
        "You're very welcome.",
        "My pleasure!",
        "Happy to help.",
        "Anytime!",
        "Glad I could help.",
        "No problem at all.",
        "It's a pleasure.",
        "Any time, really.",
        "You're welcome, happy to help.",
        "Don't mention it.",
        "Always happy to help.",
        "With pleasure!",
        "Glad it helped.",
        "Not at all, it was a pleasure.",
        "You're most welcome.",
        "It was my pleasure.",
        "No trouble at all."
      ],
      "reading": [
        "@x0 syntax.nominal head=\"You\" @x1 syntax.clause form=declarative verb=\"'re\" modifier=\"welcome\" subject=$x0",
        "@x0 syntax.nominal head=\"You\" @x1 syntax.clause form=declarative verb=\"'re\" modifier=\"very\" modifier=\"welcome\" subject=$x0",
        "@x0 syntax.nominal dependent=\"My\" head=\"pleasure\" @x1 syntax.clause form=fragment complement=$x0",
        "@x0 syntax.clause form=fragment modifier=\"Happy\" @x1 syntax.relation marker=\"to\" from=$x0 to=$x2 @x2 syntax.clause form=nonfinite verb=\"help\"",
        "@x0 syntax.clause form=fragment modifier=\"Anytime\"",
        "@x0 syntax.clause form=declarative modifier=\"Glad\" auxiliary=\"could\" verb=\"help\" subject=$x1 @x1 syntax.nominal head=\"I\"",
        "@x0 syntax.nominal dependent=\"No\" head=\"problem\" @x1 syntax.clause form=fragment modifier=\"at\" modifier=\"all\" complement=$x0",
        "@x0 syntax.nominal head=\"It\" @x1 syntax.clause form=declarative verb=\"'s\" subject=$x0 complement=$x2 @x2 syntax.nominal dependent=\"a\" head=\"pleasure\"",
        "@x0 syntax.nominal dependent=\"Any\" head=\"time\" @x1 syntax.clause form=fragment modifier=\"really\" complement=$x0",
        "@x0 syntax.nominal head=\"You\" @x1 syntax.clause form=declarative verb=\"'re\" modifier=\"welcome\" modifier=\"happy\" subject=$x0 @x2 syntax.relation marker=\"to\" from=$x1 to=$x3 @x3 syntax.clause form=nonfinite verb=\"help\"",
        "@x0 syntax.clause form=imperative auxiliary=\"Do\" negation=\"n't\" verb=\"mention\" complement=$x1 @x1 syntax.nominal head=\"it\"",
        "@x0 syntax.clause form=fragment modifier=\"Always\" modifier=\"happy\" @x1 syntax.relation marker=\"to\" from=$x0 to=$x2 @x2 syntax.clause form=nonfinite verb=\"help\"",
        "@x0 syntax.relation marker=\"With\" from=$x2 to=$x1 @x1 syntax.nominal head=\"pleasure\" @x2 syntax.clause form=fragment",
        "@x0 syntax.clause form=declarative modifier=\"Glad\" verb=\"helped\" subject=$x1 @x1 syntax.nominal head=\"it\"",
        "@x0 syntax.clause form=fragment negation=\"Not\" modifier=\"at\" modifier=\"all\" @x1 syntax.nominal head=\"it\" @x2 syntax.clause form=declarative verb=\"was\" subject=$x1 complement=$x3 @x3 syntax.nominal dependent=\"a\" head=\"pleasure\"",
        "@x0 syntax.nominal head=\"You\" @x1 syntax.clause form=declarative verb=\"'re\" modifier=\"most\" modifier=\"welcome\" subject=$x0",
        "@x0 syntax.nominal head=\"It\" @x1 syntax.clause form=declarative verb=\"was\" subject=$x0 complement=$x2 @x2 syntax.nominal dependent=\"my\" head=\"pleasure\"",
        "@x0 syntax.nominal dependent=\"No\" head=\"trouble\" @x1 syntax.clause form=fragment modifier=\"at\" modifier=\"all\" complement=$x0"
      ]
    },
    "beside": {
      "wording": [
        "You're welcome.",
        "My pleasure.",
        "Anytime.",
        "Happy to help.",
        "Glad to help.",
        "No problem.",
        "Sure thing."
      ],
      "reading": [
        "@x0 syntax.nominal head=\"You\" @x1 syntax.clause form=declarative verb=\"'re\" modifier=\"welcome\" subject=$x0",
        "@x0 syntax.nominal dependent=\"My\" head=\"pleasure\" @x1 syntax.clause form=fragment complement=$x0",
        "@x0 syntax.nominal head=\"Anytime\" @x1 syntax.clause form=fragment complement=$x0",
        "@x0 syntax.clause form=fragment modifier=\"Happy\" @x1 syntax.relation marker=\"to\" from=$x0 to=$x2 @x2 syntax.clause form=nonfinite verb=\"help\"",
        "@x0 syntax.clause form=fragment modifier=\"Glad\" @x1 syntax.relation marker=\"to\" from=$x0 to=$x2 @x2 syntax.clause form=nonfinite verb=\"help\"",
        "@x0 syntax.nominal dependent=\"No\" head=\"problem\" @x1 syntax.clause form=fragment complement=$x0",
        "@x0 syntax.nominal dependent=\"Sure\" head=\"thing\" @x1 syntax.clause form=fragment complement=$x0"
      ]
    }
  },
  "enjoy": {
    "alone": {
      "wording": [
        "Thank you, I'm glad you like it!",
        "Thanks, that's kind of you.",
        "Oh, thank you!",
        "Thank you, that's lovely to hear.",
        "Glad you like it!",
        "Thanks! It's coming together nicely.",
        "That's kind, thank you.",
        "Aw, thanks!",
        "Thanks, I'm glad it works for you.",
        "Thank you, it was fun to draw.",
        "Thanks! You did the hard part.",
        "Thank you, that means a lot.",
        "Glad it looks right to you.",
        "Thanks, we make a good team.",
        "Why, thank you!",
        "Happy you like it."
      ],
      "reading": [
        "@x0 syntax.clause form=fragment discourse=\"Thank\" discourse=\"you\" @x1 syntax.nominal head=\"I\" @x2 syntax.clause form=declarative verb=\"'m\" modifier=\"glad\" subject=$x1 @x3 syntax.nominal head=\"you\" @x5 syntax.clause form=declarative verb=\"like\" subject=$x3 complement=$x6 @x6 syntax.nominal head=\"it\" @x4 syntax.relation from=$x2 to=$x5",
        "@x0 syntax.clause form=declarative discourse=\"Thanks\" verb=\"'s\" modifier=\"kind\" subject=$x1 @x1 syntax.nominal head=\"that\" @x2 syntax.relation marker=\"of\" from=$x0 to=$x3 @x3 syntax.nominal head=\"you\"",
        "@x0 syntax.clause form=fragment discourse=\"Oh\" discourse=\"thank\" discourse=\"you\"",
        "@x0 syntax.clause form=fragment discourse=\"Thank\" discourse=\"you\" @x1 syntax.nominal head=\"that\" @x2 syntax.clause form=declarative verb=\"'s\" modifier=\"lovely\" subject=$x1 @x3 syntax.relation marker=\"to\" from=$x2 to=$x4 @x4 syntax.clause form=nonfinite verb=\"hear\"",
        "@x0 syntax.clause form=declarative modifier=\"Glad\" verb=\"like\" subject=$x1 complement=$x2 @x1 syntax.nominal head=\"you\" @x2 syntax.nominal head=\"it\"",
        "@w1 syntax.clause form=fragment discourse=\"Thanks\" @w2 syntax.nominal head=\"It\" @w3 syntax.clause form=declarative auxiliary=\"'s\" verb=\"coming\" modifier=\"together\" modifier=\"nicely\" subject=$w2",
        "@x0 syntax.nominal head=\"That\" @x1 syntax.clause form=declarative verb=\"'s\" modifier=\"kind\" subject=$x0 @x2 syntax.clause form=fragment discourse=\"thank\" discourse=\"you\"",
        "@x0 syntax.clause form=fragment modifier=\"Aw\" discourse=\"thanks\"",
        "@x0 syntax.clause form=declarative discourse=\"Thanks\" verb=\"'m\" modifier=\"glad\" subject=$x1 @x1 syntax.nominal head=\"I\" @x2 syntax.nominal head=\"it\" @x4 syntax.clause form=declarative verb=\"works\" subject=$x2 @x5 syntax.relation marker=\"for\" from=$x4 to=$x6 @x6 syntax.nominal head=\"you\" @x3 syntax.relation from=$x0 to=$x4",
        "@x0 syntax.clause form=fragment discourse=\"Thank\" discourse=\"you\" @x1 syntax.nominal head=\"it\" @x2 syntax.clause form=declarative verb=\"was\" modifier=\"fun\" subject=$x1 @x3 syntax.relation marker=\"to\" from=$x2 to=$x4 @x4 syntax.clause form=nonfinite verb=\"draw\"",
        "@w1 syntax.clause form=fragment discourse=\"Thanks\" @w2 syntax.nominal head=\"You\" @w3 syntax.clause form=declarative verb=\"did\" subject=$w2 complement=$w4 @w4 syntax.nominal dependent=\"the\" dependent=\"hard\" head=\"part\"",
        "@x0 syntax.clause form=fragment discourse=\"Thank\" discourse=\"you\" @x1 syntax.nominal head=\"that\" @x2 syntax.clause form=declarative verb=\"means\" subject=$x1 complement=$x3 @x3 syntax.nominal dependent=\"a\" head=\"lot\"",
        "@x0 syntax.clause form=declarative modifier=\"Glad\" verb=\"looks\" modifier=\"right\" subject=$x1 @x1 syntax.nominal head=\"it\" @x2 syntax.relation marker=\"to\" from=$x0 to=$x3 @x3 syntax.nominal head=\"you\"",
        "@x0 syntax.clause form=declarative discourse=\"Thanks\" verb=\"make\" subject=$x1 complement=$x2 @x1 syntax.nominal head=\"we\" @x2 syntax.nominal dependent=\"a\" dependent=\"good\" head=\"team\"",
        "@x0 syntax.clause form=fragment modifier=\"Why\" discourse=\"thank\" discourse=\"you\"",
        "@x0 syntax.clause form=declarative modifier=\"Happy\" verb=\"like\" subject=$x1 complement=$x2 @x1 syntax.nominal head=\"you\" @x2 syntax.nominal head=\"it\""
      ]
    },
    "beside": {
      "wording": [
        "Thank you!",
        "Thanks!",
        "Glad you like it.",
        "Thanks, kind of you.",
        "Oh, thanks!"
      ],
      "reading": [
        "@x0 syntax.clause form=fragment discourse=\"Thank\" discourse=\"you\"",
        "@x0 syntax.clause form=fragment discourse=\"Thanks\"",
        "@x0 syntax.clause form=declarative modifier=\"Glad\" verb=\"like\" subject=$x1 complement=$x2 @x1 syntax.nominal head=\"you\" @x2 syntax.nominal head=\"it\"",
        "@x0 syntax.clause form=fragment discourse=\"Thanks\" modifier=\"kind\" @x1 syntax.relation marker=\"of\" from=$x0 to=$x2 @x2 syntax.nominal head=\"you\"",
        "@x0 syntax.clause form=fragment discourse=\"Oh\" discourse=\"thanks\""
      ]
    }
  },
  "patience": {
    "alone": {
      "wording": [
        "No worries at all.",
        "That's quite all right.",
        "No problem, really.",
        "Don't worry about it.",
        "It's fine, take your time.",
        "No harm done.",
        "Not at all, no worries.",
        "That's okay, it happens.",
        "All good, nothing to worry about.",
        "No need to apologise.",
        "It's all right, really.",
        "Don't give it a thought.",
        "Not a problem.",
        "That's fine, no rush.",
        "It happens to everyone."
      ],
      "reading": [
        "@x0 syntax.nominal dependent=\"No\" head=\"worries\" @x1 syntax.clause form=fragment modifier=\"at\" modifier=\"all\" complement=$x0",
        "@x0 syntax.nominal head=\"That\" @x1 syntax.clause form=declarative verb=\"'s\" modifier=\"quite\" modifier=\"all\" modifier=\"right\" subject=$x0",
        "@x0 syntax.nominal dependent=\"No\" head=\"problem\" @x1 syntax.clause form=fragment modifier=\"really\" complement=$x0",
        "@x0 syntax.clause form=imperative auxiliary=\"Do\" negation=\"n't\" verb=\"worry\" @x1 syntax.relation marker=\"about\" from=$x0 to=$x2 @x2 syntax.nominal head=\"it\"",
        "@x0 syntax.nominal head=\"It\" @x1 syntax.clause form=declarative verb=\"'s\" modifier=\"fine\" subject=$x0 @x2 syntax.clause form=imperative verb=\"take\" complement=$x3 @x3 syntax.nominal dependent=\"your\" head=\"time\"",
        "@x0 syntax.nominal dependent=\"No\" head=\"harm\" @x1 syntax.clause form=nonfinite verb=\"done\" subject=$x0",
        "@x0 syntax.clause form=fragment negation=\"Not\" modifier=\"at\" modifier=\"all\" complement=$x1 @x1 syntax.nominal dependent=\"no\" head=\"worries\"",
        "@x0 syntax.nominal head=\"That\" @x1 syntax.clause form=declarative verb=\"'s\" modifier=\"okay\" subject=$x0 @x2 syntax.nominal head=\"it\" @x3 syntax.clause form=declarative verb=\"happens\" subject=$x2",
        "@x0 syntax.clause form=fragment modifier=\"All\" modifier=\"good\" @x1 syntax.nominal head=\"nothing\" @x2 syntax.relation marker=\"to\" from=$x1 to=$x3 @x3 syntax.clause form=nonfinite verb=\"worry\" @x4 syntax.relation marker=\"about\" from=$x3 to=$x1 @x5 syntax.clause form=fragment complement=$x1",
        "@x0 syntax.nominal dependent=\"No\" head=\"need\" @x1 syntax.relation marker=\"to\" from=$x0 to=$x2 @x2 syntax.clause form=nonfinite verb=\"apologise\" @x3 syntax.clause form=fragment complement=$x0",
        "@x0 syntax.nominal head=\"It\" @x1 syntax.clause form=declarative verb=\"'s\" modifier=\"all\" modifier=\"right\" modifier=\"really\" subject=$x0",
        "@x0 syntax.clause form=imperative auxiliary=\"Do\" negation=\"n't\" verb=\"give\" complement=$x1 complement=$x2 @x1 syntax.nominal head=\"it\" @x2 syntax.nominal dependent=\"a\" head=\"thought\"",
        "@x0 syntax.clause form=fragment negation=\"Not\" complement=$x1 @x1 syntax.nominal dependent=\"a\" head=\"problem\"",
        "@x0 syntax.nominal head=\"That\" @x1 syntax.clause form=declarative verb=\"'s\" modifier=\"fine\" subject=$x0 @x2 syntax.nominal dependent=\"no\" head=\"rush\" @x3 syntax.clause form=fragment complement=$x2",
        "@x0 syntax.nominal head=\"It\" @x1 syntax.clause form=declarative verb=\"happens\" subject=$x0 @x2 syntax.relation marker=\"to\" from=$x1 to=$x3 @x3 syntax.nominal head=\"everyone\""
      ]
    },
    "beside": {
      "wording": [
        "No worries.",
        "That's okay.",
        "No problem.",
        "All good.",
        "Not at all.",
        "It's fine."
      ],
      "reading": [
        "@x0 syntax.nominal dependent=\"No\" head=\"worries\" @x1 syntax.clause form=fragment complement=$x0",
        "@x0 syntax.nominal head=\"That\" @x1 syntax.clause form=declarative verb=\"'s\" modifier=\"okay\" subject=$x0",
        "@x0 syntax.nominal dependent=\"No\" head=\"problem\" @x1 syntax.clause form=fragment complement=$x0",
        "@x0 syntax.clause form=fragment modifier=\"All\" modifier=\"good\"",
        "@x0 syntax.clause form=fragment modifier=\"Not\" modifier=\"at\" modifier=\"all\"",
        "@x0 syntax.nominal head=\"It\" @x1 syntax.clause form=declarative verb=\"'s\" modifier=\"fine\" subject=$x0"
      ]
    }
  },
  "repair": {
    "alone": {
      "wording": [
        "Sorry about that.",
        "I'm sorry, that's not what you wanted.",
        "Sorry, my mistake.",
        "Apologies, that wasn't right.",
        "Oh no, sorry about that.",
        "I'm sorry it went wrong.",
        "Sorry for the trouble.",
        "My apologies.",
        "Sorry, I got that wrong.",
        "I'm sorry, let's put it right.",
        "Sorry, that must be annoying.",
        "I hear you, sorry about that.",
        "Sorry, that's on me.",
        "Apologies for the mix-up."
      ],
      "reading": [
        "@x0 syntax.clause form=fragment modifier=\"Sorry\" @x1 syntax.relation marker=\"about\" from=$x0 to=$x2 @x2 syntax.nominal head=\"that\"",
        "@x0 syntax.nominal head=\"I\" @x2 syntax.clause form=declarative verb=\"'m\" modifier=\"sorry\" subject=$x0 @x3 syntax.nominal head=\"that\" @x4 syntax.clause form=declarative verb=\"'s\" negation=\"not\" subject=$x3 @x5 syntax.nominal head=\"what\" @x6 syntax.nominal head=\"you\" @x8 syntax.clause form=declarative verb=\"wanted\" complement=$x5 subject=$x6 @x1 syntax.relation from=$x4 to=$x2 @x7 syntax.relation from=$x4 to=$x8",
        "@x0 syntax.clause form=fragment discourse=\"Sorry\" complement=$x1 @x1 syntax.nominal dependent=\"my\" head=\"mistake\"",
        "@x0 syntax.nominal head=\"Apologies\" @x2 syntax.nominal head=\"that\" @x3 syntax.clause form=declarative verb=\"was\" negation=\"n't\" modifier=\"right\" subject=$x2 @x1 syntax.clause form=fragment complement=$x0",
        "@x0 syntax.clause form=fragment discourse=\"Oh\" discourse=\"no\" modifier=\"sorry\" @x1 syntax.relation marker=\"about\" from=$x0 to=$x2 @x2 syntax.nominal head=\"that\"",
        "@x0 syntax.nominal head=\"I\" @x1 syntax.clause form=declarative verb=\"'m\" modifier=\"sorry\" subject=$x0 @x2 syntax.nominal head=\"it\" @x4 syntax.clause form=declarative verb=\"went\" modifier=\"wrong\" subject=$x2 @x3 syntax.relation from=$x1 to=$x4",
        "@x0 syntax.clause form=fragment modifier=\"Sorry\" @x1 syntax.relation marker=\"for\" from=$x0 to=$x2 @x2 syntax.nominal dependent=\"the\" head=\"trouble\"",
        "@x0 syntax.nominal dependent=\"My\" head=\"apologies\" @x1 syntax.clause form=fragment complement=$x0",
        "@x0 syntax.clause form=declarative discourse=\"Sorry\" verb=\"got\" modifier=\"wrong\" subject=$x1 complement=$x2 @x1 syntax.nominal head=\"I\" @x2 syntax.nominal head=\"that\"",
        "@x0 syntax.nominal head=\"I\" @x1 syntax.clause form=declarative verb=\"'m\" modifier=\"sorry\" subject=$x0 @x2 syntax.clause form=imperative verb=\"let\" complement=$x3 @x3 syntax.nominal head=\"'s\" @x5 syntax.clause form=nonfinite verb=\"put\" modifier=\"right\" complement=$x6 @x6 syntax.nominal head=\"it\" @x4 syntax.relation from=$x2 to=$x5",
        "@x0 syntax.clause form=declarative discourse=\"Sorry\" auxiliary=\"must\" verb=\"be\" modifier=\"annoying\" subject=$x1 @x1 syntax.nominal head=\"that\"",
        "@x0 syntax.nominal head=\"I\" @x1 syntax.clause form=declarative verb=\"hear\" subject=$x0 complement=$x2 @x2 syntax.nominal head=\"you\" @x3 syntax.clause form=fragment discourse=\"sorry\" @x4 syntax.relation marker=\"about\" from=$x3 to=$x5 @x5 syntax.nominal head=\"that\"",
        "@x0 syntax.clause form=declarative discourse=\"Sorry\" verb=\"'s\" subject=$x1 @x1 syntax.nominal head=\"that\" @x2 syntax.relation marker=\"on\" from=$x0 to=$x3 @x3 syntax.nominal head=\"me\"",
        "@x0 syntax.nominal head=\"Apologies\" @x1 syntax.relation marker=\"for\" from=$x0 to=$x2 @x2 syntax.nominal dependent=\"the\" head=\"mix-up\" @x3 syntax.clause form=fragment complement=$x0"
      ]
    },
    "beside": {
      "wording": [
        "Sorry about that.",
        "Sorry.",
        "My apologies.",
        "Sorry, my mistake.",
        "Apologies."
      ],
      "reading": [
        "@x0 syntax.clause form=fragment modifier=\"Sorry\" @x1 syntax.relation marker=\"about\" from=$x0 to=$x2 @x2 syntax.nominal head=\"that\"",
        "@x0 syntax.clause form=fragment discourse=\"Sorry\"",
        "@x0 syntax.nominal dependent=\"My\" head=\"apologies\" @x1 syntax.clause form=fragment complement=$x0",
        "@x0 syntax.clause form=fragment discourse=\"Sorry\" complement=$x1 @x1 syntax.nominal dependent=\"my\" head=\"mistake\"",
        "@x0 syntax.nominal head=\"Apologies\" @x1 syntax.clause form=fragment complement=$x0"
      ]
    }
  },
  "bye": {
    "alone": {
      "wording": [
        "Goodbye! Take care.",
        "Bye for now!",
        "See you soon!",
        "Take care, bye!",
        "Bye! It was nice drawing with you.",
        "Goodbye, and thanks for stopping by.",
        "See you next time!",
        "Bye! Have a lovely day.",
        "Take care of yourself!",
        "Cheers, see you around.",
        "Bye, come back any time.",
        "Have a good one!",
        "So long, take care.",
        "Bye! It was a pleasure.",
        "See you later!"
      ],
      "reading": [
        "@w1 syntax.clause form=fragment discourse=\"Goodbye\" @w2 syntax.clause form=imperative verb=\"Take\" complement=$w3 @w3 syntax.nominal head=\"care\"",
        "@x0 syntax.clause form=fragment discourse=\"Bye\" @x1 syntax.relation marker=\"for\" from=$x0 to=$x2 @x2 syntax.nominal head=\"now\"",
        "@x0 syntax.clause form=imperative verb=\"See\" modifier=\"soon\" complement=$x1 @x1 syntax.nominal head=\"you\"",
        "@x0 syntax.clause form=imperative verb=\"Take\" discourse=\"bye\" complement=$x1 @x1 syntax.nominal head=\"care\"",
        "@w1 syntax.clause form=fragment discourse=\"Bye\" @w2 syntax.nominal head=\"It\" @w3 syntax.clause form=declarative verb=\"was\" modifier=\"nice\" subject=$w2 complement=$w4 @w4 syntax.nominal head=\"drawing\" @w5 syntax.relation marker=\"with\" from=$w4 to=$w6 @w6 syntax.nominal head=\"you\"",
        "@x0 syntax.clause form=fragment discourse=\"Goodbye\" discourse=\"and\" discourse=\"thanks\" @x1 syntax.relation marker=\"for\" from=$x0 to=$x2 @x2 syntax.clause form=nonfinite verb=\"stopping\" modifier=\"by\"",
        "@x0 syntax.clause form=imperative verb=\"See\" complement=$x1 complement=$x2 @x1 syntax.nominal head=\"you\" @x2 syntax.nominal dependent=\"next\" head=\"time\"",
        "@w1 syntax.clause form=fragment discourse=\"Bye\" @w2 syntax.clause form=imperative verb=\"Have\" complement=$w3 @w3 syntax.nominal dependent=\"a\" dependent=\"lovely\" head=\"day\"",
        "@x0 syntax.clause form=imperative verb=\"Take\" complement=$x1 @x1 syntax.nominal head=\"care\" @x2 syntax.relation marker=\"of\" from=$x1 to=$x3 @x3 syntax.nominal head=\"yourself\"",
        "@x0 syntax.clause form=imperative discourse=\"Cheers\" verb=\"see\" modifier=\"around\" complement=$x1 @x1 syntax.nominal head=\"you\"",
        "@x0 syntax.clause form=imperative discourse=\"Bye\" verb=\"come\" modifier=\"back\" complement=$x1 @x1 syntax.nominal dependent=\"any\" head=\"time\"",
        "@x0 syntax.clause form=imperative verb=\"Have\" complement=$x1 @x1 syntax.nominal dependent=\"a\" dependent=\"good\" head=\"one\"",
        "@x0 syntax.clause form=imperative modifier=\"So\" modifier=\"long\" verb=\"take\" complement=$x1 @x1 syntax.nominal head=\"care\"",
        "@w1 syntax.clause form=fragment discourse=\"Bye\" @w2 syntax.nominal head=\"It\" @w3 syntax.clause form=declarative verb=\"was\" subject=$w2 complement=$w4 @w4 syntax.nominal dependent=\"a\" head=\"pleasure\"",
        "@x0 syntax.clause form=imperative verb=\"See\" modifier=\"later\" complement=$x1 @x1 syntax.nominal head=\"you\""
      ]
    },
    "beside": {
      "wording": [
        "Bye!",
        "Goodbye!",
        "See you!",
        "Take care!",
        "Bye for now.",
        "See you soon."
      ],
      "reading": [
        "@x0 syntax.clause form=fragment discourse=\"Bye\"",
        "@x0 syntax.clause form=fragment discourse=\"Goodbye\"",
        "@x0 syntax.clause form=imperative verb=\"See\" complement=$x1 @x1 syntax.nominal head=\"you\"",
        "@x0 syntax.clause form=imperative verb=\"Take\" complement=$x1 @x1 syntax.nominal head=\"care\"",
        "@x0 syntax.clause form=fragment discourse=\"Bye\" @x1 syntax.relation marker=\"for\" from=$x0 to=$x2 @x2 syntax.nominal head=\"now\"",
        "@x0 syntax.clause form=imperative verb=\"See\" modifier=\"soon\" complement=$x1 @x1 syntax.nominal head=\"you\""
      ]
    }
  }
}
