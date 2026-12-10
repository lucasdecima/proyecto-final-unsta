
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

describe("P&L BIKE - Escaneo QR", () => {
    let dom;
    let window;
    let document;
    let modalShow;
    let getOrCreateInstance;

    const bicicletaPrueba = {
        id: 101,
        codigo: "PB-001",
        qr_codigo: "qr-001"
    };

    function prepararEntorno({
        bicicleta = bicicletaPrueba,
        verificado = false,
        intentos = 0
    } = {}) {
        dom = new JSDOM(`
            <!DOCTYPE html>
            <html>
            <body>
                <span id="codigoBicicletaQRModal"></span>

                <div id="resultadoQRModal"
                     class="alert d-none mt-3">
                    Mensaje anterior
                </div>

                <div id="qrImagenContainer"></div>

                <button id="btnValidarQRModal">
                    Texto anterior
                </button>

                <div id="qrScannerModal"></div>
            </body>
            </html>
        `, {
            url: "http://localhost/index.html",
            runScripts: "outside-only"
        });

        window = dom.window;
        document = window.document;

        modalShow = jest.fn();

        getOrCreateInstance = jest.fn(() => ({
            show: modalShow
        }));

        window.bootstrap = {
            Modal: {
                getOrCreateInstance
            }
        };

        // Evita ejecutar los inicializadores de la aplicación.
        const addEventListenerOriginal =
            window.document.addEventListener.bind(window.document);

        jest.spyOn(window.document, "addEventListener")
            .mockImplementation((tipo, callback, opciones) => {
                if (tipo === "DOMContentLoaded") return;

                return addEventListenerOriginal(
                    tipo,
                    callback,
                    opciones
                );
            });

        window.eval(`
            ${appJsSource}

            bicicletaSeleccionada = ${JSON.stringify(bicicleta)};
            qrVerificado = ${JSON.stringify(verificado)};
            intentosQRPorBicicleta = {
                "101": ${intentos}
            };

            window.__scanQRTest = {
                escanear: () => escanearQR()
            };
        `);
    }

    afterEach(() => {
        if (dom) dom.window.close();
        jest.restoreAllMocks();
    });

    test("SQR-01: no hace nada si no hay bicicleta seleccionada", () => {
        prepararEntorno({ bicicleta: null });

        window.__scanQRTest.escanear();

        expect(getOrCreateInstance).not.toHaveBeenCalled();
        expect(modalShow).not.toHaveBeenCalled();
    });

    test("SQR-02: no hace nada si el QR ya está verificado", () => {
        prepararEntorno({ verificado: true });

        window.__scanQRTest.escanear();

        expect(getOrCreateInstance).not.toHaveBeenCalled();
        expect(modalShow).not.toHaveBeenCalled();
    });

    test("SQR-03: no abre el modal con tres intentos realizados", () => {
        prepararEntorno({ intentos: 3 });

        window.__scanQRTest.escanear();

        expect(getOrCreateInstance).not.toHaveBeenCalled();
        expect(modalShow).not.toHaveBeenCalled();
    });

    test("SQR-04: permite abrir el modal sin intentos previos", () => {
        prepararEntorno({ intentos: 0 });

        window.__scanQRTest.escanear();

        expect(modalShow).toHaveBeenCalledTimes(1);
    });

    test("SQR-05: permite abrir el modal con dos intentos previos", () => {
        prepararEntorno({ intentos: 2 });

        window.__scanQRTest.escanear();

        expect(modalShow).toHaveBeenCalledTimes(1);
    });

    test("SQR-06: muestra el código de la bicicleta seleccionada", () => {
        prepararEntorno();

        window.__scanQRTest.escanear();

        expect(
            document.getElementById("codigoBicicletaQRModal").textContent
        ).toBe("PB-001");
    });

    test("SQR-07: limpia el mensaje de resultado anterior", () => {
        prepararEntorno();

        window.__scanQRTest.escanear();

        const resultado =
            document.getElementById("resultadoQRModal");

        expect(resultado.textContent).toBe("");
        expect(resultado.className).toBe("alert d-none mt-3");
    });

    test("SQR-08: oculta la imagen QR anterior", () => {
        prepararEntorno();

        const imagen =
            document.getElementById("qrImagenContainer");

        imagen.classList.remove("d-none");

        window.__scanQRTest.escanear();

        expect(imagen.classList.contains("d-none")).toBe(true);
    });

    test("SQR-09: habilita el botón de validación", () => {
        prepararEntorno();

        const boton =
            document.getElementById("btnValidarQRModal");

        boton.disabled = true;

        window.__scanQRTest.escanear();

        expect(boton.disabled).toBe(false);
    });

    test("SQR-10: restaura el texto del botón de validación", () => {
        prepararEntorno();

        window.__scanQRTest.escanear();

        expect(
            document.getElementById("btnValidarQRModal").innerHTML
        ).toBe("Validar QR");
    });

    test("SQR-11: obtiene o crea la instancia del modal correcto", () => {
        prepararEntorno();

        window.__scanQRTest.escanear();

        expect(getOrCreateInstance).toHaveBeenCalledTimes(1);
        expect(getOrCreateInstance).toHaveBeenCalledWith(
            document.getElementById("qrScannerModal")
        );
    });

    test("SQR-12: abre el modal de escaneo", () => {
        prepararEntorno();

        window.__scanQRTest.escanear();

        expect(modalShow).toHaveBeenCalledTimes(1);
    });
});
