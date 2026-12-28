"""Enumerate literal collections in active providers and editor preparation code.

The review ledger records occurrences. A separate closed provider vocabulary
controls admissibility even if an occurrence is added to that ledger. Computed
strings and semantic intent still require code review.
"""
import ast
from collections import Counter
import csv
csv.field_size_limit(10*1024*1024)
from pathlib import Path
import json
import re
import subprocess
import sys
import os

ROOT=Path(__file__).resolve().parents[1]
DATA=Path(os.environ.get('SOP_LLM_DATASET',ROOT.parent/'sop-llm-dataset')).resolve()
INVENTORY=ROOT/'tests/audit/tool-collections.csv'


def python_literals(text):
    for node in ast.walk(ast.parse(text)):
        def string(x):
            return isinstance(x,ast.Constant) and isinstance(x.value,str)
        if isinstance(node,(ast.List,ast.Tuple,ast.Set,ast.Dict)):
            values=node.keys if isinstance(node,ast.Dict) else node.elts
            terms=[v.value for v in values if string(v)]
            if len(terms)>1:yield node.lineno,terms
            if isinstance(node,ast.Dict):
                bindings=[v.value for v in node.values if string(v)]
                if len(bindings)>1:yield node.lineno,bindings
        elif isinstance(node,ast.Call) and isinstance(node.func,ast.Attribute):
            v=node.func.value
            if node.func.attr=='split' and string(v) and v.value.strip():
                yield node.lineno,[v.value,'split']
        elif string(node):
            if re.search(r'[a-zA-Z]{2,}\|[a-zA-Z]{2,}',node.value):
                yield node.lineno,[node.value,'pattern']
            elif node.value.endswith(('.csv','.txt','.tsv')):
                yield node.lineno,[node.value,'file']


def collect():
    js=[]
    for folder in ('wireVMTools','models'):
        for f in sorted((ROOT/folder).rglob('*')):
            name=f.relative_to(ROOT).as_posix()
            if 'assets' in f.parts or 'archive' in f.parts:continue
            # The word library of soplang-nlu, copied by tools/words.mjs and checked against its source by the audit:
            # words of English grammar by class, number words, irregular forms. Its home and its rule, only words
            # of grammar, are in soplang-nlu/lib/words; it is not tool code and is not listed word by word here.
            if name.startswith('wireVMTools/common/words/'):continue
            if f.suffix=='.py':
                for line,terms in python_literals(f.read_text()):
                    yield name,line,terms
            elif f.suffix=='.mjs' and f.name not in ('effect-profile.mjs','state-profile.mjs','gesture-profile.mjs','drawing-hashes.mjs'):
                js.append(name)
    scan=subprocess.check_output(['node','--expose-internals','tools/literal-inventory.mjs',*js],cwd=ROOT)
    for name,entries in json.loads(scan).items():
        for line,terms in entries:yield name,line,terms


def category(name):
    if name=='models/profiling/interview.mjs':return 'protocol'
    if name.startswith('models/profiling/interview/'):return 'training'
    if name.startswith('wireVMTools/profiling/discovery/') or name.startswith('models/profiling/'):
        return 'separate-profile'
    if name.startswith(('models/apiLLM/','models/toolLLM/')):return 'external-policy'
    if name.endswith('.py') or '/training/' in name:return 'training'
    return 'protocol'


def symbols():
    result={}
    with (ROOT/'tests/audit/provider-identifiers.csv').open() as source:
        for item in csv.DictReader(source):
            key=item['source']
            if category(key)!='protocol' or key in result or not item['meaning'].strip():
                raise ValueError('Invalid provider vocabulary '+key)
            result[key]=set(json.loads(item['symbols']))
    return result


def admissible(source,terms,label,allowed):
    if label!=category(source):return False
    if label=='protocol':return set(terms)<=allowed.get(source,set())
    return label in ('training','external-policy','separate-profile')


def lexicon_errors(path):
    errors=[]
    with path.open() as source:
        rows=list(csv.DictReader(source))
    seen=set()
    for row in rows:
        if (not row.get('class') or row['class'] in seen or not row.get('values','').strip()
            or row.get('scope')!='legacy-dialogue'
            or not re.fullmatch(r'manual:[a-f0-9]{8,40}:worlds/dialogue/lexicon[.]csv',row.get('source') or '')):
            errors.append(f'Unattributed, duplicate or unscoped lexical data in {path}')
        seen.add(row.get('class'))
    if not rows:errors.append('Empty lexicon '+str(path))
    return errors


def audit():
    allowed=symbols()
    known=Counter()
    with INVENTORY.open() as csv_file:
        for r in csv.DictReader(csv_file):
            if not r['reason'].strip():raise ValueError('Missing reason for '+r['terms'])
            if not admissible(r['source'],json.loads(r['terms']),r['class'],allowed):
                raise ValueError('Undeclared language or misclassified collection in '+r['source']+' '+r['terms'])
            known[r['source'],r['terms']]+=1
    errors=lexicon_errors(DATA/'worlds/misc/dialogue/lexicon.csv')
    for name,line,terms in collect():
        row=name,json.dumps(terms,ensure_ascii=False,separators=(',',':'))
        if not known[row]:
            errors.append(f'{name} line {line} requires review {terms}')
        else:known[row]-=1
    errors.extend(f'Remove stale entry {row}' for row,n in known.items() if n)
    if set(allowed)!={name for name,_ in known if category(name)=='protocol'}:
        errors.append('Inconsistent protocol source list')
    return errors


if __name__=='__main__':
    if sys.argv[1:]==['--list']:
        for name,line,terms in collect():print(name,line,terms)
    else:
        errors=audit()
        if errors:raise SystemExit('\n'.join(errors))
        print('Literal collections match the frozen inventory. Separate policy entries are recorded, not approved for VSS.')
