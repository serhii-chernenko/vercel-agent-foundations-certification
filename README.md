# Ship It Shop — Vercel Agent Foundations Certification

A Next.js e-commerce app used as the hands-on project for the Vercel Agent Foundations Certification. The storefront brand is **Ship It Shop**; the backend it talks to is the Vercel Swag Store API.

The repo has two layers:

1. **A working storefront** — products, search, product pages, cart, promotions, and categories, backed by the live Vercel Swag Store API. There is no local product or cart database; reads happen in Server Components and mutations go through Server Actions, so the deployment-protection secret never reaches the client.
2. **Two AI agents** — a shopping agent in the storefront chat (robot icon in the header) and a store admin agent at `/admin`. Both run as durable Vercel Workflows (`lib/agent.ts`, `lib/tools.ts`, `lib/admin-tools.ts`, `lib/workflows/*`); the admin agent also uses a Vercel Sandbox for calculations and its memory file.

## Tech stack

- **Next.js 16** (App Router) with **React 19**
- **TypeScript** (`strict`), `@/*` path alias → project root
- **Tailwind CSS v4** + **shadcn/ui** (new-york style); `lucide-react` icons
- **AI SDK 7** (`ai`, `@ai-sdk/react`) for the agent chapters
- **pnpm** (see `pnpm-lock.yaml`)

## Getting started

Prerequisites: Node.js 22+ and [pnpm](https://pnpm.io).

```bash
pnpm install
vercel link
vercel env pull .env.local   # BYPASS_SECRET, API_BASE_URL and VERCEL_OIDC_TOKEN
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

The storefront only needs `BYPASS_SECRET` to run. The agents need `VERCEL_OIDC_TOKEN` for the AI Gateway and Vercel Sandbox; it expires after 12 hours, so run `vercel env pull .env.local` again when it does.

## Environment variables

| Variable                              | Required        | Purpose                                                                                                                                                             |
| ------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BYPASS_SECRET`                       | Yes             | Vercel deployment-protection bypass secret. Sent as the `x-vercel-protection-bypass` header on every API call. Server-only — never give it a `NEXT_PUBLIC_` prefix. |
| `API_BASE_URL`                        | No              | Override the backend API base URL. Defaults to `https://vercel-agentic-swag-store-api.vercel.app/api`.                                                              |
| `VERCEL_OIDC_TOKEN`                   | Yes, for agents | Short-lived token from `vercel env pull`. Authenticates the AI Gateway and Vercel Sandbox locally; provided automatically on Vercel.                                |
| `AI_GATEWAY_API_KEY`                  | No              | AI Gateway API key, an alternative to the OIDC token for model calls only.                                                                                          |
| `STORE_BUSINESS_AGENT_URL`            | Not used        | Not used by this app: the admin agent runs in this app. HTTP base URL of the deployed store-business-agent.                                                         |
| `STORE_BUSINESS_AGENT_BASIC_USER`     | Not used        | Not used by this app. HTTP Basic auth user matching the agent's `ADMIN_AGENT_BASIC_USER`.                                                                           |
| `STORE_BUSINESS_AGENT_BASIC_PASSWORD` | Not used        | Not used by this app. HTTP Basic auth password matching the agent's `ADMIN_AGENT_BASIC_PASSWORD`.                                                                   |
| `NEXT_PUBLIC_SITE_URL`                | No              | Public site URL used for metadata. Defaults to `http://localhost:3000`.                                                                                             |

`.env.local` is gitignored; `.env.example` is the redacted template.

## Scripts

| Command      | Description                                                                               |
| ------------ | ----------------------------------------------------------------------------------------- |
| `pnpm dev`   | Start the dev server on http://localhost:3000                                             |
| `pnpm build` | Production build                                                                          |
| `pnpm start` | Serve the production build                                                                |
| `pnpm lint`  | Wired to `eslint .`, but ESLint is not installed yet — this fails until a linter is added |

There is no test framework configured.

## Project structure

```
app/
  (store)/                 # storefront route group
    page.tsx               # / — home (force-static, revalidate 60)
    search/                # /search — dynamic, reads ?q & ?category
    products/[param]/      # /products/:idOrSlug — SSG product detail
  admin/                   # /admin dashboard + /admin/login (demo auth)
  api/
    chat/route.ts          # customer chat
    chat/[id]/stream/      # durable-agent stream resume
    admin/chat/route.ts    # admin agent chat
  layout.tsx               # synchronous root layout (keeps routes statically renderable)
lib/
  api.ts                   # typed fetch wrapper for the Swag Store API (server-only)
  types.ts                 # shared API/domain types
  format.ts                # formatPrice() — API prices are integer cents
  cart-token.ts            # httpOnly cart_token cookie helpers
  cart-actions.ts          # 'use server' cart mutations (revalidateTag('cart'))
  admin-auth.ts            # demo admin auth constants
  admin-actions.ts         # 'use server' admin login/logout
  agent.ts, tools.ts       # both agents + shopping tools (admin tools in admin-tools.ts)
  workflows/               # chat / admin-chat / return flows
components/
  cart-*.tsx               # cart provider, button, and sheet (client)
  agent-chat.tsx, admin-agent-chat.tsx, ai-elements/   # chat UI (workshop)
  header, footer, product-*, promo-banner, category-showcase, ...
```

## How it works

### Storefront & data layer

`lib/api.ts` is a typed `fetch` wrapper that talks to the live Swag Store API and injects the `BYPASS_SECRET`. It's server-only by convention. Read endpoints use ISR (`next: { revalidate: 300, tags: [...] }`); stock checks and all cart endpoints use `cache: 'no-store'`. Cart mutations run as Server Actions and call `revalidateTag('cart')`.

The cart UUID issued by the API is stored in an `httpOnly` `cart_token` cookie (`lib/cart-token.ts`). `components/cart-provider.tsx` hydrates the cart on the client at mount and uses `useOptimistic` for snappy updates, so the root layout can stay synchronous and routes can render statically.

Render modes: `/` is **static** (`force-static`, `revalidate = 60`), `/products/[param]` is **SSG** (`generateStaticParams` + `generateMetadata`), and `/search` is **dynamic** (it reads `searchParams`).

### Admin

`/admin` is gated behind `/admin/login` with a simple demo cookie set by `lib/admin-actions.ts`. The dashboard hosts the admin agent chat UI, which posts to `/api/admin/chat`. That route checks the admin cookie itself and returns 401 without it.

## Deployment

Deploys to [Vercel](https://vercel.com). In the project's environment variables set `BYPASS_SECRET`. The AI Gateway and Vercel Sandbox use the deployment's OIDC token, so they need no extra variables. `images.remotePatterns` in `next.config.mjs` is whitelisted for the Vercel Blob hosts the API serves product images from — add hostnames there if the API starts returning images from a new domain.
