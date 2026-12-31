"""Offline analysis of chronological, fixed-size trade outcomes."""
import argparse
import csv
import json
import math
import statistics
from pathlib import Path

from .paths import simulate, summarize


def read_csv(path):
    with open(path, encoding="utf-8-sig", newline="") as stream:
        rows = csv.reader(stream)
        if next(rows, None) != ["pnl", "fee"]:
            raise ValueError("expected CSV header pnl,fee")
        data = []
        for line, row in enumerate(rows, 2):
            try:
                pnl, fee = map(float, row)
            except ValueError as error:
                raise ValueError(f"invalid trade at row {line}") from error
            data.append((pnl, fee))
        return data


def curve(outcomes, capital):
    equity = [capital]
    drawdowns = [0.0]
    peak = capital
    for change in outcomes:
        value = equity[-1] + change
        if not math.isfinite(value):
            raise ValueError("equity overflow")
        equity.append(value)
        peak = max(peak, value)
        drawdowns.append((peak - value) / peak)
    return equity, drawdowns


def analyze(trades, capital, runs=1000, seed=42, *, block_size=1):
    """Return JSON-compatible metrics. Ratios use unannualized trade returns."""
    trades = list(trades)
    if type(runs) is not int or type(seed) is not int:
        raise ValueError('runs and seed must be integers')
    if not trades or not math.isfinite(capital) or capital <= 0 or runs < 1:
        raise ValueError("require trades, positive capital and positive runs")
    if any(f < 0 or not math.isfinite(f) or not math.isfinite(p)
           for p, f in trades):
        raise ValueError("require finite amounts and nonnegative fees")
    if type(block_size) is not int or not 1 <= block_size <= len(trades):
        raise ValueError("block size must be an integer from 1 to the trade count")
    net = [p - f for p, f in trades]
    equity, dd = curve(net, capital)
    wins = sum(max(p, 0) for p in net)
    losses = sum(max(-p, 0) for p in net)
    sharpe = sortino = None
    if min(equity) > 0:
        returns = [p / start for p, start in zip(net, equity)]
        mean = statistics.fmean(returns)
        sigma = statistics.stdev(returns) if len(net) > 1 else 0
        downside = math.sqrt(statistics.fmean(min(r, 0)**2 for r in returns))
        sharpe = mean / sigma if sigma else None
        sortino = mean / downside if downside else None
    stress, stress_dd = curve((p - 2*f for p, f in trades), capital)
    return dict(trades=len(net), fees=sum(f for _, f in trades),
                final_equity=equity[-1], max_drawdown=max(dd),
                profit_factor=wins / losses if losses else None,
                sharpe=sharpe, sortino=sortino,
                double_fee_equity=stress[-1], double_fee_drawdown=max(stress_dd),
                runs=runs, seed=seed,
                **summarize(net, dd),
                **simulate(net, capital, runs, seed, block_size, curve),
                equity=equity, drawdown=dd, double_fee_curve=stress)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--capital", required=True, type=float)
    parser.add_argument("--runs", type=int, default=1000)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--block-size", type=int, default=1,
                        help="resample consecutive groups of this many trades")
    parser.add_argument("--html", type=Path)
    args = parser.parse_args()
    try:
        result = analyze(read_csv(args.csv), args.capital, args.runs, args.seed,
                         block_size=args.block_size)
        payload = json.dumps(result, indent=2, allow_nan=False)
        if args.html:
            template = Path(__file__).with_name("report.html").read_text(encoding="utf8")
            with args.html.open("x", encoding="utf8") as output:
                output.write(template.replace("REPORT_DATA", payload))
        print(payload)
    except (OSError, ValueError, csv.Error, OverflowError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
