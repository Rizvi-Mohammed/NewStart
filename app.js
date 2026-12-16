const express = require("express");
const path = require("node:path");
const session = require("express-session");
const helmet = require("helmet");
const SequelizeStore = require("connect-session-sequelize")(session.Store);
const sequelize = require("./config/database");
const apiRoutes = require("./routes/api");
const pageRoutes = require("./routes/pages");
const authRoutes = require("./routes/auth");
const adminRoutes = require("./routes/admin");

const app = express();

// Sessions are saved in Postgres because Vercel does not keep server memory between requests.
const sessionStore = new SequelizeStore({ db: sequelize, checkExpirationInterval: 0 });

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.set("trust proxy", 1);
app.use(helmet());
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(
    session({
        secret: process.env.SESSION_SECRET || "dev-only-secret",
        store: sessionStore,
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            maxAge: 30 * 60 * 1000
        }
    })
);
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    next();
});
app.use(express.static(path.join(__dirname, "public")));
app.use("/api", apiRoutes);
app.use("/admin", adminRoutes);
app.use("/", authRoutes);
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
