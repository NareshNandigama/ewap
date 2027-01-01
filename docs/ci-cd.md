# EWAP CI and deployment images

EWAP uses GitHub Actions to verify changes and publish deployable container
images. The deployment image manifest identifies the exact images a staging
or production environment should run.

## Follow a CI run

Open **Actions → CI** on GitHub. CI runs on pull requests and pushes to
`main`. You can also run it manually.

1. The JavaScript matrix runs linting, tests, and builds for the NestJS API,
   worker, and Next.js app. It generates Prisma clients on the fresh runners
   and exercises MCP stdio and frontend streaming.
2. The Python job installs runtime dependencies from the lock file, tests
   FastAPI, and builds the Python wheel and source distribution.
3. The Compose job starts the isolated local stack. Its smoke test covers
   registration, tenant boundaries, dispatch and worker execution, authenticated
   WebSockets, PostgreSQL TLS, deterministic diagnostics, and runbook search.
   It uses synthetic data and can run without cloud or model credentials.
4. The Lightsail release checks reject mutable or incomplete image manifests,
   exercise every public post-deployment check without contacting production,
   and enforce immutable commit pins for third-party Actions.
5. The disposable restore matrix applies every migration and restores synthetic
   tenant/vector data on PostgreSQL/pgvector 16 and 17.

The final **EWAP CI passed** job depends on all five groups, so a release-policy
regression cannot be hidden by otherwise successful application jobs.

Dependabot proposes weekly GitHub Actions pin updates as reviewable pull
requests. Keep the human-readable major version comments beside each SHA, but
never replace an immutable pin with a tag in executable workflow configuration.

To learn the pipeline, open a small pull request, inspect the individual job
logs, and follow a change from a failing check to a passing run. Configure
**EWAP CI passed** as a required status check on your protected default branch
when the first hosted run passes.

## Publish a release candidate

Pushes to `main` publish images after CI passes. To publish manually, open
**Actions → Publish deployment images → Run workflow** and select the default
branch. Publication runs CI for the selected commit before it pushes images.
GitHub's repository token
only needs package write access in the publishing jobs. Each image gets a
commit tag, and the workflow summary and **deployment-images** artifact
contain immutable SHA-256 image references for the web, API, worker, Python,
and Prisma migration images. BuildKit also attaches an SBOM and maximum-mode
provenance to every pushed image. The workflow policy test prevents either
attestation flag or verification step from being removed accidentally. Before
an image is admitted to the release manifest, the publishing job reads its
registry-attached SPDX SBOM and SLSA provenance and validates their required
document structure. The manifest records the two verified attestation types.

If the browser should receive live workflow updates, set the repository
Actions variable `NEXT_PUBLIC_WEBSOCKET_URL` to the browser-reachable
Socket.IO URL before publishing. Next.js embeds that value at build time.
Set the web container's private upstream `EWAP_API_URL` at runtime.
A new public socket URL requires a new web build.

## Deploy to the existing Lightsail host

Create the GitHub environment `lightsail-production`. Set these repository
Actions variables before the first rollout:

| Variable | Value |
| --- | --- |
| `EWAP_LIGHTSAIL_HOST` | The instance's static address |
| `EWAP_LIGHTSAIL_KNOWN_HOSTS` | The matching OpenSSH host-key line, verified against Lightsail |
| `EWAP_LIGHTSAIL_ORIGIN` | The public HTTPS origin, without a trailing slash |

Add `EWAP_LIGHTSAIL_SSH_KEY` as an environment secret. Use a dedicated SSH
key accepted by the instance's `ubuntu` deployment account. This account needs
sudo to manage Docker and the existing `ewap-demo.service`. Protect the
environment as production access. The host must already have the live
`/home/ubuntu/ewap/.env.stack-local` and Compose project. The rollout reuses the
same volumes and sends the workflow's short-lived registry token over SSH
for image pulls. It removes the temporary Docker login after each run.
Before it accepts the registry token or invokes Docker, the host preflight
rejects a symlinked runtime environment, group/other-readable permissions,
missing or duplicate required keys, secrets shorter than 32 characters, and a
public origin that is not a path-free HTTPS origin. Validation reports key names
and policy failures only; it never prints secret values.

On the default branch, manually dispatch **Publish deployment images** with
**Deploy the published release to AWS Lightsail** selected. The rollout waits
for the Compose migration and health checks, then runs the full-stack smoke
test and checks the public résumé link, demo sign-in, and authenticated
non-empty workflow/run data. After a successful
manual run, set repository variable `EWAP_LIGHTSAIL_AUTO_DEPLOY=true` to deploy
successful `main` builds automatically.

