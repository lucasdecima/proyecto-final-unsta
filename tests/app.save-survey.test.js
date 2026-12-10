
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

describe("guardarRespuestaEncuesta()", () => {
    let dom;
    let rpcMock;
    let modalMock;
    let refreshMock;

    function prepararEntorno({
        comentario = "Muy buena experiencia",
        rpcError = null,
        refreshError = null
    } = {}) {
        dom = new JSDOM(`
            <!DOCTYPE html>
            <html>
                <body>
                    <input id="encuestaId" value="25">
                    <input id="calificacionGeneral" value="5">
                    <input id="estadoBicicleta" value="4">
                    <input id="experienciaEstacion" value="5">
                    <textarea id="comentarioEncuesta">${comentario}</textarea>

                    <div id="errorEncuesta" class="d-none"></div>

                    <button id="btnGuardarEncuesta">
                        Enviar encuesta
                    </button>

                    <div id="encuestaRespuestaModal"></div>

                    <div id="mensajeEncuestas" class="d-none"></div>
                </body>
            </html>
        `, {
            url: "http://localhost/index.html",
            runScripts: "outside-only"
        });

        const documentAddEventListener =
            dom.window.document.addEventListener.bind(
                dom.window.document
            );

        jest.spyOn(
            dom.window.document,
            "addEventListener"
        ).mockImplementation((tipo, callback, opciones) => {
            if (tipo !== "DOMContentLoaded") {
                documentAddEventListener(tipo, callback, opciones);
            }
        });

        rpcMock = jest.fn().mockResolvedValue({
            data: null,
            error: rpcError
        });

        dom.window.supabaseClient = {
            rpc: rpcMock
        };

        modalMock = {
            hide: jest.fn()
        };

        dom.window.bootstrap = {
            Modal: {
                getInstance: jest.fn(() => modalMock)
            }
        };

        dom.window.eval(`
            ${appJsSource}

            window.__guardarRespuestaTest = () =>
                guardarRespuestaEncuesta();
        `);

        refreshMock = jest.fn();

        if (refreshError) {
            refreshMock.mockRejectedValue(refreshError);
        } else {
            refreshMock.mockResolvedValue();
        }

        // Simulamos la actualización del listado sin consultar Supabase.
        dom.window.cargarEncuestasPendientesDesdeSupabase =
            refreshMock;

        return dom.window;
    }

    afterEach(() => {
        if (dom) {
            dom.window.close();
            dom = null;
        }

        jest.restoreAllMocks();
    });

    test("SAVE-01: guarda la respuesta con los parámetros correctos", async () => {
        const window = prepararEntorno();

        const boton = window.document.getElementById(
            "btnGuardarEncuesta"
        );

        await window.__guardarRespuestaTest();

        expect(rpcMock).toHaveBeenCalledWith(
            "responder_encuesta",
            {
                p_encuesta_id: 25,
                p_calificacion_general: 5,
                p_estado_bicicleta: 4,
                p_experiencia_estacion: 5,
                p_comentario: "Muy buena experiencia"
            }
        );

        expect(modalMock.hide).toHaveBeenCalled();

        expect(
            window.document.getElementById("mensajeEncuestas").textContent
        ).toBe("¡Gracias por compartir tu opinión!");

        expect(refreshMock).toHaveBeenCalledTimes(1);

        expect(boton.disabled).toBe(false);
        expect(boton.textContent).toBe("Enviar encuesta");
    });

    test("SAVE-02: envía null cuando el comentario está vacío", async () => {
        prepararEntorno({
            comentario: "   "
        });

        await dom.window.__guardarRespuestaTest();

        expect(rpcMock).toHaveBeenCalledWith(
            "responder_encuesta",
            expect.objectContaining({
                p_comentario: null
            })
        );
    });

    test("SAVE-03: muestra el error cuando falla la RPC", async () => {
        const window = prepararEntorno({
            rpcError: {
                message: "No se pudo guardar la respuesta"
            }
        });

        const boton = window.document.getElementById(
            "btnGuardarEncuesta"
        );

        const error = window.document.getElementById(
            "errorEncuesta"
        );

        await window.__guardarRespuestaTest();

        expect(rpcMock).toHaveBeenCalledTimes(1);

        expect(error.textContent).toBe(
            "No se pudo guardar la respuesta"
        );

        expect(error.classList.contains("d-none")).toBe(false);

        expect(modalMock.hide).not.toHaveBeenCalled();
        expect(refreshMock).not.toHaveBeenCalled();

        expect(boton.disabled).toBe(false);
        expect(boton.textContent).toBe("Enviar encuesta");
    });

    test("SAVE-04: conserva el éxito del guardado si falla la actualización del listado", async () => {
        const window = prepararEntorno({
            refreshError: new Error("Error al actualizar el listado")
        });

        const mensaje = window.document.getElementById(
            "mensajeEncuestas"
        );

        const error = window.document.getElementById(
            "errorEncuesta"
        );

        const boton = window.document.getElementById(
            "btnGuardarEncuesta"
        );

        await window.__guardarRespuestaTest();

        expect(rpcMock).toHaveBeenCalledTimes(1);
        expect(modalMock.hide).toHaveBeenCalled();
        expect(refreshMock).toHaveBeenCalledTimes(1);

        expect(mensaje.textContent).toBe(
            "¡Gracias por compartir tu opinión!"
        );

        expect(mensaje.classList.contains("alert-success")).toBe(true);
        expect(mensaje.classList.contains("d-none")).toBe(false);

        // El error de actualización no debe mostrarse como error de guardado.
        expect(error.classList.contains("d-none")).toBe(true);

        expect(boton.disabled).toBe(false);
        expect(boton.textContent).toBe("Enviar encuesta");
    });
});
