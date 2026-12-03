# Training pipeline

Server-side training of the weighted distance distribution per club from the
synced Carry shots. The app consumes the exported JSON later
(`model-inference-app`); this package only trains, exports and registers.

## Modules

| Module | Responsibility |
| --- | --- |
| `data.py` | Load the user's shots per club (Carry only), convert yd→m (0.9144), round to whole meters, resolve `--club` (id or unique name) |
| `weights.py` | Miss marking (`|actual − target| > threshold`), Laplace-smoothed miss rate per integer distance, normalization, exploration mix `(1−ε)·w + ε·uniform` |
| `exporter.py` | Format registry (`json`), atomic artifact write, registry upsert |
| `clearml_log.py` | Optional ClearML logging (never fatal, `WEDGE_CLEARML=0` disables) |
| `pipeline.py` | Orchestration per user and club: load → weight → export → register → log |
| `cli.py` | `uv run train` argument parsing, output, exit codes |

## Usage

```bash
# from the repo root; configuration comes from .env.schema via varlock
varlock run -- uv run --project server train --user alice@example.com
varlock run -- uv run --project server train --all-users --min-samples 50
varlock run -- uv run --project server train --help
```

Models are per user and club. `--user <email-or-id>` trains one account;
without it every account in the database is trained over its own clubs/shots.
Artifacts land in `server/models/<user_id>/<club_id>/<utc timestamp>.json`
(gitignored), the database registry table `models` points at the current one.
Exit codes: `0` completed, `1` training failure, `2` usage error.

## Model contract

```json
{
  "club_id": "…",
  "club_name": "Sand wedge",
  "unit": "m",
  "threshold": 5.0,
  "epsilon": 0.15,
  "generated_at": "2026-12-03T16:21:00.295655+00:00",
  "sample_count": 40,
  "weights": [{"distance": 73, "weight": 0.069488939740656}]
}
```

`weights` is ordered, covers every integer meter between the smallest and the
largest played target distance and sums to 1. The endpoints
`GET /api/model/{club_id}` and `GET /api/models` serve it per authenticated
user.
