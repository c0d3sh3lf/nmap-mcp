# Nmap MCP Server

An implementation of the Model Context Protocol (MCP) server that provides Nmap security scanning capabilities. This server allows AI models to perform conservative, privilege-friendly network scans and health checks via a standardized interface.

## Features

- Model Context Protocol (MCP) integration.
- Supports both Standard Input/Output (stdio) and HTTP transports.
- Conservative Nmap scanning defaults to avoid raw-socket requirements (TCP connect scan).
- XML-to-JSON parsing for structured scan results.
- Configurable scan parameters including targets, ports, timing, and protocol.
- Dockerized for easy deployment.
- Kubernetes-ready with provided deployment manifests.
- CI/CD integration with Jenkins.

## Prerequisites

- Node.js 22 or later.
- Nmap installed and available in the system PATH.
- Docker (optional, for containerized deployment).
- Kubernetes cluster (optional, for orchestration).

## Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/c0d3sh3lf/nmap-mcp.git
   cd nmap-mcp
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Build the project:
   ```bash
   npm run build
   ```

## Usage

### Running Locally

You can start the server using the default HTTP transport:

```bash
npm start
```

Or run in development mode with hot-reloading:

```bash
npm run dev
```

### Configuration

The server's behavior can be controlled via environment variables:

- `MCP_TRANSPORT`: The transport to use (`http` or `stdio`). Defaults to `http`.
- `PORT`: The port for the HTTP server. Defaults to `8080`.
- `NODE_ENV`: Set to `production` for production environments.

### Available Tools

#### ping

A simple health check tool to verify the server is responsive.

- Input Schema: Empty object.
- Returns: "pong".

#### run_nmap

Performs an Nmap scan on a specified target.

- Parameters:
  - `target` (string, required): IPv4 address or hostname to scan.
  - `topPorts` (integer, optional): Number of top ports to scan (1-1000). Defaults to 100.
  - `timing` (string, optional): Nmap timing template (T0 to T5). Defaults to T3.
  - `udp` (boolean, optional): Enable UDP scan. Note: May require additional privileges.
- Note: The scan defaults to a TCP connect scan (-sT) to avoid the need for root privileges/raw sockets in container environments.

## API Usage

When running in HTTP transport mode (`MCP_TRANSPORT=http`), the server exposes the following endpoints:

### GET /healthz

A simple health check endpoint.

- Returns: `200 OK` with text body `ok`.

### GET /sessions

Lists all active MCP session IDs.

- Returns: `200 OK` with a JSON list of active sessions.
- Example: `{"sessions": ["uuid-1", "uuid-2"]}`

### POST /reset

Closes all active sessions and wipes the internal server state.

- Returns: `200 OK` with JSON `{"reset": true}`.

### MCP Endpoint: /mcp

The primary entry point for MCP communication. Supports `POST`, `GET`, and `DELETE`.

- **Initial Connection**: Make a `POST` request to `/mcp` to initialize a session.
- **Subsequent Requests**: Include the `Mcp-Session-Id` header returned by the server to continue interacting within an existing session.
- **CORS Support**: The server handles `OPTIONS` preflight requests and allows all origins.

## Deployment

### Docker

Build the Docker image:

```bash
docker build -t nmap-mcp .
```

Run the container:

```bash
docker run -p 8080:8080 nmap-mcp
```

### Kubernetes

Deployment manifests are located in the `kubeconfig/` directory.

1. Apply the deployment:

   ```bash
   kubectl apply -f kubeconfig/deployment.yaml
   ```

2. Apply the service:
   ```bash
   kubectl apply -f kubeconfig/service.yaml
   ```

### CI/CD

The project includes a `Jenkinsfile` for automated building, pushing to Docker Hub, and deploying to a Kubernetes cluster.

## Development

- `npm run build`: Compiles TypeScript to ESM using tsup.
- `npm run test:client`: Runs a test client to verify server functionality.
- `src/manual-test.mjs`: Script for manual verification of MCP components.

## License

This project is licensed under the ISC License.
