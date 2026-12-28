#!/usr/bin/env python3
"""Generate Round 29 authored conversations for starts162:
  - conv-z497..z498: assistantname (naming/renaming assistant, asking my/your name before & after, beside drawing)
  - conv-z499..z500: confirmfacts (declarative & interrogative confirmation on user, assistant, both, vs writes & recalls)
  - conv-z501..z502: metarepair (meta-dialogue repairs/critiques keeping drawing & stored facts untouched)
  - conv-z503..z504: shortmulti (<=20-word multi-sentence messages exercising semantic splitting)

Never uses Paris or Rome; never reads or copies any evaluation case.
"""
import json, random
from pathlib import Path

BATCH = Path('/home/salboaie/work/sopworlds/sop-llm-dataset/datasets/common/simulation/batches/starts162')
AUTHORED = BATCH / 'authored'

USER_NAMES = [
    'Leo', 'Nora', 'Toma', 'Priya', 'Ben', 'Maya', 'Oskar', 'Hana', 'Sam', 'Lina',
    'Kari', 'Dario', 'Sora', 'Ewan', 'Marta', 'Ilias', 'Zoe', 'Nico', 'Clara', 'Felix',
    'Vera', 'Aron', 'Tessa', 'Rami', 'Iris', 'Jude', 'Sonia', 'Tariq', 'Ines', 'Gabe',
    'Farah', 'Bram', 'Katia', 'Emil', 'Ruth', 'Nadia', 'Pavel', 'Cora', 'Hugo', 'Asha',
]
BOT_NAMES = [
    'SketchBot', 'Nova', 'Atlas', 'Pixel', 'Milo', 'Kora', 'Bolt', 'Echo', 'Ziggy', 'Pip',
    'Juno', 'Helper', 'Tobi', 'Rafi', 'Luma', 'Vex', 'Otto', 'Bori', 'Nori', 'Quill',
    'Chirp', 'Spark', 'Gizmo', 'Tempo', 'Nimbus', 'Sprout', 'Pebble', 'Wren', 'Biscuit', 'Comet',
    'Clover', 'Cobalt', 'Vector', 'Drafty', 'Lumen', 'Opal', 'Sable', 'Bramble', 'Cedar', 'Mint',
]
CITIES = [
    'Bergen', 'Lisbon', 'Graz', 'Cluj', 'Porto', 'Oslo', 'Leeds', 'Ghent', 'Turin', 'Krakow',
    'Tallinn', 'Bristol', 'Basel', 'Malmo', 'Nantes', 'Bremen', 'Brno', 'Split', 'Tartu', 'Riga',
    'Aarhus', 'Cork', 'Faro', 'Utrecht', 'Gdansk', 'Verona', 'Graz', 'Lille', 'Bern', 'Sofia',
]
JOBS = [
    'baker', 'watchmaker', 'teacher', 'carpenter', 'nurse', 'painter', 'plumber', 'gardener',
    'mechanic', 'florist', 'chemist', 'librarian', 'tailor', 'architect', 'potter', 'chef',
    'driver', 'dentist', 'welder', 'barista', 'biologist', 'optician', 'brewer', 'tailor',
]
HOBBIES = [
    'cycling', 'chess', 'pottery', 'knitting', 'sailing', 'hiking', 'baking', 'painting',
    'gardening', 'running', 'sketching', 'rowing', 'birdwatching', 'cooking', 'climbing', 'reading',
]
COLOURS = ['red', 'blue', 'green', 'teal', 'gold', 'orange', 'yellow', 'purple', 'pink', 'violet']
SHAPES = ['circle', 'diamond', 'hexagon', 'star', 'triangle', 'rectangle', 'ellipse', 'database']
GREETS = ['Hi!', 'Hello!', 'Hey!', 'Hi there!', 'Good morning!', 'Hello there.', 'Hey there!', 'Hi,']
TRADES = [
    ('I', 'keep', 'three beehives', 'on the roof'),
    ('I', 'run', 'a small bakery', 'near the quay'),
    ('I', 'repair', 'old clocks', 'in the cellar'),
    ('I', 'grow', 'tomatoes', 'behind the shed'),
    ('I', 'pack', 'tea tins', 'at the depot'),
    ('I', 'paint', 'wooden boats', 'by the dock'),
    ('I', 'tune', 'pianos', 'in a side street'),
    ('I', 'sort', 'library books', 'on the top floor'),
    ('I', 'fix', 'bicycles', 'in our courtyard'),
    ('I', 'roast', 'coffee beans', 'above the market'),
    ('I', 'bind', 'notebooks', 'under the stairs'),
    ('I', 'bake', 'sourdough loaves', 'at dawn'),
]

