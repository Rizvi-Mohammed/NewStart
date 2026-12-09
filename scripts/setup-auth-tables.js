// One-time setup: creates the users, ratings, and Sessions tables in Neon.
// Usage: `npm run setup-auth`. Safe to run again; existing tables are left alone.
const sequelize = require("../config/database");
require("../models/user");
require("../models/rating");
const session = require("express-session");
const SequelizeStore = require("connect-session-sequelize")(session.Store);

async function main() {
    const store = new SequelizeStore({ db: sequelize, checkExpirationInterval: 0 });
    await sequelize.sync();
    await store.sync();
    console.log("users, ratings, and Sessions tables are ready.");
    await sequelize.close();
}

main().catch((error) => {
    console.error(error.message);
    process.exit(1);
});
