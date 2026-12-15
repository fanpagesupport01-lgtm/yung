# yung kai — Afterglow Fan Club

Next.js App Router application for yung kai, backed by Supabase Auth, Postgres, Row Level Security, and Supabase Storage. The site includes a career biography, fan accounts, events and ticket categories, an admin-managed merch shop, admin-reviewed ticket, membership, and merch payments, digital QR tickets and member cards, admin redemption/verification, and admin-managed wallet addresses.

## Run locally

1. Install Node.js 20.9 or newer.
2. Copy `.env.example` to `.env.local` and set your Supabase project URL, publishable/anon key, and server-only service role key. Never expose the service role key with a `NEXT_PUBLIC_` prefix.
3. Install dependencies with `npm install`.
4. Apply the migrations in order from `supabase/migrations/` to your Supabase project in the Supabase SQL editor, or configure/link the Supabase CLI project and run `supabase db push`. If you already ran earlier migrations, apply the later numbered migrations too.
5. Start the app with `npm run dev`.

The migrations create the schema, RLS policies, payment-proof, merch-image, and site-asset storage buckets, four starter membership plans, and the database functions that reserve ticket and merch inventory, review payments, issue tickets/cards, and redeem tickets. The merch migration upgrades the earlier product-level `merch_products`/`merch_orders` schema in place, retaining old order data and mapping existing stock to a single `Legacy stock` variant; the separate `merchandise` table is left untouched. Apply all numbered migrations, including the merch purchase-kind, store, admin user-deletion, and site-customization migrations, before deploying these features. Permanent account deletion removes the user's linked transactions and issued tickets/memberships, restores reserved ticket and merch inventory, and deletes payment-proof uploads.

## Initial administrator

Create a fan account through `/signup`, then promote that account using the Supabase SQL editor:

```sql
update public.profiles as profile
set role = 'admin'
where profile.id = (
  select account.id
  from auth.users as account
  where lower(trim(account.email)) = lower(trim('your-admin-email@example.com'))
)
returning profile.id, profile.role;
```

The query should return exactly one row with `role = admin`. Make sure the email is on one line inside the quotes. To confirm which account was promoted, run:

```sql
select account.email, profile.role
from auth.users as account
join public.profiles as profile on profile.id = account.id
where lower(trim(account.email)) = lower(trim('your-admin-email@example.com'));
```

Sign out and back in afterwards: administrators are routed to `/admin` after sign-in and when opening `/dashboard`. The application intentionally does not expose a public admin-registration path. Admins can invite and manage users, permanently delete eligible test accounts, edit or remove events and ticket categories, edit wallet addresses, create membership plans, review payment evidence, and validate tickets/memberships in `/admin`. Payment requests are streamed through Supabase Realtime, with periodic refresh as a fallback. Account deletion requires confirming the user's email and is blocked for the signed-in administrator or the last active administrator.

## Site customization

After applying `202612150002_site_customization.sql`, the admin dashboard's **Settings** tab can update the artist and community names, tagline, SEO title and description, canonical HTTPS site URL, theme color, artist photo, logo, favicon, app icon, and public copy for each supported language. The public-copy editor groups editable text by page; event, product, and membership text stored as admin-managed records continues to be edited in its existing dashboard section.

Uploaded site assets are public and limited to JPEG, PNG, or WebP files up to 5 MB; favicon and app-icon uploads are PNG. Settings changes update page branding and metadata, the web app manifest, `robots.txt`, and the sitemap. Set the canonical site URL in Settings (or `NEXT_PUBLIC_SITE_URL`) so the sitemap and robots file can publish absolute URLs. The app uses built-in identity and copy defaults until the site-customization migration is applied and settings are saved.

## Payment and ticket behavior

- The public Privacy & Security notice is available at `/privacy`. Review it whenever data collection, storage, hosting, or third-party services change.
- The app never marks a paid request approved in the browser.
- The server uses the authenticated Supabase session for purchase requests; Postgres functions use `auth.uid()` and enforce inventory reservations.
- Gift-card evidence is stored in a private bucket, is limited to JPEG/PNG/WebP images up to 5 MB, and is only exposed to the owner or an administrator through short-lived signed links.
- Product images are uploaded by administrators to the public `merch-images` bucket as JPEG/PNG/WebP files up to 5 MB; the storefront uses the generated Supabase Storage URL.
- Crypto wallet addresses are configured by administrators and published to fans. The platform records a transaction reference but does not independently verify blockchain settlement.
- Requests remain pending until an administrator approves or rejects them. Approval is atomic in Postgres and is the only path that issues paid tickets or memberships or confirms merch orders. Rejection releases reserved ticket and merch inventory. Merch checkout collects recipient name, email, and phone so the team can arrange fulfillment manually.
- Ticket QR codes contain database-backed opaque UUIDs. An administrator redeems a ticket through `/api/tickets/redeem`; a repeated scan is rejected.
- Configure Supabase Auth email confirmation, SMTP, backups, and production URL settings in the Supabase project before launch.
- For signup confirmation links, add `https://your-site.example/auth/callback` to Supabase Auth's allowed redirect URLs and ensure the confirmation email template uses Supabase's confirmation link. The callback exchanges the one-time code for a session, signs the user in automatically, and routes them to the dashboard or admin area.
- Signup collects the fan's full name in Supabase user metadata; the profile trigger stores it in `profiles.full_name`, which personalizes the issued membership card. Apply `202612030002_normalize_signup_profile_name.sql` to trim whitespace on new profile names.
- Apply `202612030003_admin_profile_management_policy.sql` to allow authenticated admins to update fan profiles through the protected user-management API.

## Checks

```bash
npm run typecheck
npm run build
```