def pick_diff(rng, pool, exclude=()):
    ex = {x.lower() for x in exclude}
    cands = [x for x in pool if x.lower() not in ex]
    return rng.choice(cands)

def make_draw_turn(rng, nodes, edges=()):
    a = rng.choice(nodes)
    col = rng.choice(COLOURS)
    shp = rng.choice(SHAPES)
    opts = [
        [{'text': f'Make {{{a}}} {col}.', 'do': [['colour', a, col]]}],
        [{'text': f'Paint {{{a}}} {col}.', 'do': [['colour', a, col]]}],
        [{'text': f'Turn {{{a}}} into a {shp}.', 'do': [['shape', a, shp]]}],
    ]
    edge_set = {(x, y) for x, y in edges}
    avail = [(x, y) for x in nodes for y in nodes if x != y and (x, y) not in edge_set]
    if avail:
        x, y = rng.choice(avail)
        opts.append([{'text': f'Connect {{{x}}} to {{{y}}}.', 'do': [['arrow', x, y]]}])
    return rng.choice(opts)

def gen_assistantname(rng, cid):
    u = rng.choice(USER_NAMES)
    b = pick_diff(rng, BOT_NAMES, [u])
    b2 = pick_diff(rng, BOT_NAMES, [u, b])
    c = rng.choice(CITIES)
    g = rng.choice(GREETS)
    pattern = rng.randrange(8)
    board = {'nodes': ['A', 'B'] if rng.random() < 0.55 else [], 'edges': []}
    turns = []

    if pattern == 0:
        # Mirrors the multi-act opening pattern (with & without period!)
        sep = ' ' if rng.random() < 0.45 else '. '
        t0 = [
            {'text': g + ' ', 'do': [['reply', 'greeting']]},
            {'text': f'My name is {u}{sep}', 'do': [['fact', 'name', u]]},
            {'text': rng.choice([
                f'From now I will call you {b}. ',
                f'from now i will call you {b}. ',
                f'I will call you {b} now. ',
                f'Let us call you {b}. ',
            ]), 'do': [['assistant-fact', 'name', b]]},
            {'text': 'What is my name? ', 'do': [['recall', 'name']]},
            {'text': 'What is your name?', 'do': [['assistant-recall', 'name']]},
        ]
        turns.append(t0)
        if board['nodes']:
            turns.append(make_draw_turn(rng, board['nodes']))
        turns.append([{'text': rng.choice(['What is your name?', 'And your name?', 'Remind me of your name.']), 'do': [['assistant-recall', 'name']]}])
        turns.append([{'text': rng.choice(['And my name?', 'What is my name again?', 'And mine?']), 'do': [['recall', 'name']]}])
    elif pattern == 1:
        # Ask assistant name BEFORE naming it (unnamed state!)
        turns.append([{'text': rng.choice(['What is your name?', 'Do you have a name?', 'Who are you called?', 'what is your name']), 'do': [['assistant-recall', 'name']]}])
        turns.append([{'text': rng.choice([
            f'Okay, I will call you {b}.',
            f'From now on your name is {b}.',
            f'I am going to name you {b}.',
            f'Let me call you {b}.',
            f'Your name is {b} from now on.',
        ]), 'do': [['assistant-fact', 'name', b]]}])
        if board['nodes']:
            turns.append(make_draw_turn(rng, board['nodes']))
        turns.append([{'text': rng.choice(['What is your name now?', 'So what is your name?', 'Tell me your name again.']), 'do': [['assistant-recall', 'name']]}])
    elif pattern == 2:
        # Introduce self + name bot in separate turns + contrast with user city
        turns.append([{'text': f'{g} ', 'do': [['reply', 'greeting']]}, {'text': f"I'm {u} and I live in {c}.", 'do': [['fact', 'name', u], ['fact', 'city', c]]}])
        turns.append([{'text': rng.choice([
            f"I'll call you {b}.",
            f"Can I call you {b}?",
            f"Call yourself {b}.",
            f"You're {b} for this chat.",
        ]), 'do': [['assistant-fact', 'name', b]]}])
        turns.append([{'text': 'What is my name?', 'do': [['recall', 'name']]}])
        turns.append([{'text': 'What is your name?', 'do': [['assistant-recall', 'name']]}])
        turns.append([{'text': 'Where do I live?', 'do': [['recall', 'city']]}])
    elif pattern == 3:
        # Rename assistant mid-chat
        turns.append([{'text': f"I'll call you {b}.", 'do': [['assistant-fact', 'name', b]]}])
        if board['nodes']:
            turns.append(make_draw_turn(rng, board['nodes']))
        turns.append([{'text': rng.choice([
            f'Actually, from now I will call you {b2}.',
            f'Change your name to {b2}.',
            f'Better make your name {b2} instead.',
        ]), 'do': [['assistant-fact', 'name', b2]]}])
        turns.append([{'text': 'What is your name?', 'do': [['assistant-recall', 'name']]}])
    elif pattern == 4:
        # Same name given to both user and assistant
        turns.append([{'text': f'My name is {u}.', 'do': [['fact', 'name', u]]}])
        turns.append([{'text': f'I will call you {u} too.', 'do': [['assistant-fact', 'name', u]]}])
        turns.append([{'text': 'What is your name?', 'do': [['assistant-recall', 'name']]}])
        turns.append([{'text': 'And my name?', 'do': [['recall', 'name']]}])
    elif pattern == 5:
        # Drawing alongside naming assistant (make sure bot name never becomes a city or node)
        board = {'nodes': ['A', 'B'], 'edges': []}
        turns.append([{'text': f'My name is {u}. ', 'do': [['fact', 'name', u]]}, {'text': f'I will call you {b}.', 'do': [['assistant-fact', 'name', b]]}])
        turns.append(make_draw_turn(rng, board['nodes']))
        turns.append([{'text': 'Where do I live?', 'do': [['recall', 'city']]}])  # unknown!
        turns.append([{'text': 'What is your name?', 'do': [['assistant-recall', 'name']]}])
    elif pattern == 6:
        # Ask my name and your name back-to-back in one message
        turns.append([{'text': f"My name is {u} and I'll call you {b}.", 'do': [['fact', 'name', u], ['assistant-fact', 'name', b]]}])
        turns.append([{'text': 'What is my name? ', 'do': [['recall', 'name']]}, {'text': 'What is your name?', 'do': [['assistant-recall', 'name']]}])
        turns.append([{'text': 'And my name?', 'do': [['recall', 'name']]}])
    else:
        # Casual lowercase / L2 phrasing
        turns.append([{'text': f'hi my name is {u}', 'do': [['reply', 'greeting'], ['fact', 'name', u]]}])
        turns.append([{'text': f'from now i call you {b}', 'do': [['assistant-fact', 'name', b]]}])
        turns.append([{'text': 'what is your name?', 'do': [['assistant-recall', 'name']]}])
        turns.append([{'text': 'and my name?', 'do': [['recall', 'name']]}])

    return {'id': cid, 'kind': 'assistantname', 'board': board, 'turns': turns}

