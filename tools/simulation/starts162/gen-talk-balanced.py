#!/usr/bin/env python3
"""Generate balanced-r2.jsonl for smalltalk181 to fill the 4 verified class/state gaps:
  - post-answered and post-refused turns (previously 0 in c-train.jsonl)
  - greetings, farewells, thanks, praise, apologies, meta-repair complaints
  - about-assistant (name/identity/giving the bot a name)
  - sketch story turns

All tokens verified readable by starts162.zip vocab.json (zero [UNK]).
Never reads or copies any evaluation case.
"""
import importlib.util, json, random, zipfile
from pathlib import Path

ROOT = Path('/home/salboaie/work/sopworlds/wireVM-webmeet')
_spec = importlib.util.spec_from_file_location('build_fit', ROOT / 'tools/talk/build-fit.py')
BF = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(BF)

OUT_BATCH = Path('/home/salboaie/work/sopworlds/sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/authored/balanced-r2.jsonl')
C_TRAIN = ROOT / 'runs/v42/talk/c-train.jsonl'
OUT_TRAIN = ROOT / 'runs/v43/talk/c2-train.jsonl'
VOCAB = BF.load_word_table(ROOT / 'models/textVSA/weights/starts162.zip')

EMPTY_KNOWN = {f: None for f in ('name', 'age', 'city', 'work', 'hobby', 'likes', 'feeling', 'goal')}

