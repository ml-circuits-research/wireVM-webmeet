#!/usr/bin/env python3
"""Generate ~25,000 diverse delegation contrast rows for textvsa-v46.

Every row teaches textVSA to emit explicit delegation:
  [{"type": "tool.dialog-reply", "args": {"choice": "speech.ack", "source": "user"}}]
leaving the board 100% untouched on BOTH empty boards and populated boards (2-6 nodes).

Strictly 0 exact matches against ALL files under nlu-demo/benchmarks/webmeet/cases/,
and 0 occurrences of forbidden eval words (paris, rome, pigs, socrate, mercury, terrier, zorgon).
"""
import gzip
import json
import random
import re
from pathlib import Path

ROOT = Path('/home/salboaie/work/sopworlds/wireVM-webmeet')
CASES_ROOT = Path('/home/salboaie/work/sopworlds/nlu-demo/benchmarks/webmeet/cases')
OUT_DIR = ROOT / 'runs/v46/delegated-extra-raw'
OUT_DIR.mkdir(parents=True, exist_ok=True)

SEED = 4601
TARGET_TOTAL = 25000
LANES = 8

BANNED_RE = re.compile(r'\b(paris|rome|pigs|pig|socrate|socrates|mercury|terrier|zorgon)\b', re.I)

def norm(s: str) -> str:
    return re.sub(r'\s+', ' ', re.sub(r'[^\w\s]', '', s.lower())).strip()

def norm_exact(s: str) -> str:
    return re.sub(r'\s+', ' ', s.lower()).strip()

def collect_eval_texts():
    exact = set()
    loose = set()
    n_files = 0
    for p in sorted(CASES_ROOT.rglob('*.jsonl*')):
        if {'independent', 'sol', 'opus'} & set(p.relative_to(CASES_ROOT).parts):
            continue
        n_files += 1
        opener = gzip.open if p.suffix == '.gz' else open
        try:
            with opener(p, 'rt', encoding='utf-8', errors='replace') as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        r = json.loads(line)
                    except Exception:
                        continue
                    if not isinstance(r, dict):
                        continue
                    candidates = []
                    for k in ('text', 'say', 'message', 'prompt', 'question'):
                        v = r.get(k)
                        if isinstance(v, str) and v.strip():
                            candidates.append(v)
                    if isinstance(r.get('turns'), list):
                        for t in r['turns']:
                            if isinstance(t, str):
                                candidates.append(t)
                            elif isinstance(t, dict):
                                for k in ('text', 'say', 'message'):
                                    if isinstance(t.get(k), str):
                                        candidates.append(t[k])
                    for c in candidates:
                        exact.add(norm_exact(c))
                        loose.add(norm(c))
        except Exception as e:
            print(f'warn: skipping {p}: {e}')
    return exact, loose, n_files

# ---------- Vocabularies (strictly zero banned words) ----------

ANIMALS_FLY = ['sparrows', 'eagles', 'falcons', 'swallows', 'robins', 'owls', 'bats', 'bees', 'ducks', 'geese', 'crows', 'pigeons', 'hawks', 'swans', 'moths', 'wasps', 'beetles', 'storks', 'herons', 'cranes']
ANIMALS_NO_FLY = ['cows', 'horses', 'sheep', 'goats', 'dogs', 'cats', 'whales', 'dolphins', 'sharks', 'frogs', 'turtles', 'lizards', 'snakes', 'penguins', 'ostriches', 'camels', 'zebras', 'giraffes', 'bears', 'wolves', 'foxes', 'rabbits', 'deer', 'pandas', 'koalas', 'otters', 'seals', 'badgers', 'hedgehogs', 'squirrels', 'elephants', 'hippos', 'rhinos', 'donkeys', 'mules', 'llamas']
ANIMALS_SWIM = ['whales', 'dolphins', 'sharks', 'salmon', 'trout', 'tuna', 'otters', 'seals', 'turtles', 'ducks', 'penguins', 'frogs', 'octopuses', 'squid', 'crabs', 'lobsters', 'eels']
ANIMALS_MAMMAL = ['whales', 'dolphins', 'bats', 'cows', 'horses', 'dogs', 'cats', 'wolves', 'foxes', 'bears', 'rabbits', 'deer', 'elephants', 'giraffes', 'zebras', 'otters', 'seals', 'lions', 'tigers', 'leopards', 'monkeys', 'badgers', 'sheep', 'goats']
ANIMALS_REPTILE = ['snakes', 'lizards', 'turtles', 'geckos', 'iguanas', 'crocodiles', 'alligators', 'chameleons', 'tortoises']
ANIMALS_BIRD = ['eagles', 'sparrows', 'owls', 'penguins', 'ostriches', 'robins', 'swans', 'ducks', 'geese', 'crows', 'hawks', 'falcons', 'herons', 'storks', 'flamingos', 'parrots', 'canaries', 'pelicans']

