"""Numerical toy transactions. No visitor prompts, author calls or model runs."""
from pathlib import Path
import sys
import unittest

import numpy as np

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bindings141 import labels as labels
from bindings141.index import build, verify
from bindings141.labels import (ADD, ARROW, CHANGED, EVENT, FIND, FOUND, GUESSED, ID, INPUT, NAME,
                                STATE, TEXT, TITLE, Symbol, episode, extract, field, kind, remaining)

A, B, C, D = (130, 3), (130, 5), (300, 7), (400, 8)
OTHER = 'tool.draw-complete-link'
MENU = dict(constants=11, ops=[None, ADD, FIND, ARROW, OTHER],
            slots=[[], ['name'], ['query'], ['from', 'to'], ['choice']],
            domain=[[], [[1]], [[1]], [[1], [1]], [[1]]])


class Example:
    def __init__(self, nodes=(A, B), literals=(A, B)):
        self.rows, self.gold, self.spans = [], [], []
        self.revision = self.add('draw.revision', STATE)
        self.nodes = []
        for v in nodes:
            node = self.add('draw.node', STATE, fields={ID:(self.next(), 4), NAME:v})
            self.nodes.append(node)
            self.add('draw.view', STATE, [('object', node), ('revision', self.revision)], {TITLE:v})
        turn = self.next()
        self.add('channel.turn', INPUT, [('member', turn+1), ('member', turn+2)])
        self.add('syntax.nominal', INPUT)
        self.add('syntax.nominal', INPUT)
        support = self.add('vm.evidence', INPUT, [('turn', turn), ('source', turn+1), ('source', turn+2)])
        self.values = []
        for i, v in enumerate(literals):
            addr = self.add('vm.value', INPUT, [('source', turn+1 if i % 2 else support)], {TEXT:v})
            self.values.append(addr)
            self.spans.append([addr, [[2*i, 2*i+1]]])

    def next(self):
        return MENU['constants']+len(self.rows)

    def add(self, name, origin, refs=(), fields=None):
        seen, links = {}, []
        for key, value in refs:
            n = seen.get(key, 0)
            links.append((value, field(name, key, 'ref', n)))
            seen[key] = n+1
        index = self.next()
        self.rows.append(Symbol(kind(name), origin, tuple(links), fields or {}))
        return index

    def call(self, name, *args):
        op = MENU['ops'].index(name)
        self.gold.append([0, len(self.rows), op, *args, *([-1]*(2-len(args)))])
        self.rows.append(None)
        return self.add(name, EVENT, zip(MENU['slots'][op], args, strict=True))

    def find(self, query, obj, guessed=False):
        by = self.call(FIND, query)
        fields = {FOUND:(kind('found'), 22)}
        if guessed:
            fields[GUESSED] = (33, 17)
        self.add('draw.outcome', EVENT, [('by', by), ('revision', self.revision), ('object', obj)], fields)

    def commit(self, by, obj, name, endpoints=(), broken=False):
        self.add('draw.view', EVENT, [('object', obj), ('revision', self.revision), *endpoints], {TITLE:name})
        self.add('draw.result', EVENT, [('by', by+int(broken)), ('revision', self.revision),
                                        ('object', obj)], {CHANGED:(kind('changed'), 12)})

    def create(self, name):
        by = self.call(ADD, name)
        value = self.rows[name-MENU['constants']].fields[TEXT]
        self.revision = self.add('draw.revision', EVENT, [('by', by)])
        obj = self.add('draw.node', EVENT, fields={ID:(self.next(), 3), NAME:value})
        self.commit(by, obj, value)
        return obj

    def arrow(self, source, destination, *, reverse=False, broken=False, other=False):
        by = self.call(OTHER, destination) if other else self.call(ARROW, source, destination)
        if reverse:
            source, destination = destination, source
        self.revision = self.add('draw.revision', EVENT, [('by', by)])
        obj = self.add('draw.edge', EVENT)
        self.commit(by, obj, C, [('from', source), ('to', destination)], broken)

    def finish(self):
        self.gold.append([0, len(self.rows), 0, -1, -1])
        self.rows.append(None)

    def reading(self):
        return dict(length=2*len(self.values)+5, spans=self.spans)

    def record(self, order=None, **options):
        self.finish()
        return episode(self.rows, MENU, self.gold, self.reading() if order is None else order, **options)

    def packed(self):
        self.finish()
        # An artificial public prefix and zero padding, followed by one
        # independently encoded symbol per physical wire in the example.
        types = [0]*(MENU['constants']+1)
        sizes, offset = [0]*len(types), [0]*(len(types)+1)
        atoms, terms, edges, wire = [], [], [], []
        for symbol in self.rows:
            wire.append(len(types))
            types.append(0)
            start = len(atoms)
            if symbol is None:
                atoms.append((labels.CHOOSE, kind('choose')))
                terms.append(0)
            else:
                atoms.extend([(labels.TYPE, symbol.type), (labels.SOURCE, symbol.origin), (10, 11)])
                terms.extend([0, 0, 0])
                for role, (value, bucket) in symbol.fields.items():
                    atoms.extend([(role, value), (labels.LITERAL, value)])
                    terms.extend([0, bucket])
                edges.extend(symbol.links)
            sizes.append(len(atoms)-start)
            offset.append(len(edges))
        return dict(lens=np.asarray([len(wire)]), gold=np.asarray(self.gold), dev=np.asarray([False]),
                    types=np.asarray(types), sizes=np.asarray(sizes), offset=np.asarray(offset),
                    wire=np.asarray(wire), atoms=np.asarray(atoms, dtype=np.uint32),
                    terms=np.asarray(terms), edges=np.asarray(edges, dtype=np.uint32))


