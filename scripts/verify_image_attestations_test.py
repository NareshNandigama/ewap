import unittest

from scripts.verify_image_attestations import validate


class ImageAttestationTest(unittest.TestCase):
    def test_accepts_buildkit_documents(self):
        self.assertEqual(
            [],
            validate(
                {"SPDXID": "SPDXRef-DOCUMENT", "packages": []},
                {"buildDefinition": {"buildType": "buildkit"}, "runDetails": {"builder": {}}},
            ),
        )

    def test_reports_independent_attestation_failures(self):
        self.assertEqual(
            [
                "SBOM is not an SPDX document",
                "Provenance build definition is missing",
                "Provenance run details are missing",
            ],
            validate({}, {}),
        )


if __name__ == "__main__":
    unittest.main()
