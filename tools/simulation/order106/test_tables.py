"""Independent reconciliation of the frozen E2 tables and missing positions."""
from collections import Counter, defaultdict
import csv
from pathlib import Path
import unittest

if __package__:
    from .audit import digest, read, runs, scheduled
    from .tables import classify, limits, typed, verdict
else:
    from audit import digest, read, runs, scheduled
    from tables import classify, limits, typed, verdict


class Counts(unittest.TestCase):
    def test_threshold(self):
        self.assertEqual(verdict(1,11),'under')
        self.assertEqual(verdict(1,10),'atOrAbove')
        self.assertEqual(limits(1,2,11),'unresolved')
        self.assertEqual(limits(0,0,0),'noData')

    def test_uncertain(self):
        row=dict(issues=[],active=True,changed=True,mass=1,
                 evidence=dict(order='value',prior='linked',problems=[]))
        self.assertEqual(classify(row),('V?','V',[]))
        row['evidence']['problems'].append('repeatedSpan')
        self.assertEqual(classify(row),('??','V',['repeatedSpan']))
        row['active']=False
        self.assertEqual(classify(row)[:2],('??','?'))

    def test_frozen_receipts(self):
        folder=runs/'order106/results'
        data=read(folder/'summary.json')
        self.assertEqual(data['manifest'],digest(folder.parent/'coverage/manifest.json'))
        for key,path in [('summaryCode',Path(__file__).with_name('tables.py')),
                         ('slices',folder/'slices.csv'),('report',folder/'report.md')]:
            self.assertEqual(data[key],digest(path))
        _,schedules=scheduled()
        self.assertEqual(set(schedules),set(data['stages']))
        counts=defaultdict(Counter)
        matrices=defaultdict(Counter)
        with (folder/'slices.csv').open(newline='') as f:
            for r in csv.DictReader(f):
                k=r['stage'],r['operation']
                counts[k][r['breakdown']]+=int(r['rows'])
                if r['breakdown'] in ('wire','pointer'):
                    m=matrices[(*k,r['breakdown'])]
                    for text in ('O','V'):
                        m[text,r['value']]+=sum(int(r[text+x]) for x in ('0','1','unknown'))
                    m['?',r['value']]+=int(r['unknownOrder'])
        for name,stage in data['stages'].items():
            self.assertEqual(stage['rows'],schedules[name]['rows'])
            self.assertEqual(stage['rows'],sum(stage['groups'].values()))
            ops=stage['operations']
            self.assertEqual(sum(ops[k]['rows'] for k in typed),ops['typedCore']['rows'])
            for op,t in ops.items():
                self.assertEqual(t['rows'],sum(t[k] for k in ('O0','O1','V0','V1','unresolved')))
                self.assertEqual(t['rows'],t['orderResolved']+t['unknownOrder'])
                self.assertEqual({t['rows']},set(counts[name,op].values()))
                if op in ('scale.grow','scale.shrink'):
                    self.assertEqual(t['rows'],t['diagnostics']['issue.catalogValue'])
                    self.assertEqual(t['orderResolved'],0)
                for field in ('wire','pointer'):
                    m=matrices[name,op,field]
                    ov,vo=m['O','value'],m['V','object']
                    same=m['O','object']+m['V','value']
                    absent=sum(m[a,b] for a in 'OV' for b in ('overlap','unknown'))
                    self.assertEqual(t['orderResolved'],same+ov+vo+absent)
                    self.assertEqual(t['diagnostics'].get(field+'Order.opposite',0),ov+vo)
                    self.assertEqual(m.total(),t['rows'])
                    if op in ('typedCore','arrow'):
                        print(name,op,field,dict(same=same,OtoV=ov,VtoO=vo,
                              unavailable=absent,unknownText=t['unknownOrder']))


if __name__=='__main__':
    unittest.main()
