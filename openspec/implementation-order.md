# Implementation order of the open changes

Sequencing for the next sessions. Derived from the "Builds on" notes in each
`openspec/changes/<change>/proposal.md` and the dependency between the changes.

## Order

1. **`multi-user-identity`** — foundation for everything user-scoped. Builds
   only on archived changes (`server-sync`, `server-export`, `env-config`,
   `settings-screen`). Nothing else in the queue depends on it except
   `pull-restore-sync`, and `training-pipeline` becomes per-user if it lands
   after this change (see caveat below). Implement first.
2. **`pull-restore-sync`** — explicitly builds on `multi-user-identity`
   (`require_user` scoping, session token, account sign-in triggering the
   pull). Implement immediately after `multi-user-identity`, in the same or
   the next session.
3. **`training-pipeline`** — builds on `server-sync` (the synced shots as the
   data basis). Server-only change (CLI + two endpoints + `models` registry).
   Implement after `multi-user-identity` so the pipeline and the
   `GET /api/model(s)` endpoints can be user-scoped from the start instead of
   being retrofitted — see caveat.
4. **`model-inference-app`** — builds on `training-pipeline` (the model
   contract and the download endpoints) and `app-core-game` (archived). App-
   only change. Implement last.

**`cloudflared-compose-service`** has no ordering constraint: it is already
implemented (all tasks checked, tunnel documented in README/AGENTS.md) and
touches neither app nor server code — archive it whenever convenient.

**`docker-hub-publishing`** is independent as well: no ordering constraint and
no app or server code dependency — it adds the distribution path
(`scripts/docker-push.sh`, `.github/workflows/docker-publish.yml`) and the
pull-based `docker-compose.pull.yml`. It builds only on work that is already
done: `docker-build-stamp-guard` (archived) supplies the stamp that a published
image must carry, and `cloudflared-compose-service` (implemented) supplies the
tunnel service the pull file repeats — neither constrains the order.

## Dependency graph

```
multi-user-identity ──► pull-restore-sync
        │
        └────────────► training-pipeline ──► model-inference-app

cloudflared-compose-service   (independent, already done)
docker-hub-publishing         (independent, builds on the stamp + tunnel service)
```

## Caveats

- **`training-pipeline` after `multi-user-identity`**: the training CLI reads
  the SQLite database directly and the model endpoints are currently
  unscoped in the proposal. Once `user_id` exists, training SHALL run per
  user (models are per user + club) and `GET /api/model/{club_id}` /
  `GET /api/models` SHALL be protected by `require_user` and return only the
  requesting user's models. If the pipeline is ever implemented *before*
  `multi-user-identity`, this scoping must be added when `multi-user-identity`
  lands. Implementing `multi-user-identity` first avoids the retrofit.
- **`pull-restore-sync` and sign-out**: sign-out in `multi-user-identity`
  clears local data; `pull-restore-sync` is what makes that data
  recoverable on the same or a new device. Keep them adjacent so the
  warn-then-discard sign-out promise ("re-pullable") is actually true.
- **E2E rule**: every change that touches app UI declares an `e2e-tests`
  delta and a task running `cd app && npm run test:e2e` green — that holds
  for `multi-user-identity`, `pull-restore-sync`, `training-pipeline` and
  `model-inference-app` alike.
