import { createHash } from 'node:crypto';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';

const headers = [
	'Date Reported',
	'90-Day Window',
	'Status',
	'Cited by HKCERT',
	'Sector Category',
	'Industry Sub-Category',
	'Organisation / Company Name',
	'Breach Type & Root Cause',
	'Compromised Data Details',
	'Estimated Affected Count',
	'Public Source Citations',
];

const statusValues = new Map([
	['confirmed', 'confirmed'],
	['suspected', 'suspected'],
	['non-hk / excluded scope', 'excluded'],
	['excluded', 'excluded'],
]);

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const outputRoot = resolve(projectRoot, 'src/content/incidents');
const sectorOptions = JSON.parse(await readFile(new URL('../src/data/sector-options.json', import.meta.url), 'utf8'));

function parseYesNo(value, field, line) {
	const normalized = value.trim().toLowerCase();
	if (normalized === 'yes') return true;
	if (normalized === 'no') return false;
	throw new Error(`Row ${line}: ${field} must be Yes or No.`);
}

function parseDate(value, line) {
	const date = value.trim();
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
		throw new Error(`Row ${line}: Date Reported must use YYYY-MM-DD.`);
	}
	const parsed = new Date(`${date}T00:00:00.000Z`);
	if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) {
		throw new Error(`Row ${line}: Date Reported is not a valid calendar date.`);
	}
	return date;
}

function parseSources(value, line) {
	const sources = value.split(/\r?\n/).map((source) => source.trim()).filter(Boolean);
	if (!sources.length) {
		throw new Error(`Row ${line}: add at least one URL in Public Source Citations.`);
	}
	for (const source of sources) {
		let url;
		try {
			url = new URL(source);
		} catch {
			throw new Error(`Row ${line}: invalid source URL: ${source}`);
		}
		if (url.protocol !== 'https:' || url.username || url.password) {
			throw new Error(`Row ${line}: source citations must be public HTTPS URLs.`);
		}
	}
	return sources.join('\n');
}

function makeSlug(date, organisation) {
	const name = organisation
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, 48);
	const fallback = createHash('sha256').update(organisation).digest('hex').slice(0, 10);
	return `${date}-${name || fallback}`;
}

function mapRecord(cells, line) {
	const values = Object.fromEntries(headers.map((header, index) => [header, String(cells[index] ?? '').trim()]));
	const organisationName = values['Organisation / Company Name'];
	if (!organisationName) throw new Error(`Row ${line}: Organisation / Company Name is required.`);

	const status = statusValues.get(values.Status.toLowerCase().replace(/\s+/g, ' '));
	if (!status) {
		throw new Error(`Row ${line}: Status must be Confirmed, Suspected, or Non-HK / Excluded Scope.`);
	}
	const sectorCategory = sectorOptions.find((sector) => sector.toLowerCase() === values['Sector Category'].toLowerCase());
	if (!sectorCategory) {
		throw new Error(`Row ${line}: Sector Category must be one of: ${sectorOptions.join(', ')}.`);
	}

	return {
		dateReported: parseDate(values['Date Reported'], line),
		within90DayWindow: parseYesNo(values['90-Day Window'], '90-Day Window', line),
		status,
		citedByHKCERT: parseYesNo(values['Cited by HKCERT'], 'Cited by HKCERT', line),
		sectorCategory,
		industrySubCategory: values['Industry Sub-Category'],
		organisationName,
		breachTypeRootCause: values['Breach Type & Root Cause'],
		compromisedDataDetails: values['Compromised Data Details'],
		estimatedAffectedCount: values['Estimated Affected Count'],
		sourceCitations: parseSources(values['Public Source Citations'], line),
	};
}

async function exists(path) {
	try {
		await access(path);
		return true;
	} catch (error) {
		if (error.code === 'ENOENT') return false;
		throw error;
	}
}

function printHelp() {
	console.log('Usage: npm run import:csv -- <file.csv> --confirm-sanitized [--dry-run]');
	console.log('CSV columns must match templates/incident-import.csv exactly.');
}

async function main() {
	const args = process.argv.slice(2);
	if (args.includes('--help')) return printHelp();

	const inputFiles = args.filter((arg) => !arg.startsWith('--'));
	const dryRun = args.includes('--dry-run');
	if (inputFiles.length !== 1 || args.some((arg) => arg.startsWith('--') && !['--confirm-sanitized', '--dry-run'].includes(arg))) {
		printHelp();
		throw new Error('Provide exactly one CSV file and only supported flags.');
	}
	if (!args.includes('--confirm-sanitized')) {
		throw new Error('Review the CSV and rerun with --confirm-sanitized only if it contains public incident summaries, not personal records, credentials, or breach files.');
	}

	const inputPath = resolve(process.cwd(), inputFiles[0]);
	const contents = await readFile(inputPath, 'utf8');
	const rows = parse(contents, { bom: true, skip_empty_lines: true, trim: true });
	if (!rows.length || headers.some((header, index) => rows[0][index] !== header) || rows[0].length !== headers.length) {
		throw new Error('CSV header row must exactly match templates/incident-import.csv, including column order.');
	}

	const dataRows = rows.slice(1).filter((row) => row.some((cell) => String(cell ?? '').trim()));
	if (!dataRows.length) {
		console.log('No incident rows found. The CSV headers are valid; no records were imported.');
		return;
	}

	const seen = new Set();
	const entries = dataRows.map((row, index) => {
		const line = index + 2;
		if (row.length !== headers.length) throw new Error(`Row ${line}: expected ${headers.length} columns, received ${row.length}.`);
		const record = mapRecord(row, line);
		const slug = makeSlug(record.dateReported, record.organisationName);
		if (seen.has(slug)) throw new Error(`Row ${line}: duplicate organisation/date creates duplicate entry key ${slug}.`);
		seen.add(slug);
		return { slug, record, path: resolve(outputRoot, slug, 'index.json') };
	});

	for (const entry of entries) {
		if (await exists(entry.path)) {
			throw new Error(`Refusing to overwrite existing record: ${entry.path}`);
		}
	}

	if (dryRun) {
		console.log(`Validated ${entries.length} incident row(s); dry run made no changes.`);
		return;
	}

	for (const { path, record } of entries) {
		await mkdir(dirname(path), { recursive: true });
		await writeFile(path, `${JSON.stringify(record, null, 2)}\n`, { flag: 'wx' });
	}
	console.log(`Imported ${entries.length} incident row(s) into src/content/incidents.`);
}

main().catch((error) => {
	console.error(`CSV import failed: ${error.message}`);
	process.exitCode = 1;
});