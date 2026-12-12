
module.exports = {
    testEnvironment: "jsdom",

    testPathIgnorePatterns: [
        "/node_modules/",
        "<rootDir>/tests/e2e/"
    ],

    collectCoverageFrom: [
        "js/**/*.js",
        "!js/**/*.min.js"
    ],

    coverageDirectory: "coverage",

    coverageReporters: [
        "text",
        "html"
    ]
};
