require("dotenv").config();

const { Sequelize } = require("sequelize");
const pg = require("pg");

if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Add it to .env.");
}

const sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: "postgres",
    // Passing pg directly makes sure Vercel bundles it with the function.
    dialectModule: pg,
    dialectOptions: {
        ssl: {
            require: true,
            rejectUnauthorized: false
        }
    },
    logging: false
});

module.exports = sequelize;
