# Release notes

## 0.1.0 — release candidate

- Analyze realized trade outcomes via CSV, Python or the installed command.
- Compare fee scenarios in an offline, interactive HTML report.
- Reproduce the nearest-rank 95th percentile of simulated maximum drawdowns with a fixed seed.
- Preserve the original script entry point for existing checkouts.

Known limits include fixed cash outcomes, independent sampling and no intratrade data. A path can cross zero. Ratios then become unavailable and drawdown may exceed 100%.
