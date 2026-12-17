import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: 'tests/e2e',
	fullyParallel: true,
	use: {
		baseURL: 'http://localhost:4173',
		channel: process.env.PLAYWRIGHT_CHANNEL,
		viewport: { width: 1280, height: 860 },
	},
	webServer: {
		command: 'node scripts/serve-example.ts',
		url: 'http://localhost:4173/catalogue.json',
		reuseExistingServer: !process.env.CI,
	},
});
