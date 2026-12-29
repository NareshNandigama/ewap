#!/usr/bin/env python3
"""Create and validate a private pre-migration backup on the Lightsail host."""

from datetime import datetime, timezone
import hashlib
import os
from pathlib import Path
import subprocess
import sys


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as archive:
        for block in iter(lambda: archive.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def verify_checksum(path: Path, checksum: Path) -> None:
    expected = checksum.read_text().strip().split()
    if len(expected) != 2 or expected[1] != path.name or expected[0] != sha256(path):
        raise RuntimeError("backup checksum verification failed")


def create_backup(install_root: Path, release: Path, now: datetime | None = None) -> Path:
    backups = install_root / "backups"
    backups.mkdir(mode=0o700, parents=True, exist_ok=True)
    os.chmod(backups, 0o700)
    timestamp = (now or datetime.now(timezone.utc)).strftime("%Y%m%dT%H%M%SZ")
    final = backups / f"ewap-{timestamp}.dump"
    temporary = backups / f".{final.name}.tmp"
    compose = [
        "docker", "compose", "--project-name", "ewap-local",
        "--env-file", str(install_root / ".env.stack-local"),
        "-f", str(release / "compose.local.yml"),
        "-f", str(release / "compose.release.json"),
    ]
    published = False
    try:
        with temporary.open("xb") as output:
            os.chmod(temporary, 0o600)
            subprocess.run(
                [*compose, "exec", "-T", "postgres", "pg_dump", "-U", "ewap_local", "-d", "ewap_local", "-Fc"],
                check=True, stdout=output,
            )
        if temporary.stat().st_size == 0:
            raise RuntimeError("pg_dump produced an empty archive")
        with temporary.open("rb") as source:
            subprocess.run(
                [*compose, "exec", "-T", "postgres", "pg_restore", "--list"],
                check=True, stdin=source, stdout=subprocess.DEVNULL,
            )
        temporary.replace(final)
        published = True
        digest = sha256(final)
        checksum = final.with_suffix(".dump.sha256")
        checksum.write_text(f"{digest}  {final.name}\n")
        os.chmod(checksum, 0o600)
        verify_checksum(final, checksum)
    except Exception:
        temporary.unlink(missing_ok=True)
        if published:
            final.unlink(missing_ok=True)
            final.with_suffix(".dump.sha256").unlink(missing_ok=True)
        raise
    archives = sorted(backups.glob("ewap-*.dump"), reverse=True)
    for expired in archives[3:]:
        expired.unlink()
        expired.with_suffix(".dump.sha256").unlink(missing_ok=True)
    return final


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("usage: lightsail-backup.py INSTALL_ROOT RELEASE")
    result = create_backup(Path(sys.argv[1]), Path(sys.argv[2]))
    print(f"Created validated pre-migration backup {result}")
