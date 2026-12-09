const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");

process.env.DATABASE_URL = "postgres://test:test@localhost/test";
const { Resource } = require("../models/resource");

test("page and API routes use the resource model after the reorganization", async () => {
    const records = new Map();
    function makeRecord(values) {
        return {
            values,
            toJSON() { return { ...this.values }; },
            async update(changes) { Object.assign(this.values, changes); }
        };
    }

    records.set("resource-1", makeRecord({
        id: "resource-1",
        name: "Employment Centre",
        category: "Employment",
        description: "Job search support",
        eligibility: "Newcomers",
        languages: ["English"],
        tags: [],
        municipality: "Toronto",
        neighbourhood: "Downtown",
        address: "123 Main Street",
        phone: "555-0100",
        website: "Not available"
    }));

    Resource.findAll = async () => [...records.values()];
    Resource.findByPk = async (id) => records.get(id) || null;
    Resource.count = async () => records.size;
    Resource.create = async (values) => {
        const record = makeRecord(values);
        records.set(values.id, record);
        return record;
    };
    Resource.destroy = async ({ where }) => records.delete(where.id) ? 1 : 0;

    const app = require("../app");
    const server = app.listen(0);
    await once(server, "listening");
    const base = `http://127.0.0.1:${server.address().port}`;

    try {
        const list = await fetch(`${base}/api/resources?category=Employment&language=English`);
        assert.equal(list.status, 200);
        const result = await list.json();
        assert.equal(result.count, 1);
        assert.equal(result.resources[0].location.municipality, "Toronto");

        assert.equal((await fetch(`${base}/api/search`)).status, 400);
        assert.equal((await fetch(`${base}/api/resources/missing`)).status, 404);
        assert.equal((await fetch(`${base}/resources/missing`)).status, 404);

        for (const page of ["/", "/resources", "/resources/resource-1", "/search"]) {
            assert.equal((await fetch(`${base}${page}`)).status, 200, page);
        }
        const invalidSearch = await fetch(`${base}/search`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: "mode=keyword&keyword="
        });
        assert.equal(invalidSearch.status, 400);
        assert.match(await invalidSearch.text(), /Please enter a keyword/);

        const invalidCreate = await fetch(`${base}/api/resources`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Missing category" })
        });
        assert.equal(invalidCreate.status, 400);

        const createdResponse = await fetch(`${base}/api/resources`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: "Test service",
                category: "Employment",
                languages: ["English"],
                location: { municipality: "Toronto" }
            })
        });
        assert.equal(createdResponse.status, 201);
        const created = await createdResponse.json();
        assert.equal(created.location.municipality, "Toronto");

        const update = await fetch(`${base}/api/resources/${created.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Updated service" })
        });
        assert.equal(update.status, 200);
        const updated = await update.json();
        assert.equal(updated.name, "Updated service");
        assert.equal(updated.location.municipality, "Toronto");
        assert.equal((await fetch(`${base}/api/resources/${created.id}`)).status, 200);
        assert.equal((await fetch(`${base}/api/resources/${created.id}`, { method: "DELETE" })).status, 200);
        assert.equal((await fetch(`${base}/api/resources/${created.id}`)).status, 404);
    } finally {
        await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
});
