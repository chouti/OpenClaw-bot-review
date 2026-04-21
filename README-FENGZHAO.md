# Fengzhao MAS Console Local Notes

## Auth
This dashboard is protected with HTTP Basic Auth via `middleware.ts`.

Local private credentials live in:
- `.env.local`

Required env vars:
- `DASHBOARD_BASIC_AUTH_USER`
- `DASHBOARD_BASIC_AUTH_PASS`

## Safe workflow
- Keep real credentials only in `.env.local`
- `.env.local` is gitignored
- Share only `.env.example`

## Production start
Build first:

```bash
npm run build
```

Then start on all interfaces:

```bash
PORT=3000 HOSTNAME=0.0.0.0 node run-prod.js
```

## Current access model
- Remote URL example: `http://100.77.109.125:3000`
- Browser will prompt for Basic Auth credentials before loading the app
