const express = require("express");
const path = require("node:path");
const apiRoutes = require("./routes/api");
const pageRoutes = require("./routes/pages");

const app = express();

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use("/api", apiRoutes);
app.use("/", pageRoutes);

app.use((error, request, response, next) => {
    console.error(error);
    if (request.path.startsWith("/api/")) {
        response.status(500).json({ error: "Database operation failed." });
        return;
    }
    response.status(500).render("404", { error: "The database is temporarily unavailable." });
});

app.use((request, response) => {
    if (request.path.startsWith("/api/")) {
        response.status(404).json({ error: "API route not found." });
        return;
    }
    response.status(404).render("404");
});

module.exports = app;
