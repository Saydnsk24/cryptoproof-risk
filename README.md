# CryptoProof Risk Analyzer

[Quick start](#quick-start) · [Sample CSV](examples/demo.csv) · [Release notes](CHANGELOG.md) · [MIT license](LICENSE)

How much of your realized profit survives if trading fees double? Compare both equity curves, inspect individual trades and estimate the spread of historical drawdowns with a seeded Monte Carlo bootstrap. Everything runs locally on Python 3.10+ with zero runtime dependencies.

![Synthetic example. Starting with 1,000, net equity ends at 1,167 or 1,144 at double fees.](docs/demo.svg)

## Offline browser app · RU / EN

Open [web/index.html](web/index.html) from a local checkout with its sibling scripts, or build one portable file from the repository root.

```sh
python3 web/build.py
node web/test.cjs CryptoProof-Risk.html
```

Open **CryptoProof-Risk.html** directly in a modern browser. Node 18+ is only needed to run the smoke tests. Switch languages with EN / RU. Drop a file, enter starting capital in its settlement currency, then select Recalculate. Use Print / PDF to save the current analysis. No API keys, uploads, external libraries or persistent storage are used.

- Accepts UTF-8 with one header, one record per line, up to 8 MiB and 50,000 trades. Use comma, semicolon or tab delimiters. Use a decimal point or a decimal comma with semicolon/tab files. Avoid thousands separators.
- Standard CSV uses gross `pnl,fee`. The browser also accepts [synthetic Bybit-style closed trades](examples/bybit-synthetic.csv) with `Closed P&L` or `Closed PnL` as **net** outcomes. Trading fees and funding are already reflected in this field. Fee stress is disabled for these rows. Spot fills, transaction ledgers and open positions are unsupported. Export headers may vary. Use one settlement currency per file. Check it yourself if the export has no currency identifiers.
- Auto order sorts recognized time fields such as Closed Time (UTC) or Time by ascending ISO date/time or Unix seconds/milliseconds. Ties keep file order. Without a recognized time field, choose newest first if necessary. Check the order indicator before interpreting drawdowns.
- Browser simulations use xorshift32 seed 42 and up to 1,000 paths with a ten-million-trade processing cap. Percentiles can differ from Python because the generators differ. Historical metrics use the same definitions. The Python command still accepts the strict two-column format below.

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

## Explore drawdowns

[Download the example report](examples/demo.html) using the download icon in the GitHub file viewer. Open it locally in a browser. The report needs no server or network connection.

The pink area tracks the drop from the running peak. Select **Inspect trough** to jump to the first maximum drawdown. In the sample, equity peaks at 1,086 on trade 3, bottoms at 1,012 on trade 5 and recovers on trade 7. The longest underwater period is three consecutive closes below the peak. The longest losing streak is two trades. A positive trade can still leave equity below the peak.

Trade 0 is initial capital. Matching a high counts as recovery. An unfinished episode has a null recovery index. A flat or rising history has no worst episode. Win rate counts strictly positive outcomes after fees, divided by all trades. A flat result ends a loss streak.

## Compare resampling methods

Use the same sample, capital, seed and run count. Change only the group size.

```sh
python3 -m cryptoproof_risk examples/demo.csv --capital 1000 --block-size 3 --runs 1000 --seed 42 --html blocks.html
```

| Synthetic data | Independent | Blocks of 3 |
| --- | ---: | ---: |
| Median ending equity | 1,160 | 1,158 |
| P95 maximum drawdown | 13.22% | 11.50% |
| Paths ending below 1,000 | 10.4% | 5.2% |

The default block size of one draws individual net cash outcomes with replacement. Larger sizes draw overlapping contiguous blocks uniformly with replacement, preserving order within each block. The last block is truncated to match the original trade count. Edge trades may be underrepresented. A block as long as the input repeats the same path. The eleven-trade example illustrates sensitivity to assumptions and cannot establish which method is more realistic.

Percentiles use nearest rank. Depletion counts paths that reach zero or less at any close, even if they later recover. The loss rate counts paths ending strictly below starting capital. These are sample frequencies, not prospective probabilities.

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
- By default the Monte Carlo bootstrap samples the same number of net cash outcomes independently with replacement. P95 is the nearest-rank 95th percentile of path maximum drawdowns. This ignores serial dependence, position resizing, liquidity and liquidation. Paths continue below zero, so drawdown can exceed 100%. This is a historical sensitivity check, not a forecast.
- Use synthetic data when reporting issues. Keep real histories and reports private.

## Development

Run `python3 -m unittest -v` from the checkout. For bug reports, include your Python version, a minimal synthetic CSV, the command, and the expected and actual values. Please include a regression test with changes to calculations.
