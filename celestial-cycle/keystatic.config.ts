import { collection, config, fields } from '@keystatic/core';
import sectorOptions from './src/data/sector-options.json';

export default config({
	storage: import.meta.env.DEV
		? { kind: 'local' }
		: { kind: 'github', repo: 'phariswu/hkbreachdb' },
	collections: {
		incidents: collection({
			label: 'Incidents',
			path: 'src/content/incidents/*',
			format: { data: 'json' },
			slugField: 'organisationName',
			columns: ['dateReported', 'status', 'sectorCategory', 'organisationName'],
			schema: {
				dateReported: fields.date({ label: 'Date Reported' }),
				within90DayWindow: fields.checkbox({ label: '90-Day Window' }),
				status: fields.select({
					label: 'Status',
					options: [
						{ label: 'Confirmed', value: 'confirmed' },
						{ label: 'Suspected', value: 'suspected' },
						{ label: 'Non-HK / Excluded Scope', value: 'excluded' },
					],
					defaultValue: 'suspected',
				}),
				citedByHKCERT: fields.checkbox({ label: 'Cited by HKCERT' }),
				sectorCategory: fields.select({
					label: 'Sector Category',
					options: sectorOptions.map((sector) => ({ label: sector, value: sector })),
				}),
				industrySubCategory: fields.text({ label: 'Industry Sub-Category' }),
				organisationName: fields.slug({ name: { label: 'Organisation / Company Name' } }),
				breachTypeRootCause: fields.text({ label: 'Breach Type & Root Cause', multiline: true }),
				compromisedDataDetails: fields.text({
					label: 'Compromised Data Details',
					multiline: true,
					description: 'Summarize confirmed data categories only. Never enter personal records, credentials, or breach-dump content.',
				}),
				estimatedAffectedCount: fields.text({
					label: 'Estimated Affected Count',
					description: 'Use an aggregate disclosed estimate; leave blank when unknown.',
				}),
				sourceCitations: fields.text({
					label: 'Public Source Citations',
					multiline: true,
					description: 'Required before publication. Add one credible public advisory or report URL per line.',
				}),
			},
		}),
	},
});