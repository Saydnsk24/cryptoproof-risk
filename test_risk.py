import math
import tempfile
import unittest
from pathlib import Path

from cryptoproof_risk import analyze, read_csv


class RiskTests(unittest.TestCase):
    def test_fees(self):
        r = analyze([(12, 2), (-4, 1)], 100)
        self.assertEqual(r["equity"], [100, 110, 105])
        self.assertEqual(r["profit_factor"], 2)
        self.assertEqual(r["double_fee_equity"], 102)
        self.assertAlmostEqual(r["max_drawdown"], 5/110)

    def test_initial_loss(self):
        self.assertEqual(analyze([(-20, 0), (25, 0)], 100)["max_drawdown"], .2)

    def test_ratios(self):
        r = analyze([(20, 0), (-12, 0)], 100)
        self.assertAlmostEqual(r["sharpe"], .05/(.3/math.sqrt(2)))
        self.assertAlmostEqual(r["sortino"], .05/(.1/math.sqrt(2)))

    def test_no_losses(self):
        r = analyze([(1, 0)], 100)
        for key in ("profit_factor", "sortino", "sharpe"):
            self.assertIsNone(r[key])

    def test_ruin(self):
        r = analyze([(-100, 0), (10, 0)], 100)
        self.assertIsNone(r["sharpe"])
        self.assertEqual(r["max_drawdown"], 1)

    def test_seed(self):
        args = ([(2, 0), (-1, 0)], 10, 50, 7)
        self.assertEqual(analyze(*args), analyze(*args))

    def test_resampling(self):
        self.assertEqual(analyze([(-2, 0)]*3, 10, 5)["bootstrap_p95_drawdown"], .6)

    def test_invalid(self):
        for data, capital, runs in [([], 1, 1), ([(1, -1)], 1, 1),
                ([(math.nan, 0)], 1, 1), ([(1, 0)], 0, 1), ([(1, 0)], 1, 0)]:
            with self.assertRaises(ValueError):
                analyze(data, capital, runs)

    def test_bad_csv(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/"bad.csv"
            for raw in ("fees,pnl", "pnl,fee\n1,2,3", "pnl,fee\n1,abc"):
                path.write_text(raw)
                with self.assertRaises(ValueError):
                    read_csv(path)

    def test_demo(self):
        r = analyze(read_csv("examples/demo.csv"), 1000)
        self.assertEqual(r["final_equity"], 1167)
        self.assertEqual(r["double_fee_equity"], 1144)
