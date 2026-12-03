"""Export, registry, ClearML capsule and the ``train`` CLI end to end."""

from __future__ import annotations

import json
import logging
from pathlib import Path

import pytest

import server.env as env_module
from server.db import IMPLICIT_USER_ID, Storage
from server.training import clearml_log, pipeline
from server.training.cli import main
from server.training.exporter import (
    EXPORTERS,
    UnknownFormatError,
    get_exporter,
)
from training_support import carry_pattern, seed_club

MODEL_FIELDS = {
    "club_id",
    "club_name",
    "unit",
    "threshold",
    "epsilon",
    "generated_at",
    "sample_count",
    "weights",
}


@pytest.fixture
def seeded(storage) -> Storage:
    """One club with 30 Carry shots (15 missed at 80 m, 15 hit at 90 m)."""

    seed_club(
        storage,
        club_id="club-1",
        club_name="SW",
        shots=[(80, 60)] * 15 + [(90, 89)] * 15,
    )
    return storage


def models_dir(tmp_path) -> Path:
    return tmp_path / "models"


def test_export_writes_the_artifact_and_registers_it(seeded, tmp_path) -> None:
    outcome = pipeline.train_user(
        seeded,
        user_id=IMPLICIT_USER_ID,
        email="implicit@invalid",
        models_dir=models_dir(tmp_path),
    )

    assert len(outcome.clubs) == 1
    club = outcome.clubs[0]
    assert club.trained
    path = club.model_path
    assert path.is_file()
    assert path.parent == (models_dir(tmp_path) / IMPLICIT_USER_ID / "club-1").resolve()
    assert path.suffix == ".json"

    model = json.loads(path.read_text(encoding="utf-8"))
    assert set(model) == MODEL_FIELDS
    assert model["club_id"] == "club-1"
    assert model["club_name"] == "SW"
    assert model["unit"] == "m"
    assert model["threshold"] == 5.0
    assert model["epsilon"] == 0.15
    assert model["sample_count"] == 30
    assert model["weights"][0]["distance"] == 80
    assert model["weights"][-1]["distance"] == 90
    assert sum(entry["weight"] for entry in model["weights"]) == pytest.approx(1.0)
    # The missed distance carries the higher weight.
    weights = {entry["distance"]: entry["weight"] for entry in model["weights"]}
    assert weights[80] > weights[90]

    entry = seeded.get_model("club-1", user_id=IMPLICIT_USER_ID)
    assert entry is not None
    assert entry["path"] == str(path)
    assert entry["format"] == "json"
    assert entry["generated_at"] == model["generated_at"]
    assert entry["sample_count"] == 30
    assert entry["threshold"] == 5.0
    assert entry["epsilon"] == 0.15
    assert entry["club_name"] == "SW"


def test_unknown_format_is_rejected_before_writing(seeded, tmp_path) -> None:
    with pytest.raises(UnknownFormatError, match="onnx"):
        get_exporter("onnx")

    with pytest.raises(UnknownFormatError):
        pipeline.train_users(
            seeded,
            seeded.all_users(),
            models_dir=models_dir(tmp_path),
            format="onnx",
        )

    assert not models_dir(tmp_path).exists()
    assert seeded.get_model("club-1", user_id=IMPLICIT_USER_ID) is None


def test_cli_rejects_an_unknown_format(seeded, tmp_path, capsys) -> None:
    with pytest.raises(SystemExit) as exit_info:
        main(
            [
                "--db",
                str(seeded.db_path),
                "--models-dir",
                str(models_dir(tmp_path)),
                "--format",
                "onnx",
            ]
        )

    assert exit_info.value.code == 2
    assert not models_dir(tmp_path).exists()


def test_registry_and_files_are_per_user(storage, tmp_path) -> None:
    alice, _created = storage.get_or_create_user("alice@example.com")
    bob, _created = storage.get_or_create_user("bob@example.com")
    seed_club(
        storage,
        user_id=alice["id"],
        club_id="club-1",
        club_name="SW",
        shots=carry_pattern(30, 80, 78),
    )
    seed_club(
        storage,
        user_id=bob["id"],
        club_id="club-1",
        club_name="SW",
        shots=carry_pattern(30, 90, 88),
    )

    alice_outcome = pipeline.train_user(
        storage,
        user_id=alice["id"],
        email=alice["email"],
        models_dir=models_dir(tmp_path),
    )
    bob_outcome = pipeline.train_user(
        storage,
        user_id=bob["id"],
        email=bob["email"],
        models_dir=models_dir(tmp_path),
    )

    alice_entry = storage.get_model("club-1", user_id=alice["id"])
    bob_entry = storage.get_model("club-1", user_id=bob["id"])
    # Same client-generated club id, two isolated registry rows and files.
    assert alice_entry["path"] != bob_entry["path"]
    assert Path(alice_entry["path"]).is_file()
    assert Path(bob_entry["path"]).is_file()
    assert IMPLICIT_USER_ID not in alice_entry["path"]
    assert alice["id"] in alice_entry["path"]
    assert bob["id"] in bob_entry["path"]
    assert alice_outcome.clubs[0].model_path == Path(alice_entry["path"])
    assert bob_outcome.clubs[0].model_path == Path(bob_entry["path"])
    # Each model was trained on its owner's data.
    assert (
        json.loads(Path(alice_entry["path"]).read_text(encoding="utf-8"))["sample_count"]
        == 30
    )
    assert [club["club_id"] for club in storage.models_for_user(alice["id"])] == ["club-1"]


