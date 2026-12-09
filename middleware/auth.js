function requireLogin(req, res, next) {
    if (!req.session.user) {
        return res.redirect("/login");
    }
    next();
}

function requireAdmin(req, res, next) {
    if (req.session.user && req.session.user.role === "admin") {
        return next();
    }
    if (req.originalUrl.startsWith("/api/")) {
        return res.status(401).json({ error: "Admin login required." });
    }
    return res.redirect("/login");
}

module.exports = { requireLogin, requireAdmin };
