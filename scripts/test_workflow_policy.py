#!/usr/bin/env python3
"""Fail CI when a workflow executes mutable third-party action code."""

from pathlib import Path
import re


WORKFLOWS = Path(__file__).resolve().parents[1] / ".github" / "workflows"
USES = re.compile(r"^\s*(?:-\s*)?uses:\s*([^#\s]+)", re.MULTILINE)
COMMIT = re.compile(r"^[0-9a-f]{40}$")


def violations(workflows: Path = WORKFLOWS) -> list[str]:
    failures: list[str] = []
    for workflow in sorted(workflows.glob("*.y*ml")):
        text = workflow.read_text()
        if "pull_request_target:" in text:
            failures.append(f"{workflow.name}: pull_request_target is forbidden")
        for reference in USES.findall(text):
            if reference.startswith("./"):
                continue
            action, separator, version = reference.rpartition("@")
            if not separator or not action or not COMMIT.fullmatch(version):
                failures.append(f"{workflow.name}: mutable action reference {reference}")
    publisher = workflows / "publish-images.yml"
    if publisher.exists():
        text = publisher.read_text()
        for marker in ("--sbom=true", "--provenance=mode=max", "verify_image_attestations.py"):
            if marker not in text:
                failures.append(f"publish-images.yml: missing build attestation requirement {marker}")
        if 'attestations: ["sbom", "slsa-provenance"]' not in text:
            failures.append("publish-images.yml: deployment manifest does not record verified attestations")
    health = workflows / "lightsail-health.yml"
    if health.exists():
        health_text = health.read_text()
        if "verify-lightsail-release.mjs" not in health_text:
            failures.append("lightsail-health.yml: missing authenticated public demo verification")
        if "contents: read" not in health_text:
            failures.append("lightsail-health.yml: checkout permission is not explicit")
        if "group: lightsail-health" not in health_text:
            failures.append("lightsail-health.yml: scheduled runs lack concurrency protection")
    return failures


if __name__ == "__main__":
    problems = violations()
    if problems:
        raise SystemExit("\n".join(problems))
    print("Workflow policy passed: external actions are pinned to commit SHAs.")