def gen_confirmfacts(rng, cid):
    u = rng.choice(USER_NAMES)
    u_other = pick_diff(rng, USER_NAMES, [u])
    b = pick_diff(rng, BOT_NAMES, [u, u_other])
    c = rng.choice(CITIES)
    c_other = pick_diff(rng, CITIES, [c])
    j = rng.choice(JOBS)
    h = rng.choice(HOBBIES)
    board = {'nodes': ['A', 'B'] if rng.random() < 0.4 else [], 'edges': []}
    turns = []
    pattern = rng.randrange(7)

    if pattern == 0:
        # Both named same? (NO case — distinct names)
        turns.append([{'text': f'My name is {u}.', 'do': [['fact', 'name', u]]}])
        turns.append([{'text': f'I will call you {b}.', 'do': [['assistant-fact', 'name', b]]}])
        turns.append([{'text': rng.choice([
            f'We are both named {u}?',
            f'Are we both named {u}?',
            f'So we are both called {u}?',
            f'Are both of us named {u}?',
        ]), 'do': [['confirm', 'both', 'name', u]]}])
    elif pattern == 1:
        # Both named same? (YES case)
        turns.append([{'text': f"I'm {u}.", 'do': [['fact', 'name', u]]}])
        turns.append([{'text': f'From now on I will call you {u}.', 'do': [['assistant-fact', 'name', u]]}])
        turns.append([{'text': rng.choice([
            f'We are both named {u}?',
            f'Are we both named {u}?',
            f'So we share the name {u}?',
        ]), 'do': [['confirm', 'both', 'name', u]]}])
    elif pattern == 2:
        # Both named X? (User doesn't match -> short-circuit No/Unknown)
        turns.append([{'text': f'My name is {u}.', 'do': [['fact', 'name', u]]}])
        turns.append([{'text': f'I will call you {u_other}.', 'do': [['assistant-fact', 'name', u_other]]}])
        turns.append([{'text': f'We are both named {u_other}?', 'do': [['confirm', 'both', 'name', u_other]]}])
    elif pattern == 3:
        # Declarative question on user name (YES and NO)
        turns.append([{'text': f'My name is {u}.', 'do': [['fact', 'name', u]]}])
        if rng.random() < 0.5:
            turns.append([{'text': rng.choice([f'My name is {u}?', f'Is my name {u}?', f'Am I called {u}?', f'So I am {u}, right?']), 'do': [['confirm', 'user', 'name', u]]}])
        else:
            turns.append([{'text': rng.choice([f'My name is {u_other}?', f'Is my name {u_other}?', f'Am I named {u_other}?']), 'do': [['confirm', 'user', 'name', u_other]]}])
    elif pattern == 4:
        # Declarative question on assistant name
        turns.append([{'text': f"I'll call you {b}.", 'do': [['assistant-fact', 'name', b]]}])
        if rng.random() < 0.5:
            turns.append([{'text': rng.choice([f'Your name is {b}?', f'Is your name {b}?', f'Are you called {b}?']), 'do': [['confirm', 'assistant', 'name', b]]}])
        else:
            turns.append([{'text': rng.choice([f'Your name is {u}?', f'Is your name {u}?', f'Are you named {u}?']), 'do': [['confirm', 'assistant', 'name', u]]}])
    elif pattern == 5:
        # Confirm city/work/hobby
        if rng.random() < 0.5:
            turns.append([{'text': f'I live in {c}.', 'do': [['fact', 'city', c]]}])
            q_c = c if rng.random() < 0.5 else c_other
            turns.append([{'text': rng.choice([f'Do I live in {q_c}?', f'I live in {q_c}?', f'So I live in {q_c}, right?']), 'do': [['confirm', 'user', 'city', q_c]]}])
        else:
            turns.append([{'text': f'I work as a {j} and like {h}.', 'do': [['fact', 'work', j], ['fact', 'hobby', h]]}])
            turns.append([{'text': f'Is my job {j}?', 'do': [['confirm', 'user', 'work', j]]}])
    else:
        # Unknown confirmation (nothing said yet)
        turns.append([{'text': rng.choice([f'Is my name {u}?', f'My name is {u}?', f'Are you named {b}?']), 'do': [['confirm', 'assistant' if rng.random() < 0.5 else 'user', 'name', b if rng.random() < 0.5 else u]]}])
        if board['nodes']:
            turns.append(make_draw_turn(rng, board['nodes']))

    # Wait: ensure pattern 6's text matches its declared confirm!
    if pattern == 6:
        if rng.random() < 0.5:
            turns[0] = [{'text': rng.choice([f'Is my name {u}?', f'My name is {u}?']), 'do': [['confirm', 'user', 'name', u]]}]
        else:
            turns[0] = [{'text': rng.choice([f'Is your name {b}?', f'Are you called {b}?']), 'do': [['confirm', 'assistant', 'name', b]]}]

    return {'id': cid, 'kind': 'confirmfacts', 'board': board, 'turns': turns}

