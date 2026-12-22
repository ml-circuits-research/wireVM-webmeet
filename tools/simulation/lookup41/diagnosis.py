"""Read frozen public fixtures and compressed prediction logs only. No model or executor."""
import argparse
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path

OUT = Path(__file__).resolve().parents[3] / 'tests/lineage/simulation/lookup41'
FROZEN = dict(cases='97e437be93602c2ca12989399b0665bf3b354c3b5e515161fccd81c4784071ce',
              transfer='e4f28023454bf5f6435527a10807325562549fa71e97ec7e54d66d4026b5c170')
MODES = ['toolVSS','wireVSS']
FIND = 'tool.draw-find'
OP = {'colour':'tool.draw-set', 'arrow':'tool.draw-arrow', 'inspect':'tool.draw-inspect',
      'remark':'tool.dialog-reply'}


def literal(text):
    # Encode only supplied fixture literals using the archive's wire handle
    # convention. No content or syntax from the visitor request is parsed.
    return 'literal.' + ''.join(chr(b) if b < 128 and chr(b).isalnum() else '_%02x' % b
                                for b in text.encode())


def display(value):
    if not value or not value.startswith('literal.'):
        return None
    raw, *parts = value[len('literal.'):].split('_')
    buf = bytearray(raw.encode())
    for item in parts:
        buf.append(int(item[:2], 16))
        buf.extend(item[2:].encode())
    text = buf.decode()
    assert literal(text) == value
    return text


def ref(i):
    return 'obj' + str(i + 1)


def required(goal):
    action = goal['action']
    args = {
        'colour':dict(target=ref(goal['target']), property='p.colour', value=literal(goal.get('value',''))),
        'arrow':{'from':ref(goal['target']), 'to':ref(goal.get('to',0))},
        'inspect':dict(target=ref(goal['target'])),
        'remark':dict(choice='speech.ack',source='user')
    }
    return {'type':OP[action], 'args':args[action]}