def test_two_runs_produce_identical_weights(seeded, tmp_path) -> None:
    first = pipeline.train_user(
        seeded,
        user_id=IMPLICIT_USER_ID,
        email="implicit@invalid",
        models_dir=models_dir(tmp_path),
        generated_at="2026-12-01T10:00:00.000001+00:00",
    )
    second = pipeline.train_user(
        seeded,
        user_id=IMPLICIT_USER_ID,
        email="implicit@invalid",
        models_dir=models_dir(tmp_path),
        generated_at="2026-12-01T10:00:00.000002+00:00",
    )

    first_model = json.loads(first.clubs[0].model_path.read_text(encoding="utf-8"))
    second_model = json.loads(second.clubs[0].model_path.read_text(encoding="utf-8"))

    assert first_model["weights"] == second_model["weights"]
    # Both artifacts are kept; the registry points at the newer one.
    assert first.clubs[0].model_path != second.clubs[0].model_path
    assert seeded.get_model("club-1", user_id=IMPLICIT_USER_ID)["path"] == str(
        second.clubs[0].model_path
    )


def test_training_succeeds_without_clearml(seeded, tmp_path, monkeypatch, caplog) -> None:
    def missing_package() -> None:
        raise ImportError("No module named 'clearml'")

    monkeypatch.setattr(clearml_log, "_import_clearml", missing_package)

    with caplog.at_level(logging.WARNING):
        code = main(
            ["--db", str(seeded.db_path), "--models-dir", str(models_dir(tmp_path))]
        )

    assert code == 0
    assert any(
        "ClearML is not installed" in record.getMessage() for record in caplog.records
    )
    entry = seeded.get_model("club-1", user_id=IMPLICIT_USER_ID)
    assert entry is not None
    assert Path(entry["path"]).is_file()


def test_clearml_can_be_switched_off(seeded, tmp_path, monkeypatch, caplog) -> None:
    class DisabledEnv:
        WEDGE_CLEARML = False

    monkeypatch.setattr(env_module, "ENV", DisabledEnv())

    def must_not_be_imported() -> None:
        raise AssertionError("ClearML must not be imported when WEDGE_CLEARML=0")

    monkeypatch.setattr(clearml_log, "_import_clearml", must_not_be_imported)

    with caplog.at_level(logging.INFO):
        code = main(
            ["--db", str(seeded.db_path), "--models-dir", str(models_dir(tmp_path))]
        )

    assert code == 0
    assert any("WEDGE_CLEARML=0" in record.getMessage() for record in caplog.records)
    assert seeded.get_model("club-1", user_id=IMPLICIT_USER_ID) is not None


def test_club_below_the_minimum_is_skipped(storage, tmp_path, capsys) -> None:
    seed_club(storage, club_id="club-1", club_name="SW", shots=carry_pattern(12, 80, 78))

    code = main(["--db", str(storage.db_path), "--models-dir", str(models_dir(tmp_path))])

    assert code == 0
    output = capsys.readouterr().out
    assert "skipped SW (club-1) - only 12 Carry shots, at least 30 required" in output
    assert "0 model(s) trained, 1 club(s) skipped" in output
    assert not models_dir(tmp_path).exists()
    assert storage.get_model("club-1", user_id=IMPLICIT_USER_ID) is None


def test_cli_min_samples_override_trains_a_small_club(storage, tmp_path) -> None:
    seed_club(storage, club_id="club-1", club_name="SW", shots=carry_pattern(12, 80, 78))

    code = main(
        [
            "--db",
            str(storage.db_path),
            "--models-dir",
            str(models_dir(tmp_path)),
            "--min-samples",
            "10",
        ]
    )

    assert code == 0
    entry = storage.get_model("club-1", user_id=IMPLICIT_USER_ID)
    assert entry is not None
    assert entry["sample_count"] == 12


def test_cli_reports_users_without_carry_data(storage, tmp_path, capsys) -> None:
    storage.get_or_create_user("empty@example.com")

    code = main(["--db", str(storage.db_path), "--models-dir", str(models_dir(tmp_path))])

    assert code == 0
    output = capsys.readouterr().out
    assert "empty@example.com: no Carry shots stored" in output
    assert "implicit@invalid: no Carry shots stored" in output
    assert "0 model(s) trained" in output
    assert "2 user(s) without Carry shots" in output