class BindingChecks(unittest.TestCase):
    def test_lookup_role_and_all_occurrences(self):
        x = Example(literals=(C, D))
        a, b = x.nodes
        u, v = x.values
        x.spans[0][1].append([5, 6])
        x.find(v, b)
        x.find(u, a)
        x.arrow(a, b)
        record = x.record(offset=15)
        edge, = record['edges']
        self.assertEqual(edge['pair'], [u, v])
        self.assertEqual(edge['evidence'][0], [[u, [['lookup', 16]]]])
        self.assertEqual(record['spans'][0][1], [[0, 1], [5, 6]])
        self.assertEqual(remaining(record, 15)['drawn'], [17])
        self.assertEqual(remaining(record, 17)['pairs'], [[u, v]])
        self.assertFalse(remaining(record, 18)['pairs'])

    def test_reverse_creation_order_and_board_disambiguation(self):
        x = Example(nodes=())
        u, v = x.values
        a, b = x.create(u), x.create(v)
        x.arrow(b, a)
        item, = x.record()['edges']
        self.assertEqual(item['pair'], [v, u])
        self.assertIn(['creation', 1], item['evidence'][0][0][1])
        # Same value atom 130, different learned buckets.
        x = Example()
        x.arrow(*x.nodes)
        item, = x.record()['edges']
        self.assertEqual(item['pair'], x.values)
        self.assertEqual(item['evidence'][0][0][1], [['board', -1]])

    def test_preserve_two_aliases_and_distinguish_repeated_lookup(self):
        x = Example(literals=(A, B, C))
        x.find(x.values[-1], x.nodes[0])
        x.arrow(*x.nodes)
        e, = x.record()['edges']
        self.assertEqual(e['status'], 'ambiguous')
        self.assertEqual(e['alternatives'], [x.values[:2], x.values[2:]+x.values[1:2]])
        self.assertIsNone(e['pair'])
        x = Example()
        x.find(x.values[0], x.nodes[0])
        x.find(x.values[0], x.nodes[0])
        x.arrow(*x.nodes)
        e, = x.record()['edges']
        self.assertEqual(e['pair'], x.values)

    def test_duplicate_name_or_reused_query_does_not_identify_subject(self):
        x = Example(nodes=(A, B, A))
        x.arrow(x.nodes[0], x.nodes[1])
        e, = x.record()['edges']
        self.assertEqual(e['status'], 'unknown')
        x = Example(nodes=(A, B, D), literals=(C, B))
        x.find(x.values[0], x.nodes[0])
        x.find(x.values[0], x.nodes[2])
        x.arrow(x.nodes[0], x.nodes[1])
        e, = x.record()['edges']
        self.assertEqual(e['status'], 'ambiguous')
        self.assertEqual(e['aliases'][0], [x.nodes[2]])

    def test_guesses_and_future_finds_never_repair_an_earlier_arrow(self):
        x = Example(literals=(C, D))
        a, b = x.nodes
        u, v = x.values
        x.find(u, a, guessed=True)
        x.find(v, b)
        x.arrow(a, b)
        x.find(u, a)
        x.arrow(b, a)
        record = x.record()
        first, last = record['edges']
        self.assertEqual(first['status'], 'unknown')
        self.assertEqual(last['pair'], [v, u])
        self.assertEqual(record['rejected'][0][1], 'guessed')
        for d in (0, 1, 2):
            self.assertEqual(remaining(record, d),
                             dict(pairs=[[v, u]], drawn=[4], unknown=1, other=0, safe_negative=False))
        self.assertEqual(remaining(record, 3)['unknown'], 0)
        self.assertTrue(remaining(record, 3)['safe_negative'])
        self.assertFalse(remaining(record, 5)['pairs'])

    def test_effect_mismatch_fails_closed(self):
        for kw, reason in [({'reverse':True}, 'reversedEffect'), ({'broken':True}, 'noCommittedView')]:
            x = Example()
            x.arrow(*x.nodes, **kw)
            e, = x.record()['edges']
            self.assertEqual(e['address'], 'exact')
            self.assertEqual(e['failure'], reason)
            self.assertIsNone(e['pair'])
        x = Example()
        x.arrow(*x.nodes)
        x.gold[0][3], x.gold[0][4] = x.gold[0][4], x.gold[0][3]
        e, = x.record()['edges']
        self.assertEqual(e['failure'], 'unlinkedCall')
        self.assertIsNone(e['pair'])

    def test_no_interval_and_no_order_keep_proof_without_negative(self):
        for intervals, reason in [([], 'noInterval'), (None, 'noSourceOrder')]:
            x = Example()
            x.arrow(*x.nodes)
            r = x.record(dict(length=3 if intervals is not None else 0, spans=[]))
            e, = r['edges']
            self.assertEqual(e['status'], 'exact')
            self.assertEqual(e['losses'], [reason])
            self.assertIsNone(e['pair'])
            self.assertEqual(remaining(r, 0)['unknown'], 1)
            self.assertFalse(remaining(r, 0)['safe_negative'])

    def test_masked_and_other_insertions_are_not_negative(self):
        x = Example()
        x.arrow(*x.nodes, other=True)
        x.arrow(*x.nodes)
        r = x.record(opmask=[True, False, True])
        self.assertEqual(r['edges'][0]['losses'], ['maskedOperation'])
        self.assertEqual(remaining(r, 0)['other'], 1)
        self.assertEqual(remaining(r, 0)['unknown'], 1)
        self.assertFalse(remaining(r, 1)['safe_negative'])
        self.assertTrue(remaining(r, 2)['safe_negative'])
        x = Example()
        x.arrow(*x.nodes, other=True)
        r = x.record()
        self.assertEqual(remaining(r, 0)['unknown'], 0)
        self.assertFalse(remaining(r, 0)['safe_negative'])

    def test_numeric_round_trip_and_prefix_conservation(self):
        x = Example(literals=(C, D))
        a, b = x.nodes
        u, v = x.values
        x.find(u, a)
        x.arrow(a, b)
        x.find(v, b)
        x.arrow(b, a)
        x.arrow(a, b)
        packed = x.packed()
        out, stats = build(extract(packed, MENU, [x.reading()]))
        verify(out, packed['gold'], MENU['constants'], MENU['ops'].index(ARROW))
        self.assertEqual(stats['arrows']['physical'], 3)
        self.assertEqual(stats['prefixes']['withBoth'], 2)
        np.testing.assert_array_equal(out['initial'], [[v, u, 3], [u, v, 4]])
        np.testing.assert_array_equal(out['offsets'], [0, 2, 4, 6, 8, 9, 9])
        np.testing.assert_array_equal(out['unknown'], [1, 1, 0, 0, 0, 0])
        np.testing.assert_array_equal(out['safe_negative'], [0, 0, 1, 1, 1, 1])
        for key in ('safe_negative', 'unknown', 'drawn', 'pairs', 'initial', 'markers'):
            broken = out.copy()
            broken[key] = out[key].copy()
            broken[key].flat[0] += 1
            with self.assertRaises(AssertionError):
                verify(broken, packed['gold'], MENU['constants'], MENU['ops'].index(ARROW))
        zero, _ = build(extract(packed, MENU, [x.reading()], row_mass=np.zeros(1)))
        self.assertEqual(len(zero['initial']), 0)
        self.assertFalse(zero['safe_negative'].any())
        self.assertEqual(zero['unknown'][0], 3)
        packed['dev'][0] = True
        with self.assertRaises(AssertionError):
            list(extract(packed, MENU, [x.reading()]))

    def test_no_current_sop_support(self):
        x = Example()
        x.arrow(*x.nodes)
        i = x.values[0]-MENU['constants']
        x.rows[i] = x.rows[i]._replace(links=())
        item, = x.record()['edges']
        self.assertEqual(item['losses'], ['noCurrentSupport'])
        self.assertIsNone(item['pair'])

    def test_empty_physical_pack(self):
        cache, _ = build([])
        verify(cache, np.empty((0, 5), dtype=np.int32), MENU['constants'], 3)
        self.assertEqual(cache['initial'].shape, (0, 3))
        self.assertEqual(cache['pairs'].shape, (0, 2))


if __name__ == '__main__':
    unittest.main()
