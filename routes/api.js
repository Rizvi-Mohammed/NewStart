const express = require("express");
const { Resource, toResource } = require("../models/resource");
const { findResource, getDatabaseResources, resourceValues } = require("../services/resources");
const { filterResources, normalized } = require("../services/resource-search");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.get("/resources", async (request, response) => {
    const resources = await getDatabaseResources();
    const results = filterResources(resources, request.query);
    response.json({ count: results.length, resources: results });
});

router.get("/resources/:id", async (request, response) => {
    const resource = await findResource(request.params.id);
    if (!resource) {
        response.status(404).json({ error: "Resource not found." });
        return;
    }
    response.json(resource);
});

router.get("/search", async (request, response) => {
    if (!normalized(request.query.keyword)) {
        response.status(400).json({ error: "A keyword query parameter is required." });
        return;
    }

    const resources = await getDatabaseResources();
    const results = filterResources(resources, request.query);
    response.json({ keyword: request.query.keyword.trim(), count: results.length, resources: results });
});

router.post("/resources", requireAdmin, async (request, response) => {
    const values = resourceValues(request.body);
    if (!values.name || !values.category) {
        response.status(400).json({ error: "name and category are required." });
        return;
    }
    const id = `resource-${Date.now()}`;
    const record = await Resource.create({ id, ...values });
    response.status(201).json(toResource(record));
});

router.put("/resources/:id", requireAdmin, async (request, response) => {
    const record = await Resource.findByPk(request.params.id);
    if (!record) {
        response.status(404).json({ error: "Resource not found." });
        return;
    }
    const values = resourceValues({ ...toResource(record), ...request.body });
    await record.update(values);
    response.json(toResource(record));
});

router.delete("/resources/:id", requireAdmin, async (request, response) => {
    const deleted = await Resource.destroy({ where: { id: request.params.id } });
    if (!deleted) {
        response.status(404).json({ error: "Resource not found." });
        return;
    }
    response.json({ deleted: true, id: request.params.id });
});

module.exports = router;