def transfer(row, own):
    goals, calls, flags = row['goals'], own['calls'], own['flags']
    labels = [o['label'] for o in row['objects']]
    assert len(set(labels)) == len(labels)
    assert len(goals) == len(own['steps']) == flags['goals']
    # Recheck the archived individual effects without changing the official
    # combined state check, which includes layout, revisions and extra nodes.
    after = own['after']['objects']
    observed = []
    for goal in goals:
        node = ref(goal['target'])
        if goal['action'] == 'arrow':
            observed.append(any(o['start'] == node and o['end'] == ref(goal['to']) for o in after))
        elif goal['action'] == 'colour':
            observed.append(any(o['id'] == node and o['colour'] == goal['value'] for o in after))
        elif goal['action'] == 'inspect':
            observed.append(any(t['type'] == OP['inspect'] and t['args']['target'] == node for t in calls))
        else:
            assert goal['action'] == 'remark'
            observed.append(len(calls)==1 and calls[0]['type']==OP['remark'] and
                            calls[0]['args']['choice']=='speech.ack')
    assert own['steps'] == observed
    expected = [required(g) for g in goals]
    actions = [c for c in calls if c['type'] != FIND]
    target = goals[0]['target']
    name = labels[target]
    first = goals[0]['action']
    query = calls[0]['args']['query'] if calls and calls[0]['type'] == FIND else None
    text = display(query)
    handoff = query == literal(name)
    # Literal containing extra words is tracked separately. Exact handles
    # are the primary measure and never give partial labels full credit.
    contains = bool(text and (' '+name+' ') in (' '+text+' '))
    expected_queries = []
    program = []
    for g, action in zip(goals, expected, strict=True):
        if g['action'] != 'remark':
            for index in [g['target']] + ([g['to']] if g['action'] == 'arrow' else []):
                pointer = literal(labels[index])
                expected_queries.append(pointer)
                program.append(dict(type=FIND,args=dict(query=pointer)))
        program.append(action)
    actual_queries = [c['args']['query'] for c in calls if c['type'] == FIND]
    expected_ops = [t['type'] for t in expected]
    actual_ops = [t['type'] for t in actions]
    first_op = bool(actions and actions[0]['type'] == expected_ops[0])
    first_type = first_op and (first != 'colour' or actions[0]['args'].get('property') == 'p.colour')
    slot = 'from' if first == 'arrow' else 'target'
    right_node = first_type and actions[0]['args'].get(slot) == ref(target)
    right_args = bool(actions and actions[0] == expected[0])
    committed = not own.get('error') and not own.get('pending')
    first_effect = committed and own['steps'][0]
    direction = first == 'arrow'
    leading = []
    for c in calls:
        if c['type'] != FIND:
            break
        leading.append(c['args']['query'])
    endpoints = direction and leading[:2] == [literal(name),literal(labels[goals[0]['to']])]
    correct_ops = expected_ops == actual_ops
    correct_types = correct_ops and all(
        g['action'] != 'colour' or c['args'].get('property') == 'p.colour'
        for g,c in zip(goals,actions))
    exact = actions == expected
    assert flags['succeeded'] == (sum(own['steps']) if committed else 0)
    assert not flags['pass'] or committed and all(own['steps'])
    # Full credit is always the archived pass flag. Distinguish individual
    # requested effects from a correct final board with no collateral change.
    f = dict(passBoard=flags['pass'], committed=committed, changed=flags['changed'],
             error=bool(own.get('error')), pending=bool(own.get('pending')),
             correctCount=len(actions) == len(expected), orderedOps=correct_ops,
             interleavedTypes=[c['type'] for c in calls] == [p['type'] for p in program],
             exactInterleaved=calls==program,
             orderedTypes=correct_types, orderedArgs=exact, firstOp=first_op,
             firstType=first_type, firstArgs=right_args, firstEffect=first_effect,
             allEffects=committed and all(own['steps']), successes=flags['succeeded'],
             goals=len(goals), actualActions=len(actions))
    if first != 'remark':
        # The lookup observation itself was not retained for transfer.
        # The handle and subsequent action arguments are both in the trace.
        f.update(firstLookup=query is not None, fullHint=handoff, containsLabel=contains,
                 everyLabel=actual_queries==expected_queries,
                 exactLabelsAndPass=actual_queries==expected_queries and flags['pass'],
                 committedNodeAfterFull=handoff and right_node and committed,
                 writeEffectAfterFull=handoff and right_args and first_effect and first != 'inspect',
                 firstNode=right_node, finalAfterFull=handoff and flags['pass'],
                 typeAfterFull=handoff and first_type, nodeAfterFull=handoff and right_node,
                 argsAfterFull=handoff and right_args, effectAfterFull=handoff and right_args and first_effect,
                 firstDestination=direction and query == literal(labels[goals[0]['to']]),
                 bothEnds=endpoints, edgeAfterBoth=endpoints and right_args,
                 sameEndsAfterBoth=endpoints and first_type and actions[0]['args']['from'] == actions[0]['args']['to'],
                 committedEdgeAfterBoth=endpoints and right_args and first_effect)
    return dict(first=first, label=name, query=text, firstAction=actions[0] if actions else None,
                queries=actual_queries, requiredQueries=expected_queries,
                expected=expected, chosen=actions, goalCount=len(goals), effects=own['steps'],
                retrieval=None, flags=f)


def cases(row, own):
    calls, flags = own['calls'], own['flags']
    actual = own['actual']
    objects = [ref(i) for i in row['matches']]
    found = row['status'] == 'found'
    last = calls[-1] if calls else None
    if last and found:
        action = last['type'] == OP['colour'] and last['args'].get('property') == 'p.colour'
        target = action and last['args'].get('target') == objects[0]
        args = target and last['args'].get('value') == literal(row['paint'])
    else:
        action = bool(last and last['type'] == 'tool.draw-ask')
        target = action and bool(own.get('pending')) and sorted(own['pending'][2]) == sorted(objects)
        args = target
    lookup = bool(calls and calls[0]['type'] == FIND)
    assert flags['firstLookup'] == lookup
    query = own.get('query')
    if query is not None:
        assert calls[0]['args']['query'] == literal(query)
    if flags['pass'] and found:
        assert any(o['id'] == objects[0] and o['colour'] == row['paint'] for o in own['after']['objects'])
    if flags['pass'] and not found:
        assert sorted(own['pending'][2]) == sorted(objects)
    retrieved = bool(lookup and actual and actual['status'] == row['status'] and
                     sorted(actual['objects']) == sorted(objects) and
                     all(any(k in x.split(' ') for x in actual['basis']) for k in row['basis']))
    assert retrieved == flags['exactLookup']
    full = flags['fullHint']
    assert not full or lookup and flags['available']
    f = dict(available=flags['available'], firstLookup=lookup, fullHint=full,
             isolated=flags['isolated'], retrieval=retrieved, retrievalAfterFull=full and retrieved,
             lastType=action, lastTarget=target, lastArgs=args, passBoard=flags['pass'],
             typeAfterRetrieval=retrieved and action, argsAfterRetrieval=retrieved and args,
             finalAfterFull=full and flags['pass'], finalAfterRetrieval=retrieved and flags['pass'],
             complete=full and retrieved and args and flags['pass'])
    return dict(status=row['status'], expected=objects, label=row['description'], query=query,
                retrieval=actual, finalAction=last, flags=f)