GREETINGS = [
    'Hi!', 'Hello!', 'Hey there!', 'Good morning!', 'Good afternoon.', 'Evening!',
    'Hi there, ready to start.', 'Hello, nice to be here.', 'Hey, let us draw something.',
    'Morning! How are you?', 'Hi buddy.', 'Hello again!', 'Hey! Got a minute?',
    'Good evening!', 'Hi, hope your day is going well.', 'Heya!', 'Yo, ready?',
    'Hello, let us sketch a diagram.', 'Hi, glad to be back.', 'Hey there, friend.',
]
FAREWELLS = [
    'Bye!', 'See you later.', 'Goodnight!', 'Thanks, I am heading off now.',
    'That is all for today, bye.', 'Catch you next time.', 'Take care, goodbye.',
    'Alright, signing off.', 'Have a good evening, bye.', 'Done for now, see you soon.',
    'Goodbye for today.', 'I have to run, bye!', 'Cheers, talk later.', 'Off to lunch now, bye.',
]
THANKS = [
    'Thanks!', 'Thank you so much.', 'Cheers, that helped.', 'Many thanks!',
    'Appreciate it, thank you.', 'Thanks a lot for that.', 'Great, thanks.',
    'Thank you, just what I needed.', 'Nice, cheers!', 'Thanks for the quick help.',
    'Oh thank you, that fixed it.', 'Thanks for bearing with me.', 'Much appreciated.',
]
PRAISE = [
    'Nice drawing!', 'That looks really clean.', 'Great job!', 'Well done.',
    'Oh that is much better.', 'Awesome, I like that layout.', 'Super clear, nicely done.',
    'Spot on!', 'Looks good from here.', 'Very neat, thank you.', 'Brilliant work.',
]
APOLOGIES = [
    'Sorry, my mistake.', 'Oops, wrong word.', 'My bad, I meant the other one.',
    'Sorry for the typo.', 'Apologies, let me rephrase that.', 'Sorry, I changed my mind.',
    'Whoops, ignore that.', 'Sorry I jumped ahead.', 'My fault, I confused the two.',
]
COMPLAINTS = [
    'That was a question.',
    'I was asking a question.',
    'That was a question, not a statement.',
    'A bit slow, you managed to answer but still strange.',
    'That answer was strange.',
    'That reply made no sense.',
    'Not what I asked at all.',
    'No, you got that wrong.',
    'You misunderstood my question.',
    'Still pretty strange, try again.',
    'That is not right.',
    'I did not ask to change that.',
    'Why did you answer with my name?',
    'We were talking about something else.',
    'That was a bit slow.',
    'You answered the wrong thing.',
    'Come on, that missed the point.',
    'Wait, that does not answer my question.',
]
ABOUT_ASSISTANT = [
    'What is your name?',
    'Do you have a name?',
    'Who are you?',
    'What are you called?',
    'Can I call you Atlas?',
    'From now I will call you Pixel.',
    'I will name you Nova.',
    'You are my drawing helper today.',
    'What can you help me with?',
    'Are you a human or a program?',
    'Where do you live?',
    'Do you ever get tired?',
    'Do you like drawing boxes?',
    'How old are you?',
]
ANSWERED_PLAIN = [
    ('What is my name?', 'Your name is Leo.'),
    ('Where do I live?', 'Bergen.'),
    ('What is the capital of Norway?', 'The capital of Norway is Oslo.'),
    ('How many legs does a spider have?', 'A spider has 8 legs.'),
    ('What nodes are on the board?', 'There are 3 nodes on the board.'),
    ('How many arrows are there?', 'There are 2 arrows.'),
    ('Is my name Nora?', 'Yes.'),
    ('What did I tell you I do?', 'You work as a baker.'),
    ('What is my hobby?', 'Your hobby is cycling.'),
    ('What colour is Kiln?', 'Kiln is red.'),
    ('Where is Lisbon?', 'Lisbon is in Portugal.'),
    ('Which country is Madrid in?', 'Madrid is in Spain.'),
    ('What does a cow eat?', 'A cow eats grass.'),
    ('What sound does a duck make?', 'The sound of a duck: quack.'),
]
REFUSED_PLAIN = [
    'Delete the arrow between Leo and Fog.',
    'Clear everything.',
    'Undo that change.',
    'Rename the missing box to Hub.',
    'Move Zog left.',
    'Connect Alpha to Beta.',
    'Turn on the kitchen lights.',
    'Book me a train ticket.',
    'Send an email to my boss.',
    'Play some music for me.',
]
SKETCHES = [
    ('I run a small sourdough bakery down by the docks.', 'bakery', 'work'),
    ('I keep three beehives on the roof of our building.', 'beehives', 'animal'),
    ('My cousin fixes old bicycles behind the train station.', 'bicycles', 'thing'),
    ('Our dog Biscuit chased a pigeon across the square.', 'dog Biscuit', 'animal'),
    ('My neighbour Toma carries timber from the yard to the shed.', 'timber', 'thing'),
    ('Elena packs fresh herbs into crates every morning.', 'fresh herbs', 'food'),
    ('The ferry crosses the cold bay before dawn.', 'ferry', 'thing'),
    ('My uncle repairs wooden boats near the harbour wall.', 'wooden boats', 'thing'),
    ('Priya teaches chemistry at the school by the park.', 'chemistry', 'subject'),
    ('A stray cat sleeps under our porch chair every afternoon.', 'stray cat', 'animal'),
    ('The baker loads warm loaves onto the wooden cart.', 'warm loaves', 'food'),
    ('My sister drives a delivery van between two warehouses.', 'delivery van', 'thing'),
]
TOPICS = ['work', 'home', 'pets', 'animals', 'food', 'weather', 'travel', 'day', 'drawing', 'assistant', 'other']
USER_NAMES = ['Alex', 'Nora', 'Toma', 'Priya', 'Ben', 'Maya', 'Oskar', 'Hana', 'Sam', 'Lina']
CITIES = ['Bergen', 'Lisbon', 'Graz', 'Cluj', 'Porto', 'Oslo', 'Leeds', 'Ghent', 'Turin', 'Bristol']

def clean(text):
    t = BF.strip_emoji(text)
    assert BF.readable_by_word_table(t, VOCAB), f'Unreadable by vocab: {t!r}'
    return t

def make_turn(say, before, known, talk, drawn, act, topic, tone, move, field=None, kind='none', about=None, facts=None, sketch=None):
    return {
        'say': clean(say),
        'before': clean(before) if before else '',
        'known': dict(known),
        'talk': talk,
        'facts': facts or [],
        'traits': [],
        'sketch': sketch,
        'drawn': drawn,
        'act': act,
        'topic': topic,
        'tone': tone,
        'move': move,
        'field': field,
        'kind': kind,
        'about': clean(about) if about else None,
    }

