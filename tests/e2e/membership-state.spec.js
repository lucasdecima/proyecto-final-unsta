const { test, expect } = require("@playwright/test");

// Reutilizamos la sesión de prueba sin modificar el login.
test.use({
    storageState: "playwright/.auth/usuario.json"
});
async function abrirAlquilerConMembresia(page, respuesta) {

    page.on("console", mensaje => {
        console.log(
            "CONSOLA:",
            mensaje.type(),
            mensaje.text()
        );
    });

    page.on("pageerror", error => {
        console.log("ERROR JAVASCRIPT:", error.message);
    });

    page.on("requestfailed", request => {
        if (request.url().includes("obtener_membresia_activa")) {
            console.log(
                "RPC FALLIDA:",
                request.method(),
                request.failure()
            );
        }
    });
page.on("requestfinished", request => {
    if (request.url().includes("obtener_membresia_activa")) {
        console.log(
            "RPC FINALIZADA:",
            request.method(),
            request.url()
        );
    }
});

page.on("response", response => {
    if (response.url().includes("obtener_membresia_activa")) {
        console.log(
            "RPC RESPUESTA HTTP:",
            response.status()
        );
    }
});
    await page.route(
        "**/rpc/obtener_membresia_activa**",
        async route => {

            const request = route.request();

            console.log("RPC INTERCEPTADA:", request.method());

            if (request.method() !== "POST") {
                await route.continue();
                return;
            }

            console.log("DATOS ENVIADOS:", request.postData());

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify(respuesta)
            });

            console.log("RESPUESTA SIMULADA ENVIADA CORRECTAMENTE");
        }
    );

    await page.goto("/index.html");

    await expect(page.locator("#btnAbrirAlquiler")).toBeVisible();

    // Esperar a que termine la inicialización de la sesión.
   await expect(
    page.locator("h1 #nombreUsuario")
).not.toBeEmpty();

    // Ahora sí abrir el modal.
    await page.locator("#btnAbrirAlquiler").click();

    
}
// E2E-16 a E2E-20
test.describe("P&L BIKE - Estado y selección de membresías", () => {

    test("E2E-16: reconoce una membresía activa", async ({ page }) => {

        await abrirAlquilerConMembresia(page, [
            {
                tipo_plan: "quincenal",
                fecha_fin: "2099-12-31T23:59:59.000Z"
            }
        ]);

        await expect(
            page.locator("#estadoMembresiaAlquiler")
        ).toContainText("Membresía quincenal");

        await expect(
            page.locator("#contenedorFlujoAlquiler")
        ).toBeVisible();

        await expect(
            page.locator("#contenedorPlanesMembresia")
        ).toBeHidden();
    });

    test("E2E-17: informa cuando no existe una membresía activa", async ({ page }) => {

        await abrirAlquilerConMembresia(page, []);

        await expect(
            page.locator("#estadoMembresiaAlquiler")
        ).toContainText("No tenés una membresía activa");
    });

    test("E2E-18: muestra los planes cuando no hay membresía", async ({ page }) => {

        await abrirAlquilerConMembresia(page, []);

        await expect(
            page.locator("#contenedorPlanesMembresia")
        ).toBeVisible();

        await expect(
            page.locator("#contenedorFlujoAlquiler")
        ).toBeHidden();

        await expect(page.locator("#planQuincenal")).toBeVisible();
        await expect(page.locator("#planMensual")).toBeVisible();
    });

    test("E2E-19: permite seleccionar la membresía quincenal", async ({ page }) => {

        await abrirAlquilerConMembresia(page, []);

        await page.locator("#planQuincenal").check();

        await expect(
            page.locator("#planQuincenal")
        ).toBeChecked();

        await expect(
            page.locator("#tituloPagoMembresia")
        ).toContainText("quincenal");

        await expect(
            page.locator("#importeMembresiaModal")
        ).toContainText("13.000");

        await expect(
            page.locator("#detalleMembresiaModal")
        ).toContainText("15 días");

        await expect(
            page.locator("#btnContinuarPaso")
        ).toBeEnabled();
    });

    test("E2E-20: permite seleccionar la membresía mensual", async ({ page }) => {

        await abrirAlquilerConMembresia(page, []);

        await page.locator("#planMensual").check();

        await expect(
            page.locator("#planMensual")
        ).toBeChecked();

        await expect(
            page.locator("#tituloPagoMembresia")
        ).toContainText("mensual");

        await expect(
            page.locator("#importeMembresiaModal")
        ).toContainText("20.000");

        await expect(
            page.locator("#detalleMembresiaModal")
        ).toContainText("30 días");

        await expect(
            page.locator("#btnContinuarPaso")
        ).toBeEnabled();
    });

});
