# PM-01 repository and Supabase baseline

## Repository and build

- Baseline `main` commit is `d2bcfbbde066a52a8946b2f5f0b2171a29e3e1d7`. The remote listed only `main` at inspection. Work uses `feature/ui-ux-enhancement`.
- Vite loads the React application from `index.html` and `src/main.jsx`. Routes live in `src/App.jsx`, authentication in `src/context/AuthContext.jsx`, the Supabase client in `src/lib/supabase.js`, and desktop and mobile navigation in `src/components/Sidebar.jsx`. Page modules use shared CSS in `src/index.css`.
- The package declares React 18, React Router 6, Vite 5, Supabase JS 2, Recharts 2 and date-fns 3. The npm lockfile supports `npm ci`. Package scripts are `dev`, `build` and `preview`. No test suite or test script was found.
- Netlify configuration supplies the SPA fallback to `/index.html`. The repository does not specify a Netlify build command or publish directory. Verify the existing Netlify configuration builds the application and publishes generated `dist` before integrating this change. Netlify was not contacted or reconfigured.
- Baseline `npm ci` and the Vite build passed with Node 24.22.3 and npm 11.19.1. The output matched the names of the three tracked build files. npm reported that esbuild's postinstall script was outside its script allowlist. Vite reported the baseline output directory was outside the repository. There were no baseline build failures.
- Source routes match the seven landlord modules and two tenant modules from the specification. The source contains email/password sign-in and sign-out, a password reset email request, role-based navigation, a desktop sidebar and mobile bottom navigation, monthly initialization, meter readings, opening arrears, payment recording, and allottee move-in and move-out. These were verified by source inspection.

## Environment configuration

### Isolated development

1. Use an existing local Supabase instance with the necessary schema and synthetic records. The repository does not provision a database.
2. Put the two `VITE_LOCAL_SUPABASE_*` settings from `.env.example` in `.env.development.local`. Set the URL to the local endpoint and the key to its public client key.
3. Run `npm ci` and `npm run dev`. The dev server rejects non-loopback endpoints and uses the local variables independently of a developer's existing `.env`.

Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for builds. For Netlify, set both as build environment variables for the specific deploy context (Branch deploys or Deploy Previews) and rebuild that preview. For Vercel, set both in Project Settings → Environment Variables for the target environment and redeploy the preview. The checked-in Vercel rewrite serves the SPA for direct links such as `/login`. For isolated previews use a nonproduction Supabase project. Missing values and the example placeholders now fail the build instead of creating a sign-in page that cannot connect. Vite exposes the endpoint and public key to the browser. Both the build and development server reject Supabase secret keys and legacy service-role JWTs before bundling. For an isolated preview, build with the local endpoint and its public key by overriding the build variables. `npm run preview` serves whichever backend settings were compiled into `dist`.

The baseline `.env` contained an endpoint and a JWT whose decoded role was `anon`. The checked-in JavaScript bundle contained that same public client key. No privileged credential was detected in the inspected environment file. The branch removes both `.env` and generated `dist` files from tracking while preserving local copies. Untracking preserves earlier commits and their contents. Git history and credentials were left intact.

## Supabase calls and expected access

The browser uses the Supabase Auth session APIs to restore and observe sessions, sign in with a password, sign out, and request a reset email. It selects the current user's property ownership to choose between the landlord and tenant UI. The routes enforce UI navigation. Database grants, Row Level Security (RLS), and RPC authorization must enforce actual data access.

| Table | Frontend operations | Expected database access |
| --- | --- | --- |
| `properties` | Role lookup, dashboard count, reads and related joins, create, edit and delete | Landlord access scoped to owned properties. Tenant reads limited to property details needed for their own records. |
| `units` | Reads and related joins, create, edit and delete | Landlord access scoped through property ownership. Tenant reads limited to their own occupancy records and required unit details. |
| `allottees` | Reads and related joins, create, edit and record move-out | Landlord access scoped through the allottee's unit and property. Tenant reads scoped to their own allottee identity and required fields. |
| `monthly_ledger` | Dashboard, ledger, arrears and My Bill reads, plus closing-reading updates | Landlord access scoped through owned units. Tenant reads restricted to their own allottee records. Closing-reading updates require landlord authorization on the affected row. |
| `payments` | Landlord listing and payment insertion | Landlord access scoped to owned units. Insertions should validate unit/allottee association. Any tenant payment history requires read access scoped to that tenant's allottee identity. |

| RPC | Frontend caller | Expected database access |
| --- | --- | --- |
| `initialize_month` | Dashboard and Monthly Ledger | Authenticated landlord only. Scope all initialized records to the caller's owned properties. |
| `set_opening_reading` | Monthly Ledger | Authenticated landlord only, with ownership checked for the supplied unit. |
| `set_opening_arrears` | Monthly Ledger | Authenticated landlord only, with ownership checked for the supplied unit. |

Anonymous callers should have no access to the listed application records or billing RPCs. The repository contains no schema, RLS policies, database grants, or RPC definitions. These are expected boundaries inferred from frontend usage. Live enforcement is unverified. Several queries, including the tenant bill query and its joins, depend on database policies for row isolation. A review of database definitions should also verify related-table exposure and how a signed-in user maps to an allottee. Verification used synthetic browser responses. No requests were sent to a live Supabase instance, and no migrations were executed.

## Pre-existing issues and open scope

- The baseline My Payments screen read `monthly_ledger` and crashed by calling an undefined state setter. The workspace preview now shows a dedicated unavailable state. Before enabling tenant payment history, verify the link from the authenticated account to its allottee records and confirm that payment RLS permits only those records. A real history requires the existing database policy definitions or read-only access to a nonproduction schema.
- The auth context exposes a reset-email helper. The existing login screen has no reset request control or password update flow. Completing the tenant login and recovery interface belongs with PM-05.
- A successful role lookup still uses property ownership to choose landlord or tenant navigation. An unsuccessful lookup now blocks protected pages and offers reload or sign-out. Auth session changes cancel pending lookups so obsolete results cannot update a newer session.
