## MODIFIED Requirements

### Requirement: Cloudflare-ready without its own TLS configuration

The stack SHALL serve the static container exclusively over plain HTTP on the internal container port 80 and MUST NOT enforce automatic HTTPS redirects, so that no redirect loops arise behind a TLS terminator. The host port of the static container MUST be bound exclusively to loopback (`127.0.0.1`); public reachability MUST happen via the tunnel container in the compose network, not via a host port reachable in the guest network. TLS termination itself stays outside the repo.

#### Scenario: Operation behind a TLS terminator

- **WHEN** the tunnel container terminates TLS and forwards requests via HTTP to the static container
- **THEN** the app is served without an HTTPS redirect by the container, and no redirect loop arises

#### Scenario: Host port is only locally reachable

- **WHEN** the stack is started and the host port of the static container is queried from another device on the same network
- **THEN** the port is not reachable there, while `127.0.0.1:<port>` on the host still answers

## ADDED Requirements

### Requirement: Tunnel container in the compose stack

The stack SHALL provide a third container for the Cloudflare tunnel. The container MUST run without published ports, MUST reach the static container via the internal service name (`http://web:80`) and MUST be configured so that it restarts automatically after a failure. The image MUST be pinned to an explicit version. The container SHALL be enabled via the compose profile `tunnel`, so that the local dev operation and the E2E suite start unchanged without a tunnel token.

#### Scenario: Production start with profile

- **WHEN** `docker compose --profile tunnel up -d` is executed with the tunnel token set
- **THEN** `web`, `server` and the tunnel container run, and the tunnel reaches the static container via `http://web:80`

#### Scenario: Local start without profile

- **WHEN** `docker compose up -d` is executed without profile and without tunnel token
- **THEN** only `web` and `server` run, and the start does not fail because of the missing token

#### Scenario: Missing token prevents the tunnel start

- **WHEN** `docker compose --profile tunnel up -d` is executed without `WEDGE_TUNNEL_TOKEN`
- **THEN** the tunnel container does not reach a running state – cloudflared aborts immediately with its usage error (exit ≠ 0), `docker compose ps` shows `Restarting`, and the logs name the abort reason –, while `web` and `server` continue running unchanged

#### Scenario: Tunnel container publishes no port

- **WHEN** the port publications of the running stack are checked
- **THEN** the tunnel container has no published port mapping, and the only host binding of the stack is the loopback port of the static container

### Requirement: Tunnel token from the environment

The tunnel token SHALL be declared as `@sensitive` variable `WEDGE_TUNNEL_TOKEN` in the `.env.schema` and be supplied to the tunnel container exclusively at runtime from the environment. The repository and the images MUST NOT contain a token value; if the value is missing, the tunnel container MUST fail immediately (exit ≠ 0 with a visible cloudflared error message) instead of silently continuing without a tunnel.

#### Scenario: Token comes from the environment

- **WHEN** the stack is started with `WEDGE_TUNNEL_TOKEN` set
- **THEN** the tunnel container receives the value from the environment, and `.env.schema` as well as the compose files still contain no secret value

#### Scenario: No token in the image

- **WHEN** the built images and the compose files are searched for the token value
- **THEN** no resolved value is found
