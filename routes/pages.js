const express = require("express");
const { Resource } = require("../models/resource");
const { findResource, getDatabaseResources } = require("../services/resources");
const { guideFor, areaFromPostalCode, filterResources, searchOptions } = require("../services/resource-search");

const router = express.Router();

router.get("/", async (request, response) => {
    response.render("home", { resourceCount: await Resource.count() });
});

router.get("/resources", async (request, response) => {
    const resources = await getDatabaseResources();
    response.render("resources", {
        resources: filterResources(resources, request.query),
        filters: request.query,
        guide: guideFor(request.query.category),
        ...searchOptions(resources)
    });
});

router.get("/resources/:id", async (request, response, next) => {
    const resource = await findResource(request.params.id);
    if (!resource) {
        next();
        return;
    }
    response.render("resource-detail", { resource, guide: guideFor(resource.category) });
});

router.get("/search", async (request, response) => {
    const resources = await getDatabaseResources();
    response.render("search", {
        filters: {},
        results: null,
        error: null,
        guide: guideFor(""),
        ...searchOptions(resources)
    });
});

router.post("/search", async (request, response) => {
    const filters = { ...request.body, keyword: String(request.body.keyword || "").trim() };
    const location = areaFromPostalCode(filters.postalCode);
    const error = filters.mode === "keyword" && !filters.keyword
        ? "Please enter a keyword to search for a service."
        : location.error;
    const resources = await getDatabaseResources();
    const options = searchOptions(resources);

    if (error) {
        response.status(400).render("search", {
            filters,
            results: null,
            error,
            guide: guideFor(filters.category),
            ...options
        });
        return;
    }

    response.render("search", {
        filters,
        results: filterResources(resources, { ...filters, area: location.area }),
        area: location.area,
        error: null,
        guide: guideFor(filters.category),
        ...options
    });
});

module.exports = router;
