const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");

process.env.DATABASE_URL = "postgres://test:test@localhost/test";
process.env.ADMIN_EMAIL = "admin@example.com";
const { Resource } = require("../models/resource");
const User = require("../models/user");
const Rating = require("../models/rating");

test("page and API routes use the resource model after the reorganization", async () => {
    const records = new Map();
    function makeRecord(values) {
        return {
            values,
            toJSON() { return { ...this.values }; },
            async update(changes) { Object.assign(this.values, changes); }
        };
    }

    const users = [];
    User.findOne = async ({ where }) => users.find((user) => user.email === where.email) || null;
    User.create = async (values) => {
        const user = { id: users.length + 1, ...values };
        users.push(user);
        return user;
    };
    const ratings = [];
    Rating.findAll = async (options) => options
        ? ratings.filter((rating) => rating.resourceId === options.where.resourceId)
        : ratings;
    Rating.upsert = async (values) => {
        const existing = ratings.find((r) => r.userId === values.userId && r.resourceId === values.resourceId);
        existing ? Object.assign(existing, values) : ratings.push({ ...values });
    };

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
    const sequelize = require("../config/database");
    const sessions = new Map();
    const Session = sequelize.models.Session;
    Session.findOne = async ({ where }) => sessions.get(where.sid) || null;
    Session.findCreateFind = async ({ where, defaults }) => {
        const row = {
            sid: where.sid, ...defaults, dataValues: { ...defaults },
            async save() {},
            async destroy() { sessions.delete(where.sid); }
        };
        sessions.set(where.sid, row);
        return [row];
    };
    Session.update = async () => [1];

    const server = app.listen(0);
    await once(server, "listening");
    const base = `http://127.0.0.1:${server.address().port}`;
    const form = { "Content-Type": "application/x-www-form-urlencoded" };

    try {
        assert.equal((await fetch(`${base}/api/resources/resource-1`, { method: "DELETE" })).status, 401);
        assert.equal((await fetch(`${base}/admin`, { redirect: "manual" })).headers.get("location"), "/login");
        assert.equal((await fetch(`${base}/dashboard`, { redirect: "manual" })).headers.get("location"), "/login");

        for (const [name, email] of [["Admin", "ADMIN@example.com"], ["Sam", "sam@example.com"]]) {
            await fetch(`${base}/register`, {
                method: "POST", headers: form, redirect: "manual",
                body: `name=${name}&email=${email}&password=secret123`
            });
        }
        assert.equal(users[0].role, "admin");
        assert.equal(users[1].role, "user");
        assert.notEqual(users[1].passwordHash, "secret123");

        const badLogin = await fetch(`${base}/login`, { method: "POST", headers: form, body: "email=sam@example.com&password=wrong" });
        assert.equal(badLogin.status, 401);

        const userLogin = await fetch(`${base}/login`, {
            method: "POST", headers: form, redirect: "manual", body: "email=sam@example.com&password=secret123"
        });
        assert.equal(userLogin.headers.get("location"), "/dashboard");
        const userCookie = { Cookie: userLogin.headers.get("set-cookie").split(";")[0] };
        assert.equal((await fetch(`${base}/admin`, { headers: userCookie, redirect: "manual" })).status, 302);
        const rateUrl = `${base}/resources/resource-1/rating`;
        await fetch(rateUrl, { method: "POST", headers: { ...form, ...userCookie }, redirect: "manual", body: "stars=2" });
        await fetch(rateUrl, { method: "POST", headers: { ...form, ...userCookie }, redirect: "manual", body: "stars=4" });
        assert.equal(ratings.length, 1);
        const detail = await (await fetch(`${base}/resources/resource-1`, { headers: userCookie })).text();
        assert.match(detail, /4\.0 \/ 5 \(1 rating\)/);
        assert.match(detail, /Update rating/);
        assert.match(await (await fetch(`${base}/resources`)).text(), /★ 4\.0 \(1\)/);

        const adminLogin = await fetch(`${base}/login`, {
            method: "POST", headers: form, redirect: "manual", body: "email=admin@example.com&password=secret123"
        });
        assert.equal(adminLogin.headers.get("location"), "/admin");
        const adminCookie = { Cookie: adminLogin.headers.get("set-cookie").split(";")[0] };
        assert.equal((await fetch(`${base}/admin`, { headers: adminCookie })).status, 200);
        assert.match(await (await fetch(`${base}/admin?tab=add`, { headers: adminCookie })).text(), /Add resource<\/button>/);
        await fetch(rateUrl, { method: "POST", headers: { ...form, ...adminCookie }, redirect: "manual", body: "stars=1" });
        assert.equal(ratings.length, 1);
        assert.doesNotMatch(await (await fetch(`${base}/resources/resource-1`, { headers: adminCookie })).text(), /Your rating/);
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
            body: "postalCode=12345"
        });
        assert.equal(invalidSearch.status, 400);
        assert.match(await invalidSearch.text(), /Enter a Toronto postal code/);
        const searchPage = await (await fetch(`${base}/search`)).text();
        assert.doesNotMatch(searchPage, /Search by keyword/);
        assert.match(searchPage, /Log in<\/a>/);

        const adminDetail = await (await fetch(`${base}/resources/resource-1?from=admin`, { headers: adminCookie })).text();
        assert.match(adminDetail, /Signed in as <strong>Admin<\/strong> \(admin\)/);
        assert.match(adminDetail, /href="\/admin">Back to resource manager/);
        assert.match(await (await fetch(`${base}/resources/resource-1?from=admin`)).text(), /Back to all resources/);

        assert.match(await (await fetch(`${base}/admin/resources/resource-1/edit`, { headers: adminCookie })).text(), /value="Employment Centre"/);
        const badEdit = await fetch(`${base}/admin/resources/resource-1`, {
            method: "POST", headers: { ...form, ...adminCookie }, body: "name=&category=Employment"
        });
        assert.equal(badEdit.status, 400);
        await fetch(`${base}/admin/resources/resource-1`, {
            method: "POST", headers: { ...form, ...adminCookie }, redirect: "manual",
            body: "name=Employment Hub&category=Employment&languages=English, Arabic"
        });
        assert.equal(records.get("resource-1").values.name, "Employment Hub");
        assert.deepEqual(records.get("resource-1").values.languages, ["English", "Arabic"]);
        assert.equal(records.get("resource-1").values.eligibility, "Newcomers");

        const invalidCreate = await fetch(`${base}/api/resources`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...adminCookie },
            body: JSON.stringify({ name: "Missing category" })
        });
        assert.equal(invalidCreate.status, 400);

        const createdResponse = await fetch(`${base}/api/resources`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...adminCookie },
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
            headers: { "Content-Type": "application/json", ...adminCookie },
            body: JSON.stringify({ name: "Updated service" })
        });
        assert.equal(update.status, 200);
        const updated = await update.json();
        assert.equal(updated.name, "Updated service");
        assert.equal(updated.location.municipality, "Toronto");
        assert.equal((await fetch(`${base}/api/resources/${created.id}`)).status, 200);
        assert.equal((await fetch(`${base}/api/resources/${created.id}`, { method: "DELETE", headers: adminCookie })).status, 200);
        assert.equal((await fetch(`${base}/api/resources/${created.id}`)).status, 404);

        await fetch(`${base}/admin/resources`, {
            method: "POST", headers: { ...form, ...adminCookie }, redirect: "manual",
            body: "name=Form service&category=Employment&languages=English, French"
        });
        const added = [...records.values()].find((record) => record.values.name === "Form service");
        assert.deepEqual(added.values.languages, ["English", "French"]);
        await fetch(`${base}/admin/resources/${added.values.id}/delete`, { method: "POST", headers: adminCookie, redirect: "manual" });
        assert.equal(records.has(added.values.id), false);

        await fetch(`${base}/logout`, { method: "POST", headers: adminCookie, redirect: "manual" });
        assert.equal((await fetch(`${base}/admin`, { headers: adminCookie, redirect: "manual" })).status, 302);
    } finally {
        await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
});

test("sortResources orders by name and rating", () => {
    const { sortResources } = require("../services/resource-search");
    const list = [
        { name: "Beta", rating: { average: "3.0" } },
        { name: "Alpha", rating: { average: null } },
        { name: "Gamma", rating: { average: "4.5" } }
    ];
    const names = (sort) => sortResources(list, sort).map((resource) => resource.name);
    assert.deepEqual(names("name-asc"), ["Alpha", "Beta", "Gamma"]);
    assert.deepEqual(names("name-desc"), ["Gamma", "Beta", "Alpha"]);
    assert.deepEqual(names("rating-desc"), ["Gamma", "Beta", "Alpha"]);
    assert.deepEqual(names("rating-asc"), ["Alpha", "Beta", "Gamma"]);
    assert.equal(sortResources(list, "bogus"), list);
});
