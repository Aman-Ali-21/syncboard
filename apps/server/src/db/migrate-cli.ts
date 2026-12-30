import { loadConfig } from '../config.js';
import { runMigrations } from './migrate.js';

await runMigrations(loadConfig(process.env).DATABASE_URL);
console.log('Migrations are up to date.');
