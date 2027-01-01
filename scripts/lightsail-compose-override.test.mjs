import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const commit = 'a'.repeat(40);
const registry = 'ghcr.io/example/ewap';
const digest = 'b'.repeat(64);
const imageNames = ['api', 'migrate', 'worker', 'web', 'ai-service'];

function render(manifest) {
  return spawnSync(
    'jq',
    ['-e', '--arg', 'commit', commit, '--arg', 'registry', registry,
      '-f', 'scripts/lightsail-compose-override.jq'],
    { input: JSON.stringify(manifest), encoding: 'utf8' },
  );
}

function validManifest() {
  return {
    commit,
    attestations: ['sbom', 'slsa-provenance'],
    images: Object.fromEntries(
      imageNames.map((name) => [name, `${registry}-${name}@sha256:${digest}`]),
    ),
  };
}

test('pins every release image and restarts every long-running service', () => {
  const result = render(validManifest());
  assert.equal(result.status, 0, result.stderr);
  const { services } = JSON.parse(result.stdout);
  for (const name of imageNames) assert.equal(services[name].image, validManifest().images[name]);
  for (const name of ['postgres', 'rabbitmq', 'redis', 'api', 'ai-service', 'web', 'gateway', 'worker']) {
    assert.equal(services[name].restart, 'unless-stopped');
  }
  for (const name of ["api", "rabbitmq"]) {
    assert.equal(services[name].mem_limit, "384m");
    assert.equal(services[name].memswap_limit, "512m");
  }
  assert.equal(services.migrate.restart, undefined);
});

test('rejects a manifest for another commit', () => {
  const manifest = validManifest();
  manifest.commit = 'c'.repeat(40);
  assert.notEqual(render(manifest).status, 0);
});

test('rejects a mutable image reference', () => {
  const manifest = validManifest();
  manifest.images.api = `${registry}-api:latest`;
  assert.notEqual(render(manifest).status, 0);
});

test('rejects a manifest without verified image attestations', () => {
  const manifest = validManifest();
  delete manifest.attestations;
  assert.notEqual(render(manifest).status, 0);
});

test('rejects an unexpected attestation set', () => {
  const manifest = validManifest();
  manifest.attestations = ['sbom'];
  assert.notEqual(render(manifest).status, 0);
});