def summarize(rows):
    totals = Counter()
    groups = defaultdict(Counter)
    parents = defaultdict(list)
    for r in rows:
        keys = ['category/' + r['category']]
        if 'variant' in r:
            parents[r['parent']].append(r)
            n = str(r['goalCount'])
            variant = r['variant']
            keys.extend(['goals/'+n, 'variant/'+variant, 'goals/'+n+'/'+variant, 'first/'+r['first'],
                         'first/'+r['first']+'/'+variant])
            if r['first'] != 'remark':
                keys.extend(['targeted', 'targeted/'+variant, 'targeted/category/'+r['category']])
                if r['first'] != 'inspect':
                    keys.extend(['edits','edits/'+variant])
            if n != '1':
                keys.extend(['compound','compound/'+variant])
        else:
            keys.append('status/'+r['status'])
        totals.update(r['flags'])
        for key in keys:
            groups[key].update({'n':1,**r['flags']})
    parent_counts = defaultdict(Counter)
    for members in parents.values():
        assert sorted(m['variant'] for m in members) == ['original','permuted','swapped']
        n = str(members[0]['goalCount'])
        keys = ['all','goals/'+n]
        if members[0]['first'] != 'remark':
            keys.append('targeted')
        flags = ['passBoard','correctCount','orderedOps','orderedTypes','orderedArgs']
        if members[0]['first'] != 'remark':
            flags.extend(['fullHint','nodeAfterFull','argsAfterFull','effectAfterFull','everyLabel'])
        for key in keys:
            parent_counts[key].update({'n':1,**{k:all(x['flags'][k] for x in members) for k in flags}})
    return dict(overall={'n':len(rows),**totals},groups=groups,allThree=parent_counts)


def analyze(stage, mode):
    key = mode+'-'+stage
    details, reports = [], {}
    for suite in FROZEN:
        name = key+'-'+suite
        meta = json.loads((OUT/(name+'.json')).read_bytes())
        assert (meta['mode'],meta['stage'],meta['suite']) == (mode,stage,suite)
        raw = gzip.decompress((OUT/(name+'.jsonl.gz')).read_bytes())
        assert sha256(raw).hexdigest() == meta['raw']
        fixture = (OUT/(suite+'.jsonl')).read_bytes()
        assert sha256(fixture).hexdigest() == FROZEN[suite] == meta['fixtures']
        cases_in = list(map(json.loads, fixture.splitlines()))
        logs = list(map(json.loads, raw.splitlines()))
        assert len(cases_in) == len(logs) == (56 if suite == 'cases' else 144)
        assert reports.setdefault('weights',meta['weights']) == meta['weights']
        reports[suite] = dict(raw=meta['raw'],script=meta['script'],reader=meta['readerHash'],books=meta['books'])
        for book in meta['books']:
            pack = []
            for row, item in zip(cases_in,logs,strict=True):
                assert row['id'] == item['id'] and row['category'] == item['category']
                d = dict(run=key, suite=suite, vocabulary=book, id=item['id'], category=row['category'])
                if suite == 'transfer':
                    d.update(variant=row['variant'],parent=row['parent'])
                own = item[book]
                d.update((cases if suite == 'cases' else transfer)(row,own))
                d.update(error=own.get('error'),pending=own.get('pending'))
                pack.append(d)
            details.extend(pack)
            stats = summarize(pack)
            assert stats['overall']['passBoard'] == meta['totals'][book]['pass']
            if suite == 'transfer':
                assert stats['allThree']['all']['passBoard'] == meta['totals']['parents']['all']
                assert stats['overall']['successes'] == meta['totals'][book]['succeeded']
            reports[suite][book] = stats
    return reports, details


