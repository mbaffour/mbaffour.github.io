import itertools
import statistics as st
import unittest
from analyze import median_bounds, paper_values, quantile

class MethodsTest(unittest.TestCase):
    def test_each_paper_has_one_vote(self):
        a = [{'pmcid': 'a', 'value': str(i)} for i in range(1, 12)]
        b = [{'pmcid': 'b', 'value': '20'}]
        c = [{'pmcid': 'c', 'value': '30'}]
        self.assertEqual(st.median(paper_values(a+b+c).values()), 20)

    def test_interpolated_quantile(self):
        self.assertAlmostEqual(quantile([10,20,30,40],.25),17.5)

    def test_rank_bounds_against_exhaustive_toy_completions(self):
        for x in ([2,4,9], [2,2,9,9]):
            for k in range(len(x)):
                possibilities = [st.median(list(x)+list(t))
                                 for t in itertools.product([1,3,5,10], repeat=k)]
                self.assertEqual(median_bounds(x,k), [min(possibilities),max(possibilities)])
        self.assertEqual(median_bounds([1,2],2),[None,None])

    def test_bad_inputs_are_rejected(self):
        for key, value in [('', '10'), ('a', 'nan'), ('a', '0'), ('a', '-1')]:
            with self.assertRaises(ValueError):
                paper_values([{'pmcid':key,'value':value}])

if __name__ == '__main__':
    unittest.main()
