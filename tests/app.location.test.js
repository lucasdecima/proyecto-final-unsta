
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

describe("Verificación de ubicación - app.js", () => {
    let dom;
    let window;
    let document;
    let avanzarPasoMock;

    beforeEach(() => {
        jest.useFakeTimers();

        dom = new JSDOM(
            `<!DOCTYPE html>
            <html>
                <body>
                    <select id="origen">
                        <option value="">Seleccionar estación</option>
                        <option value="Plaza Independencia">
                            Plaza Independencia
                        </option>
                        <option value="Estacion inexistente">
                            Estación inexistente
                        </option>
                    </select>

                    <div id="estadoGeolocalizacion"></div>

                    <button id="btnGeolocalizacion">
                        Verificar mi ubicación
                    </button>

                    <button id="btnContinuarPaso" disabled>
                        Continuar
                    </button>
                </body>
            </html>`,
            {
                runScripts: "outside-only",
                url: "http://localhost/index.html",
                pretendToBeVisual: true
            }
        );

        window = dom.window;
        document = window.document;

        // Evitar que se ejecute la inicialización completa de la aplicación.
        const addEventListenerOriginal =
            document.addEventListener.bind(document);

        jest.spyOn(document, "addEventListener")
            .mockImplementation((type, listener, options) => {
                if (type === "DOMContentLoaded") {
                    return;
                }

                return addEventListenerOriginal(
                    type,
                    listener,
                    options
                );
            });

        avanzarPasoMock = jest.fn();

        // Evaluar app.js una sola vez y preparar el estado de prueba.
        window.eval(`
            ${appJsSource}

            coordenadasEstaciones = {
                "Plaza Independencia": [-26.8304, -65.2038]
            };

            window.__setLocationTestState = (state = {}) => {
                if (state.intentos !== undefined) {
                    intentosVerificacionUbicacion = state.intentos;
                }

                if (state.ubicacionVerificada !== undefined) {
                    ubicacionVerificada = state.ubicacionVerificada;
                }
            };

            window.__getLocationTestState = () => ({
                intentos: intentosVerificacionUbicacion,
                ubicacionVerificada
            });

            window.__setAdvanceMock = (fn) => {
                avanzarPasoAlquiler = fn;
            };
        `);

        window.__setAdvanceMock(avanzarPasoMock);
    });

    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();

        if (dom) {
            dom.window.close();
        }
    });

    test("LOC-01: no permite verificar si no se seleccionó una estación", () => {
        document.getElementById("origen").value = "";

        window.verificarUbicacion();

        const estado = document.getElementById(
            "estadoGeolocalizacion"
        );

        const continuar = document.getElementById(
            "btnContinuarPaso"
        );

        expect(estado.className).toContain("alert-warning");
        expect(estado.textContent.trim()).not.toBe("");
        expect(continuar.disabled).toBe(true);

        expect(
            window.__getLocationTestState().ubicacionVerificada
        ).toBe(false);

        expect(
            window.__getLocationTestState().intentos
        ).toBe(0);
    });

    test("LOC-02: informa un error si la estación no tiene coordenadas", () => {
        document.getElementById("origen").value =
            "Estacion inexistente";

        window.verificarUbicacion();

        const estado = document.getElementById(
            "estadoGeolocalizacion"
        );

        expect(estado.className).toContain("alert-danger");

        expect(
            window.__getLocationTestState().ubicacionVerificada
        ).toBe(false);

        expect(
            document.getElementById("btnContinuarPaso").disabled
        ).toBe(true);
    });

    test("LOC-03: registra el intento y permite una verificación exitosa", () => {
        document.getElementById("origen").value =
            "Plaza Independencia";

        jest.spyOn(window.Math, "random").mockReturnValue(0.50);

        window.verificarUbicacion();

        const estado = document.getElementById(
            "estadoGeolocalizacion"
        );

        const resultado = window.__getLocationTestState();

        expect(resultado.intentos).toBe(1);
        expect(resultado.ubicacionVerificada).toBe(true);

        expect(estado.className).toContain("alert-success");

        expect(
            document.getElementById("btnGeolocalizacion").disabled
        ).toBe(false);

        expect(
            document.getElementById("btnGeolocalizacion").textContent
        ).toContain("Ubicación verificada");
    });

    test("LOC-04: ejecuta el avance al siguiente paso después de verificar la ubicación", () => {
        document.getElementById("origen").value =
            "Plaza Independencia";

        jest.spyOn(window.Math, "random").mockReturnValue(0.50);

        window.verificarUbicacion();

        expect(avanzarPasoMock).not.toHaveBeenCalled();

        jest.advanceTimersByTime(1200);

        expect(avanzarPasoMock).toHaveBeenCalledTimes(1);
    });

    test("LOC-05: informa un resultado desfavorable en el segundo intento", () => {
        document.getElementById("origen").value =
            "Plaza Independencia";

        window.__setLocationTestState({
            intentos: 1,
            ubicacionVerificada: false
        });

        jest.spyOn(window.Math, "random").mockReturnValue(0.50);

        window.verificarUbicacion();

        const estado = document.getElementById(
            "estadoGeolocalizacion"
        );

        expect(
            window.__getLocationTestState().intentos
        ).toBe(2);

        expect(
            window.__getLocationTestState().ubicacionVerificada
        ).toBe(false);

        expect(estado.className).toContain("alert-danger");

        expect(
            document.getElementById("btnContinuarPaso").disabled
        ).toBe(true);

        expect(avanzarPasoMock).not.toHaveBeenCalled();
    });

    test("LOC-06: muestra una advertencia al llegar al cuarto intento", () => {
        document.getElementById("origen").value =
            "Plaza Independencia";

        window.__setLocationTestState({
            intentos: 3,
            ubicacionVerificada: false
        });

        jest.spyOn(window.Math, "random").mockReturnValue(0.50);

        window.verificarUbicacion();

        const estado = document.getElementById(
            "estadoGeolocalizacion"
        );

        expect(
            window.__getLocationTestState().intentos
        ).toBe(4);

        expect(
            window.__getLocationTestState().ubicacionVerificada
        ).toBe(false);

        expect(estado.className).toContain("alert-warning");

        expect(
            document.getElementById("btnContinuarPaso").disabled
        ).toBe(true);
    });

    test("LOC-07: permite verificar la ubicación en el segundo intento si el resultado aleatorio es favorable", () => {
        document.getElementById("origen").value =
            "Plaza Independencia";

        window.__setLocationTestState({
            intentos: 1,
            ubicacionVerificada: false
        });

        jest.spyOn(window.Math, "random").mockReturnValue(0.90);

        window.verificarUbicacion();

        expect(
            window.__getLocationTestState().intentos
        ).toBe(2);

        expect(
            window.__getLocationTestState().ubicacionVerificada
        ).toBe(true);

        expect(
            document.getElementById("estadoGeolocalizacion")
                .className
        ).toContain("alert-success");
    });

    test("LOC-08: no avanza si la verificación no fue exitosa", () => {
        document.getElementById("origen").value =
            "Plaza Independencia";

        window.__setLocationTestState({
            intentos: 1,
            ubicacionVerificada: false
        });

        jest.spyOn(window.Math, "random").mockReturnValue(0.50);

        window.verificarUbicacion();

        jest.advanceTimersByTime(2000);

        expect(avanzarPasoMock).not.toHaveBeenCalled();

        expect(
            window.__getLocationTestState().ubicacionVerificada
        ).toBe(false);
    });
});
