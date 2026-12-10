
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

const appJsSource = fs.readFileSync(
    path.join(__dirname, "../js/app.js"),
    "utf8"
);

describe("actualizarResumenAlquiler()", () => {
    let dom;
    let window;
    let document;
    let consultarMembresiaMock;
    let bicicleta;

    function prepararEntorno({
        membresia = null,
        error = null,
        bicicletaSeleccionada = {
            codigo: "PB-001"
        },
        origen = "Plaza Independencia"
    } = {}) {
        dom = new JSDOM(
            `<!DOCTYPE html>
            <html>
                <body>
                    <select id="origen">
                        <option value="${origen}" selected>${origen}</option>
                    </select>

                    <span id="resumenBicicleta"></span>
                    <span id="resumenEstacion"></span>
                    <span id="resumenMembresia"></span>
                </body>
            </html>`,
            {
                runScripts: "outside-only",
                url: "http://localhost/index.html"
            }
        );

        window = dom.window;
        document = window.document;

        bicicleta = bicicletaSeleccionada;

        consultarMembresiaMock = error
            ? jest.fn().mockRejectedValue(error)
            : jest.fn().mockResolvedValue(membresia);

        // Simula el RPC que utiliza consultarMembresiaActiva().
        window.supabaseClient = {
            rpc: jest.fn().mockImplementation((nombreFuncion) => {
                if (nombreFuncion !== "obtener_membresia_activa") {
                    throw new Error(`RPC inesperado: ${nombreFuncion}`);
                }

                return consultarMembresiaMock()
                    .then(data => ({
                        data: data ? [data] : [],
                        error: null
                    }))
                    .catch(err => ({
                        data: null,
                        error: err
                    }));
            })
        };

        // Evita ejecutar la inicialización de la aplicación.
        const addEventListenerOriginal =
            window.document.addEventListener.bind(window.document);

        window.document.addEventListener = function (tipo, callback, opciones) {
            if (tipo === "DOMContentLoaded") {
                return;
            }

            return addEventListenerOriginal(tipo, callback, opciones);
        };

        // Se evalúa app.js una sola vez en esta ventana.
        window.eval(`
            ${appJsSource}

            bicicletaSeleccionada = ${JSON.stringify(bicicleta)};

            window.__rentalSummaryTest = {
                actualizar: () => actualizarResumenAlquiler()
            };
        `);
    }

    afterEach(() => {
        if (dom) {
            dom.window.close();
        }

        jest.clearAllMocks();
    });

    test("RES-01: muestra el código de la bicicleta seleccionada", () => {
        prepararEntorno();

        window.__rentalSummaryTest.actualizar();

        expect(document.getElementById("resumenBicicleta").textContent)
            .toBe("PB-001");
    });

    test("RES-02: muestra la estación de origen seleccionada", () => {
        prepararEntorno({
            origen: "Parque 9 de Julio"
        });

        window.__rentalSummaryTest.actualizar();

        expect(document.getElementById("resumenEstacion").textContent)
            .toBe("Parque 9 de Julio");
    });

    test("RES-03: no actualiza el resumen si no hay bicicleta seleccionada", () => {
        prepararEntorno({
            bicicletaSeleccionada: null
        });

        window.__rentalSummaryTest.actualizar();

        expect(document.getElementById("resumenBicicleta").textContent)
            .toBe("");

        expect(document.getElementById("resumenEstacion").textContent)
            .toBe("");

        expect(window.supabaseClient.rpc).not.toHaveBeenCalled();
    });

    test("RES-04: consulta la membresía activa mediante el RPC correcto", async () => {
        prepararEntorno({
            membresia: {
                tipo_plan: "quincenal"
            }
        });

        window.__rentalSummaryTest.actualizar();

        await Promise.resolve();
        await Promise.resolve();

        expect(window.supabaseClient.rpc)
            .toHaveBeenCalledWith("obtener_membresia_activa");

        expect(consultarMembresiaMock).toHaveBeenCalledTimes(1);
    });

    test("RES-05: muestra el nombre de la membresía quincenal", async () => {
        prepararEntorno({
            membresia: {
                tipo_plan: "quincenal"
            }
        });

        window.__rentalSummaryTest.actualizar();

        await new Promise(resolve => setTimeout(resolve, 0));

        expect(document.getElementById("resumenMembresia").textContent)
            .toBe("Membresía quincenal");
    });

    test("RES-06: muestra el nombre de la membresía mensual", async () => {
        prepararEntorno({
            membresia: {
                tipo_plan: "mensual"
            }
        });

        window.__rentalSummaryTest.actualizar();

        await new Promise(resolve => setTimeout(resolve, 0));

        expect(document.getElementById("resumenMembresia").textContent)
            .toBe("Membresía mensual");
    });

    test("RES-07: muestra el texto genérico si no se encuentra una membresía", async () => {
        prepararEntorno({
            membresia: null
        });

        window.__rentalSummaryTest.actualizar();

        await new Promise(resolve => setTimeout(resolve, 0));

        expect(document.getElementById("resumenMembresia").textContent)
            .toBe("Membresía activa");
    });

    test("RES-08: muestra el texto genérico si el tipo de plan es desconocido", async () => {
        prepararEntorno({
            membresia: {
                tipo_plan: "plan_inexistente"
            }
        });

        window.__rentalSummaryTest.actualizar();

        await new Promise(resolve => setTimeout(resolve, 0));

        expect(document.getElementById("resumenMembresia").textContent)
            .toBe("Membresía activa");
    });

    test("RES-09: muestra el texto genérico si falla la consulta de membresía", async () => {
        const errorConsulta = new Error("Error de consulta");

        prepararEntorno({
            error: errorConsulta
        });

        const consoleErrorOriginal = console.error;
        console.error = jest.fn();

        try {
            window.__rentalSummaryTest.actualizar();

            await new Promise(resolve => setTimeout(resolve, 0));

            expect(document.getElementById("resumenMembresia").textContent)
                .toBe("Membresía activa");

            expect(console.error).toHaveBeenCalledWith(
                "Error al consultar la membresía:",
                errorConsulta
            );
        } finally {
            console.error = consoleErrorOriginal;
        }
    });
});
