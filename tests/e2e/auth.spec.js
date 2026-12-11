
const { test, expect } = require("@playwright/test");

test.describe("P&L BIKE - Autenticación", () => {

    test("E2E-02: el formulario de inicio de sesión se muestra correctamente", async ({ page }) => {

        await page.goto("/login.html");

        await expect(page.locator("#loginEmail")).toBeVisible();
        await expect(page.locator("#loginPassword")).toBeVisible();

        await expect(page.locator('input[name="tipoAcceso"][value="usuario"]')).toBeVisible();
        await expect(page.locator('input[name="tipoAcceso"][value="admin"]')).toBeVisible();

        await expect(page.locator('a[href="registro.html"]')).toBeVisible();
    });


    test("E2E-03: no permite iniciar sesión con campos vacíos", async ({ page }) => {

        await page.goto("/login.html");

        await page.waitForFunction(() =>
            typeof supabase !== "undefined" &&
            typeof bootstrap !== "undefined"
        );

        await page.locator("button[onclick='login()']").click();

        await expect(page.locator("#messageTitle"))
            .toHaveText("Campos incompletos");

        await expect(page.locator("#messageText"))
            .toContainText("Ingresá tu correo y contraseña.");
    });


    test("E2E-04: permite navegar desde login hasta registro", async ({ page }) => {

        await page.goto("/login.html");

        await page.locator('a[href="registro.html"]').click();

        await expect(page).toHaveURL(/registro\.html$/);

        await expect(page.locator("#nombre")).toBeVisible();
        await expect(page.locator("#email")).toBeVisible();
        await expect(page.locator("#password")).toBeVisible();
    });


    test("E2E-05: el botón de registro comienza deshabilitado", async ({ page }) => {

        await page.goto("/registro.html");

        await expect(page.locator("#btnRegistrar")).toBeDisabled();
    });


    test("E2E-06: valida correctamente un nombre, email y contraseña", async ({ page }) => {

        await page.goto("/registro.html");

        await page.locator("#nombre").fill("Paula Barrionuevo");
        await page.locator("#email").fill("prueba.e2e@example.com");
        await page.locator("#password").fill("Prueba123");

        await expect(page.locator("#nombreLongitud"))
            .toHaveClass(/ok/);

        await expect(page.locator("#nombreLetras"))
            .toHaveClass(/ok/);

        await expect(page.locator("#emailFormato"))
            .toHaveClass(/ok/);

        await expect(page.locator("#passLongitud"))
            .toHaveClass(/ok/);

        await expect(page.locator("#passMayuscula"))
            .toHaveClass(/ok/);

        await expect(page.locator("#passMinuscula"))
            .toHaveClass(/ok/);

        await expect(page.locator("#passNumero"))
            .toHaveClass(/ok/);

        await expect(page.locator("#btnRegistrar")).toBeEnabled();
    });


    test("E2E-07: mantiene deshabilitado el registro con datos inválidos", async ({ page }) => {

        await page.goto("/registro.html");

        await page.locator("#nombre").fill("Paula123");
        await page.locator("#email").fill("correo-invalido");
        await page.locator("#password").fill("123");

        await expect(page.locator("#nombreLetras"))
            .not.toHaveClass(/ok/);

        await expect(page.locator("#emailFormato"))
            .not.toHaveClass(/ok/);

        await expect(page.locator("#passLongitud"))
            .not.toHaveClass(/ok/);

        await expect(page.locator("#btnRegistrar")).toBeDisabled();
    });

});
