# CryptoProof Risk Analyzer

Audit closed trades offline with Python 3.10+ and the standard library. No keys, exchange connection or account required.

## Quick start

From the project root run

    python3 cryptoproof_risk.py examples/demo.csv --capital 1000 --runs 1000 --seed 42 --html result.html
    python3 -m unittest -v

Open result.html in a browser and move the slider to inspect each trade. The CLI prints JSON and refuses to overwrite an existing report. The synthetic example ends at 1167, or 1144 if fees double.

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
