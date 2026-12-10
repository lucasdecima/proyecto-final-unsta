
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

describe("P&L BIKE - Navegación de pasos de alquiler", () => {
    let dom;
    let window;
    let document;

    let mockMostrarModal;
    let mockMostrarBicicletas;
    let mockMostrarPaso;

    const bicicletaPrueba = {
        id: 101,
        codigo: "PB-001",
        qr_codigo: "qr-001"
    };

    const estacionesPrueba = {
        "Plaza Independencia": {
            id: 1,
            bicicletas: [bicicletaPrueba]
        }
    };

    function prepararEntorno({
        paso = 1,
        ubicacion = true,
        bicicletas = estacionesPrueba,
        bicicleta = bicicletaPrueba,
        qrVerificado = true,
        origen = "Plaza Independencia"
    } = {}) {
        dom = new JSDOM(`
            <!DOCTYPE html>
            <html>
            <body>
                <select id="origen">
                    <option value="Plaza Independencia">
                        Plaza Independencia
                    </option>
                </select>
            </body>
            </html>
        `, {
            runScripts: "outside-only",
            url: "http://localhost/index.html"
        });

        window = dom.window;
        document = window.document;

        document.getElementById("origen").value = origen;

        mockMostrarModal = jest.fn();
        mockMostrarBicicletas = jest.fn();
        mockMostrarPaso = jest.fn();

        const originalAddEventListener =
            document.addEventListener.bind(document);

        jest.spyOn(document, "addEventListener")
            .mockImplementation((tipo, callback, opciones) => {
                if (tipo === "DOMContentLoaded") return;

                return originalAddEventListener(
                    tipo,
                    callback,
                    opciones
                );
            });

        window.eval(`
            ${appJsSource}

            pasoAlquilerActual = ${paso};
            ubicacionVerificada = ${ubicacion};
            estaciones = ${JSON.stringify(bicicletas)};
            bicicletaSeleccionada = ${JSON.stringify(bicicleta)};
            qrVerificado = ${qrVerificado};

            mostrarModal = (...args) =>
                window.__mostrarModal(...args);

            mostrarBicicletasDisponibles = () =>
                window.__mostrarBicicletas();

            mostrarPasoAlquiler = (numero) =>
                window.__mostrarPaso(numero);

            window.__setMocks = (modal, bicicletas, paso) => {
                window.__mostrarModal = modal;
                window.__mostrarBicicletas = bicicletas;
                window.__mostrarPaso = paso;
            };

            window.__rentalStepsTest = {
                avanzar: () => avanzarPasoAlquiler(),
                retroceder: () => retrocederPasoAlquiler()
            };
        `);

        window.__setMocks(
            mockMostrarModal,
            mockMostrarBicicletas,
            mockMostrarPaso
        );
    }

    afterEach(() => {
        if (dom) dom.window.close();
        jest.restoreAllMocks();
    });

    test("PASO-01: impide avanzar si la ubicación no fue verificada", () => {
        prepararEntorno({
            paso: 1,
            ubicacion: false
        });

        window.__rentalStepsTest.avanzar();

        expect(mockMostrarModal).toHaveBeenCalledWith(
            "Ubicación no verificada",
            "Primero necesitás verificar tu ubicación para continuar.",
            "warning"
        );

        expect(mockMostrarBicicletas).not.toHaveBeenCalled();
        expect(mockMostrarPaso).not.toHaveBeenCalled();
    });

    test("PASO-02: carga las bicicletas de la estación seleccionada", () => {
        prepararEntorno();

        window.__rentalStepsTest.avanzar();

        expect(mockMostrarBicicletas).toHaveBeenCalledTimes(1);
    });

    test("PASO-03: no avanza si la estación no tiene bicicletas", () => {
        prepararEntorno({
            paso: 1,
            bicicletas: {
                "Plaza Independencia": {
                    id: 1,
                    bicicletas: []
                }
            }
        });

        window.__rentalStepsTest.avanzar();

        expect(mockMostrarBicicletas).toHaveBeenCalledTimes(1);
        expect(mockMostrarPaso).not.toHaveBeenCalled();
    });

    test("PASO-04: avanza al paso 2 cuando hay bicicletas disponibles", () => {
        prepararEntorno({
            paso: 1,
            ubicacion: true,
            bicicletas: estacionesPrueba
        });

        window.__rentalStepsTest.avanzar();

        expect(mockMostrarPaso).toHaveBeenCalledWith(2);
    });

    test("PASO-05: impide avanzar al paso 3 si no hay bicicleta seleccionada", () => {
        prepararEntorno({
            paso: 2,
            bicicleta: null,
            qrVerificado: true
        });

        window.__rentalStepsTest.avanzar();

        expect(mockMostrarModal).toHaveBeenCalledWith(
            "Verificación pendiente",
            "Seleccioná una bicicleta y verificá su código QR para continuar.",
            "warning"
        );

        expect(mockMostrarPaso).not.toHaveBeenCalled();
    });

    test("PASO-06: impide avanzar al paso 3 si el QR no está verificado", () => {
        prepararEntorno({
            paso: 2,
            bicicleta: bicicletaPrueba,
            qrVerificado: false
        });

        window.__rentalStepsTest.avanzar();

        expect(mockMostrarModal).toHaveBeenCalledWith(
            "Verificación pendiente",
            "Seleccioná una bicicleta y verificá su código QR para continuar.",
            "warning"
        );

        expect(mockMostrarPaso).not.toHaveBeenCalled();
    });

    test("PASO-07: avanza al paso 3 con bicicleta y QR verificado", () => {
        prepararEntorno({
            paso: 2,
            bicicleta: bicicletaPrueba,
            qrVerificado: true
        });

        window.__rentalStepsTest.avanzar();

        expect(mockMostrarModal).not.toHaveBeenCalled();
        expect(mockMostrarPaso).toHaveBeenCalledWith(3);
    });

    test("PASO-08: retrocede del paso 2 al paso 1", () => {
        prepararEntorno({ paso: 2 });

        window.__rentalStepsTest.retroceder();

        expect(mockMostrarPaso).toHaveBeenCalledWith(1);
    });

    test("PASO-09: retrocede del paso 3 al paso 2", () => {
        prepararEntorno({ paso: 3 });

        window.__rentalStepsTest.retroceder();

        expect(mockMostrarPaso).toHaveBeenCalledWith(2);
    });

    test("PASO-10: no cambia de paso si no está en el paso 2 ni en el 3", () => {
        prepararEntorno({ paso: 1 });

        window.__rentalStepsTest.retroceder();

        expect(mockMostrarPaso).not.toHaveBeenCalled();
    });
});
