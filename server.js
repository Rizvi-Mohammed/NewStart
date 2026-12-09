const sequelize = require("./config/database");
const app = require("./app");

const port = process.env.PORT || 3000;

async function start() {
    await sequelize.authenticate();
    console.log("Connected to Neon PostgreSQL.");
    app.listen(port, () => {
        console.log(`NewStart is running at http://localhost:${port}`);
    });
}

start().catch((error) => {
    console.error(`Could not start NewStart: ${error.message}`);
    process.exit(1);
});