The host retains release files and image digests under
`/home/ubuntu/ewap/releases`. The `active-release` and `previous-release`
symlinks identify the last two host-verified releases once two have run.
Before pulling images or running migrations, deployment creates a mode-0600
custom-format PostgreSQL archive in `/home/ubuntu/ewap/backups`, verifies that
`pg_restore` can read its catalog, and writes a SHA-256 checksum. It retains the
three newest archives. Failure to create or validate the archive stops the
rollout before migration. These same-host archives are a short rollback aid;
they are not encrypted off-site backups or point-in-time recovery.
The backup helper also requires at least 256 MiB free on the backup filesystem
before starting `pg_dump`, avoiding a partial archive after host disk pressure.
The deployment manifest is also rejected unless it records both verified
`sbom` and `slsa-provenance` attestations; old or hand-edited manifests cannot
be used for a rollout.
The production override applies `unless-stopped` to every long-running service;
the one-shot TLS setup and migration services remain exempt. Docker daemon or
host restarts therefore recover the active stack, while an intentional
`docker compose stop` remains stopped. Reboot starts the active release. For a failed update, check migration
compatibility before restarting an earlier release with its two Compose
files and the same project name and runtime environment. The workflow does
not revert database migrations.

Vercel's source-controlled redirect in `web/vercel.json` preserves
`https://ewap.vercel.app/login` as the entry point to the AWS demo.

## Deploy the image set to other targets

Use the manifest from a successful publish run as the deployment input.
Provision the target environment and its PostgreSQL/pgvector, RabbitMQ, and
Redis dependencies. Configure runtime secrets using the target's secret
manager and keep Python and the worker on private network paths. Point the
browser's public URL at your frontend and route Socket.IO traffic to the API.
See the [API runtime contract](api-configuration.md) for TLS and configuration
requirements.

| Target | How to consume the release |
| --- | --- |
| AWS ECS | Reference the images by digest in ECS task definitions. For private GHCR packages, configure ECS private registry authentication or mirror the images into ECR and use the destination digests. |
| Azure Container Apps | Mirror the images into ACR and configure managed identity image pulls. Deploy the web, API, worker, and Python services from the destination digests. |

Run the migration image once against the target database with its runtime
`DATABASE_URL` set explicitly and command override `yarn prisma migrate deploy`.
Verify that job succeeds before updating services. Check API readiness,
frontend login, workflow dispatch, and diagnostics after the rollout. Keep
the previous image manifest for rollback and check schema compatibility
before reverting applications.

[GitHub image publishing](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images) · [AWS OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws) · [Azure OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-azure) · [ECS registry authentication](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/private-auth.html) · [Azure managed identity pulls](https://learn.microsoft.com/en-us/azure/container-apps/managed-identity-image-pull)

### Lightsail resource checks

The rollout sets 384 MiB RAM and 512 MiB combined RAM plus swap per API
and RabbitMQ container. Both and the worker restart after unexpected exits.
Check these limits under representative load before increasing traffic.

The deployment installs a five-minute systemd timer. Inspect readings with
`sudo journalctl -u ewap-health -n 20`. Run a check manually with
`sudo /usr/bin/python3 /usr/local/sbin/ewap-health`. A failed check signals
less than 300 MiB available, at least 90% CPU over five seconds, at least
85% root disk usage, 20,000 allocated file handles or more, or a missing,
stopped or unhealthy long-running service. One-shot jobs are excluded.
If file counts rise, inspect containerd shim descriptor counts and map
the shim IDs to containers before restarting the affected service.

After merging to the default branch, Lightsail health checks the public
API, authenticates the demo, verifies non-empty workflow/run data, and runs the
host monitor via the deployment SSH account twice an hour.
The workflow has explicit read-only checkout permission and serializes scheduled
checks so a slow run cannot overlap the next probe. Failures use GitHub Actions notifications. Verify repository notification
settings and environment approval rules before relying on unattended alerts.

### Disposable database restore drill

Run `bash scripts/restore-drill.sh` as a non-root user with PostgreSQL server
and client tools on PATH and pgvector installed. CI runs the same drill
in network-isolated PostgreSQL 16 and 17 containers. It builds a temporary cluster
with a private Unix socket, applies the SQL migrations, dumps synthetic
runbook data and restores the archive into another empty database. The
checks cover the tenant foreign key and vector contents. The cluster and
dump are removed on exit. This drill neither reads nor protects live data.

The pre-migration backup also re-reads its SHA-256 sidecar before the rollout
continues. A modified archive or mismatched filename fails closed; the backup
and sidecar are removed if validation fails.
