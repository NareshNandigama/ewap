#!/usr/bin/env python3
"""Validate Lightsail runtime secrets without printing their values."""

from pathlib import Path
import stat
import sys
from urllib.parse import urlsplit


SECRET_KEYS = {
    "EWAP_DB_PASSWORD",
    "EWAP_BROKER_PASSWORD",
    "EWAP_JWT_SECRET",
    "EWAP_WORKER_KEY",
    "EWAP_AI_KEY",
    "EWAP_LOCAL_PASSWORD",
}
REQUIRED_KEYS = SECRET_KEYS | {"EWAP_PUBLIC_ORIGIN"}


def validate_runtime_env(path: Path) -> list[str]:
    failures: list[str] = []
    if path.is_symlink():
        return ["Runtime environment file must not be a symlink"]
    try:
        details = path.stat()
        content = path.read_text()
    except OSError:
        return ["Runtime environment file is unavailable"]
    if not stat.S_ISREG(details.st_mode):
        return ["Runtime environment path must be a regular file"]
    if stat.S_IMODE(details.st_mode) & 0o077:
        failures.append("Runtime environment file grants group or other access")

    values: dict[str, str] = {}
    duplicates: set[str] = set()
    for raw_line in content.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        key, separator, value = line.partition("=")
        if not separator or not key:
            failures.append("Runtime environment contains an invalid assignment")
            continue
        if key in values:
            duplicates.add(key)
        values[key] = value
    if duplicates:
        failures.append("Runtime environment contains duplicate keys: " + ", ".join(sorted(duplicates)))
    missing = sorted(key for key in REQUIRED_KEYS if not values.get(key))
    if missing:
        failures.append("Runtime environment is missing required keys: " + ", ".join(missing))
    weak = sorted(key for key in SECRET_KEYS if values.get(key) and len(values[key]) < 32)
    if weak:
        failures.append("Runtime environment contains short secrets: " + ", ".join(weak))

    origin = values.get("EWAP_PUBLIC_ORIGIN", "")
    parsed = urlsplit(origin)
    if origin and (
        parsed.scheme != "https"
        or not parsed.hostname
        or parsed.username is not None
        or parsed.password is not None
        or parsed.path
        or parsed.query
        or parsed.fragment
    ):
        failures.append("EWAP_PUBLIC_ORIGIN must be an HTTPS origin without credentials, path, query, or fragment")
    return failures


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("usage: lightsail_runtime_preflight.py ENV_FILE")
    problems = validate_runtime_env(Path(sys.argv[1]))
    if problems:
        raise SystemExit("\n".join(problems))
    print("Validated private Lightsail runtime configuration.")
