import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts.lightsail_runtime_preflight import SECRET_KEYS, validate_runtime_env


def valid_content() -> str:
    secrets = "".join(f"{key}={'a' * 32}\n" for key in sorted(SECRET_KEYS))
    return secrets + "EWAP_PUBLIC_ORIGIN=https://demo.example\n"


class LightsailRuntimePreflightTest(unittest.TestCase):
    def test_accepts_private_complete_configuration(self):
        with TemporaryDirectory() as directory:
            path = Path(directory, "runtime.env")
            path.write_text(valid_content())
            os.chmod(path, 0o600)
            self.assertEqual([], validate_runtime_env(path))

    def test_rejects_symlink_and_public_permissions(self):
        with TemporaryDirectory() as directory:
            target = Path(directory, "target.env")
            target.write_text(valid_content())
            os.chmod(target, 0o644)
            link = Path(directory, "runtime.env")
            link.symlink_to(target)
            self.assertEqual(
                ["Runtime environment file must not be a symlink"],
                validate_runtime_env(link),
            )
            self.assertEqual(
                ["Runtime environment file grants group or other access"],
                validate_runtime_env(target),
            )

    def test_reports_missing_short_duplicate_and_unsafe_origin(self):
        with TemporaryDirectory() as directory:
            path = Path(directory, "runtime.env")
            path.write_text(
                "EWAP_DB_PASSWORD=short\n"
                "EWAP_DB_PASSWORD=also-short\n"
                "EWAP_PUBLIC_ORIGIN=https://user:pass@demo.example/path\n"
            )
            os.chmod(path, 0o600)
            failures = validate_runtime_env(path)
            self.assertIn("Runtime environment contains duplicate keys: EWAP_DB_PASSWORD", failures)
            self.assertTrue(any(item.startswith("Runtime environment is missing required keys:") for item in failures))
            self.assertEqual(
                "Runtime environment contains short secrets: EWAP_DB_PASSWORD",
                next(item for item in failures if "short secrets" in item),
            )
            self.assertTrue(any(item.startswith("EWAP_PUBLIC_ORIGIN must be") for item in failures))


if __name__ == "__main__":
    unittest.main()
