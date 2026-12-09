const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
describe("APP - Membresías y tiempo disponible", () => {
    let dom;
    let window;
    let rpcMock;

    beforeEach(() => {
        dom = new JSDOM(
            `<!DOCTYPE html>
            <html>
                <body>
                    <span id="tiempoDisponibleHoyHome"></span>
                    <span id="tiempoDisponibleHoyPerfil"></span>
                </body>
            </html>`,
            {
                url: "http://localhost/index.html",
                runScripts: "outside-only",
                pretendToBeVisual: true
            }
        );

        window = dom.window;

        // Evitar que se ejecuten las inicializaciones de la aplicación.
        // En esta suite probamos funciones individuales.
        const agregarListenerOriginal =
            window.document.addEventListener.bind(window.document);

        window.document.addEventListener = (tipo, callback, opciones) => {
            if (tipo === "DOMContentLoaded") {
                return;
            }

            return agregarListenerOriginal(tipo, callback, opciones);
        };

        rpcMock = jest.fn();

        window.supabaseClient = {
            rpc: rpcMock
        };

        // Cargar app.js como script clásico.
        const rutaApp = path.join(__dirname, "../js/app.js");
        const codigoApp = fs.readFileSync(rutaApp, "utf8");

        window.eval(codigoApp);
    });

    afterEach(() => {
        dom.window.close();
        jest.restoreAllMocks();
    });

    describe("consultarMembresiaActiva()", () => {

        test("MEM-01 - Devuelve la primera membresía activa", async () => {
            const membresia = {
                id: 10,
                tipo_plan: "mensual",
                estado: "activa"
            };

            rpcMock.mockResolvedValueOnce({
                data: [membresia],
                error: null
            });

            const resultado =
                await window.consultarMembresiaActiva();

            expect(resultado).toEqual(membresia);
            expect(rpcMock).toHaveBeenCalledWith(
                "obtener_membresia_activa"
            );
        });

        test("MEM-02 - Devuelve null cuando no hay membresías", async () => {
            rpcMock.mockResolvedValueOnce({
                data: [],
                error: null
            });

            const resultado =
                await window.consultarMembresiaActiva();

            expect(resultado).toBeNull();
        });

        test("MEM-03 - Devuelve null cuando Supabase devuelve data null", async () => {
            rpcMock.mockResolvedValueOnce({
                data: null,
                error: null
            });

            const resultado =
                await window.consultarMembresiaActiva();

            expect(resultado).toBeNull();
        });

        test("MEM-04 - Propaga el error de Supabase", async () => {
            const errorSupabase = new Error(
                "Error al consultar la membresía"
            );

            rpcMock.mockResolvedValueOnce({
                data: null,
                error: errorSupabase
            });

            await expect(
                window.consultarMembresiaActiva()
            ).rejects.toThrow(
                "Error al consultar la membresía"
            );
        });
    });

    describe("actualizarTiempoDisponibleHoy()", () => {

        function prepararRespuestas({
            tiempoUtilizado = 0,
            membresia = {
                id: 1,
                tipo_plan: "mensual",
                estado: "activa"
            },
            horaServidor = "2026-12-09T12:00:00-03:00"
        } = {}) {
            rpcMock
                .mockResolvedValueOnce({
                    data: [{
                        hora_servidor: horaServidor,
                        tiempo_utilizado_segundos: tiempoUtilizado
                    }],
                    error: null
                })
                .mockResolvedValueOnce({
                    data: membresia ? [membresia] : [],
                    error: null
                });
        }

        test("TIEMPO-01 - Devuelve 8 horas cuando no se utilizó tiempo", async () => {
            prepararRespuestas({
                tiempoUtilizado: 0
            });

            const resultado =
                await window.actualizarTiempoDisponibleHoy();

            expect(resultado).toBe(28800);
            expect(
                window.document.getElementById(
                    "tiempoDisponibleHoyHome"
                ).textContent
            ).toBe("8 h 0 min");

            expect(
                window.document.getElementById(
                    "tiempoDisponibleHoyPerfil"
                ).textContent
            ).toBe("8 h 0 min");
        });

        test("TIEMPO-02 - Descuenta correctamente una hora utilizada", async () => {
            prepararRespuestas({
                tiempoUtilizado: 3600
            });

            const resultado =
                await window.actualizarTiempoDisponibleHoy();

            expect(resultado).toBe(25200);

            expect(
                window.document.getElementById(
                    "tiempoDisponibleHoyHome"
                ).textContent
            ).toBe("7 h 0 min");
        });

        test("TIEMPO-03 - Sin membresía devuelve cero y muestra el mensaje correspondiente", async () => {
            prepararRespuestas({
                tiempoUtilizado: 1200,
                membresia: null
            });

            const resultado =
                await window.actualizarTiempoDisponibleHoy();

            expect(resultado).toBe(0);

            expect(
                window.document.getElementById(
                    "tiempoDisponibleHoyHome"
                ).textContent
            ).toBe("Requiere membresía activa");

            expect(
                window.document.getElementById(
                    "tiempoDisponibleHoyPerfil"
                ).textContent
            ).toBe("Requiere membresía activa");
        });

        test("TIEMPO-04 - No devuelve tiempo negativo si se superan las 8 horas", async () => {
            prepararRespuestas({
                tiempoUtilizado: 30000
            });

            const resultado =
                await window.actualizarTiempoDisponibleHoy();

            expect(resultado).toBe(0);

            expect(
                window.document.getElementById(
                    "tiempoDisponibleHoyHome"
                ).textContent
            ).toBe("0 h 0 min");
        });

        test("TIEMPO-05 - Propaga errores de la consulta del tiempo diario", async () => {
            rpcMock.mockResolvedValueOnce({
                data: null,
                error: new Error("Error de consulta")
            });

            await expect(
                window.actualizarTiempoDisponibleHoy()
            ).rejects.toThrow("Error de consulta");
        });

        test("TIEMPO-06 - Rechaza una hora de servidor inválida", async () => {
            rpcMock.mockResolvedValueOnce({
                data: [{
                    hora_servidor: "fecha inválida",
                    tiempo_utilizado_segundos: 0
                }],
                error: null
            });

            await expect(
                window.actualizarTiempoDisponibleHoy()
            ).rejects.toThrow(
                "Supabase devolvió una hora de servidor inválida."
            );

            // No debería consultar la membresía si la hora es inválida.
            expect(rpcMock).toHaveBeenCalledTimes(1);
        });

        test("TIEMPO-07 - Rechaza una respuesta vacía del servidor", async () => {
            rpcMock.mockResolvedValueOnce({
                data: [],
                error: null
            });

            await expect(
                window.actualizarTiempoDisponibleHoy()
            ).rejects.toThrow(
                "No se pudo obtener el tiempo utilizado del día."
            );
        });

        test("TIEMPO-08 - Trata un tiempo utilizado nulo como cero", async () => {
            prepararRespuestas({
                tiempoUtilizado: null
            });

            const resultado =
                await window.actualizarTiempoDisponibleHoy();

            expect(resultado).toBe(28800);
        });
    });
});

