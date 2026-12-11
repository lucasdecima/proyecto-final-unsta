
const { chromium } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

(async () => {
    const browser = await chromium.launch({
        headless: false
    });

    const context = await browser.newContext();
    const page = await context.newPage();

    try {
        await page.goto("http://127.0.0.1:3000/login.html");

        console.log("Iniciá sesión con tu cuenta de prueba.");

        await page.waitForURL("**/index.html", {
            timeout: 120000
        });

        const carpeta = path.join(
            process.cwd(),
            "playwright",
            ".auth"
        );

        fs.mkdirSync(carpeta, { recursive: true });

        await context.storageState({
            path: path.join(carpeta, "usuario.json")
        });

        console.log("Sesión guardada correctamente.");
    } catch (error) {
        console.error("No se pudo guardar la sesión:", error.message);
    } finally {
        await browser.close();
    }
})();
