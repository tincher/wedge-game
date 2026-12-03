"""Miss weighting: threshold, Laplace smoothing, unplayed distances, exploration."""

from __future__ import annotations

import pytest

from server.training.data import Shot
from server.training.weights import (
    build_distribution,
    distance_counts,
    exploration_mix,
    is_miss,
    smoothed_weights,
)


def shot(target: int, actual: int) -> Shot:
    return Shot(target=target, actual=actual)


def test_threshold_is_strict() -> None:
    # Exactly on the threshold is still a hit; above it is a miss.
    assert not is_miss(shot(80, 85), 5.0)
    assert not is_miss(shot(80, 75), 5.0)
    assert is_miss(shot(80, 86), 5.0)
    assert is_miss(shot(80, 74), 5.0)


def test_hand_example_matches_to_six_decimals() -> None:
    # 60 m: 3 plays, 2 misses -> (2+1)/(3+2) = 0.6
    # 61 m: 1 play, 1 miss  -> (1+1)/(1+2) = 2/3
    shots = [shot(60, 40), shot(60, 40), shot(60, 58), shot(61, 80)]

    distribution = build_distribution(shots, threshold=5.0, epsilon=0.0)

    assert distribution.distances == (60, 61)
    assert distribution.plays == (3, 1)
    assert distribution.misses == (2, 1)
    assert [round(weight, 6) for weight in distribution.weights] == [0.473684, 0.526316]
    assert distribution.miss_rate == pytest.approx(0.75)


def test_counts_span_the_observed_range_including_gaps() -> None:
    shots = [shot(80, 80), shot(100, 100)]

    distances, plays, misses = distance_counts(shots, threshold=5.0)

    assert distances == list(range(80, 101))
    assert len(distances) == 21
    assert plays[0] == 1 and plays[-1] == 1
    assert sum(plays) == 2
    # The 19 unplayed distances between 80 and 100 are part of the grid.
    assert plays[1:20] == [0] * 19
    assert misses == [0] * 21


def test_unplayed_distance_keeps_a_positive_weight() -> None:
    shots = [shot(80, 80)] * 5 + [shot(100, 100)] * 5

    distribution = build_distribution(shots, threshold=5.0, epsilon=0.0)

    gap_weights = [
        weight
        for distance, weight in zip(distribution.distances, distribution.weights)
        if 81 <= distance <= 99
    ]
    assert len(gap_weights) == 19
    assert min(gap_weights) > 0.0
    # Laplace with alpha = 1: the unplayed distance contributes 1/2 before
    # normalization - weightier than a played distance without any miss (1/3).
    unplayed = gap_weights[0]
    played_hit = distribution.weights[distribution.distances.index(80)]
    assert unplayed > played_hit


def test_higher_miss_rate_yields_a_higher_weight() -> None:
    # 80 m missed in 7 of 10 shots, 100 m missed in 2 of 10.
    shots = (
        [shot(80, 40)] * 7
        + [shot(80, 80)] * 3
        + [shot(100, 60)] * 2
        + [shot(100, 100)] * 8
    )

    distribution = build_distribution(shots, threshold=5.0, epsilon=0.0)
    weights = dict(zip(distribution.distances, distribution.weights))

    assert weights[80] > weights[100]


def test_weights_sum_to_one() -> None:
    shots = [shot(80, 40), shot(80, 80), shot(90, 90)]

    distribution = build_distribution(shots, threshold=5.0, epsilon=0.15)

    assert sum(distribution.weights) == pytest.approx(1.0, abs=1e-12)
    assert distribution.sample_count == 3


def test_exploration_floor_is_epsilon_over_distance_count() -> None:
    shots = [shot(80, 40)] * 20 + [shot(100, 100)] * 5

    distribution = build_distribution(shots, threshold=5.0, epsilon=0.15)

    floor = 0.15 / len(distribution.distances)
    assert min(distribution.weights) >= floor - 1e-12
    assert sum(distribution.weights) == pytest.approx(1.0, abs=1e-12)


def test_exploration_mix_formula() -> None:
    assert exploration_mix([1.0], 0.0) == [1.0]
    assert exploration_mix([0.5, 0.5], 0.25) == pytest.approx([0.5, 0.5])
    assert exploration_mix([1.0, 0.0], 0.5) == pytest.approx([0.75, 0.25])
    assert sum(exploration_mix([0.9, 0.1], 0.15)) == pytest.approx(1.0)


def test_smoothed_weights_are_normalized_laplace_rates() -> None:
    weights = smoothed_weights([3, 1, 0], [2, 1, 0], alpha=1.0)

    # Raw rates: 3/5, 2/3, 1/2 - normalized in that ratio.
    raw = [3 / 5, 2 / 3, 1 / 2]
    total = sum(raw)
    assert weights == pytest.approx([value / total for value in raw])
    assert sum(weights) == pytest.approx(1.0)


@pytest.mark.parametrize("epsilon", [-0.1, 1.0, 1.5])
def test_invalid_epsilon_is_rejected(epsilon) -> None:
    with pytest.raises(ValueError, match="epsilon"):
        build_distribution([shot(80, 80)], threshold=5.0, epsilon=epsilon)


def test_empty_shot_list_is_rejected() -> None:
    with pytest.raises(ValueError, match="zero shots"):
        build_distribution([], threshold=5.0, epsilon=0.15)


def test_distribution_is_deterministic() -> None:
    shots = [shot(80, 40), shot(80, 80), shot(90, 70), shot(100, 100)]

    first = build_distribution(shots, threshold=5.0, epsilon=0.15)
    second = build_distribution(shots, threshold=5.0, epsilon=0.15)

    assert first == second
