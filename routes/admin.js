const express = require("express");
const { Resource, toResource } = require("../models/resource");
const { getDatabaseResources, resourceValues } = require("../services/resources");
const { searchOptions } = require("../services/resource-search");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.use(requireAdmin);

async function renderAdmin(req, res, error, status = 200, editing = null) {
    const resources = await getDatabaseResources();
    let tab = error || req.query.tab === "add" ? "add" : "list";
    if (editing) {
        tab = "edit";
    }
    res.status(status).render("admin", {
        tab,
        resources,
        editing,
        categories: searchOptions(resources).categories,
        error
    });
}

function formValues(body) {
    const languages = String(body.languages || "")
        .split(",")
        .map((language) => language.trim())
        .filter(Boolean);
    return resourceValues({ ...body, languages });
}

router.get("/", async (req, res) => {
    await renderAdmin(req, res, null);
});

router.post("/resources", async (req, res) => {
    const values = formValues(req.body);

    if (!values.name || !values.category) {
        return renderAdmin(req, res, "Name and category are required.", 400);
    }

    await Resource.create({ id: `resource-${Date.now()}`, ...values });
    res.redirect("/admin");
});

router.get("/resources/:id/edit", async (req, res, next) => {
    const record = await Resource.findByPk(req.params.id);
    if (!record) {
        return next();
    }
    await renderAdmin(req, res, null, 200, { id: record.id, ...resourceValues(toResource(record)) });
});

router.post("/resources/:id", async (req, res, next) => {
    const record = await Resource.findByPk(req.params.id);
    if (!record) {
        return next();
    }
    // Start from the saved values so fields not on the form (hours, tags, etc.) are kept.
    const values = formValues({ ...resourceValues(toResource(record)), ...req.body });
    if (!values.name || !values.category) {
        return renderAdmin(req, res, "Name and category are required.", 400, { id: record.id, ...values });
    }
    await record.update(values);
    res.redirect("/admin");
});

router.post("/resources/:id/delete", async (req, res) => {
    await Resource.destroy({ where: { id: req.params.id } });
    res.redirect("/admin");
});

module.exports = router;
