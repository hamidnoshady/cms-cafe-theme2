# Savory Box Menu — Eshobe CMS Restaurant & Café Theme

A deployable **Eshobe CMS v1** restaurant and café menu theme (`savory-box-menu`) designed around the **Savory** pastel box-menu dashboard aesthetic, supporting both Persian (`fa` RTL with self-hosted Vazirmatn) and English (`en` LTR with self-hosted Plus Jakarta Sans).

## Key Features

- **Savory Box Menu UI (Desktop & Mobile)**
  - Soft multicolor ambient background with pink, lavender, peach, and mint gradients behind translucent, pastel-tinted menu surfaces.
  - shadcn/ui-aligned semantic tokens and accessible button, card, and input variants, adapted to the existing framework-free Eshobe SSR architecture.
  - 3-column pastel-tinted dish card grid on desktop (`pink`, `cyan`, `peach`, `lime`, `sky`), circular plated dish photos, heart favourite toggle (`localStorage`), formatted prices, and `+ Add` pill buttons.
  - GSAP-powered staggered page/card reveals, food-photo hover motion, favourite feedback, and detail/checkout dialog transitions; respects `prefers-reduced-motion`.
  - Responsive mobile view (`<= 640px`) with compact top icon bar (`Search`, `Notification`, `Menu`), synchronized search pills, category & favourites filter bar, horizontal pastel dish cards with `15% Off` discount badges (`compareAtPrice`), rounded-square `+` buttons, and `Reviewers / Overall Rating` card.
- **Full Eshobe CMS Storefront & Café POS Contract (`contractVersion: 1`)**
  - Serves `/` and `/menu` (preserving `?tableToken=` / `?t=` for table QR scans), `/products`, `/products/:slug`, `/posts`, `/posts/:slug`, `/search`, `/checkout/:orderId?r=<sig>`, `/robots.txt`, `/sitemap.xml`, `GET /api/health`, and `POST /api/revalidate` (raw-body HMAC-SHA256).
  - Supports POS-synced `modifierGroups` (required & optional add-ons with min/max selection bounds and `priceDelta`), `menuAvailability` (`available`, `sold_out`, `unavailable`), `menuOrder` sorting, in-memory multi-item cart, `serviceMode` (`dine_in` / `takeaway`), `paymentChoice` (`counter` / `online`), and idempotent `checkoutRequestId`.
  - Proxies visitor writes (`POST /api/checkout`, `POST /api/form-submissions`) over `node:http` / `node:https` preserving the visitor `Host` header, stripping `ESHOBE_API_KEY` and cookies, blocking draft/tenant query overrides, and rejecting proxy loops (`508`).
  - Verifies 22-char base64url HMAC-SHA256 receipt tokens (`ESHOBE_RECEIPT_SECRET`) before reading `orders`, rendering both payment state and kitchen fulfilment (`order.cafe.fulfillment` + `fulfillmentReason` + `tableLabel`).
  - Implements Eshobe's `THEME_SETTINGS_STANDARD.md` including `responsiveFontSize` typography tokens (`pageTitleSize`, `cardTitleSize`, `bodySize`, `priceSize`).

## Scripts

```bash
npm run dev                # Start local design preview on http://localhost:3000 (DEMO_MODE=true)
npm start                  # Start production SSR server (requires Eshobe CMS env vars)
npm run validate:manifest  # Validate eshobe.theme.json, security boundaries, and Dockerfile
npm run lint               # Static syntax and secret boundary checks
npm run typecheck          # Validate runtime settings and responsiveFontSize schema
npm test                   # Run Node contract & security test suite
npm run test:browser       # Run headless Chromium desktop/mobile UI & POS checkout audits
npm run build              # Verify production SSR artifact readiness
```

## Environment Variables

Injected automatically by Eshobe CMS in production (see `.env.example`):

- `ESHOBE_CMS_URL` — Upstream Eshobe CMS origin
- `ESHOBE_API_KEY` — Server-only site read API key (`Bearer`)
- `ESHOBE_SITE_ID` — Site UUID
- `ESHOBE_PUBLIC_ORIGIN` — Public canonical origin
- `ESHOBE_REVALIDATE_SECRET` — Webhook HMAC secret for `POST /api/revalidate`
- `ESHOBE_RECEIPT_SECRET` — Tenant secret for signing/verifying `/checkout/:orderId?r=...`
