# Sabbath Voice · Agent quick guide

Sabbath Voice is a Zimbabwe-rooted Christian audio library for sermons, Bible studies, sermon series and ministry voices. Visitors can browse and listen without an account. Registered users can save and discuss messages. The ministry dashboard lives at `/admin`.

## Stack

- Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4
- Postgres through Drizzle ORM and `pg`
- Better Auth email/password accounts
- Local, Neon S3-compatible, or Cloudflare R2 media storage
- Persistent audio player, listening progress, bookmarks, comments and PWA support

## Quick map

| Area | Start here |
| --- | --- |
| Landing page and site shell | `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css` |
| Navigation, theme and player | `src/components/layout/`, `src/components/theme-toggle.tsx`, `src/components/player/` |
| Public sermon browsing | `src/app/discover/`, `src/app/sermons/`, `src/lib/queries.ts` |
| Sign-in and roles | `src/lib/auth.ts`, `src/lib/permissions.ts`, `src/components/auth/` |
| Admin dashboard | `src/app/admin/`, `src/components/admin/`, `src/app/api/admin/` |
| Database tables and changes | `src/db/schema.ts`, `drizzle/` |
| Media uploads and playback | `src/lib/storage/`, `src/lib/media-serve.ts`, `src/app/api/media/` |

## Roles

- **Visitor:** no account; can browse, search, stream and share public sermons and series.
- **User:** can comment, like, bookmark, manage a profile and review listening history.
- **Admin:** can upload, edit, publish and delete content, manage series/presenters and moderate comments.
- **Super admin:** all admin powers plus user and administrator management and platform-wide control.

Only `user`, `admin` and `super_admin` are stored in the database. Visitors are unauthenticated, not a database role. Never trust a role sent by the browser; enforce access in server routes and permission helpers.

The dashboard's sermon search runs against Postgres and matches sermon title, pastor name and sermon date. Pastors and presenters are stored in the `presenters` table; sermon forms select from that table. Presenter contact details are optional.

## Local setup

1. Copy `.env.example` to `.env.local` and set the Postgres URL, `BETTER_AUTH_SECRET` and app URLs.
2. Install packages with `npm install`.
3. Apply migrations with `npm run db:migrate` (use `DATABASE_URL_UNPOOLED` for migrations when available).
4. Start with `npm run dev`.

Useful checks are `npm run typecheck` and `npm run lint`. Run `npm run build` only when the user asks for a production build. Do not run tests unless the user asks.

`npm run db:seed` creates or resets an admin account from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env.local`. With `SEED_DEMO_CONTENT=true`, it also adds three clearly marked, unpublished search examples and a fake presenter with no contact details. They contain no audio and should never be published. Do not put test credentials in source files or commit them.

Keep `.env.local`, database URLs, auth secrets and other credentials out of Git. Do not add demo sermons to a live database unless the user explicitly requests them.

## Next.js version note

This project uses Next.js 16. Before changing routing, request APIs, rendering or configuration, read the relevant guide under `node_modules/next/dist/docs/`. `AGENTS.md` contains the generated Next.js instructions.
