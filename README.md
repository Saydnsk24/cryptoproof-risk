# CryptoProof Risk Analyzer

[Quick start](#quick-start) · [Sample CSV](examples/demo.csv) · [Release notes](CHANGELOG.md) · [MIT license](LICENSE)

How much of your realized profit survives if trading fees double? Compare both equity curves, inspect individual trades and estimate the spread of historical drawdowns with a seeded Monte Carlo bootstrap. Everything runs locally on Python 3.10+ with zero runtime dependencies.

![Synthetic example. Starting with 1,000, net equity ends at 1,167 or 1,144 at double fees.](docs/demo.svg)

## Quick start

From a checkout on macOS or Linux, run this demo with Python alone.

```sh
python3 -m cryptoproof_risk examples/demo.csv --capital 1000 --runs 1000 --seed 42 --html result.html
```

Open `result.html` locally. Drag the slider or use the arrow keys to compare the green net equity line with the dashed amber line. The command also prints JSON and refuses to overwrite an existing report. The synthetic example pays 23 in fees. Doubling them reduces the net gain from 167 to 144.

### Install the command

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install .
cryptoproof-risk examples/demo.csv --capital 1000 --html installed-demo.html
```

Use a fresh output path on each run. Reports embed the full equity history. Keep real exports and generated reports outside the repository.

## Data contract

Use UTF-8 CSV with the exact header `pnl,fee`. Each row represents one closed trade in chronological order. Supply gross signed P&L and nonnegative round-trip fees in the same currency as starting capital. Do not subtract commissions twice.

## Python

    from cryptoproof_risk import analyze
    result = analyze([(12, 2), (-4, 1)], capital=100, runs=500, seed=42)
    print(result["equity"])  # [100, 110, 105]

## Definitions and limitations

- Realized equity starts at initial capital. Drawdown is the fraction below the running peak. Intratrade losses are invisible.
- Profit factor divides positive net P&L by absolute negative net P&L.
- Sharpe and Sortino use mean net return per trade divided by sample standard deviation and root mean square of negative parts respectively. Returns use pre-trade equity. Target and risk-free rate are zero. No annualization. Undefined ratios return null, as do return ratios if equity ever reaches zero or below.
- Fee stress doubles fees while holding gross outcomes fixed.
- The Monte Carlo bootstrap samples the same number of net cash outcomes independently with replacement. P95 is the nearest-rank 95th percentile of path maximum drawdowns. This ignores serial dependence, position resizing, liquidity and liquidation. Paths continue below zero, so drawdown can exceed 100%. This is a historical sensitivity check, not a forecast.
- Use synthetic data when reporting issues. Keep real histories and reports private.

## Development

Run `python3 -m unittest -v` from the checkout. For bug reports, include your Python version, a minimal synthetic CSV, the command, and the expected and actual values. Please include a regression test with changes to calculations.
