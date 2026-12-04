# Hotel Offer Orchestrator

Aggregates overlapping hotel offers from two mock suppliers, keeps the cheapest offer per hotel, and filters by price range in Redis. Temporal orchestrates the process.

**Stack:** Node.js, TypeScript, Express, Temporal, Redis, Docker Compose

## Architecture

```
                 GET /api/hotels
Client ───────────────▶ API (Express) ──start workflow──▶ Temporal
                          ▲    │                              │
      /supplierA/hotels   │    └── result ◀──────────────┐    ▼
      /supplierB/hotels   └──────── HTTP (parallel) ─── Worker ───▶ Redis
```

`hotelSearchWorkflow`:

1. Calls Supplier A and Supplier B **in parallel** (one activity each).
2. De-duplicates by hotel name and keeps the cheaper offer.
3. Saves the list to Redis and reads back the requested price range.

## Run with Docker Compose

Requires Docker with Compose v2.

```bash
docker compose up --build -d
docker compose ps          # wait until the services are running / healthy
curl "http://localhost:3000/api/hotels?city=delhi"
```

| Service     | URL                          |
|-------------|------------------------------|
| API         | http://localhost:3000        |
| Temporal UI | http://localhost:8233        |

Logs: `docker compose logs -f api worker`. Stop: `docker compose down`.
If port 3000 is taken: `API_PORT=3001 docker compose up --build -d`.

## Run locally without Docker

Requires Node.js 20+, a Redis server and the [Temporal CLI](https://docs.temporal.io/cli).

```bash
npm install
redis-server                 # terminal 1
temporal server start-dev    # terminal 2
npm run dev:api              # terminal 3
npm run dev:worker           # terminal 4
```

Settings are environment variables; the defaults suit this setup. [.env.example](.env.example) lists them (the app does not load `.env` files itself).

## Deploy to a server

On a Linux host with Docker installed:

```bash
git clone <repository-url> hotel-offer-orchestrator
cd hotel-offer-orchestrator
ENABLE_MOCK_CONTROLS=false docker compose up --build -d
curl http://localhost:3000/health
```

Update with `git pull && ENABLE_MOCK_CONTROLS=false docker compose up --build -d`.

This Compose file is meant for demonstration. For production:

- Replace the in-memory Temporal development server with Temporal Cloud or a persistent cluster.
- Do not expose ports 7233 and 8233 publicly.
- Put the API behind a TLS-terminating reverse proxy with authentication and rate limiting.

## API

### `GET /api/hotels?city=<city>[&minPrice=<n>][&maxPrice=<n>]`

Bounds are inclusive and each is optional. Results are sorted by price, cheapest first.

```json
[
  { "name": "Holtin", "price": 5340, "supplier": "Supplier B", "commissionPct": 20 },
  { "name": "Radison", "price": 5900, "supplier": "Supplier A", "commissionPct": 13 }
]
```

| Case | Response |
|------|----------|
| City with no hotels | `200 []` |
| One supplier down | `200`, partial list, header `X-Failed-Suppliers: Supplier A` |
| Both suppliers down | `503` |
| Missing or invalid `city` / price, or `minPrice > maxPrice` | `400` |

### `GET /health`

Reports each supplier, Redis and Temporal.

| `status` | Meaning | HTTP |
|----------|---------|------|
| `ok` | Everything is up | 200 |
| `degraded` | One supplier is down | 200 |
| `down` | Both suppliers, Redis or Temporal are down | 503 |

`GET /health/live` only confirms that the API process is serving requests.

### Mock suppliers

- `GET /supplierA/hotels[?city=delhi]`
- `GET /supplierB/hotels[?city=delhi]`

Data exists for `delhi` and `mumbai`, with overlapping names.

Simulate an outage (disable with `ENABLE_MOCK_CONTROLS=false`):

```bash
curl -X PUT localhost:3000/supplierA/status -H 'Content-Type: application/json' -d '{"down":true}'
curl -X PUT localhost:3000/supplierA/status -H 'Content-Type: application/json' -d '{"down":false}'
```

## Screenshots

Taken from the Docker Compose stack running locally.

### Best offer per hotel

`GET /api/hotels?city=delhi`

![De-duplicated Delhi hotels, cheapest first](screenshots/hotels.png)

### Price filter

`GET /api/hotels?city=delhi&minPrice=3000&maxPrice=6000`

![Delhi hotels priced between 3000 and 6000](screenshots/price-filter.png)

### Health check

`GET /health`

![Health report showing both suppliers, Redis and Temporal up](screenshots/health.png)

### Temporal Web UI

Each search is one `hotelSearchWorkflow` run. A failed run is expected after the Postman collection, which takes both suppliers down to check the `503` response.

![Temporal Web UI listing completed workflows and one expected failure](screenshots/temporal.png)

## Testing

```bash
npm test               # unit, API and workflow tests
npm run test:postman   # Postman collection against a running stack
```

The workflow test downloads Temporal's test server on first run. Redis and Docker are not needed for `npm test`.

The collection is [postman/hotel-offer-orchestrator.postman_collection.json](postman/hotel-offer-orchestrator.postman_collection.json). Import it into Postman and run it in order; `baseUrl` defaults to `http://localhost:3000`. It needs mock controls enabled. If a run stops midway, restore both suppliers with the "Restore" requests.

## Design decisions

- **Redis filtering:** each city is a sorted set `hotels:<city>` (score = price, member = offer JSON), filtered with `ZRANGEBYSCORE`. No filtering happens in Node.
- **Atomic cache update:** delete, add, expire and query run in one `MULTI/EXEC`, so concurrent searches cannot see a half-written list.
- **Freshness:** every request fetches from the suppliers again. Redis stores the latest list and performs the filtering; it is not used to skip supplier calls. Keys expire after 5 minutes.
- **Name matching:** case and extra whitespace are ignored. On a price tie, Supplier A wins.
- **Failures:** supplier calls time out and retry up to 3 times; 4xx responses (except 429) are not retried. One failed supplier gives partial results; the partial list is what gets cached.
- **Logging:** the API, activities and workflow write structured logs; SDK logs from the worker go through the same logger.

## Project layout

```
src/
  api/        Express app, validation, health check, workflow client
  domain/     Types and de-duplication logic
  redis/      Redis client and sorted-set storage
  suppliers/  Mock supplier endpoints and data
  temporal/   Workflow, activities, worker
test/         Vitest tests
postman/      Postman collection
```
