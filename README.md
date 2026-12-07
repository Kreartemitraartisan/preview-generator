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

## Panel overlap and materials

The violet outline marks the overlap allowance on all four edges of each
panel. At the default 2 cm per edge, two adjacent untrimmed panels share
4 cm. Cut dimensions include this allowance and any separate outer trim
bleed, and respect the selected material's printable width.

Catalog roll lengths are estimated at 15 m until confirmed. The Linen entry
is unavailable for planning while its dimensions are unconfirmed. Gold
Metallic requires a single unjoined panel.

In Vertical mode, drag the purple panel handles left or right to resize
neighboring panels. The handles stop at the selected printable width, and the
guide uses the adjusted cut dimensions. Mixed mode keeps its composition
zones in the controls.
