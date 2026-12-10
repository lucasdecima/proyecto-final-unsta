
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

describe("eliminarHistorial()", () => {
    let dom;
    let modalMock;
    let mostrarModalMock;
    let supabaseMock;

    function prepararEntorno({ modalExiste = true } = {}) {
        dom = new JSDOM(`
            <!DOCTYPE html>
            <html>
                <body>
                    <div id="deleteHistoryModal"></div>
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

        modalMock = {
            hide: jest.fn()
        };

        dom.window.bootstrap = {
            Modal: {
                getInstance: jest.fn(() =>
                    modalExiste ? modalMock : null
                )
            }
        };

        mostrarModalMock = jest.fn();

        supabaseMock = {
            from: jest.fn(),
            rpc: jest.fn()
        };

        dom.window.supabaseClient = supabaseMock;

        dom.window.eval(`
            ${appJsSource}

            mostrarModal = window.__mostrarModalTest;

            window.__eliminarHistorialTest = () =>
                eliminarHistorial();
        `);

        dom.window.__mostrarModalTest = mostrarModalMock;

        // Vincular el mock a la función utilizada por eliminarHistorial.
        dom.window.eval(`
            mostrarModal = window.__mostrarModalTest;
        `);

        return dom.window;
    }

    afterEach(() => {
        if (dom) {
            dom.window.close();
            dom = null;
        }

        jest.restoreAllMocks();
    });

    test("HDEL-01: cierra el modal de confirmación si existe", () => {
        const window = prepararEntorno();

        window.__eliminarHistorialTest();

        expect(
            window.bootstrap.Modal.getInstance
        ).toHaveBeenCalledWith(
            window.document.getElementById("deleteHistoryModal")
        );

        expect(modalMock.hide).toHaveBeenCalledTimes(1);
    });

    test("HDEL-02: muestra el mensaje de historial protegido", () => {
        const window = prepararEntorno();

        window.__eliminarHistorialTest();

        expect(mostrarModalMock).toHaveBeenCalledWith(
            "Historial protegido",
            "Los viajes registrados se conservan en la base de datos y no pueden eliminarse desde esta pantalla.",
            "warning"
        );
    });

    test("HDEL-03: muestra el aviso aunque no exista una instancia del modal", () => {
        const window = prepararEntorno({
            modalExiste: false
        });

        expect(() =>
            window.__eliminarHistorialTest()
        ).not.toThrow();

        expect(modalMock.hide).not.toHaveBeenCalled();

        expect(mostrarModalMock).toHaveBeenCalledTimes(1);
    });

    test("HDEL-04: no ejecuta operaciones de borrado ni consultas en Supabase", () => {
        const window = prepararEntorno();

        window.__eliminarHistorialTest();

        expect(supabaseMock.from).not.toHaveBeenCalled();
        expect(supabaseMock.rpc).not.toHaveBeenCalled();
    });
});
