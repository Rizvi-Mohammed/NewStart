const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/user");
const { requireLogin } = require("../middleware/auth");

const router = express.Router();

function cleanEmail(value) {
    return String(value || "").trim().toLowerCase();
}

router.get("/register", (req, res) => {
    if (req.session.user) {
        return res.redirect("/dashboard");
    }
    res.render("register", { error: null, name: "", email: "" });
});

router.post("/register", async (req, res) => {
    const name = String(req.body.name || "").trim();
    const email = cleanEmail(req.body.email);
    const password = req.body.password || "";

    if (!name || !email || password.length < 6) {
        return res.status(400).render("register", {
            error: "Name, email, and a password of at least 6 characters are required.",
            name,
            email
        });
    }

    if (await User.findOne({ where: { email } })) {
        return res.status(400).render("register", { error: "That email is already registered.", name, email });
    }

    // The account using ADMIN_EMAIL becomes the admin. Everyone else is a normal user.
    const role = email === cleanEmail(process.env.ADMIN_EMAIL) ? "admin" : "user";
    const passwordHash = await bcrypt.hash(password, 10);
    await User.create({ name, email, passwordHash, role });

    res.redirect("/login");
});

router.get("/login", (req, res) => {
    if (req.session.user) {
        return res.redirect("/dashboard");
    }
    res.render("login", { error: null, email: "" });
});

router.post("/login", async (req, res) => {
    const email = cleanEmail(req.body.email);
    const password = req.body.password || "";
    const user = email ? await User.findOne({ where: { email } }) : null;

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        return res.status(401).render("login", { error: "Invalid email or password.", email });
    }

    req.session.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
    };

    res.redirect(user.role === "admin" ? "/admin" : "/dashboard");
});

router.post("/logout", (req, res) => {
    req.session.destroy(() => {
        res.clearCookie("connect.sid");
        res.redirect("/");
    });
});

router.get("/dashboard", requireLogin, (req, res) => {
    if (req.session.user.role === "admin") {
        return res.redirect("/admin");
    }
    res.render("dashboard");
});

module.exports = router;