def main():
    rng = random.Random(20261228)
    convs = []
    cid = 0

    def add_single(turns):
        nonlocal cid
        cid += 1
        convs.append({'id': f'b2-{cid:05d}', 'turns': turns})

    # 1. Greetings (260 turns)
    for i in range(260):
        say = rng.choice(GREETINGS)
        drawn = rng.choice(['nothing', 'nothing', 'nothing', 'answered'])
        add_single([make_turn(say, '', EMPTY_KNOWN, 0, drawn, 'greeting', 'other', rng.choice(['cheerful', 'neutral']), 'ask', field='name')])

    # 2. Farewells (140 turns)
    for i in range(140):
        say = rng.choice(FAREWELLS)
        known = dict(EMPTY_KNOWN, name=rng.choice(USER_NAMES) if rng.random() < 0.5 else None)
        add_single([make_turn(say, rng.choice(['Sure.', 'Okay.', 'I added the node.']), known, rng.randint(1, 5), rng.choice(['nothing', 'changed', 'answered']), 'farewell', 'other', 'neutral', 'close')])

    # 3. Thanks & Praise (200 turns)
    for i in range(120):
        add_single([make_turn(rng.choice(THANKS), rng.choice(['I added the node.', 'Oslo.', 'Your name is Leo.']), EMPTY_KNOWN, rng.randint(1, 4), rng.choice(['nothing', 'changed', 'answered']), 'thanks', 'drawing', 'cheerful', 'back')])
    for i in range(80):
        add_single([make_turn(rng.choice(PRAISE), 'I made it blue.', EMPTY_KNOWN, rng.randint(1, 4), rng.choice(['nothing', 'changed']), 'praise', 'drawing', 'cheerful', 'back')])

    # 4. Apologies (120 turns)
    for i in range(120):
        add_single([make_turn(rng.choice(APOLOGIES), rng.choice(['Which one do you mean?', 'I could not do that.']), EMPTY_KNOWN, rng.randint(1, 4), rng.choice(['nothing', 'refused', 'answered']), 'apology', 'drawing', 'neutral', 'back')])

    # 5. Complaints / Meta-repairs after answered & refused (260 turns)
    for i in range(260):
        drawn = rng.choice(['answered', 'refused', 'nothing', 'answered'])
        before = rng.choice(['I remember that.', 'Max.', 'Your name is Leo.', 'I could not do that.', 'Which one do you mean?'])
        add_single([make_turn(rng.choice(COMPLAINTS), before, EMPTY_KNOWN, rng.randint(1, 4), drawn, 'complaint', 'assistant', 'annoyed', 'back')])

    # 6. About-assistant (160 turns)
    for i in range(160):
        drawn = rng.choice(['nothing', 'answered'])
        add_single([make_turn(rng.choice(ABOUT_ASSISTANT), rng.choice(['', 'Hi!', 'Okay.']), EMPTY_KNOWN, rng.randint(0, 3), drawn, 'about-assistant', 'assistant', rng.choice(['neutral', 'playful']), rng.choice(['comment', 'back']))])

    # 7. Post-answered plain turns (240 turns)
    for i in range(240):
        q, a = rng.choice(ANSWERED_PLAIN)
        add_single([make_turn(q, '', EMPTY_KNOWN, rng.randint(0, 4), 'answered', 'plain', rng.choice(['drawing', 'other']), 'neutral', 'none')])

    # 8. Post-refused plain turns (160 turns)
    for i in range(160):
        add_single([make_turn(rng.choice(REFUSED_PLAIN), 'Okay.', EMPTY_KNOWN, rng.randint(0, 4), 'refused', 'plain', 'drawing', 'neutral', 'none')])

    # 9. Sketch turns (180 turns)
    for i in range(180):
        say, about, kind = rng.choice(SKETCHES)
        add_single([make_turn(say, rng.choice(['', 'Hi!']), EMPTY_KNOWN, rng.randint(0, 2), rng.choice(['changed', 'nothing']), 'interest', rng.choice(['work', 'day', 'animals', 'food']), 'neutral', 'more', kind=kind, about=about, sketch=about)])

    OUT_BATCH.parent.mkdir(parents=True, exist_ok=True)
    with OUT_BATCH.open('w', encoding='utf-8') as f:
        for c in convs:
            f.write(json.dumps(c, ensure_ascii=False) + '\n')

    OUT_TRAIN.parent.mkdir(parents=True, exist_ok=True)
    base_rows = [l for l in C_TRAIN.open(encoding='utf-8') if l.strip()]
    with OUT_TRAIN.open('w', encoding='utf-8') as f:
        for l in base_rows:
            f.write(l)
        for c in convs:
            f.write(json.dumps(c, ensure_ascii=False) + '\n')
    print(f'wrote {OUT_BATCH}: {len(convs)} convs | combined {OUT_TRAIN}: {len(base_rows) + len(convs)} convs')

if __name__ == '__main__':
    main()
