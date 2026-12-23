"""Small synthetic scores. No reader, network, editor, training or evaluation files."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from denotation117.metrics import result, tally
from denotation117.verify import factors, slim

QUERY = dict(gold=2, aliases=[3], strict=[1,2,3], canonical='target-strict', choices=[
    [1,'catalog','outside','target-strict'], [2,'body','reference','target-strict'],
    [3,'body','reference','target-strict'], [4,'aside','outside','target-weak'],
    [5,'body','other-anchor','opposite-strict']])


def decision(address, prior=True, action=26):
    scores = [0.05]*5
    scores[address-1] = 0.8
    return result(QUERY, address, action, prior, scores, 26)


class TestMetrics(unittest.TestCase):
    def test_separates_pointer_source_and_object(self):
        self.assertTrue(decision(2)['exact'])
        self.assertFalse(decision(3)['exact'])
        self.assertTrue(decision(3)['narrow'])
        self.assertTrue(decision(1)['strict'])
        self.assertFalse(decision(1)['narrow'])
        self.assertFalse(decision(4)['strict'])
        self.assertEqual(decision(5)['category'],'opposite-strict')
        self.assertAlmostEqual(decision(3)['narrowP'],0.85)
        self.assertAlmostEqual(decision(3)['strictP'],0.90)
        with self.assertRaises(AssertionError):
            result(QUERY,9,26,True,[0.2]*5,26)

    def test_chosen_operation_and_exact_prior_stay_independent(self):
        expected = dict(role='to',mode='name',inFocus=False)
        row = dict(step=0, expected=expected, cell='V1', operation='arrow', focus='x',
                   writer='writer', source='pack', full=decision(3,action=9), bare=decision(2))
        other = dict(row,step=1,full=decision(3,False),bare=decision(1,False))
        report = tally([row,other],factors)
        self.assertEqual(report['groups']['full/all']['narrow'],2)
        self.assertEqual(report['groups']['full/all']['requested/narrow'],1)
        self.assertEqual(report['groups']['full/all']['cleanQuery/narrow'],0)
        self.assertEqual(report['groups']['bare/first/cell/V1/role/to']['cleanQuery/exact'],1)
        self.assertEqual(report['paired']['all']['exact/bareOnly'],1)
        self.assertEqual(report['paired']['all']['narrow/fullOnly'],1)
        self.assertEqual(report['paired']['all']['strict/both'],2)

    def test_invalid_strict_alias_cannot_survive_the_audit(self):
        record = dict(address=2, source='body', anchor='reference', spans=[[0,1]], category='target-strict',
                      status='found', objects=['x'], basis=['label'], skipped=[], guessed=None)
        row = dict(gold=2, expected=dict(id='x',other='y'), canonical='target-strict',
                   aliases=[], strict=[2], step=0, basisChanged=False, choices=[record])
        self.assertEqual(slim(row)['strict'],[2])
        with self.assertRaises(AssertionError):
            slim(dict(row,choices=[dict(record,objects=['y'])]))
        with self.assertRaises(AssertionError):
            slim(dict(row,choices=[dict(record,guessed='overlap')]))


if __name__ == '__main__':
    unittest.main()
