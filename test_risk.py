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

    def test_double_fee_path(self):
        result = analyze([(10, 2), (-3, 1)], 100)
        self.assertEqual(result["double_fee_curve"], [100, 106, 101])

    def test_bad_simulation_parameters(self):
        for runs, seed in [(2.5, 1), (True, 0), (1, None)]:
            with self.assertRaises(ValueError):
                analyze([(1, 0)], 100, runs, seed)

    def test_cli_report_and_overwrite_guard(self):
        import json
        import subprocess
        import sys
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "output.html"
            cmd = [sys.executable, "-m", "cryptoproof_risk", "examples/demo.csv",
                   "--capital", "1000", "--html", str(path)]
            payload = subprocess.check_output(cmd, text=True)
            self.assertEqual(json.loads(payload)["fees"], 23)
            self.assertIn(payload.strip(), path.read_text(encoding="utf8"))
            path.write_text("keep")
            self.assertNotEqual(subprocess.run(cmd, capture_output=True).returncode, 0)
            self.assertEqual(path.read_text(), "keep")

    def test_episode_recovery_at_equal_peak(self):
        r = analyze([(0, 0), (-2, 1), (1, 0), (2, 0)], 100)
        self.assertEqual(r["worst_episode"], dict(peak=1, trough=2, recovery=4))
        self.assertEqual(r["longest_underwater"], 2)

    def test_open_episode(self):
        r = analyze([(-2, 0), (1, 0), (-4, 0)], 100)
        self.assertEqual(r["worst_episode"], dict(peak=0, trough=3, recovery=None))
        self.assertEqual(r["longest_underwater"], 3)

    def test_flat_path(self):
        r = analyze([(1, 1)], 123)
        self.assertIsNone(r["worst_episode"])
        for key in ("longest_loss_streak", "longest_underwater", "win_rate",
                    "bootstrap_loss_rate", "bootstrap_depletion_rate"):
            self.assertEqual(r[key], 0)

    def test_net_streak(self):
        r = analyze([(1, 2), (-1, 0), (1, 1), (-1, 0), (2, 0)], 100)
        self.assertEqual(r["longest_loss_streak"], 2)
        self.assertEqual(r["win_rate"], .2)

    def test_full_block(self):
        r = analyze([(-10, 0), (12, 0)], 10, block_size=2)
        self.assertEqual(r["bootstrap_depletion_rate"], 1)
        self.assertEqual(r["bootstrap_loss_rate"], 0)
        for q in ("05", "50", "95"):
            self.assertEqual(r[f"bootstrap_p{q}_equity"], 12)

    def test_block_slicing(self):
        from cryptoproof_risk.paths import resample
        from unittest.mock import Mock
        rng = Mock()
        rng.randrange.side_effect = [2, 0, 3]
        self.assertEqual(list(resample([1, 2, 3, 4, 5], 2, rng)), [3, 4, 1, 2, 4])

    def test_invalid_block(self):
        for block in (0, 2, -1, 1.5, True):
            with self.assertRaises(ValueError):
                analyze([(1, 0)], 10, block_size=block)

    def test_block_reproducibility(self):
        data = read_csv("examples/demo.csv")
        first = analyze(data, 1000, block_size=3)
        self.assertEqual(first, analyze(data, 1000, block_size=3))
        self.assertLessEqual(first["bootstrap_p05_equity"], first["bootstrap_p50_equity"])
        self.assertLessEqual(first["bootstrap_p50_equity"], first["bootstrap_p95_equity"])
        self.assertAlmostEqual(analyze(data, 1000)["bootstrap_p95_drawdown"],
                               0.13219424460431656)
