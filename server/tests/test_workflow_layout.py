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


def test_publish_workflow_does_not_bake_the_privacy_identity() -> None:
    """Published images must stay identity-neutral.

    The controller identity is runtime server configuration served at
    ``/api/legal-config``; pull-only self-hosters set it in their host ``.env``
    without rebuilding. A build arg or Actions variable in the publish workflow
    would bake the maintainer's identity into the public images again.
    """

    code = "\n".join(
        line
        for line in WORKFLOW.read_text(encoding="utf-8").splitlines()
        if not line.lstrip().startswith("#")
    )

    assert "WEDGE_LEGAL" not in code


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
