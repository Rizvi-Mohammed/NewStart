// One-time migration: loads data/resources.json into the Neon PostgreSQL "resources" table.
// Usage: put DATABASE_URL in .env, then run `npm run import-neon`.
require("dotenv").config();
const path = require("node:path");
const { Client } = require("pg");

const resources = require(path.join(__dirname, "..", "data", "resources.json"));

const createTable = `
CREATE TABLE IF NOT EXISTS resources (
    id              TEXT PRIMARY KEY,
    source_id       INTEGER,
    name            TEXT NOT NULL,
    category        TEXT NOT NULL,
    description     TEXT,
    eligibility     TEXT,
    languages       TEXT[] NOT NULL DEFAULT '{}',
    tags            TEXT[] NOT NULL DEFAULT '{}',
    address         TEXT,
    municipality    TEXT,
    neighbourhood   TEXT,
    postal_code     TEXT,
    latitude        DOUBLE PRECISION,
    longitude       DOUBLE PRECISION,
    phone           TEXT,
    email           TEXT,
    website         TEXT,
    hours           TEXT,
    accessibility   TEXT,
    source_updated  TIMESTAMP
);
CREATE INDEX IF NOT EXISTS resources_category_idx ON resources (category);
CREATE INDEX IF NOT EXISTS resources_municipality_idx ON resources (municipality);
`;

const upsert = `
INSERT INTO resources (id, source_id, name, category, description, eligibility, languages, tags,
    address, municipality, neighbourhood, postal_code, latitude, longitude,
    phone, email, website, hours, accessibility, source_updated)
VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
ON CONFLICT (id) DO UPDATE SET
    source_id = EXCLUDED.source_id, name = EXCLUDED.name, category = EXCLUDED.category,
    description = EXCLUDED.description, eligibility = EXCLUDED.eligibility,
    languages = EXCLUDED.languages, tags = EXCLUDED.tags, address = EXCLUDED.address,
    municipality = EXCLUDED.municipality, neighbourhood = EXCLUDED.neighbourhood,
    postal_code = EXCLUDED.postal_code, latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude,
    phone = EXCLUDED.phone, email = EXCLUDED.email, website = EXCLUDED.website,
    hours = EXCLUDED.hours, accessibility = EXCLUDED.accessibility,
    source_updated = EXCLUDED.source_updated;
`;

async function main() {
    if (!process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL is not set. Add it to .env.");
    }

    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    try {
        await client.query("BEGIN");
        await client.query(createTable);

        for (const r of resources) {
            const loc = r.location || {};
            const contact = r.contact || {};
            await client.query(upsert, [
                r.id, r.sourceId, r.name, r.category, r.description, r.eligibility,
                r.languages || [], r.tags || [],
                loc.address, loc.municipality, loc.neighbourhood, loc.postalCode, loc.latitude, loc.longitude,
                contact.phone, contact.email, contact.website,
                r.hours, r.accessibility, r.sourceUpdated || null
            ]);
        }

        await client.query("COMMIT");
        const { rows } = await client.query("SELECT COUNT(*)::int AS count FROM resources");
        console.log(`JSON records: ${resources.length}. Rows in resources table: ${rows[0].count}.`);
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        await client.end();
    }
}

main().catch((error) => {
    console.error(error.message);
    process.exit(1);
});
