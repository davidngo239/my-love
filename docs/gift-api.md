# Sunny Gift API - V58

## Lifecycle

- UI uses optimistic state. A validated gift gets a stable client ID and a normalized desktop/mobile layout. The same click adds it to memory, closes the dialog, displays the gift and acknowledges receipt. No API or database response is required for the UI to render.
- The network job starts independently of the UI and local disk write. The outbox stores its payload in IndexedDB, including files and layout; localStorage stores only the per-operation submit status, attempts, timestamps, error, scope and ID. No full gift collection is written to localStorage.
- Initial request + 3 retries, separated by 600 ms, 1.5 s and 3 s. HTTP requests are aborted after 8.5 s. A custom adapter must honor idempotency even when it completes after the caller's deadline (9.5 s).
- After the fourth failure, set `status: failed`, `nextRetryAt = now + 24 hours`. On the next visit after that timestamp, resume automatically; while the page remains open it also checks when the timestamp becomes due. Reopening before the timestamp restores the gift in the scene without sending prematurely. An interrupted in-flight job resumes on reopening. Nothing runs while the browser is closed.
- On confirmed success, update the confirmed cache and remove the outbox job and its localStorage journal. A replay uses the same operation ID and gift ID. Pending operations are overlaid on the GET response so a slow or stale response cannot overwrite an unsent gift. Acknowledged operations are retained in memory until observed in GET.
- The cache is a separate IndexedDB snapshot of confirmed server records, scoped by endpoint/adapter. At startup, load the cache and outbox in parallel with GET. Replace the confirmed snapshot after a successful GET, preserving unsent operations. No network response is required to display cached records.

## Integration

For an immediate GET on page initialization, insert this configuration before the gift script executes:

```html
<script>
window.SunnyGiftConfig = { baseURL: '/api/my-love' };
</script>
```

Or configure after the page has loaded:

```js
await window.SunnyGiftAPI.useHTTP('/api/my-love');
```

This promise waits for the remote GET, not for local rendering. If the GET fails, the configured adapter remains active and the UI can still use cached/pending data. To avoid mixing data from different accounts/environments, use a stable `scope` unique to the signed-in viewer and backend. `useHTTP(base, { scope, credentials, headers })` is supported. Never embed backend secrets in public HTML.

For testing without an actual server, the default local adapter uses the existing IndexedDB `memories` object store as a substitute for the server; if IndexedDB is blocked, it uses an in-memory substitute. The same submission and retry pipeline runs in both cases. Local test data is not automatically published to a remote endpoint when switching scope.

Custom transport:

```js
await SunnyGiftAPI.use({
  list: () => myApi.listGifts(),
  create: (gift, meta) => myApi.createGift(gift, meta.idempotencyKey),
  update: (id, gift, meta) => myApi.updateGift(id, gift, meta.idempotencyKey),
  remove: (id, meta) => myApi.deleteGift(id, meta.idempotencyKey),
}, { scope: 'sunny-production' });
```

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/my-love/gifts` | 200, array of gifts accessible to current visitor |
| POST | `/api/my-love/gifts` | 201 or 200, stored gift (including on duplicate idempotent request) |
| PUT | `/api/my-love/gifts/:id` | 200, stored gift |
| DELETE | `/api/my-love/gifts/:id` | 204 (idempotent, including already deleted) |

The HTTP adapter sends `Idempotency-Key`: client gift ID for POST, operation ID for PUT/DELETE. Backend must enforce a unique gift ID and idempotent mutation semantics; a client retry cannot guarantee exactly-once processing on a non-idempotent server. Responses for POST/PUT must include the same ID and valid layout. The API publishes public gifts after validating and saving them, and determines their state itself. Private gifts and sealed letters are visible only to their owner. GET must return all records the current viewer is authorized to see, including their own submitted gifts.

Example gift:

```json
{
  "id": "7a675106-0ff1-4ec2-a8a2-d93895274822",
  "kind": "gift", "shape": "gift", "title": "Hộp quà ánh sáng",
  "name": "An", "nameStyle": "classic", "text": "Chúc Sunny bình an.",
  "color": "#f5baac", "placement": "water", "country": "",
  "public": false, "state": "private",
  "created": "2026-12-03T00:00:00.000Z",
  "updatedAt": "2026-12-03T00:00:00.000Z",
  "layout": {
    "version": 1,
    "desktop": { "x": 0.105, "y": 0.787, "size": 59.5, "depth": 0.55 },
    "mobile": { "x": 0.18, "y": 0.86, "size": 46.81, "depth": 0.94 }
  }
}
```

The layout uses normalized x/y, reference CSS-pixel size, and normalized depth. Preserve this layout on the server. Optional media fields (`media`, `mediaName`, `mediaType`, `mediaSize`, `signature`) and sealed-letter fields (`event`, `unlockDate`) are also preserved. Blob files are stored in the outbox and encoded as data URLs for the current JSON API. For large media, a production backend should migrate to authenticated uploads/object storage. Do not trust client moderation or authorization fields. Validate file sizes/MIME, sanitize data, enforce visibility, and protect update/delete/backup/administrative operations server-side.

## Frontend API and events

- `SunnyGiftAPI.ready()`: waits for local hydration, not GET.
- `SunnyGiftAPI.list()`: current optimistic list, serializable.
- `SunnyGiftAPI.create(gift)`: optimistic create; return value does not mean server confirmation.
- `SunnyGiftAPI.update(id, patch)`, `remove(id)`: optimistic mutations, same outbox.
- `SunnyGiftAPI.refresh()`: explicit GET, preserving pending operations.
- `SunnyGiftAPI.pending()`: pending metadata without the file payload.
- `sunny:memory-saved`: UI accepted a gift, with ID and layout.
- `sunny:gift-sync`: queued/sending/failed/synced, with ID, operation ID, attempts, nextRetryAt, lastError.
- `sunny:gift-list-error`: GET failure; cached data remains.

IndexedDB database `sunny-love-universe` version 2 adds `giftCache` and `giftOutbox` stores. Legacy `sunny.world.v1` localStorage records are migrated into the local test adapter only when durable IndexedDB storage is available. The legacy collection key is removed after migration. New localStorage keys are `sunny.gift.submit.v58.<operationId>`. Data persists only when the browser allows storage on that origin. Clearing site data, exceeding quota, a hard crash before the first disk commit, or opening a different file origin can prevent recovery. Serve the website from a stable HTTPS origin for production. Use backend backup and durable server storage.

## My Love deployment

The production build uses the HTTPS My Love URL from site.config.json. SUNNY_GIFT_API can override it. For local API testing, run:

    SUNNY_GIFT_API=http://127.0.0.1:3000/api/my-love npm run dev

A preview without the override uses the local adapter. The My Love HTTP adapter keeps an anonymous owner token in localStorage for this browser. Clearing the token removes access to owner-only gifts on this browser. Media URLs returned by the API are resolved against the configured API host.
