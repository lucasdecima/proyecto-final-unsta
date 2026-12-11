
const { test, expect } = require("@playwright/test");

test.describe("P&L BIKE - Membresías", () => {

    test.beforeEach(async ({ page }) => {
        await page.goto("/app.html");
    });

    test("E2E-08: se muestra la membresía quincenal", async ({ page }) => {

        const plan = page.locator(".plan-card").nth(0);

        await expect(plan).toBeVisible();
        await expect(plan).toContainText(/QUINCENAL/i);
        await expect(plan).toContainText("$13.000");
        await expect(plan).toContainText("15");
    });


    test("E2E-09: se muestra la membresía mensual", async ({ page }) => {

        const plan = page.locator(".plan-card").nth(1);

        await expect(plan).toBeVisible();
        await expect(plan).toContainText(/MENSUAL/i);
        await expect(plan).toContainText("$20.000");
        await expect(plan).toContainText("30");
    });


    test("E2E-10: ambas membresías ofrecen hasta 8 horas diarias", async ({ page }) => {

        const planes = page.locator(".plan-card");

        await expect(planes).toHaveCount(2);

        for (let i = 0; i < 2; i++) {
            await expect(planes.nth(i))
                .toContainText(/8 horas de uso por d/i);

            await expect(planes.nth(i))
                .toContainText(/Cantidad ilimitada de viajes/i);
        }
    });

});
