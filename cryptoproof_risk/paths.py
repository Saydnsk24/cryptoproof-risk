"""Path statistics and moving-block resampling of fixed cash outcomes."""
import random


def streak(flags):
    current = longest = 0
    for flag in flags:
        current = current + 1 if flag else 0
        longest = max(current, longest)
    return longest


def summarize(net, dd):
    # Index zero represents initial capital. Equal highs reset the peak.
    trough = dd.index(max(dd))
    peak = next(i for i in range(trough, -1, -1) if dd[i] == 0)
    recovery = next((i for i in range(trough + 1, len(dd)) if dd[i] == 0), None)
    return dict(
        win_rate=sum(x > 0 for x in net) / len(net),
        longest_loss_streak=streak(x < 0 for x in net),
        longest_underwater=streak(x > 0 for x in dd),
        worst_episode=dict(peak=peak, trough=trough, recovery=recovery)
        if trough else None,
    )


def resample(net, block, rng):
    n = len(net)
    if block == 1:
        yield from rng.choices(net, k=n)
        return
    for offset in range(0, n, block):
        start = rng.randrange(n - block + 1)
        yield from net[start:start + min(block, n - offset)]


def simulate(net, capital, runs, seed, block, curve):
    rng = random.Random(seed)
    depths = []
    endings = []
    depleted = 0
    for _ in range(runs):
        values, dd = curve(resample(net, block, rng), capital)
        depths.append(max(dd))
        endings.append(values[-1])
        depleted += min(values) <= 0
    depths.sort()
    endings.sort()

    def quantile(series, percent):
        return series[(percent * runs + 99) // 100 - 1]

    return dict(
        block_size=block,
        bootstrap_p50_drawdown=quantile(depths, 50),
        bootstrap_p95_drawdown=quantile(depths, 95),
        bootstrap_p05_equity=quantile(endings, 5),
        bootstrap_p50_equity=quantile(endings, 50),
        bootstrap_p95_equity=quantile(endings, 95),
        bootstrap_loss_rate=sum(x < capital for x in endings) / runs,
        bootstrap_depletion_rate=depleted / runs,
    )
