# HK Breach Watch

HK Breach Watch is a public, source-led register of data incidents reported in Hong Kong. It is designed to help readers compare incident status, sector, reported cause, disclosed data categories, and estimated impact in one table.

The register is for incident-level summaries based on public disclosures. It is not a repository of stolen data. Do not add personal records, credentials, breach dumps, or other material that could expose affected people. Do not present allegations as confirmed facts; preserve the source and uncertainty in every record.

## What The Site Shows

The register displays these columns in the same order as the supplied spreadsheet:

1. Date Reported
2. 90-Day Window
3. Status
4. Cited by HKCERT
5. Sector Category
6. Industry Sub-Category
7. Organisation / Company Name
8. Breach Type & Root Cause
9. Compromised Data Details
10. Estimated Affected Count

The table supports text search and filters for status and sector. On narrow screens it keeps the spreadsheet-style column widths and scrolls horizontally. Source links are shown under the organisation name. Records without a public source citation are not displayed. Leave an affected count blank when it is unknown; do not infer one.

## Project Structure

The Git repository root contains workspace-level setup and the Astro application:

```text
.
|-- .github/agents/              # Hong Kong incident catalog coding agent
|-- .vscode/tasks.json            # Build and local server tasks
|-- .gitignore                    # Ignore generated files and local secrets
`-- celestial-cycle/               # Astro application root
	|-- astro.config.mjs           # Astro SSR, Cloudflare adapter, React, Keystatic
	|-- wrangler.jsonc              # Cloudflare Worker entrypoint and asset binding
	|-- keystatic.config.ts        # Incident schema and local/GitHub storage modes
	|-- scripts/import-incidents.mjs
	|-- templates/incident-import.csv
	|-- src/pages/index.astro      # Public incident register
	`-- src/content/incidents/     # Imported JSON records (created on import)
```

`src/pages/index.astro` renders the table and filters. `keystatic.config.ts` defines the incident fields. The CSV importer writes one JSON entry per incident under `src/content/incidents/`; the page loads these entries at build time, so imported records become part of the static site after the next build and deployment.
`src/pages/index.astro` renders the table, filters, and sector summary. `keystatic.config.ts` defines incident fields and switches from local storage in development to GitHub storage in production. The CSV importer writes one JSON entry per incident under `src/content/incidents/`; these records are bundled into the site build.

## Local Development

Requirements: Node.js `20.19.0` or newer and npm.

Run commands from the Astro application directory:

```sh
cd celestial-cycle
npm install
npm run dev
```

Astro prints the local URL when the server starts. It normally uses port `4321`; if that port is occupied, Astro selects another port.

## Import Records From CSV

Use [`templates/incident-import.csv`](templates/incident-import.csv) as the starting point. Keep its header names, spelling, and column order unchanged. It contains the 10 displayed columns plus one required editorial field:

```text
Public Source Citations
```

Put at least one public HTTPS source URL in this field. Use one URL per line; quote the CSV cell if it contains line breaks. The importer accepts these values:

- `Date Reported`: a valid `YYYY-MM-DD` date.
- `90-Day Window` and `Cited by HKCERT`: `Yes` or `No`.
- `Status`: `Confirmed`, `Suspected`, or `Non-HK / Excluded Scope`.
- `Estimated Affected Count`: an aggregate disclosed estimate, or blank if unknown.
- Other text fields: concise, source-supported summaries; never raw records or credentials.

Review the CSV before importing. The required flag is a reminder that the file has been checked for sensitive material; it is not an automatic content-safety scan.

From `celestial-cycle/`, validate the file without writing records:

```sh
npm run import:csv -- path/to/incidents.csv --confirm-sanitized --dry-run
```

After reviewing a successful dry run, import it:

```sh
npm run import:csv -- path/to/incidents.csv --confirm-sanitized
```

The importer validates the complete CSV before writing, rejects missing citations and duplicate organisation/date keys, and refuses to overwrite an existing entry. Each record is written to `src/content/incidents/<date>-<organisation>/index.json`. Imported data is source code in the repository: review the generated files, run the build, then commit and deploy them to publish the changes.

## Build And Preview

From `celestial-cycle/`:

```sh
npm run build
npm run preview
```

The production build uses Astro's Cloudflare adapter. Public pages are prerendered where possible, while the Keystatic admin and API routes run on the Worker.
The production build uses Astro's Cloudflare adapter. Public routes and Keystatic's admin/API routes are served by the Worker, with built assets served through the configured assets binding.

## Deploy To Cloudflare Workers

This repository keeps the Astro app in the `celestial-cycle/` subdirectory. Configure Cloudflare Workers Builds with:

- Root directory: `celestial-cycle`
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`

`wrangler.jsonc` configures the Worker server entry point and the generated `./dist` static assets. The build command must run before the deploy command; otherwise Wrangler has no files to upload. This Astro 6 adapter setup targets Cloudflare Workers, not Cloudflare Pages.
`wrangler.jsonc` configures the Worker server entry point and generated `./dist` assets. The build command must run before the deploy command; otherwise Wrangler has no files to upload. This Astro 6 adapter setup targets Cloudflare Workers, not Cloudflare Pages.

## CMS And Login Status

In local development, Keystatic uses local file storage. In production, it uses GitHub storage for `phariswu/hkbreachdb`; editor access is through GitHub accounts with repository write access. There is no email/password registration. Do not put credentials or deployment secrets in CSV files or commit them to the repository.

To enable the hosted editor:

1. Follow Keystatic's [GitHub mode setup](https://keystatic.com/docs/github-mode) to create a GitHub App for this repository.
2. Set `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` as a Cloudflare Workers Builds environment variable. This value is embedded into the admin UI at build time.
3. Add `KEYSTATIC_GITHUB_CLIENT_ID`, `KEYSTATIC_GITHUB_CLIENT_SECRET`, and `KEYSTATIC_SECRET` as Worker secrets in **Workers & Pages → hkbreachdb → Settings → Variables and Secrets**. Keep the client secret and Keystatic secret private; `KEYSTATIC_SECRET` should be a long random value.
4. Rebuild and deploy. Open `/keystatic` and sign in with an account that has write access to the repository.
4. Rebuild and deploy. Open `/keystatic` and sign in with a GitHub account that has write access to the repository. Only set `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` after creating the GitHub App; the Worker route can load before then, but authentication will not complete until all App settings and secrets are configured.

The repository currently contains no incident records. This is intentional; add only reviewed records with public citations.