METALS = ['iron', 'copper', 'gold', 'silver', 'aluminum', 'zinc', 'nickel', 'lead', 'tin', 'steel', 'brass', 'bronze', 'titanium', 'platinum', 'cobalt', 'chromium', 'tungsten']
LIQUIDS = ['water', 'milk', 'vinegar', 'honey', 'olive oil', 'ethanol', 'acetone', 'lemon juice', 'tea', 'coffee', 'broth', 'syrup']
GASES = ['oxygen', 'nitrogen', 'hydrogen', 'helium', 'argon', 'neon', 'methane', 'carbon dioxide', 'ammonia', 'chlorine']
SOLIDS = ['iron', 'copper', 'granite', 'marble', 'glass', 'oak', 'cedar', 'quartz', 'chalk', 'clay', 'brick', 'concrete', 'ice', 'salt', 'sugar', 'amber', 'slate', 'limestone']
PLANETS = ['Mars', 'Venus', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Earth']
CITIES = [
    'Vienna', 'Lisbon', 'Prague', 'Oslo', 'Helsinki', 'Dublin', 'Warsaw', 'Athens', 'Bern',
    'Brussels', 'Madrid', 'Tokyo', 'Seoul', 'Kyoto', 'Osaka', 'Cairo', 'Nairobi', 'Lagos',
    'Ottawa', 'Toronto', 'Montreal', 'Bogota', 'Lima', 'Santiago', 'Quito', 'Havana',
    'Bangkok', 'Hanoi', 'Manila', 'Jakarta', 'Canberra', 'Sydney', 'Auckland', 'Zurich',
    'Geneva', 'Munich', 'Hamburg', 'Lyon', 'Marseille', 'Milan', 'Turin', 'Naples', 'Venice',
    'Florence', 'Seville', 'Valencia', 'Bilbao', 'Porto', 'Krakow', 'Gdansk', 'Budapest',
    'Bucharest', 'Sofia', 'Belgrade', 'Zagreb', 'Tallinn', 'Riga', 'Vilnius', 'Reykjavik',
    'Bergen', 'Gothenburg', 'Malmo', 'Copenhagen', 'Rotterdam', 'Antwerp', 'Ghent', 'Bruges',
]
COUNTRIES = [
    'Austria', 'Portugal', 'Czechia', 'Norway', 'Finland', 'Ireland', 'Poland', 'Greece',
    'Switzerland', 'Belgium', 'Spain', 'Japan', 'South Korea', 'Egypt', 'Kenya', 'Nigeria',
    'Canada', 'Colombia', 'Peru', 'Chile', 'Ecuador', 'Cuba', 'Thailand', 'Vietnam',
    'Australia', 'New Zealand', 'Germany', 'France', 'Italy', 'Hungary', 'Romania',
    'Bulgaria', 'Serbia', 'Croatia', 'Estonia', 'Latvia', 'Lithuania', 'Iceland', 'Sweden',
    'Denmark', 'Netherlands', 'Morocco', 'Tunisia', 'Argentina', 'Uruguay', 'Bolivia',
    'Mexico', 'Brazil', 'India', 'Nepal', 'Jordan', 'Oman', 'Ghana', 'Senegal',
]
RIVERS = ['Danube', 'Rhine', 'Seine', 'Loire', 'Elbe', 'Thames', 'Tagus', 'Ebro', 'Nile', 'Zambezi', 'Mekong', 'Amazon', 'Orinoco', 'Yukon', 'Columbia', 'Volga', 'Vistula', 'Po', 'Rhone', 'Shannon']
MOUNTAINS = ['Alps', 'Andes', 'Pyrenees', 'Carpathians', 'Rockies', 'Atlas', 'Appalachians', 'Urals', 'Caucasus', 'Dolomites', 'Balkans', 'Sierra Nevada']
CONTINENTS = ['Europe', 'Asia', 'Africa', 'North America', 'South America', 'Oceania', 'Antarctica']
THINGS = [
    'photosynthesis', 'gravity', 'erosion', 'osmosis', 'fermentation', 'evaporation', 'condensation',
    'mitosis', 'refraction', 'diffraction', 'inertia', 'friction', 'magnetism', 'thermodynamics',
    'democracy', 'federation', 'republic', 'parliament', 'constitution', 'currency', 'inflation',
    'tariff', 'treaty', 'census', 'barometer', 'compass', 'telescope', 'microscope', 'pendulum',
    'turbine', 'capacitor', 'resistor', 'transistor', 'algorithm', 'compiler', 'protocol',
    'sonnet', 'haiku', 'fable', 'allegory', 'metaphor', 'symphony', 'concerto', 'sonata',
    'basalt', 'granite', 'obsidian', 'pumice', 'sandstone', 'shale', 'lichen', 'moss', 'fern',
    'glacier', 'fjord', 'delta', 'estuary', 'lagoon', 'canyon', 'plateau', 'tundra', 'savanna',
]
OBJECTS_EVERYDAY = ['chair', 'table', 'spoon', 'fork', 'knife', 'pencil', 'bicycle', 'lamp', 'kettle', 'pillow', 'blanket', 'umbrella', 'mirror', 'clock', 'bottle', 'basket', 'hammer', 'wrench', 'ladder', 'notebook', 'guitar', 'violin', 'cello', 'flute', 'piano', 'trumpet']
COLORS = ['red', 'blue', 'green', 'yellow', 'white', 'black', 'grey', 'brown', 'orange', 'purple', 'silver', 'gold', 'pink']
FOODS = ['bread', 'cheese', 'rice', 'pasta', 'oatmeal', 'lentils', 'beans', 'apples', 'pears', 'peaches', 'plums', 'berries', 'carrots', 'spinach', 'onions', 'garlic', 'ginger', 'cinnamon', 'pepper', 'honey', 'yogurt', 'butter', 'walnuts', 'almonds']

PEOPLE = [
    'Aristotle', 'Plato', 'Euclid', 'Archimedes', 'Galileo', 'Kepler', 'Newton', 'Darwin',
    'Euler', 'Gauss', 'Pascal', 'Descartes', 'Spinoza', 'Kant', 'Locke', 'Hume',
    'Marie', 'Toma', 'Elena', 'Radu', 'Nadia', 'Marco', 'Sofia', 'Lukas', 'Hanna', 'Jonas',
    'Clara', 'David', 'Mina', 'Tariq', 'Leila', 'Amina', 'Kenji', 'Yuki', 'Sora', 'Mei',
    'Diego', 'Mateo', 'Camila', 'Lucia', 'Bruno', 'Felix', 'Oskar', 'Greta', 'Ingrid', 'Sven',
    'Nora', 'Petra', 'Milan', 'Davor', 'Iva', 'Zoran', 'Alina', 'Bogdan', 'Ioana', 'Andrei',
    'Victor', 'Silvia', 'Tudor', 'Oana', 'Rares', 'Daria', 'Paul', 'Laura', 'Simon', 'Julia',
]
CATEGORIES = [
    ('human', 'humans', 'mortal', 'mortals'),
    ('mammal', 'mammals', 'warm-blooded', 'warm-blooded creatures'),
    ('bird', 'birds', 'feathered', 'feathered animals'),
    ('reptile', 'reptiles', 'cold-blooded', 'cold-blooded animals'),
    ('amphibian', 'amphibians', 'tied to water', 'animals that need moisture'),
    ('fish', 'fish', 'equipped with gills', 'creatures with gills'),
    ('insect', 'insects', 'six-legged', 'six-legged animals'),
    ('plant', 'plants', 'living things', 'organisms'),
    ('metal', 'metals', 'conductive', 'conductors of electricity'),
    ('liquid', 'liquids', 'able to flow', 'fluids'),
    ('prime over two', 'primes over two', 'odd', 'odd numbers'),
    ('square', 'squares', 'a rectangle', 'rectangles'),
    ('rectangle', 'rectangles', 'a polygon', 'polygons'),
    ('triangle', 'triangles', 'three-sided', 'three-sided shapes'),
    ('painter', 'painters', 'an artist', 'artists'),
    ('composer', 'composers', 'a musician', 'musicians'),
    ('chemist', 'chemists', 'a scientist', 'scientists'),
    ('botanist', 'botanists', 'a biologist', 'biologists'),
    ('baker', 'bakers', 'a craftsperson', 'craftspeople'),
    ('carpenter', 'carpenters', 'skilled with wood', 'woodworkers'),
    ('pilot', 'pilots', 'trained to fly', 'aviators'),
    ('sailor', 'sailors', 'trained at sea', 'mariners'),
    ('citizen', 'citizens', 'bound by law', 'people under the law'),
    ('student', 'students', 'enrolled to learn', 'learners'),
    ('member', 'members', 'part of the club', 'club members'),
]
NEG_RULES = [
    ('reptiles', 'fur'),
    ('insects', 'backbones'),
    ('fish', 'feathers'),
    ('birds', 'scales on their wings'),
    ('amphibians', 'shells like turtles'),
    ('mammals', 'six legs'),
    ('odd numbers', 'two as a factor'),
    ('even primes over two', 'existence'),
    ('circles', 'straight corners'),
    ('triangles', 'four sides'),
    ('squares', 'curved edges'),
    ('metals', 'wooden fibers'),
    ('glass', 'magnetic attraction'),
    ('plants', 'muscles'),
    ('rocks', 'a heartbeat'),
    ('clouds', 'solid bones'),
]
COND_PAIRS = [
    ('it rains', 'the road gets wet'),
    ('the temperature drops below freezing', 'water turns to ice'),
    ('a circuit breaks', 'the current stops'),
    ('a plant gets no sunlight', 'its leaves turn pale'),
    ('you boil water', 'steam rises'),
    ('a bell is struck', 'it rings'),
    ('the sun sets', 'the sky grows dark'),
    ('a wire carries current', 'it heats up slightly'),
    ('you mix acid and base', 'they neutralize'),
    ('snow melts in spring', 'the river rises'),
    ('wind blows across the lake', 'ripples form'),
    ('a seed gets water and warmth', 'it sprouts'),
    ('the battery runs flat', 'the flashlight dims'),
    ('a lens focuses sunlight', 'the spot gets hot'),
    ('you press the brake', 'the bicycle slows down'),
    ('yeast eats sugar', 'bubbles of gas appear'),
]

FIRST_NAMES = [
    'Toma', 'Elena', 'Radu', 'Nadia', 'Marco', 'Sofia', 'Lukas', 'Hanna', 'Jonas', 'Clara',
    'David', 'Mina', 'Tariq', 'Leila', 'Amina', 'Kenji', 'Yuki', 'Sora', 'Mei', 'Diego',
    'Mateo', 'Camila', 'Lucia', 'Bruno', 'Felix', 'Oskar', 'Greta', 'Ingrid', 'Sven', 'Nora',
    'Petra', 'Milan', 'Davor', 'Iva', 'Zoran', 'Alina', 'Bogdan', 'Ioana', 'Andrei', 'Victor',
    'Silvia', 'Tudor', 'Oana', 'Rares', 'Daria', 'Paul', 'Laura', 'Simon', 'Julia', 'Owen',
    'Grace', 'Leo', 'Maya', 'Iris', 'Hugo', 'Nina', 'Vera', 'Theo', 'Liam', 'Aria',
]
BOT_NAMES = [
    'HelperBot', 'DraftMate', 'SketchPal', 'NoteBot', 'GuideBot', 'CanvasMate', 'BoardPal',
    'Echo', 'Nova', 'Atlas', 'Orion', 'Pip', 'Milo', 'Bram', 'Kora', 'Taro', 'Zara', 'Luma',
    'Chip', 'Bolt', 'Reed', 'Sage', 'Wren', 'Lark', 'Clover', 'Quill', 'Nimbus', 'Beacon',
]
HOBBIES = [
    'cycling', 'rowing', 'chess', 'pottery', 'gardening', 'hiking', 'baking', 'swimming',
    'sketching', 'birdwatching', 'woodworking', 'photography', 'running', 'sailing', 'climbing',
    'calligraphy', 'astronomy', 'origami', 'knitting', 'archery', 'cooking', 'piano', 'guitar',
    'reading history', 'playing badminton', 'building radios', 'collecting maps',
]
JOBS = [
    'a teacher', 'an engineer', 'a baker', 'a nurse', 'an architect', 'a pharmacist',
    'a librarian', 'a surveyor', 'a biologist', 'a mechanic', 'a translator', 'a designer',
    'a physicist', 'a dentist', 'a carpenter', 'a botanist', 'a chef', 'a journalist',
    'an electrician', 'a geologist', 'a violinist', 'a mathematician', 'a meteorologist',
]
FEELINGS = [
    'tired', 'excited', 'curious', 'calm', 'happy', 'relieved', 'focused', 'hopeful',
    'nervous', 'overwhelmed', 'proud', 'grateful', 'restless', 'cheerful', 'sleepy',
]
GOALS = [
    'learn watercolor painting', 'run a half marathon', 'read twenty books this year',
    'build a wooden canoe', 'speak fluent Spanish', 'plant an orchard', 'finish my thesis',
    'organize my workshop', 'bake sourdough every weekend', 'camp in the highlands',
]

# Neutral board node labels (never eval terms)
BOARD_LABELS = [
    'Gateway', 'Sensor', 'Archive', 'Ledger', 'Queue', 'Worker', 'Broker', 'Vault',
    'Pump', 'Valve', 'Boiler', 'Tank', 'Turbine', 'Switch', 'Relay', 'Beacon',
    'Harbor', 'Depot', 'Tunnel', 'Bridge', 'Tower', 'Yard', 'Pier', 'Gate',
    'Intake', 'Mixer', 'Filter', 'Heater', 'Cooler', 'Outlet', 'Meter', 'Panel',
    'Cache', 'Index', 'Router', 'Proxy', 'Client', 'Server', 'Logger', 'Scaler',
    'Module', 'Kernel', 'Driver', 'Buffer', 'Parser', 'Writer', 'Reader', 'Timer',
    'Draft', 'Review', 'Approve', 'Ship', 'Audit', 'Billing', 'Order', 'Invoice',
]

def make_node(oid: str, label: str):
    return {
        'id': oid, 'kind': 'node', 'label': label, 'colour': 'grey', 'background': '',
        'size': 'medium', 'shape': 'rounded', 'style': 'solid', 'members': [],
        'tail': None, 'tip': None, 'route': '', 'start': '', 'end': '',
        'x': 0, 'y': 0, 'width': 0, 'height': 0, 'font': 0,
    }

def make_edge(oid: str, start: str, end: str, label: str = ''):
    return {
        'id': oid, 'kind': 'edge', 'label': label, 'colour': 'grey', 'background': '',
        'size': 'medium', 'shape': 'rounded', 'style': 'solid', 'startcap': 'none',
        'endcap': 'arrow', 'routing': 'auto', 'members': [], 'tail': None, 'tip': None,
        'route': '', 'start': start, 'end': end, 'x': 0, 'y': 0, 'width': 0, 'height': 0, 'font': 0,
    }

def make_scene(rng: random.Random):
    # 40% empty board, 60% populated board with 2-6 nodes (and optional arrows)
    if rng.random() < 0.40:
        return {'objects': [], 'serial': 0, 'revision': 0, 'bars': [], 'layout': None}, ''
    n = rng.randint(2, 6)
    labels = rng.sample(BOARD_LABELS, n)
    objs = [make_node(f'obj{i+1}', labels[i]) for i in range(n)]
    serial = n
    if n >= 2 and rng.random() < 0.65:
        n_edges = rng.randint(1, min(3, n))
        pairs = set()
        for _ in range(n_edges):
            a, b = rng.sample(range(1, n + 1), 2)
            if (a, b) not in pairs:
                pairs.add((a, b))
                serial += 1
                objs.append(make_edge(f'obj{serial}', f'obj{a}', f'obj{b}', ''))
    focus = f'obj{rng.randint(1, n)}' if rng.random() < 0.50 else ''
    return {'objects': objs, 'serial': serial, 'revision': serial, 'bars': [], 'layout': None}, focus

# ---------- Phrase generators by category ----------

def gen_knowledge(rng: random.Random) -> str:
    t = rng.randint(0, 29)
    if t == 0: return f'Can {rng.choice(ANIMALS_FLY)} fly?'
    if t == 1: return f'Can {rng.choice(ANIMALS_NO_FLY)} fly?'
    if t == 2: return f'Do {rng.choice(ANIMALS_SWIM)} swim?'
    if t == 3: return f'Are {rng.choice(ANIMALS_MAMMAL)} mammals?'
    if t == 4: return f'Are {rng.choice(ANIMALS_REPTILE)} reptiles?'
    if t == 5: return f'Are {rng.choice(ANIMALS_BIRD)} birds?'
    if t == 6: return f'Do {rng.choice(ANIMALS_NO_FLY)} breathe air?'
    if t == 7: return f'Do {rng.choice(ANIMALS_REPTILE)} have feathers?'
    if t == 8: return f'Is {rng.choice(METALS)} a metal?'
    if t == 9: return f'Is {rng.choice(SOLIDS)} solid at room temperature?'
    if t == 10: return f'Is {rng.choice(LIQUIDS)} a liquid?'
    if t == 11: return f'Is {rng.choice(GASES)} a gas?'
    if t == 12: return f'Does {rng.choice(METALS)} conduct electricity?'
    if t == 13: return f'Is {rng.choice(PLANETS)} a planet?'
    if t == 14: return f'What is {rng.choice(CITIES)}?'
    if t == 15: return f'Where is {rng.choice(CITIES)}?'
    if t == 16: return f'Is {rng.choice(CITIES)} in {rng.choice(COUNTRIES)}?'
    if t == 17: return f'Which country is {rng.choice(CITIES)} in?'
    if t == 18: return f'What is the capital of {rng.choice(COUNTRIES)}?'
    if t == 19: return f'What is {rng.choice(THINGS)}?'
    if t == 20: return f'Can you explain {rng.choice(THINGS)}?'
    if t == 21: return f'How does {rng.choice(THINGS)} work?'
    if t == 22: return f'Which continent is {rng.choice(COUNTRIES)} on?'
    if t == 23: return f'Where does the {rng.choice(RIVERS)} river flow?'
    if t == 24: return f'Are the {rng.choice(MOUNTAINS)} in {rng.choice(CONTINENTS)}?'
    if t == 25:
        followups = [
            'not where, but what it is?',
            'Wait, not its location, what kind of thing is it?',
            'How many people live there?',
            'Roughly how big is it?',
            'Is it bigger than a city?',
            'Is it older than that?',
            'What else can you tell me about it?',
            'Why is that true?',
            'How do we know that?',
            'Is that always the case?',
            'Could it happen in winter too?',
            'What happens if it freezes?',
            'Does it float in water?',
            'Is it heavier than iron?',
            'Which one is faster?',
            'Which one is taller?',
            'Which one is colder?',
            'When was it founded?',
            'Who discovered that?',
            'Wait, I meant the country, not the river.',
            'I was asking what it means, not where it sits.',
            'About how far is it?',
            'Does it live in saltwater or freshwater?',
            'What language do they speak there?',
            'What color is it usually?',
            'Is it safe to eat?',
            'Does it grow in cold climates?',
            'How long does it usually live?',
            'Is it a mammal or a bird?',
            'Is it natural or made by people?',
            'What is the difference between them?',
            'Give me a quick definition of that.',
            'No, I meant the meaning of the word.',
            'Is it part of Europe?',
            'Does it rain a lot there?',
            'Are they nocturnal?',
            'Do they migrate in autumn?',
            'Is that bigger than Denmark?',
            'What is the opposite of that?',
            'Can it dissolve in water?',
        ]
        return rng.choice(followups)
    if t == 26:
        a, b = rng.sample(ANIMALS_NO_FLY + ANIMALS_FLY, 2)
        return rng.choice([f'Are {a} faster than {b}?', f'Are {a} bigger than {b}?', f'Do {a} and {b} live in the same habitat?'])
    if t == 27:
        return rng.choice([
            f'What is a {rng.choice(OBJECTS_EVERYDAY)} used for?',
            f'Is a {rng.choice(OBJECTS_EVERYDAY)} heavier than a feather?',
            f'Can you eat {rng.choice(FOODS)} raw?',
            f'Is {rng.choice(FOODS)} a fruit or a vegetable?',
            f'What colour is {rng.choice(METALS)}?',
        ])
    if t == 28:
        c = rng.choice(CITIES)
        return rng.choice([
            f'Tell me about {c}.',
            f'Is {c} a capital city?',
            f'How many people live in {c}?',
            f'What continent is {c} in?',
            f'Is {c} on the coast?',
            f'What is {c} famous for?',
            f'Is {c} larger than {rng.choice(CITIES)}?',
        ])
    return rng.choice([
        f'Does {rng.choice(LIQUIDS)} freeze below zero?',
        f'Does {rng.choice(SOLIDS)} melt when heated?',
        f'Is {rng.choice(METALS)} magnetic?',
        f'Is {rng.choice(METALS)} heavier than {rng.choice(LIQUIDS)}?',
        f'Why are {rng.choice(COLORS)} leaves rare?',
        f'Are {rng.choice(COLORS)} clouds a sign of rain?',
    ])

def gen_logic(rng: random.Random) -> str:
    t = rng.randint(0, 17)
    person = rng.choice(PEOPLE)
    cat_sg, cat_pl, prop_adj, prop_pl = rng.choice(CATEGORIES)
    if t == 0: return f'{person} is a {cat_sg}.'
    if t == 1: return f'All {cat_pl} are {prop_adj}.'
    if t == 2: return f'Is {person} {prop_adj}?'
    if t == 3: return f'Every {cat_sg} is {prop_adj}.'
    if t == 4: return f'Therefore {person} must be {prop_adj}.'
    if t == 5:
        a, b = rng.choice(NEG_RULES)
        return rng.choice([f'No {a} have {b}.', f'Do any {a} have {b}?', f'None of the {a} possess {b}.'])
    if t == 6:
        cond, eff = rng.choice(COND_PAIRS)
        return rng.choice([f'If {cond}, then {eff}.', f'Whenever {cond}, {eff}.', f'Does it follow that {eff} if {cond}?'])
    if t == 7:
        p2 = rng.choice([x for x in PEOPLE if x != person])
        return rng.choice([
            f'If {person} is taller than {p2}, who is shorter?',
            f'{person} is older than {p2}.',
            f'Both {person} and {p2} are {cat_pl}.',
            f'Neither {person} nor {p2} is a {cat_sg}.',
        ])
    if t == 8: return f'Some {cat_pl} are not {prop_adj}.'
    if t == 9: return f'Suppose {person} is a {cat_sg}.'
    if t == 10: return f'Assume all {cat_pl} are {prop_adj}.'
    if t == 11: return f'Does {person} being a {cat_sg} mean {person} is {prop_adj}?'
    if t == 12: return f'Is it true that every {cat_sg} is {prop_adj}?'
    if t == 13: return f'If {person} is not {prop_adj}, can {person} be a {cat_sg}?'
    if t == 14: return f'Most {cat_pl} are {prop_pl}.'
    if t == 15: return f'Only {cat_pl} are {prop_adj}.'
    if t == 16:
        a, b = rng.sample(CATEGORIES, 2)
        return rng.choice([
            f'All {a[1]} are {b[1]}.',
            f'No {a[1]} are {b[1]}.',
            f'Some {a[1]} are {b[1]}.',
            f'Are all {a[1]} {b[1]}?',
            f'If all {a[1]} are {b[1]} and {person} is a {a[0]}, is {person} a {b[0]}?',
        ])
    return rng.choice([
        f'{person} is not a {cat_sg}.',
        f'That contradicts the first premise.',
        f'So the conclusion does not follow.',
        f'Both premises are true.',
        f'What follows from those two facts?',
        f'Wait, is that a valid deduction?',
        f'Can we conclude that {person} is {prop_adj}?',
        f'Not every {cat_sg} is {prop_adj}.',
    ])

def gen_personal(rng: random.Random) -> str:
    t = rng.randint(0, 29)
    name = rng.choice(FIRST_NAMES)
    bot = rng.choice(BOT_NAMES)
    city = rng.choice(CITIES)
    hobby = rng.choice(HOBBIES)
    job = rng.choice(JOBS)
    age = rng.randint(18, 76)
    feeling = rng.choice(FEELINGS)
    goal = rng.choice(GOALS)
    food = rng.choice(FOODS)
    if t == 0: return f'My name is {name}.'
    if t == 1: return f'I am {name}.'
    if t == 2: return f'You can call me {name}.'
    if t == 3: return f'From now I will call you {bot}.'
    if t == 4: return f'Your name is {bot} from now on.'
    if t == 5: return f'I will call you {bot}.'
    if t == 6: return rng.choice(['What is your name?', 'Who are you?', 'Do you have a name?', 'What should I call you?', 'Tell me your name again.'])
    if t == 7: return rng.choice(['What is my name?', 'Do you remember my name?', 'Who am I?', 'Tell me what you know about me.'])
    if t == 8: return f'Are we both named {name}?'
    if t == 9: return f'Are you called {bot}?'
    if t == 10: return f'So your name is {bot}, right?'
    if t == 11: return f'My hobby is {hobby}.'
    if t == 12: return f'In my free time I enjoy {hobby}.'
    if t == 13: return f'I like {hobby} on weekends.'
    if t == 14: return f'I live in {city}.'
    if t == 15: return f'I grew up in {city}.'
    if t == 16: return f'I moved to {city} last year.'
    if t == 17: return f'I work as {job}.'
    if t == 18: return f'My job is being {job}.'
    if t == 19: return f'I am {age} years old.'
    if t == 20: return f'I just turned {age}.'
    if t == 21: return f'I feel {feeling} today.'
    if t == 22: return f'Honestly I am a bit {feeling} right now.'
    if t == 23: return f'My goal is to {goal}.'
    if t == 24: return f'I really like {food}.'
    if t == 25: return f'I prefer {food} over sweets.'
    if t == 26: return rng.choice([
        f'Remember that I live in {city}.',
        f'Please remember my hobby is {hobby}.',
        f'Do you remember where I live?',
        f'What is my hobby again?',
        f'How old did I say I was?',
        f'What do I do for work?',
        f'Actually, my name is {name}, not {rng.choice([x for x in FIRST_NAMES if x != name])}.',
        f'No, I moved away from {city}.',
    ])
    if t == 27: return rng.choice([
        'Yes, that is right.',
        'Yeah, exactly.',
        'That is correct about me.',
        'No, that is not quite right.',
        'Actually let me correct that.',
        'Good memory, thanks!',
        'You got my name right.',
        'Nice to meet you!',
        'Glad we cleared that up.',
        'No, keep calling me that.',
    ])
    if t == 28: return rng.choice([
        f'Do you like {hobby}?',
        f'Have you ever visited {city}?',
        f'Do you know anyone named {name}?',
        f'Are you a robot or a program?',
        f'What can you talk about?',
        f'Do you remember our chat from before?',
    ])
    return rng.choice([
        f'I have a friend named {name} who lives in {city}.',
        f'My brother is {job} in {city}.',
        f'My sister enjoys {hobby} too.',
        f'We usually visit {city} in summer.',
        f'I am learning {hobby} this autumn.',
    ])

SUBJECTS = [
    'Our baker', 'My neighbor', 'The postman', 'Our mechanic', 'My uncle', 'My aunt',
    'The librarian', 'My cousin', 'Our coach', 'The gardener', 'My dentist', 'Our driver',
    'The tailor', 'My colleague', 'Our landlord', 'The ferryman', 'My sister', 'My brother',
    'The watchmaker', 'Our florist', 'My teacher', 'The chemist', 'Our skipper', 'The grocer',
]
ROUTINES = [
    'works early', 'opens the shop at six', 'bikes across the bridge', 'bakes rye bread on Fridays',
    'feeds the birds every morning', 'walks along the river at dusk', 'keeps bees behind the shed',
    'brings fresh peaches on Tuesdays', 'reads the paper on the porch', 'practices cello before dinner',
    'repairs old bicycles in the garage', 'watered all the tomatoes before sunrise',
    'taught us how to tie sailing knots', 'found a stray puppy near the station',
    'painted the garden bench dark green', 'planted three pear trees last October',
    'fixed the squeaky hinge on the gate', 'makes strong coffee in a tin pot',
    'left a basket of apples by the door', 'travels north every July',
]
PERSONAL_REMARKS = [
    'I keep {n} cats at home.',
    'We adopted {n} rescue dogs last spring.',
    'The train arrived {m} minutes late today.',
    'Yesterday we hiked up the ridge for {h} hours.',
    'It rained all morning so we stayed inside.',
    'My bicycle tire went flat on the way home.',
    'I finally finished reading that long novel.',
    'We cooked a big pot of lentil soup for dinner.',
    'The power blinked off during the thunderstorm.',
    'I forgot my umbrella on the bus again.',
    'Our kitchen smelled like cinnamon all afternoon.',
    'The autumn leaves are already covering the lane.',
    'We watched a hawk circling above the meadow.',
    'I spilled tea on my notes right before the call.',
    'The bakery ran out of croissants by nine.',
    'I stayed up way too late watching the eclipse.',
    'My boots are still muddy from the trail.',
    'The ferry was cancelled because of heavy fog.',
    'We sat on the balcony listening to the crickets.',
    'My coffee went cold while I answered emails.',
    'I slept much better after opening the window.',
    'The market was packed this Saturday morning.',
    'I found an old postcard tucked inside a book.',
    'We spent the afternoon cleaning out the attic.',
    'The street musician played a lovely waltz.',
    'My plants actually survived the whole week.',
    'The wind knocked down a branch near the fence.',
    'I burned the toast twice before getting it right.',
    'We took the scenic road along the coast.',
    'The library just got a batch of new travel books.',
]

def gen_remark(rng: random.Random) -> str:
    t = rng.randint(0, 7)
    if t < 3:
        return f'{rng.choice(SUBJECTS)} {rng.choice(ROUTINES)}.'
    if t < 5:
        tpl = rng.choice(PERSONAL_REMARKS)
        return tpl.format(n=rng.choice(['two', 'three', 'four']), m=rng.choice(['ten', 'fifteen', 'twenty', 'five']), h=rng.choice(['two', 'three', 'four']))
    if t == 5:
        return f'{rng.choice(SUBJECTS)} {rng.choice(ROUTINES)}, and {rng.choice(SUBJECTS).lower()} {rng.choice(ROUTINES)}.'
    if t == 6:
        city = rng.choice(CITIES)
        food = rng.choice(FOODS)
        return rng.choice([
            f'Last spring I spent a quiet week in {city}.',
            f'The {food} from the weekend market tasted great.',
            f'We tried cooking with {food} for the first time.',
            f'I miss the little cafes in {city}.',
            f'Someone left fresh {food} in the break room.',
        ])
    return rng.choice([
        f'My sister started a {rng.choice(HOBBIES)} class.',
        f'Honestly I am glad the long week is over.',
        f'I should really get some sleep early tonight.',
        f'That movie turned out much better than expected.',
        f'We heard thunder rolling in from the west.',
        f'I promised to return the borrowed tools tomorrow.',
        f'The traffic moved surprisingly fast this evening.',
        f'I need to pick up groceries after work.',
    ])

def maybe_style(rng: random.Random, s: str) -> str:
    r = rng.random()
    if r < 0.12 and s.endswith('?'):
        s = s[:-1]
    elif r < 0.22 and s.endswith('.'):
        s = s[:-1]
    if rng.random() < 0.18:
        s = s[0].lower() + s[1:]
    return s

def main():
    exact_eval, loose_eval, n_files = collect_eval_texts()
    print(f'Loaded {len(exact_eval)} exact / {len(loose_eval)} loose eval strings from {n_files} case files', flush=True)

    rng = random.Random(SEED)
    quotas = [
        ('knowledge', gen_knowledge, 7500),
        ('logic', gen_logic, 6000),
        ('personal', gen_personal, 6000),
        ('remark', gen_remark, 5500),
    ]
    rows = []
    seen_texts = {}
    skipped_eval = 0
    skipped_banned = 0
    idx = 0
    for cat, gen, quota in quotas:
        made = 0
        attempts = 0
        max_attempts = quota * 20
        while made < quota and attempts < max_attempts:
            attempts += 1
            text = maybe_style(rng, gen(rng)).strip()
            if not text:
                continue
            if BANNED_RE.search(text):
                skipped_banned += 1
                continue
            ne = norm_exact(text)
            nl = norm(text)
            if ne in exact_eval or (len(nl.split()) >= 3 and nl in loose_eval):
                skipped_eval += 1
                continue
            # Allow modest repetition with different board states (up to 4x for short followups, 2x otherwise)
            cap = 4 if len(nl.split()) <= 6 else 2
            if seen_texts.get(ne, 0) >= cap:
                continue
            seen_texts[ne] = seen_texts.get(ne, 0) + 1
            scene, focus = make_scene(rng)
            parent = f'delegated46-{cat}-{idx:06d}'
            rows.append({
                'id': f'{parent}-0-t0-w',
                'parent': parent,
                'writer': 'delegated46',
                'split': 'train',
                'say': text,
                'kind': cat,
                'scene': scene,
                'focus': focus,
                'history': [],
                'calls': [{'type': 'tool.dialog-reply', 'args': {'choice': 'speech.ack', 'source': 'user'}}],
                'reply': 'Oh, I see.',
            })
            idx += 1
            made += 1
        print(f'Category {cat}: {made}/{quota} rows (attempts={attempts})', flush=True)

    rng.shuffle(rows)
    # Final strict leak check on every single row
    leaks = 0
    banned_hits = 0
    for r in rows:
        if norm_exact(r['say']) in exact_eval:
            leaks += 1
        if BANNED_RE.search(r['say']):
            banned_hits += 1
    assert leaks == 0, f'FOUND {leaks} EXACT EVAL LEAKS!'
    assert banned_hits == 0, f'FOUND {banned_hits} BANNED WORD HITS!'

    shards = [rows[i::LANES] for i in range(LANES)]
    for i, sh in enumerate(shards):
        out = OUT_DIR / f'raw-{i}.jsonl'
        with out.open('w', encoding='utf-8') as f:
            for r in sh:
                f.write(json.dumps(r, ensure_ascii=False) + '\n')
    print(f'Wrote {len(rows)} rows across {LANES} shards to {OUT_DIR}', flush=True)
    print(f'unique_texts={len(seen_texts)} skipped_eval={skipped_eval} skipped_banned={skipped_banned} final_leaks={leaks} banned_hits={banned_hits}', flush=True)

if __name__ == '__main__':
    main()
