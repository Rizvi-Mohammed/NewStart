const express = require("express");
const { Resource } = require("../models/resource");
const Rating = require("../models/rating");
const { findResource, getDatabaseResources } = require("../services/resources");
const { guideFor, areaFromPostalCode, filterResources, searchOptions } = require("../services/resource-search");
const { requireLogin } = require("../middleware/auth");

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

    const ratings = await Rating.findAll({ where: { resourceId: resource.id } });
    const total = ratings.reduce((sum, rating) => sum + rating.stars, 0);
    const user = request.session.user;
    const mine = user ? ratings.find((rating) => rating.userId === user.id) : null;

    response.render("resource-detail", {
        resource,
        guide: guideFor(resource.category),
        ratingCount: ratings.length,
        averageRating: ratings.length ? (total / ratings.length).toFixed(1) : null,
        myStars: mine ? mine.stars : null
    });
});

router.post("/resources/:id/rating", requireLogin, async (request, response) => {
    const stars = Number(request.body.stars);
    const user = request.session.user;
    if (user.role !== "admin" && Number.isInteger(stars) && stars >= 1 && stars <= 5) {
        await Rating.upsert({ userId: user.id, resourceId: request.params.id, stars });
    }
    response.redirect(`/resources/${encodeURIComponent(request.params.id)}`);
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
