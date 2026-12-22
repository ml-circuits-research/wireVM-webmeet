"""Expose an auditable TSV of any cross section of the compact decision tables."""
from pathlib import Path
import argparse,csv,gzip,json,sys
parser=argparse.ArgumentParser()
parser.add_argument('phase',choices=['original','scene','rehearsal','one','five'])
parser.add_argument('--fact',help='Exact situation fact, e.g. all or position=2')
parser.add_argument('--action',help='Column prefix of an argument or operation')
parser.add_argument('--warnings',action='store_true')
a=parser.parse_args()
ledger=Path(__file__).resolve().parents[3]/'tests/lineage/simulation/coverage'
if a.phase in ('one','five'):ledger=ledger.parent/'variants37'
table=json.loads(gzip.decompress((ledger/(a.phase+'.json.gz')).read_bytes()))
if a.fact and a.fact not in table['records']:
    lo,hi=table['unobservedPositions']
    if a.fact.startswith('position=') and lo<=int(a.fact[9:])<=hi:
        table['records'][a.fact]=[0,[0]*(1+max(table['opIndex'])),[0]*len(table['columns']),'U'*len(table['columns'])]
    else:parser.error('Unregistered situation')
out=csv.writer(sys.stdout,delimiter='\t',lineterminator='\n')
out.writerow(['situation','occurrences','decision','typed opportunities','observed','warning','reason'])
for key,(count,d,actual,labels) in table['records'].items():
    if a.fact and key!=a.fact:continue
    for col,o,n,tag in zip(table['columns'],table['opIndex'],actual,labels,strict=True):
        if a.action and not col.startswith(a.action):continue
        if a.warnings and tag=='.':continue
        m=d[o]
        warning='no situation' if not count else 'unreachable by type' if not m else 'zero' if not n else (
            'above 98%' if m>=100 and n>.98*m else 'below 2%' if m>=100 and n<.02*m else '')
        out.writerow([key,count,col,m,n,warning,table['reasons'][tag]])
