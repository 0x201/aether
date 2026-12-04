# DyDanmaku.API Architecture

## Scope and design constraints

DyDanmaku.API captures live danmaku, persists it, serves queries, and pushes recent records to SignalR clients. Capture execution is coordinated by one in-process actor and recovered from the database.

- PostgreSQL is authoritative for capture-job state and persisted application data.
- Redis is used for query caching; it is not a capture-job store.
- The current design supports one `CaptureJobManager` coordinator instance. It is not a multi-replica job-claiming protocol.
- Each capture job owns its execution, asynchronous DI scope, and `DyDanmakuClient`.
- Capture recovery does not replay danmaku missed during downtime and does not guarantee exactly-once persistence or delivery.

## Runtime component view

The runtime is shown as three focused views rather than one dependency graph. Repeated PostgreSQL and client nodes represent the same store and clients, not separate deployments. Database access uses `DyDanmakuDbContext` / EF Core; the shared context is omitted from these diagrams to avoid a hub of crossing connections.

### 1. Capture coordination and execution

HTTP capture commands reach the typed handlers through `DanmakuApi`. Scheduled starts use the same coordinator directly.

```mermaid
flowchart TB
    Handlers["HTTP capture command handlers"] --> Manager["CaptureJobManager<br/>single-reader coordinator"]
    Scheduler["ScheduledTaskService"] --> Manager
    Manager -->|job state| Repository["CaptureJobRepository"]
    Repository --> Jobs[("PostgreSQL")]
    Manager -->|per-job scope| Capture["DanmakuCaptureService"]
    Capture -->|room info| RoomAPI["Douyu HTTP API"]
    Capture --> Client["DyDanmakuClient"]
    Client --> Socket["Douyu WebSocket"]
```

Additional database operations are listed here instead of drawing long return connections across the execution path:

| Component                | PostgreSQL access                                                               |
| ------------------------ | ------------------------------------------------------------------------------- |
| `StartCaptureJobHandler` | Reads the prepared room through CaptureJobRepository for the HTTP response.     |
| `DanmakuCaptureService`  | Checks and stores room metadata through EF Core.                                |
| `DyDanmakuClient`        | Persists danmaku batches through EF Core.                                       |
| `DeleteDanmakuHandler`   | Deletes a danmaku record through EF Core; does not use the capture coordinator. |

### 2. HTTP queries and cache

```mermaid
flowchart LR
    Caller["HTTP clients"] --> API["DanmakuApi"]
    API --> Queries["DanmakuQueries"]
    Queries -->|EF Core| DB[("PostgreSQL")]
    Queries -->|analysis / stats cache| Cache[("Redis")]
```

### 3. Subscriptions and notifications

Subscription requests and outbound notifications are drawn separately so that delivery does not create backward connections through the whole graph. The two client nodes below are two roles of the same SignalR clients. Server-side sends use `IHubContext<DyDanmakuHub>`.

```mermaid
flowchart LR
    Subscriber["SignalR clients<br/>subscription requests"] --> Hub["DyDanmakuHub"]
    Hub --> Push["DanmakuPushService"]
    Push --> |read danmaku| DB[("PostgreSQL")]
    Push --> |ReceiveDanmakus| Receiver["SignalR clients<br/>notification delivery"]
    Broker["RabbitMQ"] --> Handler["AnalyticsCompletedEventHandler"]
    Handler --> |AnalyticsCompleted| Receiver
```

`Program.cs` wires versioned REST endpoints, SignalR, OpenAPI, Problem Details, rate limiting, service defaults, and the application services. `Extensions.AddApplicationService` registers the typed command handler, query service, repositories, capture components, and hosted services. HTTP command endpoints call `ICommandHandler` directly; query call `IDanmakuQueries`.

## Capture-job lifecycle

```mermaid
sequenceDiagram
    participant Caller
    participant API as DanmakuApi
    participant Handler as Start/Stop/Retry handler
    participant Manager as CaptureJobManager
    participant Repository as CaptureJobRepository
    participant DB as PostgreSQL
    participant Scope as Per-job async DI scope
    participant Capture as DanmakuCaptureService
    participant Client as DyDanmakuClient
    participant Douyu as Douyu WebSocket

    Caller->>API: Start capture
    API->>Handler: Validate and dispatch typed command
    Handler->>Manager: StartAsync(roomId, duration)
    Manager->>Repository: Check active job and persist Running job
    Repository->>DB: Read/write job state
    DB-->>Repository: Job state
    Repository-->>Manager: Running job
    Manager->>Scope: Launch execution
    Scope->>Capture: PrepareAsync(roomId)
    Capture->>DB: Check room metadata
    opt Room metadata does not exist
        Capture->>Douyu: Fetch room information over HTTP
        Douyu-->>Capture: Room metadata
        Capture->>DB: Persist room metadata
    end
    Capture-->>Manager: Preparation accepted
    Manager-->>Handler: Start accepted
    Handler->>Repository: Read room name for response
    Repository->>DB: Read room record
    DB-->>Repository: Room record
    Repository-->>Handler: Room record
    Handler-->>Caller: HTTP 200
    Note over Caller,Client: HTTP 200 does not guarantee that the WebSocket is connected
    Manager->>Capture: CaptureAsync(roomId, remaining duration)
    Capture->>Client: StartAsync
    Client->>Douyu: Connect, authenticate, and join room
    loop Receive and persist
        Douyu-->>Client: WebSocket frames
        Client->>Client: Parse protocol and batch danmaku
        Client->>DB: Persist batch
    end
    Client-->>Manager: Complete, fail, or cancel
    Manager->>DB: Persist final job state by Job ID
```