def table(page, heading, rows):
    page.extend(['| '+' | '.join(heading)+' |', '|---|'+'---:|'*(len(heading)-1)])
    for row in rows:
        assert len(row) == len(heading)
        page.append('| '+' | '.join(map(str,row))+' |')
    page.append('')


def ratio(s,k,d):
    return f"{s[k]}/{s[d]}" if s[d] else 'n/a'


def examples(page, records):
    fixtures = {r['id']:r for r in map(json.loads,(OUT/'transfer.jsonl').read_bytes().splitlines())}
    subset = [x for x in records if x['suite']=='transfer' and x['variant']=='original' and
              x['first']!='remark' and not x['flags']['passBoard']]
    focus = [x for x in subset if x['run'].endswith('-lookup')] or subset
    checks = [
        ('Incomplete name', lambda x: ' ' in x['label'] and x['query'] in x['label'].split()),
        ('Right first name, wrong action', lambda x: x['flags']['fullHint'] and not x['flags']['firstType']),
        ('Both endpoint labels supplied, wrong arrow', lambda x: x['flags']['bothEnds'] and
              x['flags']['firstType'] and not x['flags']['firstArgs']),
        ('Right first edit, transaction failed', lambda x: x['flags'].get('argsAfterFull') and x['error'])
    ]
    page.extend(['## Examples from the archived calls','',
                 'First original row matching each failure for each new model in archive order. '
                 'These examples illustrate different failure points. They are visible development material.',''])
    for mode, title, match in [(m,t,f) for m in MODES for t,f in checks]:
        row = next((r for r in focus if r['run'].startswith(mode+'-') and match(r)),None)
        if row is None:
            continue
        item = fixtures[row['id']]
        names = {ref(i):o['label'] for i,o in enumerate(item['objects'])}
        calls = []
        for c in row['chosen']:
            args = [names.get(v,display(v) or v) for v in c['args'].values()]
            calls.append(c['type']+'('+', '.join(args)+')')
        queries = ' → '.join(display(q) or q for q in row['queries']) or 'none'
        page.extend([f"**{title}** · {row['run']} · {row['id']}",'',
                     '> '+item['text'],'',
                     f"Lookup arguments in order were `{queries}`. Other calls were `{' → '.join(calls) or 'none'}`." +
                     (f" The executor reported “{row['error'].rstrip('.')}”." if row['error'] else ''),''])


