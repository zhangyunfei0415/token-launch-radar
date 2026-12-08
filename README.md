# Token Launch Radar

A pre-token protocol radar built from a 2026-11-14 DefiLlama snapshot.

[![Token Radar](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/zhangyunfei0415/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![Reward](https://make.fun/badge/token-radar-01/zhangyunfei0415/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

## What it is

This is a pre-token protocol radar for the 2026-11-14 DefiLlama snapshot. It scores
protocols that have no token on record, ranks them by an implied value, and gives
each row an eight-step farm plan. The dashboard is a static page that reads the
same board the scorer writes, so the numbers on screen can be recomputed from the
snapshot.

## Model radar-2

Every protocol uses the same function; no name is special-cased.

- **Category anchor**: the median market-cap-to-TVL ratio of the issued protocols
  in that category, clamped to `0.05-1.0`. A category with fewer than two samples
  falls back to the global median.
- **Growth**: `change_7d` is already a percentage in DefiLlama `/protocols`, so it
  enters the clamp directly as a percentage in `[-60, 120]` with weight `1.0`.
  A 10% weekly gain lifts implied value by 10%.
- **Maturity**: `0.6 + min(age_days, 1095) / 1095 * 0.4`. A missing age uses 365 days.
- **Implied value**:
  `round(tvl_usd * anchor(category) * (1 + clamp(change_7d, -60, 120) / 100 * 1.0) * maturity)`.
- **Farm plan**: each row carries eight ordered steps (wallet setup, funding, the
  qualifying action, a follow-up, weekly activity, the hold period, a claim check,
  and a farm log), with cost and time for each step.

## Run locally

```bash
MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot>
```

`<snapshot>` is the DefiLlama snapshot JSON, or a directory that contains it as
`snapshot.json`. The program uses Node 22 and the standard library only.

## Output

- `board.json` - the ranked pre-token board, one row per scored protocol.
- `data.js` - the same board plus the model and anchors, exposed as `window.RADAR`.
- `dashboard/` - the static dashboard (`index.html`, `app.css`, `app.js`).
- `screenshots/` - the board, detail and filtered views.
- `dossier.json` - the summary the judge reads, built from the output directory.

## License

MIT. See [LICENSE](LICENSE).
