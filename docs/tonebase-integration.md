# Maqam Tuner ↔ ToneBase integration

## Runtime contract

The browser client is `tonebase-client.js`. It exposes `window.ToneBaseClient` and reads `window.TONEBASE_CONFIG.apiBaseUrl`. Configure that value to the deployed ToneBase API root, including `/api/v1`, for example `https://api.example.com/api/v1`.

The default URL is intentionally empty: the tuner remains fully usable offline and continues using its existing local/Web Audio sounds until a real API URL is configured. No admin token belongs in GitHub Pages, `tonebase-config.js`, local storage, or any browser request.

## Public endpoints used by the adapter

- `GET /families`
- `GET /instruments?familyId={id}`
- `GET /libraries`
- `GET /presets`
- `GET /samples?instrumentId={id}&libraryId={id}`

All collection endpoints return `{ "data": [...], "meta": { "page": 1, "limit": 25, "total": 0 } }`. The adapter preserves pagination metadata and normalizes sample audio URLs to absolute URLs.

## Sample object

```json
{
  "id": 42,
  "name": "Oud C3",
  "audioUrl": "/api/v1/samples/42/audio",
  "instrumentId": 3,
  "libraryId": 2,
  "format": "wav",
  "fileSizeBytes": "184320",
  "midiNote": 48,
  "octave": 3,
  "velocityMin": 1,
  "velocityMax": 127,
  "rootNote": 48,
  "sampleRate": 44100,
  "durationMs": 2150,
  "loopStart": null,
  "loopEnd": null,
  "articulation": "plucked"
}
```

Frontend mapping: `audioUrl` → audio source, `format` → decoder/format hint, `midiNote` and `rootNote` → sample mapping, `octave` / velocity range / loop metadata → optional sampler controls. Use the URL returned by the API as-is after URL resolution; do not infer file paths from IDs or storage keys.

## CORS and deployment

ToneBase allows only exact origins listed in `CORS_ALLOWED_ORIGINS`. Include `https://mohammadbs24354.github.io` for the published tuner and the exact local development origin when needed. Never use `*` for production. The API must be reachable over HTTPS from the browser. Configure the API host, TLS and DNS before setting the frontend URL.

## Security boundary

The adapter is read-only and uses public catalog endpoints only. All `/admin/*` routes remain protected by the server-side bearer token and must be called only from the secured admin application or trusted server-side tooling. The static tuner must never upload samples or change publication state.
