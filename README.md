# Mural Layout Planner

## Run locally

Use Node.js 24 and pnpm 11. Install from the lockfile:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000. To enable the optional AI panel advisor, copy
`.env.example` to `.env.local` and set `GEMINI_API_KEY`, or configure the key
as a server environment variable.

## Run in production

```sh
pnpm build
pnpm start
```

The production server uses `PORT` (default 3000). Deploy the Express server
with the `dist` directory to keep the AI endpoint and HTTP cache policy active.

- Vite fingerprints the files in `/assets/`. The server marks them public and
  immutable for one year, so browsers and compatible CDNs can reuse them.
- HTML revalidates on each visit. JavaScript and CSS are compressed when the
  browser supports it. The interactive print guide loads when opened.
- The AI recommendation endpoint sends `Cache-Control: no-store`.

When using a CDN or reverse proxy, preserve the response cache headers and
the `Vary: Accept-Encoding` header. Keep previous fingerprinted assets
available during rolling deploys so open tabs can still load the print guide.