def gen_metarepair(rng, cid):
    board = {'nodes': ['A', 'B', 'C'] if rng.random() < 0.7 else ['A', 'B'], 'edges': [['A', 'B']]}
    used_edges = [tuple(e) for e in board['edges']]
    u = rng.choice(USER_NAMES)
    turns = []
    if rng.random() < 0.5:
        turns.append([{'text': f'My name is {u}.', 'do': [['fact', 'name', u]]}])
    else:
        dt = make_draw_turn(rng, board['nodes'], used_edges)
        for op in dt[0]['do']:
            if op[0] == 'arrow':
                used_edges.append((op[1], op[2]))
        turns.append(dt)
    complaint = rng.choice([
        'That was a question.',
        'I was asking a question.',
        'That was a question, not a statement.',
        'A bit slow, you managed to answer but still strange.',
        'Bit slow and a little strange.',
        'That answer was strange.',
        'That reply made no sense.',
        'Not what I asked at all.',
        'Why did you answer with my name?',
        'No, I did not mean that.',
        'You misunderstood what I asked.',
        'I asked a question, not to save anything.',
        'Still pretty strange, try again.',
        'You answered something else.',
    ])
    turns.append([{'text': complaint, 'do': [['reply', 'complaint']]}])
    if rng.random() < 0.65:
        turns.append(make_draw_turn(rng, board['nodes'], used_edges))
    else:
        turns.append([{'text': rng.choice(['Thanks.', 'Okay, thanks.', 'Better, thank you.']), 'do': [['reply', 'thanks']]}])
    return {'id': cid, 'kind': 'metarepair', 'board': board, 'turns': turns}

