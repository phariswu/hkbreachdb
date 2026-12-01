# HK Breach Watch

Astro site for a source-led register of publicly reported Hong Kong data incidents. Incident entries are managed as local Keystatic content and built into the static site.

## Run locally

```sh
npm install
npm run dev
```

## CSV import

Start from `templates/incident-import.csv`. Keep the header names and order unchanged. The template includes the 10 displayed spreadsheet columns plus `Public Source Citations`; put one public HTTPS source URL per line in that cell, quoting the cell if it contains line breaks.

Use ISO dates (`YYYY-MM-DD`), `Yes` or `No` for the two boolean columns, and `Confirmed`, `Suspected`, or `Non-HK / Excluded Scope` for `Status`. Leave `Estimated Affected Count` blank when unknown.

Before importing, review the file and ensure it contains only incident-level summaries from public sources. Never include personal records, credentials, or breach-dump contents. Then run:

```sh
npm run import:csv -- path/to/incidents.csv --confirm-sanitized --dry-run
npm run import:csv -- path/to/incidents.csv --confirm-sanitized
```

The dry run validates every row without writing files. Imports create Keystatic JSON entries under `src/content/incidents/`; existing entries are never overwritten. Records without a valid public citation are rejected.

## Build

```sh
npm run build
npm run preview
```

Production builds are static for Cloudflare Pages. Keystatic's server-backed admin is intended for local development; publishing an online editor requires a server-capable deployment target.
