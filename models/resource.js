const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Resource = sequelize.define("Resource", {
    id: {
        type: DataTypes.TEXT,
        primaryKey: true
    },
    sourceId: {
        type: DataTypes.INTEGER,
        field: "source_id"
    },
    name: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    category: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    description: DataTypes.TEXT,
    eligibility: DataTypes.TEXT,
    languages: {
        type: DataTypes.ARRAY(DataTypes.TEXT),
        allowNull: false,
        defaultValue: []
    },
    tags: {
        type: DataTypes.ARRAY(DataTypes.TEXT),
        allowNull: false,
        defaultValue: []
    },
    address: DataTypes.TEXT,
    municipality: DataTypes.TEXT,
    neighbourhood: DataTypes.TEXT,
    postalCode: {
        type: DataTypes.TEXT,
        field: "postal_code"
    },
    latitude: DataTypes.DOUBLE,
    longitude: DataTypes.DOUBLE,
    phone: DataTypes.TEXT,
    email: DataTypes.TEXT,
    website: DataTypes.TEXT,
    hours: DataTypes.TEXT,
    accessibility: DataTypes.TEXT,
    sourceUpdated: {
        type: DataTypes.DATE,
        field: "source_updated"
    }
}, {
    tableName: "resources",
    timestamps: false,
    underscored: true
});

function toResource(record) {
    const resource = record.toJSON();
    return {
        id: resource.id,
        sourceId: resource.sourceId,
        name: resource.name,
        category: resource.category,
        description: resource.description,
        eligibility: resource.eligibility,
        languages: resource.languages || [],
        tags: resource.tags || [],
        location: {
            address: resource.address,
            municipality: resource.municipality,
            neighbourhood: resource.neighbourhood,
            postalCode: resource.postalCode,
            latitude: resource.latitude,
            longitude: resource.longitude
        },
        contact: {
            phone: resource.phone,
            email: resource.email,
            website: resource.website
        },
        hours: resource.hours,
        accessibility: resource.accessibility,
        sourceUpdated: resource.sourceUpdated
    };
}

module.exports = { Resource, toResource };