def gen_shortmulti(rng, cid):
    u = rng.choice(USER_NAMES)
    b = pick_diff(rng, BOT_NAMES, [u])
    c = rng.choice(CITIES)
    col = rng.choice(COLOURS)
    shp = rng.choice(SHAPES)
    subj, verb, obj, loc = rng.choice(TRADES)
    pattern = rng.randrange(5)
    board = {'nodes': [], 'edges': []}
    turns = []
    if pattern == 0:
        turns.append([
            {'text': f"I'm {u}. ", 'do': [['fact', 'name', u]]},
            {'text': f'{subj} {verb} {obj} {loc}.', 'do': [['sketch', subj]]},
        ])
        turns.append([{'text': rng.choice(['What is my name?', 'Remind me my name.']), 'do': [['recall', 'name']]}])
    elif pattern == 1:
        board = {'nodes': [], 'edges': []}
        turns.append([
            {'text': f'{rng.choice(GREETS)} ', 'do': [['reply', 'greeting']]},
            {'text': f'My name is {u}. ', 'do': [['fact', 'name', u]]},
            {'text': f'Add {{A}} and connect it to {{B}}.', 'do': [['node', 'A'], ['node', 'B'], ['arrow', 'A', 'B']]},
        ])
        # Avoid node B without saying {B} — fix text explicitly
        turns[0][-1] = {'text': 'Add {A} and {B}. Connect {A} to {B}.', 'do': [['node', 'A'], ['node', 'B'], ['arrow', 'A', 'B']]}
    elif pattern == 2:
        board = {'nodes': ['A', 'B'], 'edges': []}
        turns.append([
            {'text': f'My name is {u}. ', 'do': [['fact', 'name', u]]},
            {'text': f'Make {{A}} {col}.', 'do': [['colour', 'A', col]]},
        ])
        turns.append([
            {'text': f'Turn {{B}} into a {shp}. ', 'do': [['shape', 'B', shp]]},
            {'text': 'Connect {A} to {B}.', 'do': [['arrow', 'A', 'B']]},
        ])
    elif pattern == 3:
        turns.append([
            {'text': f'{rng.choice(GREETS)} ', 'do': [['reply', 'greeting']]},
            {'text': f'I live in {c}. ', 'do': [['fact', 'city', c]]},
            {'text': f'Call yourself {b}.', 'do': [['assistant-fact', 'name', b]]},
        ])
        turns.append([
            {'text': 'What is my city? ', 'do': [['recall', 'city']]},
            {'text': 'What is your name?', 'do': [['assistant-recall', 'name']]},
        ])
    else:
        board = {'nodes': ['A', 'B'], 'edges': []}
        turns.append([
            {'text': f'Make {{A}} {col}. ', 'do': [['colour', 'A', col]]},
            {'text': f'Make {{B}} a {shp}.', 'do': [['shape', 'B', shp]]},
        ])
        turns.append([{'text': 'Connect {A} to {B}.', 'do': [['arrow', 'A', 'B']]}])
    return {'id': cid, 'kind': 'shortmulti', 'board': board, 'turns': turns}

def write_file(num, fn, count, seed):
    rng = random.Random(seed)
    path = AUTHORED / f'conv-z{num}.jsonl'
    rows = [fn(rng, f'z{num}{i+1:03d}') for i in range(count)]
    with path.open('w', encoding='utf-8') as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + '\n')
    print(f'wrote {path.name}: {len(rows)} conversations')

def main():
    write_file(497, gen_assistantname, 100, 2901)
    write_file(498, gen_assistantname, 100, 2902)
    write_file(499, gen_confirmfacts, 100, 2903)
    write_file(500, gen_confirmfacts, 100, 2904)
    write_file(501, gen_metarepair, 80, 2905)
    write_file(502, gen_metarepair, 80, 2906)
    write_file(503, gen_shortmulti, 80, 2907)
    write_file(504, gen_shortmulti, 80, 2908)
    kinds = {
        'assistantname': [2, 'Naming and renaming the assistant (party.assistant) and asking my name vs your name before and after naming, beside drawing.'],
        'confirmfacts': [2, 'Declarative and interrogative confirmation questions on user, assistant and both via frame-confirm, contrasted with writes and recalls.'],
        'metarepair': [2, 'Meta-conversational repairs and critiques leaving the drawing and stored facts untouched.'],
        'shortmulti': [2, 'Short (<=20 word) multi-sentence messages exercising semantic/syntactic splitting across facts, sketches, and drawing requests.'],
    }
    (BATCH / 'kinds-round29.json').write_text(json.dumps(kinds, indent=1) + '\n')

if __name__ == '__main__':
    main()
