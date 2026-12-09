
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const appJsSource = fs.readFileSync(
    path.join(__dirname, "../js/app.js"),
    "utf8"
);

describe("Testing de reportes de desperfectos - app.js", () => {
    let dom;
    let window;
    let document;
    let rpcMock;
    let modalShowMock;
    let modalHideMock;

    function crearDOM() {
        dom = new JSDOM(
            `<!DOCTYPE html>
            <html>
            <body>
                <div id="reporteDesperfectoModal">
                    <select id="tipoProblemaBicicleta" required>
                        <option value="">Seleccionar problema</option>
                        <option value="frenos">Problema con los frenos</option>
                        <option value="rueda">Problema con una rueda</option>
                        <option value="cadena">Problema con la cadena</option>
                    </select>

                    <textarea id="descripcionDesperfecto"></textarea>

                    <button id="btnEnviarReporteDesperfecto">
                        Enviar reporte
                    </button>
                </div>
            </body>
            </html>`,
            {
                runScripts: "outside-only",
                url: "http://localhost/index.html"
            }
        );

        window = dom.window;
        document = window.document;

        const addEventListenerOriginal =
            document.addEventListener.bind(document);

        document.addEventListener = (evento, callback, opciones) => {
            if (evento === "DOMContentLoaded") return;

            return addEventListenerOriginal(
                evento,
                callback,
                opciones
            );
        };

        modalShowMock = jest.fn();
        modalHideMock = jest.fn();

        window.bootstrap = {
            Modal: {
                getOrCreateInstance: jest.fn(() => ({
                    show: modalShowMock,
                    hide: modalHideMock
                })),
                getInstance: jest.fn(() => ({
                    show: modalShowMock,
                    hide: modalHideMock
                }))
            }
        };

        rpcMock = jest.fn();

        window.supabaseClient = {
            rpc: rpcMock
        };

        window.eval(`
            ${appJsSource}
        `);

        // Simulamos las funciones que actualizan las estaciones.
        window.cargarEstacionesDesdeSupabase = jest.fn()
            .mockResolvedValue(undefined);

        window.actualizarSelectEstaciones = jest.fn();

        window.renderEstaciones = jest.fn();
    }

    function prepararReporte({
        viajeId = 25,
        tipo = "frenos",
        descripcion = "Los frenos no responden correctamente."
    } = {}) {
        const modal = document.getElementById(
            "reporteDesperfectoModal"
        );

        modal.dataset.viajeId = String(viajeId);

        document.getElementById(
            "tipoProblemaBicicleta"
        ).value = tipo;

        document.getElementById(
            "descripcionDesperfecto"
        ).value = descripcion;
    }

    beforeEach(() => {
        crearDOM();
    });

    afterEach(() => {
        if (dom) {
            dom.window.close();
        }

        jest.clearAllMocks();
    });

    test("REP-01: abre el formulario y reinicia sus campos", () => {
        document.getElementById(
            "tipoProblemaBicicleta"
        ).value = "frenos";

        document.getElementById(
            "descripcionDesperfecto"
        ).value = "Texto anterior";

        const promesa = window.mostrarModalReporteDesperfecto(25);

        const modal = document.getElementById(
            "reporteDesperfectoModal"
        );

        expect(modal.dataset.viajeId).toBe("25");

        expect(
            document.getElementById("tipoProblemaBicicleta").value
        ).toBe("");

        expect(
            document.getElementById("descripcionDesperfecto").value
        ).toBe("");

        expect(modalShowMock).toHaveBeenCalled();

        // Simulamos el cierre del modal para resolver la promesa.
        modal.dispatchEvent(
            new window.Event("hidden.bs.modal")
        );

        return expect(promesa).resolves.toBe("omitido");
    });

    test("REP-02: no envía el reporte si falta seleccionar el tipo de problema", async () => {
        prepararReporte({
            tipo: ""
        });

        const tipoProblema = document.getElementById(
            "tipoProblemaBicicleta"
        );

        const reportValiditySpy = jest.spyOn(
            tipoProblema,
            "reportValidity"
        ).mockReturnValue(false);

        await window.enviarReporteDesperfecto();

        expect(reportValiditySpy).toHaveBeenCalled();

        expect(rpcMock).not.toHaveBeenCalled();
    });

    test("REP-03: envía correctamente los datos del reporte", async () => {
        prepararReporte();

        rpcMock.mockResolvedValue({
            data: [{ id: 50 }],
            error: null
        });

        await window.enviarReporteDesperfecto();

        expect(rpcMock).toHaveBeenCalledWith(
            "reportar_bicicleta_danada",
            {
                p_viaje_id: 25,
                p_tipo_problema: "frenos",
                p_descripcion: "Los frenos no responden correctamente."
            }
        );

        const modal = document.getElementById(
            "reporteDesperfectoModal"
        );

        expect(modal.dataset.reporteResultado).toBe("enviado");

        expect(
            window.cargarEstacionesDesdeSupabase
        ).toHaveBeenCalled();

        expect(
            window.actualizarSelectEstaciones
        ).toHaveBeenCalled();

        expect(
            window.renderEstaciones
        ).toHaveBeenCalled();
    });

    test("REP-04: envía null cuando la descripción está vacía", async () => {
        prepararReporte({
            descripcion: "   "
        });

        rpcMock.mockResolvedValue({
            data: [{ id: 51 }],
            error: null
        });

        await window.enviarReporteDesperfecto();

        expect(rpcMock).toHaveBeenCalledWith(
            "reportar_bicicleta_danada",
            {
                p_viaje_id: 25,
                p_tipo_problema: "frenos",
                p_descripcion: null
            }
        );
    });

    test("REP-05: registra el error cuando Supabase rechaza el reporte", async () => {
        prepararReporte();

        rpcMock.mockResolvedValue({
            data: null,
            error: {
                message: "No se pudo registrar el reporte."
            }
        });

        await window.enviarReporteDesperfecto();

        const modal = document.getElementById(
            "reporteDesperfectoModal"
        );

        expect(modal.dataset.reporteResultado).toBe("error");

        expect(modal.dataset.errorReporte).toBe(
            "No se pudo registrar el reporte."
        );

        expect(
            window.cargarEstacionesDesdeSupabase
        ).not.toHaveBeenCalled();
    });

    test("REP-06: considera error una respuesta sin datos", async () => {
        prepararReporte();

        rpcMock.mockResolvedValue({
            data: null,
            error: null
        });

        await window.enviarReporteDesperfecto();

        const modal = document.getElementById(
            "reporteDesperfectoModal"
        );

        expect(modal.dataset.reporteResultado).toBe("error");

        expect(
            window.cargarEstacionesDesdeSupabase
        ).not.toHaveBeenCalled();
    });

    test("REP-07: conserva el reporte exitoso si falla la actualización visual de estaciones", async () => {
        prepararReporte();

        rpcMock.mockResolvedValue({
            data: [{ id: 52 }],
            error: null
        });

        window.cargarEstacionesDesdeSupabase.mockRejectedValue(
            new Error("Error al actualizar estaciones")
        );

        const consoleError = jest
            .spyOn(window.console, "error")
            .mockImplementation(() => {});

        await window.enviarReporteDesperfecto();

        const modal = document.getElementById(
            "reporteDesperfectoModal"
        );

        expect(modal.dataset.reporteResultado).toBe("enviado");

        expect(consoleError).toHaveBeenCalled();

        consoleError.mockRestore();
    });

    test("REP-08: restaura el botón y cierra el modal al finalizar", async () => {
        prepararReporte();

        rpcMock.mockResolvedValue({
            data: [{ id: 53 }],
            error: null
        });

        const boton = document.getElementById(
            "btnEnviarReporteDesperfecto"
        );

        await window.enviarReporteDesperfecto();

        expect(boton.disabled).toBe(false);
        expect(modalHideMock).toHaveBeenCalled();
    });
});
