#!/usr/bin/env python3
"""Validate BuildKit SBOM and SLSA provenance extracted from a release image."""

import json
from pathlib import Path
import sys


def validate(sbom: object, provenance: object) -> list[str]:
    failures: list[str] = []
    if not isinstance(sbom, dict) or sbom.get("SPDXID") != "SPDXRef-DOCUMENT":
        failures.append("SBOM is not an SPDX document")
    elif not isinstance(sbom.get("packages"), list):
        failures.append("SBOM packages are missing")
    if not isinstance(provenance, dict):
        failures.append("Provenance is not a JSON object")
    else:
        definition = provenance.get("buildDefinition")
        details = provenance.get("runDetails")
        if not isinstance(definition, dict) or not isinstance(definition.get("buildType"), str):
            failures.append("Provenance build definition is missing")
        if not isinstance(details, dict) or not isinstance(details.get("builder"), dict):
            failures.append("Provenance run details are missing")
    return failures


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("usage: verify-image-attestations.py SBOM_JSON PROVENANCE_JSON")
    try:
        sbom = json.loads(Path(sys.argv[1]).read_text())
        provenance = json.loads(Path(sys.argv[2]).read_text())
    except (OSError, json.JSONDecodeError) as error:
        raise SystemExit(f"Unable to read image attestations: {error}") from error
    failures = validate(sbom, provenance)
    if failures:
        raise SystemExit("\n".join(failures))
    print("Verified SPDX SBOM and SLSA provenance attestations.")


if __name__ == "__main__":
    main()
