
const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
    testDir: "./tests/e2e",

    fullyParallel: false,

    retries: 0,

    reporter: "list",

    use: {
        baseURL: "http://127.0.0.1:3000",
        browserName: "chromium",
        headless: true,
        trace: "retain-on-failure",
        screenshot: "only-on-failure"
    }
});
