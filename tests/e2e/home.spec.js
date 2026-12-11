
const { test, expect } = require("@playwright/test");

test.describe("P&L BIKE - Carga inicial", () => {

    test("E2E-01: la aplicación abre correctamente", async ({ page }) => {

        const erroresJavaScript = [];

        page.on("pageerror", error => {
            erroresJavaScript.push(error.message);
        });

        const respuesta = await page.goto("/index.html");

        // El servidor debe responder correctamente.
        expect(respuesta).not.toBeNull();
        expect(respuesta.status()).toBe(200);

        // El documento principal debe estar visible.
        await expect(page.locator("body")).toBeVisible();

        // La página debe tener contenido.
        await expect(page.locator("body")).not.toBeEmpty();

        // No deben producirse excepciones JavaScript.
        expect(erroresJavaScript).toEqual([]);

    });

});
