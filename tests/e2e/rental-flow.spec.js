
const { test, expect } = require("@playwright/test");

// La sesión autenticada se utiliza solamente en estas pruebas.
test.use({
    storageState: "playwright/.auth/usuario.json"
});

test.describe("P&L BIKE - Flujo de alquiler", () => {

    test.beforeEach(async ({ page }) => {
        await page.goto("/index.html");
        await expect(page.locator("#btnAbrirAlquiler")).toBeVisible();
    });

    test("E2E-11: se abre correctamente el modal de alquiler", async ({ page }) => {
        await page.locator("#btnAbrirAlquiler").click();

        await expect(page.locator("#rentBikeModal")).toBeVisible();
    });

    test("E2E-12: se muestra el estado de membresía", async ({ page }) => {
        await page.locator("#btnAbrirAlquiler").click();

        await expect(
            page.locator("#estadoMembresiaAlquiler")
        ).toBeVisible();
    });

    test("E2E-13: se muestran los tres pasos del alquiler", async ({ page }) => {
        await page.locator("#btnAbrirAlquiler").click();

        await expect(page.locator("#indicadorPaso1")).toBeVisible();
        await expect(page.locator("#indicadorPaso2")).toBeVisible();
        await expect(page.locator("#indicadorPaso3")).toBeVisible();
    });

    test("E2E-14: el botón Continuar comienza deshabilitado", async ({ page }) => {
        await page.locator("#btnAbrirAlquiler").click();

        await expect(
            page.locator("#btnContinuarPaso")
        ).toBeDisabled();
    });

    test("E2E-15: están definidos los dos planes de membresía", async ({ page }) => {
        await page.locator("#btnAbrirAlquiler").click();

        const planes = page.locator("#contenedorPlanesMembresia .plan-card");

        await expect(planes).toHaveCount(2);

        await expect(planes.nth(0)).toContainText("MEMBRESÍA QUINCENAL");
        await expect(planes.nth(0)).toContainText("$13.000");

        await expect(planes.nth(1)).toContainText("MEMBRESÍA MENSUAL");
        await expect(planes.nth(1)).toContainText("$20.000");
    });

});
