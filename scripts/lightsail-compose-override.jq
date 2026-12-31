select(.commit == $commit and
  (.attestations | sort) == ["sbom", "slsa-provenance"] and
  (.images | keys) == ["ai-service", "api", "migrate", "web", "worker"])
| .images | to_entries | map(
  . as $image
  | select($image.value | startswith($registry + "-" + $image.key + "@sha256:"))
  | select(.value | test("@sha256:[0-9a-f]{64}$"))
  | {key, value: {image: .value}}
)
| select(length == 5) | {services: from_entries}
| .services.postgres.restart = "unless-stopped"
| .services.rabbitmq.restart = "unless-stopped"
| .services.redis.restart = "unless-stopped"
| .services.api.restart = "unless-stopped"
| .services["ai-service"].restart = "unless-stopped"
| .services.web.restart = "unless-stopped"
| .services.gateway.restart = "unless-stopped"
| .services.worker.restart = "unless-stopped"
| (.services.api, .services.rabbitmq) += {mem_limit: "384m", memswap_limit: "512m"}
