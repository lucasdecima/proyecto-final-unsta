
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

describe("iniciarActualizacionTiempoDisponible()", () => {
    let dom;
    let actualizarMock;
    let consoleErrorSpy;
    let setIntervalSpy;
    let clearIntervalSpy;

    function prepararEntorno() {
        jest.useFakeTimers();

        dom = new JSDOM(
            "<!DOCTYPE html><html><body></body></html>",
            {
                url: "http://localhost/index.html",
                runScripts: "outside-only"
            }
        );

        setIntervalSpy = jest.spyOn(dom.window, "setInterval");
        clearIntervalSpy = jest.spyOn(dom.window, "clearInterval");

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

        actualizarMock = jest.fn().mockResolvedValue();

        dom.window.eval(`
            ${appJsSource}

            actualizarTiempoDisponibleHoy =
                window.__actualizarTiempoDisponible;

            window.__iniciarIntervaloTest = () =>
                iniciarActualizacionTiempoDisponible();

            window.__getIntervaloTest = () =>
                intervaloTiempoDisponible;
        `);

        dom.window.__actualizarTiempoDisponible = actualizarMock;

        dom.window.eval(`
            actualizarTiempoDisponibleHoy =
                window.__actualizarTiempoDisponible;
        `);

        consoleErrorSpy = jest
            .spyOn(console, "error")
            .mockImplementation(() => {});

        return dom.window;
    }

    afterEach(() => {
        if (dom) {
            dom.window.close();
            dom = null;
        }

        jest.clearAllTimers();
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    test("TIME-01: crea un intervalo de 60 segundos", () => {
        const window = prepararEntorno();

        window.__iniciarIntervaloTest();

        expect(window.__getIntervaloTest()).not.toBeNull();

        expect(setIntervalSpy).toHaveBeenCalledTimes(1);
        expect(setIntervalSpy).toHaveBeenCalledWith(
            expect.any(Function),
            60000
        );

        expect(actualizarMock).not.toHaveBeenCalled();
    });

    test("TIME-02: reemplaza el intervalo anterior para evitar duplicados", () => {
        const window = prepararEntorno();

        window.__iniciarIntervaloTest();

        const primerIntervalo = window.__getIntervaloTest();

        window.__iniciarIntervaloTest();

        const segundoIntervalo = window.__getIntervaloTest();

        expect(primerIntervalo).not.toBeNull();
        expect(segundoIntervalo).not.toBeNull();
        expect(segundoIntervalo).not.toBe(primerIntervalo);

        expect(setIntervalSpy).toHaveBeenCalledTimes(2);

        expect(clearIntervalSpy).toHaveBeenCalledWith(
            primerIntervalo
        );

        expect(setIntervalSpy).toHaveBeenNthCalledWith(
            1,
            expect.any(Function),
            60000
        );

        expect(setIntervalSpy).toHaveBeenNthCalledWith(
            2,
            expect.any(Function),
            60000
        );
    });

    test("TIME-03: ejecuta la actualización cuando transcurren 60 segundos", async () => {
        const window = prepararEntorno();

        window.__iniciarIntervaloTest();

        await jest.advanceTimersByTimeAsync(59999);

        expect(actualizarMock).not.toHaveBeenCalled();

        await jest.advanceTimersByTimeAsync(1);

        expect(actualizarMock).toHaveBeenCalledTimes(1);

        await jest.advanceTimersByTimeAsync(60000);

        expect(actualizarMock).toHaveBeenCalledTimes(2);
    });

    test("TIME-04: captura y registra el error sin detener el intervalo", async () => {
        const window = prepararEntorno();

        const error = new Error("Error de actualización");

        actualizarMock
            .mockRejectedValueOnce(error)
            .mockResolvedValueOnce();

        window.__iniciarIntervaloTest();

        await jest.advanceTimersByTimeAsync(60000);

        expect(actualizarMock).toHaveBeenCalledTimes(1);

        expect(consoleErrorSpy).toHaveBeenCalledWith(
            "Error al actualizar el tiempo disponible:",
            error
        );

        await jest.advanceTimersByTimeAsync(60000);

        expect(actualizarMock).toHaveBeenCalledTimes(2);
    });
});

