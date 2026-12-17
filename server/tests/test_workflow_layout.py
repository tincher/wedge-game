"""Guard the single-source workflow placement.

Gitea Actions reads the first existing directory of its ``WORKFLOW_DIRS``
setting (default ``.gitea/workflows,.github/workflows``). With no
``.gitea/workflows/`` in the repository, Gitea runs the workflow from
``.github/workflows/`` – the same file GitHub reads. The moment any file lands
in ``.gitea/workflows/``, Gitea silently stops reading ``.github/workflows/``
and a second, drifting copy becomes the executed one.

This test keeps the placement honest without Docker, network or a runner, next
to ``test_compose_container_values.py`` (same read-the-repo-root precedent).
"""

from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = REPO_ROOT / ".github" / "workflows" / "docker-publish.yml"
GITEA_DIR = REPO_ROOT / ".gitea" / "workflows"


def test_publish_workflow_exists_once() -> None:
    assert WORKFLOW.is_file()
    assert WORKFLOW.read_text(encoding="utf-8").strip()


def test_workflow_calls_the_project_scripts() -> None:
    code = "\n".join(
        line
        for line in WORKFLOW.read_text(encoding="utf-8").splitlines()
        if not line.lstrip().startswith("#")
    )

    assert "sh scripts/docker-build.sh" in code
    assert "sh scripts/docker-push.sh" in code
    # A published image must always be stamped (see check-build-stamp.sh).
    assert "WEDGE_ALLOW_UNSTAMPED" not in code
    # Push-only: no deployment step in CI.
    assert "docker compose" not in code


def test_workflow_passes_legal_identity_from_actions_variables() -> None:
    """The privacy notice identity is baked at build time and never committed.

    The publish workflow must forward every ``WEDGE_LEGAL_*`` name from the
    repository Actions variables into the stamped build; the build guard in
    app/Dockerfile then aborts when one is unset instead of publishing
    placeholders under a configured repository.
    """

    code = "\n".join(
        line
        for line in WORKFLOW.read_text(encoding="utf-8").splitlines()
        if not line.lstrip().startswith("#")
    )

    for key in (
        "WEDGE_LEGAL_NAME",
        "WEDGE_LEGAL_STREET",
        "WEDGE_LEGAL_POSTAL_CODE",
        "WEDGE_LEGAL_CITY",
        "WEDGE_LEGAL_COUNTRY",
        "WEDGE_LEGAL_EMAIL",
        "WEDGE_LEGAL_UPDATED",
    ):
        assert f"vars.{key}" in code


def test_workflow_has_no_namespace_fallback() -> None:
    """DOCKERHUB_NAMESPACE is required; a literal default would hide a
    misconfigured CI setup and publish into an unforeseen account."""

    code = "\n".join(
        line
        for line in WORKFLOW.read_text(encoding="utf-8").splitlines()
        if not line.lstrip().startswith("#")
    )

    assert "vars.DOCKERHUB_NAMESPACE" in code
    assert "bigmcjoe" not in code


def test_no_gitea_workflow_directory_shadows_the_github_copy() -> None:
    if not GITEA_DIR.exists():
        return

    mirror = GITEA_DIR / WORKFLOW.name
    assert mirror.is_file(), (
        "'.gitea/workflows/' exists but does not mirror "
        f"'{WORKFLOW.relative_to(REPO_ROOT)}'. Gitea reads only the first "
        "existing WORKFLOW_DIRS entry, so .github/workflows/ would be "
        "shadowed. Mirror the file byte-identically or remove the directory."
    )
    assert mirror.read_bytes() == WORKFLOW.read_bytes(), (
        "'.gitea/workflows/docker-publish.yml' drifted from "
        "'.github/workflows/docker-publish.yml'. Gitea executes the former "
        "once the directory exists; keep them byte-identical or delete the "
        "directory."
    )
    assert [entry.name for entry in GITEA_DIR.iterdir() if entry.is_file()] == [
        WORKFLOW.name
    ], (
        "'.gitea/workflows/' must not contain further workflow files – Gitea "
        "would read them instead of .github/workflows/."
    )
