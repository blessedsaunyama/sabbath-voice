# Sabbath Voice

A Christian sermon and ministry audio library rooted in Zimbabwe. Visitors can browse, search, stream and share sermons; registered users can save messages and keep listening history. Churches and ministry admins can maintain a reusable pastor directory and publish teaching.

## Development

```sh
npm install
npm run dev
```

Set up `.env.local` from `.env.example` first. Apply database migrations with `npm run db:migrate`; the migration connection should use `DATABASE_URL_UNPOOLED` when available.

## Roles

The app stores three roles: `user`, `admin`, and `super_admin`. Visitors do not have accounts or database roles. See [PROJECT_INFO.md](PROJECT_INFO.md) for the code map, role permissions, database notes, and agent workflow.

## Admin test data

`npm run db:seed` creates the test administrator from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`. Set `SEED_DEMO_CONTENT=true` to also create clearly marked draft search examples and a fake pastor record. These drafts have no audio and are not for publication.

Keep database URLs, auth secrets and test passwords in `.env.local`; never commit them.