### Coordinator and persistence

- `CaptureJobManager` is a hosted background service and `ICaptureJobManager`. Its unbounded channel has one reader that serializes start, stop, and completion messages. Only that reader accesses the in-memory room-to-execution registry; the registry is not a substitute for persisted job state.
- The coordinator creates a job record before preparation. Each execution receives its own async scope, capture service, client, cancellation source, and completion signal.
- A stop request persists `Stopping` before cancellation. The coordinator does not block its message reader while waiting for a worker; after cleanup and scope disposal it persists `Cancelled`. A missing active job returns not found through the HTTP handler.
- On host startup, the coordinator reads unfinished jobs from PostgreSQL. It cancels persisted `Stopping` jobs, marks expired `Running` jobs `Terminated`, and resumes unexpired `Running` jobs with their original Job ID and remaining duration.
- Terminal updates use Job ID. Preparation, capture, persistence, and cleanup failures are logged and represented by a safe `FailureReason` code; detailed exceptions remain in server logs.
- Retry is manual and only accepts a `Failed` history record. It creates a new job for the same room and full original duration; the old record is unchanged. There is no automatic retry queue or parent/child relation.

### Capture and protocol boundary

- `DanmakuCaptureService.PrepareAsync` checks for existing room metadata. `FetchRoomInfoAsync` owns the external HTTP request, response checks, and JSON parsing; the preparation flow maps the result and stores the room. Existing room records skip the HTTP request.
- `DyDanmakuClient` owns the WebSocket lifecycle, receive/parse pipeline, heartbeat, reconnect sequence, and batched persistence. Each connection owns its socket and receive pipe; reconnect does not carry partial bytes from an earlier connection.
- `DouyuProtocol` contains frame encoding, frame parsing, and chat-message mapping. The application rejects malformed frames and enforces a 1 MiB application packet limit; that limit is not an asserted upstream protocol maximum.
- Time-based capture and reconnect operations use the injected `TimeProvider`. Reconnect attempts remain part of the same job and do not reset its deadline.

### Scheduled capture

`ScheduleTaskService` is a hosted, cancellable loop. It reads `Douyu:ScheduledCapture:Tasks`, validates positive room/duration values and canonical `HH:mm` times, computes local-calendar occurrences using `TimeProvider.LocalTimeZone`, and submits work through the same `ICaptureJobManager` as HTTP requests.

Missed triggers outside the five-minute grace window are skipped; a trigger is attempted at most once per scheduled occurrence. The schedule history is in memory, so the service does not promise durable or cross-instance exactly-once triggering.

### SignalR push path

```mermaid
flowchart LR
    Client[SignalR client] -->|JoinRoom / LeaveRoom| Hub[DyDanmakuHub]
    Hub -->|subscribe by connection ID| Push[DanmakuPushService]
    Push -->|one loop per room| DB[(PostgreSQL)]
    DB -->|up to 30 ordered records| Push
    Push -->|ReceiveDanmakus to Room_roomId| Group[SignalR group]
    Group --> Client
```

- A connection can subscribe to multiple rooms. Duplicate subscriptions do not duplicate room membership; disconnect removes all subscriptions for that connection.
- Each room has one periodic push loop and one composite (CreatedAt, Id) cursor. Batches are ordered and limited to 30 records; the cursor advances only after SignalR send succeeds.
- The initial query uses the existing ten-second lookback. The cursor is process-local, not a durable delivery checkpoint. Late records whose sort position is behind the cursor and client-side acknowledgement are not guaranteed.
- Unsubscribe of the last connection cancels and joins that room's send loop and scope cleanup. Host shutdown requests cancellation for all rooms and awaits their completion.

### HTTP and integration boundaries

- REST endpoints are versioned for v1 and v2 under `/v{version}/danmakus`. Existing request cancellation tokens flow through command handlers and queries; cancellation of a caller's wait does not roll back an already accepted capture job.
- Invalid identifiers, pagination values, and inverted time ranges are rejected at the HTTP boundary using the existing response shapes. Global exception handling uses Problem Details.
- `DanmakuQueries` reads PostgreSQL through EF Core and uses Redis for analysis/statistics caching. Cache cancellation can stop waiting for Redis, but does not retract a command already sent to Redis.
- RabbitMQ delivers `AnalyticsCompletedIntegrationEvent` to `AnalyticsCompletedEventHandler`, which broadcasts the `AnalyticsCompleted` SignalR notification. This integration-event path is separate from capture-job scheduling and persistence.

## Operational and verification limits

- Local automated tests use EF Core InMemory, controlled HTTP handlers, fake clocks, simulated Redis, and loopback WebSocket servers. They validate application behavior but do not validate PostgreSQL SQL translation, transactions, migrations, or production failure modes.
- Real PostgreSQL commit/confirmation failures, remote network behavior, and forced-process-termination recovery require deployment-environment integration validation. PostgreSQL tests are not run on the developer machine.
- Muti-instance coordination, durable scheduled-trigger history, missed-danmaku replay, and exactly-once delivery are outside the current architecture.