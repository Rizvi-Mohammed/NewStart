const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// Each user can give each resource one rating (1-5 stars).
const Rating = sequelize.define("Rating", {
    userId: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    resourceId: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    stars: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: { min: 1, max: 5 }
    }
}, {
    tableName: "ratings",
    underscored: true,
    indexes: [{ unique: true, fields: ["user_id", "resource_id"] }]
});

module.exports = Rating;
