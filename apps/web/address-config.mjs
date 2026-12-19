import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

// Publish only the browser key, never the rest of the environment.
const file = new URL('./.env.local', import.meta.url);
const apiKey =
  process.env.WEB_GEOAPIFY_API_KEY ??
  (existsSync(file)
    ? parseEnv(readFileSync(file, 'utf8')).WEB_GEOAPIFY_API_KEY
    : undefined);

writeFileSync(
  new URL('./public/address-config.json', import.meta.url),
  JSON.stringify({ apiKey: apiKey?.trim() ?? '' }),
);
