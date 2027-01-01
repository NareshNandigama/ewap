from datetime import datetime, timezone
import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import unittest
from unittest.mock import patch

from scripts.lightsail_backup import create_backup, ensure_free_space, verify_checksum


class LightsailBackupTest(unittest.TestCase):
    def test_validates_checksums_and_retains_three_archives(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            release = root / "release"
            release.mkdir()
            backups = root / "backups"
            backups.mkdir()
            for day in range(1, 4):
                old = backups / f"ewap-2026010{day}T000000Z.dump"
                old.write_bytes(b"old")
                old.with_suffix(".dump.sha256").write_text("old")

            def command(args, **kwargs):
                if "pg_dump" in args:
                    kwargs["stdout"].write(b"archive")
                elif "pg_restore" in args:
                    self.assertEqual(kwargs["stdin"].read(), b"archive")

            with patch("scripts.lightsail_backup.subprocess.run", side_effect=command):
                result = create_backup(
                    root, release, datetime(2026, 1, 4, tzinfo=timezone.utc)
                )
            self.assertEqual(result.read_bytes(), b"archive")
            self.assertEqual(result.stat().st_mode & 0o777, 0o600)
            checksum = result.with_suffix(".dump.sha256").read_text()
            self.assertEqual(checksum, f"{hashlib.sha256(b'archive').hexdigest()}  {result.name}\n")
            self.assertEqual(len(list(backups.glob("*.dump"))), 3)

    def test_removes_partial_archive_when_validation_fails(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            release = root / "release"
            release.mkdir()

            def command(args, **kwargs):
                if "pg_dump" in args:
                    kwargs["stdout"].write(b"archive")
                else:
                    raise subprocess.CalledProcessError(1, args)

            with patch("scripts.lightsail_backup.subprocess.run", side_effect=command):
                with self.assertRaises(subprocess.CalledProcessError):
                    create_backup(root, release)
            self.assertEqual(list((root / "backups").iterdir()), [])

    def test_rejects_tampered_archive_checksum(self):
        with TemporaryDirectory() as directory:
            archive = Path(directory, "ewap.dump")
            checksum = archive.with_suffix(".dump.sha256")
            archive.write_bytes(b"original")
            checksum.write_text(f"{hashlib.sha256(b'original').hexdigest()}  {archive.name}\n")
            archive.write_bytes(b"tampered")
            with self.assertRaisesRegex(RuntimeError, "checksum verification failed"):
                verify_checksum(archive, checksum)

    def test_rejects_low_disk_space_before_backup(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            with patch("scripts.lightsail_backup.os.statvfs") as statvfs:
                statvfs.return_value.f_bavail = 1
                statvfs.return_value.f_frsize = 4096
                with self.assertRaisesRegex(RuntimeError, "insufficient free space"):
                    ensure_free_space(root, minimum_bytes=4096 * 2)


if __name__ == "__main__":
    unittest.main()
