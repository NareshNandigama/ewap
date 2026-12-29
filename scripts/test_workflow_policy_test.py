from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts.test_workflow_policy import violations


class WorkflowPolicyTest(unittest.TestCase):
    def scan(self, content: str) -> list[str]:
        with TemporaryDirectory() as directory:
            Path(directory, "test.yml").write_text(content)
            return violations(Path(directory))

    def test_accepts_commit_pin_and_local_workflow(self):
        sha = "a" * 40
        self.assertEqual(
            [],
            self.scan(f"steps:\n  - uses: actions/checkout@{sha}\nuses: ./.github/workflows/ci.yml\n"),
        )

    def test_rejects_mutable_tag(self):
        self.assertEqual(
            ["test.yml: mutable action reference actions/checkout@v6"],
            self.scan("steps:\n  - uses: actions/checkout@v6\n"),
        )

    def test_rejects_pull_request_target(self):
        self.assertEqual(
            ["test.yml: pull_request_target is forbidden"],
            self.scan("on:\n  pull_request_target:\n"),
        )

    def test_requires_release_image_attestations(self):
        with TemporaryDirectory() as directory:
            Path(directory, "publish-images.yml").write_text(
                "run: docker buildx build --sbom=true .\n"
            )

    def test_requires_authenticated_health_verification(self):
        with TemporaryDirectory() as directory:
            Path(directory, "publish-images.yml").write_text(
                "run: docker buildx build --sbom=true --provenance=mode=max\n"
            )
            Path(directory, "lightsail-health.yml").write_text("run: curl health\n")
            failures = violations(Path(directory))
            self.assertIn(
                "lightsail-health.yml: missing authenticated public demo verification",
                failures,
            )


if __name__ == "__main__":
    unittest.main()
