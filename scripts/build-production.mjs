import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const outputDirectory = new URL('../dist/', import.meta.url);

const requiredEnvironmentVariables = [
    'TMDB_API_KEY',
    'APPWRITE_ENDPOINT',
    'APPWRITE_PROJECT_ID',
    'APPWRITE_DATABASE_ID',
    'APPWRITE_USER_STATES_TABLE_ID',
    'APPWRITE_COMMENTS_TABLE_ID'
];

const missingEnvironmentVariables = requiredEnvironmentVariables.filter((name) => !process.env[name]?.trim());
if (missingEnvironmentVariables.length) {
    throw new Error(`Missing production settings: ${missingEnvironmentVariables.join(', ')}`);
}

const files = [
    'index.html',
    'style.css',
    'app.js',
    'appwrite-service.js',
    'recommendation-engine.js',
    'user-state.js',
    'tmdb-client.js',
    'manifest.json',
    'sw.js'
];

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });
await Promise.all(files.map(async (file) => {
    await writeFile(new URL(file, outputDirectory), await readFile(new URL(`../${file}`, import.meta.url)));
}));
await cp(new URL('../assets/', import.meta.url), new URL('assets/', outputDirectory), { recursive: true });
try {
    await cp(new URL('../updates/', import.meta.url), new URL('updates/', outputDirectory), { recursive: true });
} catch (error) {
    if (error?.code !== 'ENOENT') throw error;
}

await writeFile(new URL('.nojekyll', outputDirectory), '');

const serialize = (value) => JSON.stringify(String(value || '').trim());

await writeFile(
    new URL('config.local.js', outputDirectory),
    `window.CINECOMPASS_CONFIG = { tmdbApiKey: ${serialize(process.env.TMDB_API_KEY)} };\n`
);

await writeFile(
    new URL('ratings.local.js', outputDirectory),
    `window.CINECOMPASS_RATINGS_CONFIG = { omdbApiKey: ${serialize(process.env.OMDB_API_KEY)} };\n`
);

await writeFile(
    new URL('appwrite.local.js', outputDirectory),
    `window.CINECOMPASS_APPWRITE_CONFIG = ${JSON.stringify({
        endpoint: process.env.APPWRITE_ENDPOINT.trim(),
        projectId: process.env.APPWRITE_PROJECT_ID.trim(),
        databaseId: process.env.APPWRITE_DATABASE_ID.trim(),
        userStatesTableId: process.env.APPWRITE_USER_STATES_TABLE_ID.trim(),
        commentsTableId: process.env.APPWRITE_COMMENTS_TABLE_ID.trim()
    }, null, 4)};\n`
);
