"""Miss weighting with Laplace smoothing and the exploration mix.

The model answers one question: *which distance should be announced next more
often?* A distance the player misses frequently gets a higher weight. The
transparent v1 implementation is a histogram over the integer target distances
the club was actually played at (design decision 1):

1. **Miss marking** – a shot is a miss when the absolute deviation between
   actual and target distance is greater than the threshold (default 5 m).
2. **Miss rate per distance** – every integer target distance in the observed
   range counts its plays and misses; distances in that range that were never
   played stay in the histogram with zero plays.
3. **Laplace smoothing** – ``weight_d ∝ (misses_d + α) / (plays_d + 2α)`` with
   α = 1. The smoothing keeps unplayed distances at a residual weight, so a
   club with little data approaches the uniform distribution instead of
   producing zeros (spec: "unplayed distance keeps residual weight").
4. **Normalization** – the weights sum to 1.
5. **Exploration mix** – ``(1 − ε) · weighted + ε · uniform`` guarantees that
   every distance keeps at least ``ε / N``, so a high weight never starves the
   rest of the range completely.

Everything is deterministic: identical shots and parameters produce identical
weights (no randomness, no dict-order dependence).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence

from server.training.data import Shot

#: Laplace smoothing constant α (design decision 2).
ALPHA = 1.0


@dataclass(frozen=True)
class Distribution:
    """A trained per-distance distribution plus the counts behind it.

    ``distances`` are consecutive integer meters, ``weights`` sum to 1 and
    ``plays``/``misses`` are the raw observations per distance (used for the
    ClearML metrics and the human-readable CLI output).
    """

    distances: tuple[int, ...]
    weights: tuple[float, ...]
    plays: tuple[int, ...]
    misses: tuple[int, ...]

    @property
    def sample_count(self) -> int:
        return sum(self.plays)

    @property
    def miss_rate(self) -> float:
        """Share of all shots that missed, ``0.0`` for an empty distribution."""

        total = self.sample_count
        return sum(self.misses) / total if total else 0.0

    def __len__(self) -> int:
        return len(self.distances)


def is_miss(shot: Shot, threshold: float) -> bool:
    """A shot missed when it deviates by more than ``threshold`` meters."""

    return abs(shot.actual - shot.target) > threshold


def build_distribution(
    shots: Sequence[Shot],
    *,
    threshold: float,
    epsilon: float,
    alpha: float = ALPHA,
) -> Distribution:
    """Weight ``shots`` by miss frequency and mix in exploration.

    Raises ``ValueError`` for an empty shot list (the caller enforces the
    minimum sample count first) and for an epsilon outside ``[0, 1)``.
    """

    if not shots:
        raise ValueError("cannot build a distribution from zero shots")
    if not 0.0 <= epsilon < 1.0:
        raise ValueError("epsilon must be in [0, 1), got {value!r}".format(value=epsilon))

    distances, plays, misses = distance_counts(shots, threshold)
    weights = smoothed_weights(plays, misses, alpha=alpha)
    weights = exploration_mix(weights, epsilon)
    return Distribution(
        distances=tuple(distances),
        weights=tuple(weights),
        plays=tuple(plays),
        misses=tuple(misses),
    )


def distance_counts(
    shots: Sequence[Shot], threshold: float
) -> tuple[list[int], list[int], list[int]]:
    """Plays and misses per integer distance over the observed target range.

    The grid spans the smallest to the largest rounded target, so a gap between
    two played distances (e.g. 80 m and 100 m) is part of the model with zero
    plays instead of disappearing.
    """

    targets = [shot.target for shot in shots]
    low, high = min(targets), max(targets)
    distances = list(range(low, high + 1))
    plays = [0] * len(distances)
    misses = [0] * len(distances)

    for shot in shots:
        index = shot.target - low
        plays[index] += 1
        if is_miss(shot, threshold):
            misses[index] += 1
    return distances, plays, misses


def smoothed_weights(
    plays: Sequence[int], misses: Sequence[int], *, alpha: float = ALPHA
) -> list[float]:
    """Normalized Laplace-smoothed miss rates ``(misses + α) / (plays + 2α)``.

    With α = 1 an unplayed distance contributes ``1/2`` before normalization –
    larger than zero, so it keeps a residual weight.
    """

    if len(plays) != len(misses):
        raise ValueError("plays and misses must have the same length")
    raw = [(miss + alpha) / (played + 2.0 * alpha) for played, miss in zip(plays, misses)]
    total = sum(raw)
    return [value / total for value in raw]


def exploration_mix(weights: Sequence[float], epsilon: float) -> list[float]:
    """``(1 − ε) · weights + ε · uniform`` over ``len(weights)`` distances.

    A pure weighted distribution (``epsilon=0``) is returned unchanged; the
    result also sums to 1 because both inputs do.
    """

    if not 0.0 <= epsilon < 1.0:
        raise ValueError("epsilon must be in [0, 1), got {value!r}".format(value=epsilon))
    count = len(weights)
    if count == 0:
        return []
    uniform = 1.0 / count
    return [(1.0 - epsilon) * weight + epsilon * uniform for weight in weights]
