const guides = require("../data/guides.json");

const postalAreas = {
    M1: "Scarborough", M2: "North York", M3: "North York", M4: "Toronto",
    M5: "Toronto", M6: "Toronto", M8: "Etobicoke", M9: "Etobicoke"
};

function guideFor(category) {
    return guides[category] || guides.All;
}

function areaFromPostalCode(postalCode) {
    const postal = String(postalCode || "").toUpperCase().replace(/\s/g, "");

    if (!postal) {
        return { area: "" };
    }

    if (!/^M\d[A-Z]\d[A-Z]\d$/.test(postal)) {
        return { error: "Enter a Toronto postal code, for example M5V 2T6, or leave it blank." };
    }

    return { area: postalAreas[postal.slice(0, 2)] || "Toronto" };
}

function normalized(value) {
    return String(value || "").trim().toLowerCase();
}

// A service can match more than one category.
const categoryTerms = {
    Employment: ["employment", "career", "job"],
    Language: ["language", "english class", "esl"],
    Housing: ["housing", "shelter"],
    Healthcare: ["health", "medical"],
    DriversLicence: ["driver", "driver's licence", "drivers licence", "driver licence", "photo id", "serviceontario"],
    Taxes: ["tax", "income tax", "tax return", "cra"],
    SocialInsuranceNumber: ["social insurance number"]
};

function matchesCategory(resource, category) {
    const key = Object.keys(categoryTerms).find((name) => name.toLowerCase() === category);

    if (!key) {
        return normalized(resource.category) === category;
    }

    const serviceText = `${resource.name} ${resource.description} ${resource.eligibility}`.toLowerCase();
    return categoryTerms[key].some((term) => serviceText.includes(term));
}

function filterResources(records, options) {
    const keyword = normalized(options.keyword);
    const category = normalized(options.category);
    const language = normalized(options.language);
    const area = normalized(options.area);
    const sort = normalized(options.sort);

    const filtered = records.filter((resource) => {
        const searchableText = [
            resource.name,
            resource.category,
            resource.description,
            resource.eligibility,
            resource.location.municipality,
            resource.location.neighbourhood,
            ...resource.languages
        ].join(" ").toLowerCase();

        return (!keyword || searchableText.includes(keyword)) &&
            (!category || matchesCategory(resource, category)) &&
            (!language || resource.languages.some((item) => normalized(item).includes(language))) &&
            (!area || `${resource.location.municipality} ${resource.location.neighbourhood}`.toLowerCase().includes(area));
    });

    if (sort === "name") {
        return filtered.sort((first, second) => first.name.localeCompare(second.name));
    }

    return filtered;
}

function searchOptions(resources) {
    return {
        categories: Object.keys(guides).filter((key) => key !== "All"),
        guides,
        languages: [...new Set(resources.flatMap((resource) => resource.languages))].sort(),
        areas: [...new Set(resources.map((resource) => resource.location.municipality).filter(Boolean))].sort()
    };
}

function ratingValue(resource) {
    return resource.rating && resource.rating.average !== null ? Number(resource.rating.average) : -1;
}

const sorters = {
    "name-asc": (a, b) => a.name.localeCompare(b.name),
    "name-desc": (a, b) => b.name.localeCompare(a.name),
    "rating-desc": (a, b) => ratingValue(b) - ratingValue(a) || a.name.localeCompare(b.name),
    "rating-asc": (a, b) => ratingValue(a) - ratingValue(b) || a.name.localeCompare(b.name)
};

function sortResources(records, sort) {
    const compare = sorters[sort];
    return compare ? [...records].sort(compare) : records;
}

module.exports = { guideFor, areaFromPostalCode, normalized, filterResources, searchOptions, sortResources };
