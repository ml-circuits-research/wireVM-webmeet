"""Synthetic coefficient checks. No evaluation examples."""
import unittest
import numpy as np
from score_balance import coefficients


class ScoreBalance(unittest.TestCase):
    def test_slot_and_mass(self):
        gold = np.array([[0,0,0, 2,3], [0,0,0, 3,4], [0,0,1,-1,-1],
                         [1,0,0, 3,4], [1,0,1,-1,-1], [2,0,2,1,-1]])
        all_slots = np.array([[False, i in (0,1,3)] for i in range(6)])
        primary = np.array([[False, i in (0,3)] for i in range(6)])
        weights = np.array([1,2,1,3,1,7], dtype=np.float32)
        for arm in ("allscore", "askedscore"):
            common, bonus, info = coefficients(arm, gold, weights, (all_slots,primary), 2)
            np.testing.assert_array_equal(common, [.5,1,.5,1.5,.5,7])
            np.testing.assert_array_equal(bonus[:,0], 0.)
            expected = [5,0,0,5,0,0] if arm == "askedscore" else [10/6,20/6,0,5,0,0]
            np.testing.assert_allclose(bonus[:,1], expected)
            self.assertEqual(info["interviewMass"], 20)
            self.assertAlmostEqual(info["extraMass"], 10., places=5)
        np.testing.assert_array_equal(weights, [1,2,1,3,1,7])


if __name__ == "__main__":
    unittest.main()
