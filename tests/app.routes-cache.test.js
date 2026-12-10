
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

describe("Caché de rutas urbanas", () => {
    let dom;
    let window;
    let rutasTest;
    let consoleWarnSpy;

    function prepararEntorno() {
        dom = new JSDOM(
            "<!DOCTYPE html><html><body></body></html>",
            {
                url: "http://localhost/index.html",
                runScripts: "outside-only"
            }
        );

        window = dom.window;

        const documentAddEventListener =
            window.document.addEventListener.bind(
                window.document
            );

        jest.spyOn(
            window.document,
            "addEventListener"
        ).mockImplementation((tipo, callback, opciones) => {
            if (tipo !== "DOMContentLoaded") {
                documentAddEventListener(
                    tipo,
                    callback,
                    opciones
                );
            }
        });

        // coordenadasEstaciones no tiene declaración explícita
        // en app.js. Se prepara como propiedad global del entorno.
        window.coordenadasEstaciones = {};

        window.eval(`
            ${appJsSource}

            // Datos simulados: no se consulta Supabase.
            estaciones = {
                "Plaza Independencia": { id: 1 },
                "Parque 9 de Julio": { id: 2 },
                "Terminal de Ómnibus": { id: 3 }
            };

            coordenadasEstaciones = {
                "Plaza Independencia": [-26.8304, -65.2038],
                "Parque 9 de Julio": [-26.8245, -65.1878],
                "Terminal de Ómnibus": [-26.83592, -65.194151]
            };

            window.__rutasTest = {
                obtenerEstaciones: () =>
                    obtenerEstacionesParaRutas(),

                generarFirma: estaciones =>
                    generarFirmaRutas(estaciones),

                obtenerCache: firma =>
                    obtenerRutasCacheadas(firma),

                guardarCache: (firma, rutas) =>
                    guardarRutasCacheadas(firma, rutas),

                obtenerClave: () => CLAVE_CACHE_RUTAS,

                obtenerDuracion: () => DURACION_CACHE_RUTAS
            };
        `);

        rutasTest = window.__rutasTest;

        consoleWarnSpy = jest
            .spyOn(console, "warn")
            .mockImplementation(() => {});

        return window;
    }

    afterEach(() => {
        if (dom) {
            dom.window.close();
            dom = null;
        }

        jest.restoreAllMocks();
    });

    test(
        "CACHE-01: obtiene estaciones con coordenadas válidas ordenadas por ID",
        () => {
            prepararEntorno();

            const resultado = rutasTest.obtenerEstaciones();

            expect(resultado).toHaveLength(3);

            resultado.forEach(estacion => {
                expect(estacion).toEqual(
                    expect.objectContaining({
                        nombre: expect.any(String),
                        id: expect.any(Number),
                        lat: expect.any(Number),
                        lng: expect.any(Number)
                    })
                );

                expect(Number.isFinite(estacion.lat)).toBe(true);
                expect(Number.isFinite(estacion.lng)).toBe(true);
            });

            const ids = resultado.map(estacion =>
                Number(estacion.id)
            );

            expect(ids).toEqual([1, 2, 3]);
        }
    );

    test(
        "CACHE-02: genera una firma determinística para las mismas estaciones",
        () => {
            prepararEntorno();

            const estacionesPrueba = [
                {
                    id: 1,
                    nombre: "Plaza Independencia",
                    lat: -26.8304,
                    lng: -65.2038
                },
                {
                    id: 2,
                    nombre: "Parque 9 de Julio",
                    lat: -26.8245,
                    lng: -65.1878
                }
            ];

            const firma1 =
                rutasTest.generarFirma(estacionesPrueba);

            const firma2 =
                rutasTest.generarFirma(estacionesPrueba);

            expect(firma1).toBe(firma2);

            expect(JSON.parse(firma1)).toEqual([
                [1, "Plaza Independencia", -26.8304, -65.2038],
                [2, "Parque 9 de Julio", -26.8245, -65.1878]
            ]);
        }
    );

    test("CACHE-03: recupera una caché válida", () => {
        prepararEntorno();

        const firma = "firma-prueba";

        const rutas = [
            {
                id: "ruta-1",
                coordenadas: [
                    [-26.83, -65.20],
                    [-26.82, -65.19]
                ]
            }
        ];

        window.localStorage.setItem(
            rutasTest.obtenerClave(),
            JSON.stringify({
                firma,
                fecha: Date.now(),
                rutas
            })
        );

        expect(
            rutasTest.obtenerCache(firma)
        ).toEqual(rutas);
    });

    test(
        "CACHE-04: devuelve null cuando no existe una caché",
        () => {
            prepararEntorno();

            expect(
                rutasTest.obtenerCache("firma-inexistente")
            ).toBeNull();
        }
    );

    test(
        "CACHE-05: devuelve null cuando la firma no coincide",
        () => {
            prepararEntorno();

            window.localStorage.setItem(
                rutasTest.obtenerClave(),
                JSON.stringify({
                    firma: "firma-anterior",
                    fecha: Date.now(),
                    rutas: [{ id: "ruta-1" }]
                })
            );

            expect(
                rutasTest.obtenerCache("firma-actual")
            ).toBeNull();
        }
    );

    test(
        "CACHE-06: rechaza cachés vacías o vencidas",
        () => {
            prepararEntorno();

            const clave = rutasTest.obtenerClave();
            const firma = "firma-prueba";

            window.localStorage.setItem(
                clave,
                JSON.stringify({
                    firma,
                    fecha: Date.now(),
                    rutas: []
                })
            );

            expect(
                rutasTest.obtenerCache(firma)
            ).toBeNull();

            window.localStorage.setItem(
                clave,
                JSON.stringify({
                    firma,
                    fecha:
                        Date.now() -
                        rutasTest.obtenerDuracion() -
                        1,
                    rutas: [{ id: "ruta-1" }]
                })
            );

            expect(
                rutasTest.obtenerCache(firma)
            ).toBeNull();
        }
    );

    test(
        "CACHE-07: maneja JSON inválido y errores de lectura",
        () => {
            prepararEntorno();

            const clave = rutasTest.obtenerClave();

            window.localStorage.setItem(
                clave,
                "{json inválido"
            );

            expect(
                rutasTest.obtenerCache("firma-prueba")
            ).toBeNull();

            expect(
                consoleWarnSpy
            ).toHaveBeenCalledWith(
                "No se pudo leer la caché de rutas:",
                expect.objectContaining({
                    name: "SyntaxError"
                })
            );

            consoleWarnSpy.mockClear();

            Object.defineProperty(window, "localStorage", {
                configurable: true,
                value: {
                    getItem: jest.fn(() => {
                        throw new Error(
                            "Error de almacenamiento"
                        );
                    }),
                    setItem: jest.fn()
                }
            });

            expect(
                rutasTest.obtenerCache("firma-prueba")
            ).toBeNull();

            expect(
                consoleWarnSpy
            ).toHaveBeenCalledWith(
                "No se pudo leer la caché de rutas:",
                expect.objectContaining({
                    message: "Error de almacenamiento"
                })
            );
        }
    );

    test(
        "CACHE-08: guarda las rutas con firma y fecha actual",
        () => {
            prepararEntorno();

            const firma = "firma-nueva";

            const rutas = [
                {
                    id: "ruta-1",
                    coordenadas: [
                        [-26.83, -65.20],
                        [-26.82, -65.19]
                    ]
                }
            ];

            const antes = Date.now();

            rutasTest.guardarCache(firma, rutas);

            const despues = Date.now();

            const contenido = JSON.parse(
                window.localStorage.getItem(
                    rutasTest.obtenerClave()
                )
            );

            expect(contenido.firma).toBe(firma);
            expect(contenido.rutas).toEqual(rutas);

            expect(contenido.fecha)
                .toBeGreaterThanOrEqual(antes);

            expect(contenido.fecha)
                .toBeLessThanOrEqual(despues);
        }
    );

    test(
        "CACHE-09: captura el error cuando no puede guardar la caché",
        () => {
            prepararEntorno();

            const error = new Error(
                "Almacenamiento no disponible"
            );

            Object.defineProperty(window, "localStorage", {
                configurable: true,
                value: {
                    getItem: jest.fn(),
                    setItem: jest.fn(() => {
                        throw error;
                    })
                }
            });

            expect(() => {
                rutasTest.guardarCache(
                    "firma-prueba",
                    [{ id: "ruta-1" }]
                );
            }).not.toThrow();

            expect(
                consoleWarnSpy
            ).toHaveBeenCalledWith(
                "No se pudieron guardar las rutas:",
                error
            );
        }
    );
});
