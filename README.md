# Sabbath Voice

A Christian sermon and ministry audio library rooted in Zimbabwe. Visitors can browse, search, stream and share sermons; registered users can save messages and keep listening history. Churches and ministry admins can maintain a reusable pastor directory and publish teaching.

## Development

```sh
npm install
npm run dev
```

Set up `.env.local` from `.env.example` first. Apply database migrations with `npm run db:migrate`; the migration connection should use `DATABASE_URL_UNPOOLED` when available.

## Roles and access

The app stores three account roles: `user`, `admin`, and `super_admin`. Visitors do not have accounts or database roles.

- **User**: default for public registration. Can listen, comment, save, and manage their own profile.
- **Presenter**: an additional privilege granted by an Admin/Super Admin to an existing user (not a separate account). Presenters keep normal user abilities and get a Presenter Dashboard for their own sermons/series/submissions.
- **Admin**: manages content, reviews presenter submissions, publishes/requests changes/rejects, manages presenter access, and moderates.
- **Super Admin**: all Admin abilities plus role/user administration.

Public registration never allows privileged role selection. Presenter/admin permissions are enforced server-side.

## Presenter submissions

Presenter sermons use a review workflow: `DRAFT` → `PENDING_REVIEW` → (`CHANGES_REQUESTED` / `REJECTED` / `PUBLISHED`) and can be `ARCHIVED`. Only Admin/Super Admin can publish. Publishing records the reviewing admin and notifies the presenter by email when Brevo is configured.

## Profiles and privacy

Every user has one profile (name, username, avatar, bio, church affiliation, country/location, optional phone/contact). Profile fields have per-field visibility settings; email and phone are private by default. Public comments show the user's name and public affiliation (church/location) when allowed.

## Email (Brevo)

Transactional email is sent through Brevo when configured. Set `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, and optionally `BREVO_SENDER_NAME` in `.env.local`. If these are missing, the app logs and skips email delivery (no fake credentials). Templates cover presenter access granted/revoked, submission confirmation, publish, changes requested, and rejection. Account verification/password reset hooks can use the same `src/lib/email.ts` service.

## Database migrations

Apply migrations before testing the new access/profile features:

```sh
npm run db:migrate
```

The latest migration (`drizzle/0004_presenter_access_profiles.sql`) adds profile fields, `users.is_presenter`, presenter-user linking, and sermon review fields/statuses. Use `DATABASE_URL_UNPOOLED` for migrations when available.

## Admin test data

`npm run db:seed` creates the test administrator from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`. Set `SEED_DEMO_CONTENT=true` to also create clearly marked draft search examples and a fake pastor record. These drafts have no audio and are not for publication.

Keep database URLs, auth secrets and test passwords in `.env.local`; never commit them.
