const { Resource, toResource } = require("../models/resource");
const Rating = require("../models/rating");

async function findResource(id) {
    const record = await Resource.findByPk(id);
    return record ? toResource(record) : null;
}

async function getDatabaseResources() {
    const records = await Resource.findAll({ order: [["name", "ASC"]] });
    const ratings = await Rating.findAll();

    return records.map((record) => {
        const resource = toResource(record);
        const stars = ratings.filter((rating) => rating.resourceId === resource.id).map((rating) => rating.stars);
        const total = stars.reduce((sum, value) => sum + value, 0);
        resource.rating = {
            average: stars.length ? (total / stars.length).toFixed(1) : null,
            count: stars.length
        };
        return resource;
    });
}

function resourceValues(payload) {
    const location = payload.location || {};
    const contact = payload.contact || {};
    return {
        name: String(payload.name || "").trim(),
        category: String(payload.category || "").trim(),
        description: String(payload.description || "").trim(),
        eligibility: String(payload.eligibility || "").trim(),
        languages: Array.isArray(payload.languages) ? payload.languages : [],
        tags: Array.isArray(payload.tags) ? payload.tags : [],
        address: String(location.address || payload.address || "").trim(),
        municipality: String(location.municipality || payload.municipality || "").trim(),
        neighbourhood: String(location.neighbourhood || payload.neighbourhood || "").trim(),
        postalCode: String(location.postalCode || payload.postalCode || "").trim(),
        latitude: location.latitude ?? payload.latitude ?? null,
        longitude: location.longitude ?? payload.longitude ?? null,
        phone: String(contact.phone || payload.phone || "").trim(),
        email: String(contact.email || payload.email || "").trim(),
        website: String(contact.website || payload.website || "").trim(),
        hours: String(payload.hours || "").trim(),
        accessibility: String(payload.accessibility || "").trim()
    };
}

module.exports = { findResource, getDatabaseResources, resourceValues };