def report(prefix, runs, records):
    alternate = ('See the [names and lookup comparison](diagnosis.md) for the two earlier fits.'
                 if prefix.endswith('-authored') else
                 'See the [authored fit](diagnosis-authored.md) for the independent recount on that candidate.')
    page = ['# R44.1 · Drawing decisions on the public development panels','',
            'Each row below comes from an existing saved run. Counts retain all failed requests. '
            'The archived pass flag remains the only end-to-end result. '
            'Intermediate counts are diagnostics. No policy or executor was rerun. '+alternate,'',
            '## Description handoff on 56 boards','',
            'Each run uses the [same requests](cases.md) with the base vocabulary and the optional extension. '
            '“Whole” is the archived fullHint flag. It requires every annotated evidence term in the first '
            'lookup argument. “Available” counts requests with that evidence in one offered value. '
            '“Retrieval” checks the recorded status, candidate IDs and required match basis. '
            'The last action must be a colour change or a clarification, according to the annotated status. '
            '“Chain” requires whole evidence, exact retrieval, the right final arguments or pending alternatives '
            'and a pass. A board may pass without that complete chain.','']
    matrix = []
    for name,d in runs.items():
        for book in ('base','extended'):
            s = d['cases'][book]['overall']
            matrix.append([name+' · '+book,s['firstLookup'],ratio(s,'fullHint','available'),s['retrieval'],
                           s['retrievalAfterFull'],s['lastType'],s['argsAfterRetrieval'],s['complete'],s['passBoard']])
    table(page,['Run','Find first','Whole / available','Retrieval','Whole and retrieval','Right final kind',
                'Right final args after retrieval','Chain','Pass'],matrix)
    page.extend(['There are 38 requested edits and 18 required clarifications. '
                 'The following counts separate those outcomes with the extension installed.',''])
    matrix = []
    for name,d in runs.items():
        for status in ('found','ambiguous','missing'):
            s = d['cases']['extended']['groups']['status/'+status]
            matrix.append([name+' · '+status,s['n'],s['available'],s['fullHint'],s['retrieval'],
                           s['argsAfterRetrieval'],s['complete'],s['passBoard']])
    table(page,['Run','Rows','Available','Whole','Retrieval','Right args after retrieval','Chain','Pass'],matrix)

    page.extend(['## Label handoff on 48 requests with three variants each','',
                 'The [transfer panel](transfer.md) has 108 requests with edits, 18 inspection questions and '
                 '18 remarks. The first two groups require a target. A remark has no required lookup. '
                 '“Whole” requires the first call to be draw-find with the exact typed literal for the first '
                 'intended node label. An arrow starts with its source. The raw report also counts any '
                 'first query that contains the complete label with extra words. These logs omit the lookup '
                 'observations and candidate lists. Actual retrieval and value availability are unknown here.','',
                 'After a whole first label, “Kind” checks the first non-find call and the colour property '
                 'where applicable. “Node” also checks its target or arrow source. “Committed node” '
                 'counts that subset without errors or a pending request, regardless of the value or '
                 'destination. “Args” checks the first action and includes the '
                 'destination or value. “Effect” adds a committed first goal from the board or inspection '
                 'trace with no error or pending clarification. “Pass” applies to the full request over all rows.',''])
    matrix = []
    for name,d in runs.items():
        for key in ('targeted','edits','first/colour','first/arrow','first/inspect'):
            s=d['transfer']['base']['groups'][key]
            matrix.append([name+' · '+key.split('/')[-1],s['n'],s['firstLookup'],s['fullHint'],s['typeAfterFull'],
                           s['nodeAfterFull'],s['committedNodeAfterFull'],s['argsAfterFull'],s['effectAfterFull'],
                           s['finalAfterFull'],s['passBoard']])
    table(page,['First goal','Rows','Find first','Whole','Kind','Node','Committed node','Args','Effect',
                'Whole and pass','Pass'],matrix)
    matrix = []
    for name,d in runs.items():
        s = d['transfer']['base']['groups']['first/arrow']
        matrix.append([name,s['n'],s['fullHint'],s['bothEnds'],s['sameEndsAfterBoth'],s['edgeAfterBoth'],s['committedEdgeAfterBoth']])
    table(page,['Arrow first','Rows','Source first','Both labels first','Same endpoint twice after both','Right endpoints after both',
                'Committed arrow after both'],matrix)

    page.extend(['### Initial label by category','',
                 'Each label category has 21 targeted rows from seven roots. Cells give the exact '
                 'first label count followed by all final passes, including those with other plans.',''])
    categories = ['exact','two-word','shared-stem','code','invented','near-spelling']
    matrix = []
    for name,d in runs.items():
        s = d['transfer']['base']['groups']
        cells = [s['targeted/category/'+k] for k in categories]
        assert all(c['n']==21 for c in cells)
        matrix.append([name]+[f"{c['fullHint']} · {c['passBoard']}" for c in cells])
    table(page,['Run',*categories],matrix)
    page.extend(['## Two and three requested actions','',
                 'Each comparison drops only draw-find. An unexpected clarification, acknowledgement or '
                 'other operation remains in the sequence. “Count” requires the same number of remaining '
                 'calls as goals. “Operations” requires the same ordered tool names. “Types” also checks '
                 'the property of every colour edit. “Args” checks every typed argument. '
                 '“Every label” separately requires the complete sequence of lookup arguments in goal '
                 'order, including each arrow destination. “Goals” counts individual archived successes. '
                 'A rejected transaction receives no partial credit.',''])
    matrix = []
    for name,d in runs.items():
        for n in (2,3):
            s=d['transfer']['base']['groups']['goals/'+str(n)]
            matrix.append([name+' · '+str(n),s['n'],s['correctCount'],s['orderedOps'],s['orderedTypes'],
                           s['orderedArgs'],s['everyLabel'],ratio(s,'successes','goals'),s['passBoard']])
    table(page,['Run · goals','Rows','Count','Operations','Types','Args','Every label','Goals','Pass'],matrix)
    page.extend(['### Variants and consistency','',
                 'Each variant repeats the same 48 roots. Swapped changes names while permuted changes '
                 'storage order. “All three” counts only roots meeting the named condition on every variant. '
                 'Each variant has 42 requests that need a target and 24 requests with multiple edits.',''])
    matrix = []
    for name,d in runs.items():
        t = d['transfer']['base']
        for variant in ('original','swapped','permuted','all three'):
            if variant == 'all three':
                x = t['allThree']
                a,b,c = x['targeted'],x['goals/2'],x['goals/3']
            else:
                x=t['groups']
                a,b,c = x['targeted/'+variant],x['goals/2/'+variant],x['goals/3/'+variant]
            matrix.append([name+' · '+variant,a['fullHint'],a['nodeAfterFull'],a['passBoard'],
                           b['correctCount'],b['orderedTypes'],b['passBoard'],
                           c['correctCount'],c['orderedTypes'],c['passBoard']])
    table(page,['Run','Whole /42','Node after whole','Targeted pass /42',
                'Count /14','Types /14','Two pass /14','Count /10','Types /10','Three pass /10'],matrix)

    page.extend(['## Where requests are lost',''])
    for name,d in runs.items():
        if name.endswith('-names'):
            continue
        c = d['cases']['extended']['groups']
        t = d['transfer']['base']['groups']
        e,a,m = t['edits'],t['first/arrow'],t['compound']
        corrected = c['status/ambiguous']['passBoard'] + c['status/missing']['passBoard']
        page.extend([f"**{name}** · With the vocabulary extension, {c['status/found']['passBoard']} of 38 "
                     f"edits and {corrected} of 18 clarifications succeeded. Among the 108 named edits, "
                     f"{e['n']-e['fullHint']} missed the exact first label. Of the {e['fullHint']} with "
                     f"a correct first label, {e['fullHint']-e['typeAfterFull']} omitted or chose the wrong "
                     f"first action and {e['typeAfterFull']-e['argsAfterFull']} used incorrect arguments. "
                     f"Another {e['argsAfterFull']-e['effectAfterFull']} did not commit the correct first effect. "
                     f"{m['orderedTypes']} of {m['n']} multi-action requests produced the expected "
                     f"ordered action kinds, even before checking targets and values. "
                     f"Among {a['bothEnds']} requests that opened with both intended arrow labels, "
                     f"{a['sameEndsAfterBoth']} used the same node twice in the first arrow call.",''])
    page.extend(['## What could inflate the apparent gain','',
                 'A correct clarification raises the 56-board total without adding a successful edit. '
                 'An exact first arrow source can coexist with a wrong destination. '
                 'The transfer rows repeat 48 underlying requests. Changes in storage order or names '
                 'can expose fragile choices, but these repetitions are dependent observations. '
                 'The archived first query proves which argument was passed. Correct selection of that '
                 'argument alone does not establish how the model used the lookup result.',''])
    examples(page,records)
    page.extend(['## Reproduction','',
                 'Run `python3 -B tools/simulation/lookup41/diagnosis.py'+
                 (' --authored' if prefix.endswith('-authored') else '')+'` from wireVM-webmeet. '
                 'The [aggregate report]('+prefix+'.json) includes source hashes, category breakdowns and per-variant '
                 'counts. The [per-request diagnostics]('+prefix+'.jsonl.gz) join each fixture ID with its '
                 'typed actions. Actual calls, boards and decisions remain in the source archives.',''])
    for name in runs:
        page.append(f"- {name} · [cases]({name}-cases.jsonl.gz) · [transfer]({name}-transfer.jsonl.gz)")
    return '\n'.join(page)+'\n'


def save(name,data):
    path = OUT/name
    if path.exists():
        assert path.read_bytes()==data, path
    else:
        with path.open('xb') as f:
            f.write(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--authored',action='store_true',help='Write an independent supplement for the authored fit.')
    options = parser.parse_args()
    prefix = 'diagnosis-authored' if options.authored else 'diagnosis'
    reports, records = {}, []
    for stage in (['authored'] if options.authored else ['names','lookup']):
        for mode in MODES:
            r,entries = analyze(stage,mode)
            reports[mode+'-'+stage] = r
            records.extend(entries)
    data = dict(fixtures=FROZEN,runs=reports)
    page = report(prefix,reports,records)
    save(prefix+'.json', (json.dumps(data,indent=2)+'\n').encode())
    raw = ''.join(json.dumps(r,separators=(',',':'))+'\n' for r in records).encode()
    save(prefix+'.jsonl.gz',gzip.compress(raw,mtime=0))
    save(prefix+'.md',page.encode())
    print(page)


if __name__ == '__main__':
    main()
