"""The verbs that people use and the training data lacks: what the next round of data is asked for.

usage: lacking-words.py SHOWN.json CALLS [WORDS]     SHOWN is the list of words of the last fit (shown-words.mjs)

A word that the policy has met in too few requests has no meaning it could learn: it is shown as one code for an unknown
word. Of 1,918 written messages that no fit was trained on, v35 (first pass, 26 December) did 83 of 100 exactly
where every word was known and 71 of 100 where a verb was not. So the list of words is also a measure of the data. This
program reads the verbs of the messages of webmeet-dataset/syntax/train, which have a reading, and keeps those that are
not on the list. A verb must stand in both parts, the drawing and diagram messages and the general ones, so a slip
of the keys is no verb. The forms of one verb are counted together.

It writes kinds-verbs.json of the batch for voices.py: CALLS kinds of WORDS verbs each, the most said first. How far down the
list a round goes is what the calls can hold, not a count chosen by hand. No evaluation text is read."""
import csv, glob, json, re, sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

root = Path(__file__).resolve().parents[4]
source = root/'webmeet-dataset/syntax/train'
batch = root/'sop-llm-dataset/datasets/common/simulation/batches/starts162'
csv.field_size_limit(10**8)

def said(path):
    count = Counter()
    for row in csv.DictReader(open(path, newline='')):
        for verb in set(re.findall(r'verb="([^"]+)"', row.get('sop') or '')):
            count.update(re.findall(r'[a-z]{3,}(?:-[a-z]+)*', verb.lower()))
    return count

def base(word, among):
    # The form most often said: "aligned" and "aligning" go with "align", "leaving" with "leave".
    forms = {word: among.get(word, 0)}
    for end, put in (('ies', 'y'), ('ied', 'y'), ('ing', ''), ('ing', 'e'), ('ed', ''), ('ed', 'e'), ('es', ''), ('s', '')):
        if word.endswith(end) and len(word)-len(end) > 1:
            stem = word[:-len(end)]+put
            for form in (stem, stem[:-1] if len(stem) > 3 and stem[-1:] == stem[-2:-1] else stem):
                if form in among: forms[form] = among[form]
    return max(forms, key=forms.get)

if __name__ == '__main__':
    known = set(json.loads(Path(sys.argv[1]).read_text())['words']); calls, size = int(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 10
    parts = {'drawing': [f for d in ('drawing', 'diagram') for f in glob.glob(str(source/d/'**/*.csv'), recursive=True)],
             'general': glob.glob(str(source/'general/**/*.csv'), recursive=True)}
    counts = {}
    with Pool(8) as pool:
        for name, files in parts.items(): counts[name] = sum(pool.imap_unordered(said, files, chunksize=20), Counter())
    every = counts['drawing']+counts['general']
    total = {name: Counter() for name in parts}
    for name, count in counts.items():
        for word, n in count.items(): total[name][base(word, every)] += n
        lost = sum(n for w, n in count.items() if w not in known)
        print(f'{name}: {len(parts[name])} files, {sum(count.values())} verbs said, {100*lost/sum(count.values()):.1f}% unknown to the policy')
    lack = [w for w in total['drawing'] if w in total['general'] and w not in known and base(w, dict.fromkeys(known, 10**9)) not in known]
    # A verb of the drawing messages weighs as much as one of the general ones: each part is a share of its own.
    share = {w: sum(total[p][w]/sum(total[p].values()) for p in parts) for w in lack}
    order = sorted(share, key=share.get, reverse=True)[:calls*size]
    print(len(lack), 'verbs lacking;', len(order), 'asked for:', ', '.join(order[:60]))
    kinds = {}
    for i in range(calls):
        words = order[i::calls]
        kinds[f'verbs{i+1:02}'] = [1, 'This file holds requests and remarks with verbs that the other files do not have: '+', '.join(words)+
            '. Every one of them is the main verb of at least six messages, in any of its forms, each time in another kind of sentence. '
            'Use it for what a person at this drawing would mean by it. Where it asks for something the assistant can do, declare that operation. '
            'Where it says that one named thing does something to another, and the person is drawing how things work, it is an arrow from the one to the other. '
            'Where it asks for something no operation serves, declare that it cannot be done. Where it only tells something about the day, nothing is done. '
            'Never use one of these verbs for a deletion.']
    (batch/'kinds-verbs.json').write_text(json.dumps(kinds, indent=1, ensure_ascii=False)+'\n')