def test_cli_trains_one_user_by_email(storage, tmp_path, capsys) -> None:
    alice, _created = storage.get_or_create_user("alice@example.com")
    bob, _created = storage.get_or_create_user("bob@example.com")
    seed_club(
        storage,
        user_id=alice["id"],
        club_id="alice-club",
        club_name="SW",
        shots=carry_pattern(30, 80, 78),
    )
    seed_club(
        storage,
        user_id=bob["id"],
        club_id="bob-club",
        club_name="7 iron",
        shots=carry_pattern(30, 90, 88),
    )

    code = main(
        [
            "--db",
            str(storage.db_path),
            "--models-dir",
            str(models_dir(tmp_path)),
            "--user",
            "alice@example.com",
        ]
    )

    assert code == 0
    assert storage.get_model("alice-club", user_id=alice["id"]) is not None
    assert storage.get_model("bob-club", user_id=bob["id"]) is None
    output = capsys.readouterr().out
    assert "alice@example.com: trained SW (alice-club)" in output
    assert "bob@example.com" not in output


def test_cli_trains_one_user_by_id(storage, tmp_path) -> None:
    alice, _created = storage.get_or_create_user("alice@example.com")
    seed_club(
        storage,
        user_id=alice["id"],
        club_id="alice-club",
        club_name="SW",
        shots=carry_pattern(30, 80, 78),
    )

    code = main(
        [
            "--db",
            str(storage.db_path),
            "--models-dir",
            str(models_dir(tmp_path)),
            "--user",
            alice["id"],
        ]
    )

    assert code == 0
    assert storage.get_model("alice-club", user_id=alice["id"]) is not None


def test_cli_trains_all_users_by_default(storage, tmp_path) -> None:
    alice, _created = storage.get_or_create_user("alice@example.com")
    bob, _created = storage.get_or_create_user("bob@example.com")
    seed_club(
        storage,
        user_id=alice["id"],
        club_id="alice-club",
        club_name="SW",
        shots=carry_pattern(30, 80, 78),
    )
    seed_club(
        storage,
        user_id=bob["id"],
        club_id="bob-club",
        club_name="7 iron",
        shots=carry_pattern(30, 90, 88),
    )

    code = main(["--db", str(storage.db_path), "--models-dir", str(models_dir(tmp_path))])

    assert code == 0
    assert storage.get_model("alice-club", user_id=alice["id"]) is not None
    assert storage.get_model("bob-club", user_id=bob["id"]) is not None


def test_cli_explicit_all_users_flag(storage, tmp_path) -> None:
    seed_club(storage, club_id="club-1", club_name="SW", shots=carry_pattern(30, 80, 78))

    code = main(
        [
            "--db",
            str(storage.db_path),
            "--models-dir",
            str(models_dir(tmp_path)),
            "--all-users",
        ]
    )

    assert code == 0
    assert storage.get_model("club-1", user_id=IMPLICIT_USER_ID) is not None


def test_cli_club_filter_by_name(storage, tmp_path) -> None:
    seed_club(storage, club_id="club-1", club_name="SW", shots=carry_pattern(30, 80, 78))
    seed_club(storage, club_id="club-2", club_name="7 iron", shots=carry_pattern(30, 90, 88))

    code = main(
        [
            "--db",
            str(storage.db_path),
            "--models-dir",
            str(models_dir(tmp_path)),
            "--club",
            "7 iron",
        ]
    )

    assert code == 0
    assert storage.get_model("club-1", user_id=IMPLICIT_USER_ID) is None
    assert storage.get_model("club-2", user_id=IMPLICIT_USER_ID) is not None


def test_cli_unknown_club_exits_2(storage, tmp_path, capsys) -> None:
    seed_club(storage, club_id="club-1", club_name="SW", shots=carry_pattern(30, 80, 78))

    code = main(
        [
            "--db",
            str(storage.db_path),
            "--models-dir",
            str(models_dir(tmp_path)),
            "--club",
            "putter",
        ]
    )

    assert code == 2
    assert "unknown club 'putter'" in capsys.readouterr().err
    assert not models_dir(tmp_path).exists()


def test_cli_unknown_user_exits_2(storage, tmp_path, capsys) -> None:
    code = main(
        [
            "--db",
            str(storage.db_path),
            "--models-dir",
            str(models_dir(tmp_path)),
            "--user",
            "nobody@example.com",
        ]
    )

    assert code == 2
    assert "unknown user: nobody@example.com" in capsys.readouterr().err


def test_cli_missing_database_exits_2(tmp_path, capsys) -> None:
    code = main(["--db", str(tmp_path / "missing.db")])

    assert code == 2
    assert "database not found" in capsys.readouterr().err
    assert not (tmp_path / "missing.db").exists()


def test_cli_rejects_user_and_all_users(tmp_path) -> None:
    with pytest.raises(SystemExit) as exit_info:
        main(["--user", "a@example.com", "--all-users"])

    assert exit_info.value.code == 2


@pytest.mark.parametrize(
    "arguments",
    [
        ["--threshold", "0"],
        ["--threshold", "abc"],
        ["--epsilon", "1"],
        ["--epsilon", "-0.1"],
        ["--min-samples", "0"],
    ],
)
def test_cli_rejects_invalid_parameters(seeded, tmp_path, arguments) -> None:
    with pytest.raises(SystemExit) as exit_info:
        main(["--db", str(seeded.db_path)] + arguments)

    assert exit_info.value.code == 2


def test_exporter_registry_has_a_json_format() -> None:
    assert "json" in EXPORTERS
    assert get_exporter("json").extension == "json"
