"""Synthetic checks for prefix retention, history and exposure accounting."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from rounds131.schedule import accepted, check_counts, check_exposure, check_trace


def case(i, family, role, first, second):
    uid = f'rounds131-{i:05d}'
    steps = [dict(verified=ok, id=uid+'-followup-'+str(turn),
                  before=dict(scene=turn-1, exchanges=list(range(turn))), after=turn)
             for turn, ok in enumerate((first, second), 1)]
    return dict(id=uid, packet=0, index=i, parent=family, writer='author', role=role,
                fold='development' if role == 'development' else 'train',
                quarantine=role == 'quarantine', opening=dict(after=0), steps=steps,
                verified=dict(first=first, second=second))


def traces():
    return [case(0, 'a', 'train', True, False), case(1, 'b', 'train', True, True),
            case(2, 'c', 'train', False, False), case(3, 'd', 'development', True, True),
            case(4, 'e', 'quarantine', True, True)]


def first_trace():
    return dict(id='rounds131-00000-followup-1', parent='a', writer='author', turns=1,
                before=0, after=1, context=dict(condition='input4', history=8, turns=['user','assistant']))


def exposure():
    lock = dict(internalOverlap=dict(distinct=0, train=0, development=0, hits=[]),
                priorInputs=dict(scanned=3, shards={'s':'h'}, matchedOpenings=2, expectedOpenings=2,
                                 heldInputs=[]),
                priorThemeExposure=dict(rows=1, families=1, bySource={'s':1}, byFamily={'d':1}),
                oldThemeRows=[['s', 2, 'd', 'old']], priorExposure={'a':2, 'd':1},
                lexicalOverlap=dict(distinct=1, hits=['word']))
    c = dict(deepcopy(lock), counts={'train':{'attempts':2}}, heldViolation=False,
             lexicalOverlap={'distinct':1}, inheritedTrainingRows=3)
    return c, lock, dict(rows=3, sources={'s':{}}), {'d'}


class Schedule(unittest.TestCase):
    def test_keep_first_and_skip_unverified_or_held_steps(self):
        rows = accepted(traces(), {'e'}, {'d'})
        self.assertEqual(list(rows), ['rounds131-00000-followup-1', 'rounds131-00001-followup-1',
                                      'rounds131-00001-followup-2'])
        trace = first_trace()
        check_trace(trace, rows)
        with self.assertRaises(AssertionError):
            check_trace(trace, rows)

    def test_second_without_first(self):
        with self.assertRaises(AssertionError):
            accepted([case(0, 'a', 'train', False, True)], set(), set())

    def test_held_theme_cannot_be_treated_as_train(self):
        with self.assertRaises(AssertionError):
            accepted(traces(), {'e'}, {'d','a'})

    def test_history_includes_the_assistant(self):
        rows = accepted(traces(), {'e'}, {'d'})
        trace = first_trace()
        trace['context']['turns'] = ['user']
        with self.assertRaises(AssertionError):
            check_trace(trace, rows)

    def test_prior_theme_and_word_reuse_are_not_full_input_matches(self):
        check_exposure(*exposure())

    def test_exact_prior_or_internal_exposure_fails(self):
        for key, attr, value in [('priorInputs','heldInputs',[{'id':'old'}]), ('internalOverlap','distinct',1)]:
            args = exposure()
            for side in args[:2]:
                side[key][attr] = value
            with self.assertRaises(AssertionError):
                check_exposure(*args)

    def test_counts_require_one_stop_and_one_history_for_every_turn(self):
        ops = {'tool.draw-place':1, 'tool.draw-set':2, 'STOP':3}
        c = dict(attempts=6000, counts=dict(all=dict(attempts=6000, first=4, second=3),
                 train=dict(first=2, second=1, firstOnly=1, followups=3)),
                 operations={'train/accepted':{'tool.draw-place':1,'tool.draw-set':2}})
        info = dict(attempts=6000, verified=4, verifiedBoth=3, retained=2, retainedBoth=1,
                    situations=2, withHistory=3, turns=3, operations=ops, decisions=6)
        data = dict(summary=info, operations=ops, rows=3, decisions=6)
        self.assertEqual(check_counts(data,c), ops)
        for field in ('retained','retainedBoth','situations','withHistory','turns'):
            bad = deepcopy(data)
            bad['summary'][field] -= 1
            with self.assertRaises(AssertionError):
                check_counts(bad,c)


if __name__ == '__main__':
    unittest.main()
