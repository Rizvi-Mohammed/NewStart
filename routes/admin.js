const express = require("express");
const { Resource } = require("../models/resource");
const { getDatabaseResources, resourceValues } = require("../services/resources");
const { searchOptions } = require("../services/resource-search");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.use(requireAdmin);

async function renderAdmin(req, res, error, status = 200) {
    const resources = await getDatabaseResources();
    res.status(status).render("admin", {
        tab: error || req.query.tab === "add" ? "add" : "list",
        resources,
        categories: searchOptions(resources).categories,
        error
    });
}

router.get("/", async (req, res) => {
    await renderAdmin(req, res, null);
});

router.post("/resources", async (req, res) => {
    const languages = String(req.body.languages || "")
        .split(",")
        .map((language) => language.trim())
        .filter(Boolean);
    const values = resourceValues({ ...req.body, languages });

    if (!values.name || !values.category) {
        return renderAdmin(req, res, "Name and category are required.", 400);
    }

    await Resource.create({ id: `resource-${Date.now()}`, ...values });
    res.redirect("/admin");
});

router.post("/resources/:id/delete", async (req, res) => {
    await Resource.destroy({ where: { id: req.params.id } });
    res.redirect("/admin");
});

module.exports = router;
