# PM-01 repository and Supabase baseline

## Repository and build

- Baseline `main` commit is `d2bcfbbde066a52a8946b2f5f0b2171a29e3e1d7`. The remote listed only `main` at inspection. Work uses `feature/ui-ux-enhancement`.
- Vite loads the React application from `index.html` and `src/main.jsx`. Routes live in `src/App.jsx`, authentication in `src/context/AuthContext.jsx`, the Supabase client in `src/lib/supabase.js`, and desktop and mobile navigation in `src/components/Sidebar.jsx`. Page modules use shared CSS in `src/index.css`.
- The package declares React 18, React Router 6, Vite 5, Supabase JS 2, Recharts 2 and date-fns 3. The npm lockfile supports `npm ci`. Package scripts are `dev`, `build` and `preview`. No test suite or test script was found.
- Netlify configuration supplies the SPA fallback to `/index.html`. The repository does not specify a Netlify build command or publish directory. Verify the existing Netlify configuration builds the application and publishes generated `dist` before integrating this change. Netlify was not contacted or reconfigured.
- Baseline `npm ci` and the Vite build passed with Node 24.22.3 and npm 11.19.1. The output matched the names of the three tracked build files. npm reported that esbuild's postinstall script was outside its script allowlist. Vite reported the baseline output directory was outside the repository. There were no baseline build failures.
- Source routes match the seven landlord modules and two tenant modules from the specification. The source contains email/password sign-in and sign-out, a password reset email request, role-based navigation, a desktop sidebar and mobile bottom navigation, monthly initialization, meter readings, opening arrears, payment recording, and allottee move-in and move-out. These were verified by source inspection.

## Environment configuration

Copy `.env.example` to `.env` for local development. Configure `VITE_SUPABASE_URL` with the endpoint and `VITE_SUPABASE_ANON_KEY` with an anon or publishable key. Vite exposes these values to the browser. Keep service-role keys and Supabase secret keys out of all frontend configuration.

The baseline `.env` contained an endpoint and a JWT whose decoded role was `anon`. The checked-in JavaScript bundle contained that same public client key. No privileged credential was detected in the inspected environment file. The branch removes both `.env` and generated `dist` files from tracking while preserving local copies. Untracking preserves earlier commits and their contents. Git history and credentials were left intact.

## Supabase calls and expected access

The browser uses the Supabase Auth session APIs to restore and observe sessions, sign in with a password, sign out, and request a reset email. It selects the current user's property ownership to choose between the landlord and tenant UI. The routes enforce UI navigation. Database grants, Row Level Security (RLS), and RPC authorization must enforce actual data access.

| Table | Frontend operations | Expected database access |
| --- | --- | --- |
| `properties` | Role lookup, dashboard count, reads and related joins, create, edit and delete | Landlord access scoped to owned properties. Tenant reads limited to property details needed for their own records. |
| `units` | Reads and related joins, create, edit and delete | Landlord access scoped through property ownership. Tenant reads limited to their own occupancy records and required unit details. |
| `allottees` | Reads and related joins, create, edit and record move-out | Landlord access scoped through the allottee's unit and property. Tenant reads scoped to their own allottee identity and required fields. |
| `monthly_ledger` | Dashboard, ledger, arrears, My Bill and current My Payments reads, plus closing-reading updates | Landlord access scoped through owned units. Tenant reads restricted to their own allottee records. Closing-reading updates require landlord authorization on the affected row. |
| `payments` | Landlord listing and payment insertion | Landlord access scoped to owned units. Insertions should validate unit/allottee association. Any tenant payment history requires read access scoped to that tenant's allottee identity. |

| RPC | Frontend caller | Expected database access |
| --- | --- | --- |
| `initialize_month` | Dashboard and Monthly Ledger | Authenticated landlord only. Scope all initialized records to the caller's owned properties. |
| `set_opening_reading` | Monthly Ledger | Authenticated landlord only, with ownership checked for the supplied unit. |
| `set_opening_arrears` | Monthly Ledger | Authenticated landlord only, with ownership checked for the supplied unit. |

Anonymous callers should have no access to the listed application records or billing RPCs. The repository contains no schema, RLS policies, database grants, or RPC definitions. These are expected boundaries inferred from frontend usage. Live enforcement is unverified. Several queries, including the tenant bill query and its joins, depend on database policies for row isolation. A review of database definitions should also verify related-table exposure and how a signed-in user maps to an allottee. No Supabase requests or migrations were executed.

## Pre-existing issues and open scope

- My Payments reads `monthly_ledger` and calls an undefined `setRows` instead of populating its payment state. Vite's baseline build passes despite this runtime defect. The intended payments query and tenant isolation need verification before changing this financial display.
- Login requests a password reset email. Source review found no password update screen or `updateUser` call to complete the recovery flow in this application.
- Role detection assumes an account owning at least one visible property is a landlord and classifies all other accounts as tenants, including when the property lookup fails. This behavior is part of the baseline.
- The supplied specification ends during PM-01.3. The remaining PM-01.3 requirements and PM-02 design requirements are pending.
