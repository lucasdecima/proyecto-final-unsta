
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");

describe("ADMIN - Helpers del historial de viajes", () => {
    let dom;
    let window;
    let document;
    let helpers;

    beforeAll(() => {
        const rutaAdmin = path.join(
            __dirname,
            "../js/admin.js"
        );

        const codigoAdmin = fs.readFileSync(rutaAdmin, "utf8");

        dom = new JSDOM(
            `<!DOCTYPE html>
            <html>
                <body>
                    <div id="mensajeViajesAdmin"></div>
                </body>
            </html>`,
            {
                runScripts: "outside-only",
                url: "http://localhost"
            }
        );

        window = dom.window;
        document = window.document;

        // Guardar el método original.
        const agregarListenerOriginal =
            document.addEventListener.bind(document);

        // Evitar que se ejecute la inicialización
        // del panel administrativo.
        document.addEventListener = (
            tipo,
            listener,
            opciones
        ) => {
            if (tipo === "DOMContentLoaded") {
                return;
            }

            return agregarListenerOriginal(
                tipo,
                listener,
                opciones
            );
        };

        // Cargar admin.js y exponer únicamente
        // las funciones que vamos a probar.
        window.eval(`
            ${codigoAdmin}

            window.__adminTestHelpers = {
                escaparHTMLViajesAdmin,
                formatearFechaViajeAdmin,
                formatearDuracionViajeAdmin,
                obtenerFechaLocalViajeAdmin,
                obtenerEtiquetaEstadoViajeAdmin,
                obtenerClaseEstadoViajeAdmin,
                mostrarMensajeViajesAdmin,
                ocultarMensajeViajesAdmin
            };
        `);

        // Restaurar el método original.
        document.addEventListener = agregarListenerOriginal;

        helpers = window.__adminTestHelpers;
    });

    afterAll(() => {
        if (dom) {
            dom.window.close();
        }
    });

    // -----------------------------------------
    // ESCAPE HTML
    // -----------------------------------------

    describe("escaparHTMLViajesAdmin", () => {
        test("escapa caracteres HTML peligrosos", () => {
            const resultado = helpers.escaparHTMLViajesAdmin(
                `<script>alert("x")</script>`
            );

            expect(resultado).toBe(
                "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"
            );
        });

        test("escapa comillas simples y ampersand", () => {
            const resultado = helpers.escaparHTMLViajesAdmin(
                `O'Brien & Asociados`
            );

            expect(resultado).toBe(
                "O&#39;Brien &amp; Asociados"
            );
        });

        test("convierte null en cadena vacía", () => {
            expect(
                helpers.escaparHTMLViajesAdmin(null)
            ).toBe("");
        });

        test("conserva texto normal", () => {
            expect(
                helpers.escaparHTMLViajesAdmin("PB-001")
            ).toBe("PB-001");
        });
    });

    // -----------------------------------------
    // FORMATO DE FECHAS
    // -----------------------------------------

    describe("formatearFechaViajeAdmin", () => {
        test("devuelve No disponible si la fecha es null", () => {
            expect(
                helpers.formatearFechaViajeAdmin(null)
            ).toBe("No disponible");
        });

        test("devuelve No disponible si la fecha está vacía", () => {
            expect(
                helpers.formatearFechaViajeAdmin("")
            ).toBe("No disponible");
        });

        test("devuelve No disponible para una fecha inválida", () => {
            expect(
                helpers.formatearFechaViajeAdmin("fecha-invalida")
            ).toBe("No disponible");
        });

        test("formatea una fecha válida", () => {
            const resultado = helpers.formatearFechaViajeAdmin(
                "2026-11-21T12:00:00"
            );

            expect(resultado).not.toBe("No disponible");
            expect(resultado).toEqual(expect.any(String));
            expect(resultado.length).toBeGreaterThan(0);
        });
    });

    // -----------------------------------------
    // FORMATO DE DURACIÓN
    // -----------------------------------------

    describe("formatearDuracionViajeAdmin", () => {
        test("formatea duración en horas y minutos", () => {
            expect(
                helpers.formatearDuracionViajeAdmin(3660)
            ).toBe("1 h 1 min");
        });

        test("formatea duración solamente en minutos", () => {
            expect(
                helpers.formatearDuracionViajeAdmin(1800)
            ).toBe("30 min");
        });

        test("formatea duración solamente en segundos", () => {
            expect(
                helpers.formatearDuracionViajeAdmin(45)
            ).toBe("45 seg");
        });

        test("formatea duración cero", () => {
            expect(
                helpers.formatearDuracionViajeAdmin(0)
            ).toBe("0 seg");
        });

        test("rechaza valores negativos", () => {
            expect(
                helpers.formatearDuracionViajeAdmin(-10)
            ).toBe("No disponible");
        });

        test("rechaza valores no numéricos", () => {
            expect(
                helpers.formatearDuracionViajeAdmin("abc")
            ).toBe("No disponible");
        });

        test("rechaza valores infinitos", () => {
            expect(
                helpers.formatearDuracionViajeAdmin(Infinity)
            ).toBe("No disponible");
        });
    });

    // -----------------------------------------
    // FECHA LOCAL PARA FILTROS
    // -----------------------------------------

    describe("obtenerFechaLocalViajeAdmin", () => {
        test("devuelve cadena vacía si no hay fecha", () => {
            expect(
                helpers.obtenerFechaLocalViajeAdmin(null)
            ).toBe("");
        });

        test("devuelve cadena vacía si la fecha es inválida", () => {
            expect(
                helpers.obtenerFechaLocalViajeAdmin("incorrecta")
            ).toBe("");
        });

        test("devuelve la fecha en formato YYYY-MM-DD", () => {
            const resultado =
                helpers.obtenerFechaLocalViajeAdmin(
                    "2026-11-21T12:00:00"
                );

            expect(resultado).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        });
    });

    // -----------------------------------------
    // ETIQUETAS DE ESTADO
    // -----------------------------------------

    describe("obtenerEtiquetaEstadoViajeAdmin", () => {
        test.each([
            ["finalizado", "Finalizado"],
            ["en_curso", "En curso"],
            ["activo", "En curso"],
            ["pendiente", "Pendiente"],
            ["cancelado", "Cancelado"]
        ])(
            "convierte el estado %s en %s",
            (estado, esperado) => {
                expect(
                    helpers.obtenerEtiquetaEstadoViajeAdmin(estado)
                ).toBe(esperado);
            }
        );

        test("formatea estados desconocidos", () => {
            expect(
                helpers.obtenerEtiquetaEstadoViajeAdmin("nuevo_estado")
            ).toBe("Nuevo estado");
        });

        test("devuelve Sin estado cuando el estado está vacío", () => {
            expect(
                helpers.obtenerEtiquetaEstadoViajeAdmin("")
            ).toBe("Sin estado");
        });
    });

    // -----------------------------------------
    // CLASES VISUALES DE ESTADO
    // -----------------------------------------

    describe("obtenerClaseEstadoViajeAdmin", () => {
        test.each([
            ["finalizado", "bg-success"],
            ["en_curso", "bg-info text-dark"],
            ["activo", "bg-info text-dark"],
            ["pendiente", "bg-warning text-dark"],
            ["cancelado", "bg-secondary"]
        ])(
            "asigna la clase correcta al estado %s",
            (estado, clase) => {
                expect(
                    helpers.obtenerClaseEstadoViajeAdmin(estado)
                ).toBe(clase);
            }
        );

        test("asigna clase secundaria a estados desconocidos", () => {
            expect(
                helpers.obtenerClaseEstadoViajeAdmin("otro")
            ).toBe("bg-secondary");
        });
    });

    // -----------------------------------------
    // MENSAJES DEL HISTORIAL
    // -----------------------------------------

    describe("mensajes del historial", () => {
        test("muestra un mensaje con el tipo indicado", () => {
            const elemento = document.getElementById(
                "mensajeViajesAdmin"
            );

            helpers.mostrarMensajeViajesAdmin(
                "Cargando viajes...",
                "info"
            );

            expect(elemento.textContent).toBe("Cargando viajes...");
            expect(elemento.className).toBe("alert alert-info");
        });

        test("utiliza info como tipo predeterminado", () => {
            const elemento = document.getElementById(
                "mensajeViajesAdmin"
            );

            helpers.mostrarMensajeViajesAdmin(
                "Sin resultados"
            );

            expect(elemento.className).toBe("alert alert-info");
        });

        test("oculta el mensaje agregando d-none", () => {
            const elemento = document.getElementById(
                "mensajeViajesAdmin"
            );

            elemento.classList.remove("d-none");

            helpers.ocultarMensajeViajesAdmin();

            expect(
                elemento.classList.contains("d-none")
            ).toBe(true);
        });
    });
});
