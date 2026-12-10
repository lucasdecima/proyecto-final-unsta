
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

describe("Cálculo de rutas urbanas", () => {
    let dom;
    let window;
    let rutasTest;

    function prepararEntorno() {
        dom = new JSDOM(
            "<!DOCTYPE html><html><body></body></html>",
            {
                url: "http://localhost/index.html",
                runScripts: "outside-only"
            }
        );

        window = dom.window;

        // Evitar inicializaciones automáticas.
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

        // Simular Leaflet.
        window.L = {
            latLng(lat, lng) {
                return {
                    lat,
                    lng,

                    distanceTo(otroPunto) {
                        const diferenciaLat =
                            otroPunto.lat - lat;

                        const diferenciaLng =
                            otroPunto.lng - lng;

                        return Math.sqrt(
                            diferenciaLat ** 2 +
                            diferenciaLng ** 2
                        ) * 1000;
                    }
                };
            }
        };

        // Evitar esperas reales de 1.100 ms.
        window.setTimeout = callback => {
            callback();
            return 1;
        };

        window.fetch = jest.fn();

        window.eval(`
            ${appJsSource}

            window.__rutasTest = {
                calcular: estaciones =>
                    calcularRutasBicicletas(estaciones),

                preparar: ruta =>
                    prepararRutaBicicleta(ruta),

                posicion: (ruta, distancia) =>
                    obtenerPosicionEnRuta(ruta, distancia),

                obtenerUrl: () =>
                    URL_ROUTING_BICICLETAS
            };
        `);

        rutasTest = window.__rutasTest;

        return window;
    }

    afterEach(() => {
        if (dom) {
            dom.window.close();
            dom = null;
        }

        jest.restoreAllMocks();
    });

    function estacionesPrueba() {
        return [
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
    }

    function respuestaRuta(coordenadas) {
        return {
            ok: true,
            status: 200,
            json: jest.fn().mockResolvedValue({
                code: "Ok",
                routes: [
                    {
                        geometry: {
                            coordinates: coordenadas
                        }
                    }
                ]
            })
        };
    }

    test(
        "ROUTE-01: calcula las rutas entre estaciones",
        async () => {
            prepararEntorno();

            window.fetch
                .mockResolvedValueOnce(
                    respuestaRuta([
                        [-65.2038, -26.8304],
                        [-65.2000, -26.8280]
                    ])
                )
                .mockResolvedValueOnce(
                    respuestaRuta([
                        [-65.1878, -26.8245],
                        [-65.1900, -26.8270]
                    ])
                );

            const resultado =
                await rutasTest.calcular(estacionesPrueba());

            expect(resultado).toHaveLength(2);

            expect(resultado[0]).toEqual({
                origen: "Plaza Independencia",
                destino: "Parque 9 de Julio",
                coordenadas: [
                    [-65.2038, -26.8304],
                    [-65.2000, -26.8280]
                ]
            });

            expect(resultado[1].origen)
                .toBe("Parque 9 de Julio");

            expect(resultado[1].destino)
                .toBe("Plaza Independencia");

            expect(window.fetch).toHaveBeenCalledTimes(2);
        }
    );

    test(
        "ROUTE-02: utiliza el formato GeoJSON en la URL",
        async () => {
            prepararEntorno();

            window.fetch
                .mockResolvedValueOnce(
                    respuestaRuta([[-65.20, -26.83]])
                )
                .mockResolvedValueOnce(
                    respuestaRuta([[-65.19, -26.82]])
                );

            await rutasTest.calcular(estacionesPrueba());

            const primeraUrl =
                window.fetch.mock.calls[0][0];

            expect(primeraUrl).toContain(
                "overview=full"
            );

            expect(primeraUrl).toContain(
                "geometries=geojson"
            );

            expect(primeraUrl).toContain(
                "steps=false"
            );

            expect(primeraUrl).toContain(
                rutasTest.obtenerUrl()
            );
        }
    );

    test(
        "ROUTE-03: informa un error cuando falla la respuesta HTTP",
        async () => {
            prepararEntorno();

            window.fetch.mockResolvedValue({
                ok: false,
                status: 500
            });

            await expect(
                rutasTest.calcular(estacionesPrueba())
            ).rejects.toThrow(
                "Error HTTP 500 al calcular la ruta."
            );
        }
    );

    test(
        "ROUTE-04: rechaza una respuesta sin código Ok",
        async () => {
            prepararEntorno();

            window.fetch.mockResolvedValue({
                ok: true,
                status: 200,
                json: jest.fn().mockResolvedValue({
                    code: "NoRoute",
                    routes: []
                })
            });

            await expect(
                rutasTest.calcular(estacionesPrueba())
            ).rejects.toThrow(
                "No se encontró una ruta entre Plaza Independencia y Parque 9 de Julio."
            );
        }
    );

    test(
        "ROUTE-05: rechaza una respuesta sin geometría",
        async () => {
            prepararEntorno();

            window.fetch.mockResolvedValue({
                ok: true,
                status: 200,
                json: jest.fn().mockResolvedValue({
                    code: "Ok",
                    routes: [
                        {
                            geometry: {
                                coordinates: []
                            }
                        }
                    ]
                })
            });

            await expect(
                rutasTest.calcular(estacionesPrueba())
            ).rejects.toThrow(
                "No se encontró una ruta entre Plaza Independencia y Parque 9 de Julio."
            );
        }
    );

    test(
        "ROUTE-06: propaga errores de conexión",
        async () => {
            prepararEntorno();

            window.fetch.mockRejectedValue(
                new Error("Error de conexión")
            );

            await expect(
                rutasTest.calcular(estacionesPrueba())
            ).rejects.toThrow("Error de conexión");
        }
    );

    test(
        "ROUTE-07: convierte coordenadas GeoJSON a puntos Leaflet",
        () => {
            prepararEntorno();

            const resultado = rutasTest.preparar({
                origen: "Plaza Independencia",
                destino: "Parque 9 de Julio",
                coordenadas: [
                    [-65.2038, -26.8304],
                    [-65.2000, -26.8280]
                ]
            });

            expect(resultado.puntos).toHaveLength(2);

            // GeoJSON usa [longitud, latitud].
            // Leaflet recibe (latitud, longitud).
            expect(resultado.puntos[0].lat)
                .toBe(-26.8304);

            expect(resultado.puntos[0].lng)
                .toBe(-65.2038);

            expect(resultado.puntos[1].lat)
                .toBe(-26.8280);

            expect(resultado.puntos[1].lng)
                .toBe(-65.2000);
        }
    );

    test(
        "ROUTE-08: calcula las distancias acumuladas",
        () => {
            prepararEntorno();

            const resultado = rutasTest.preparar({
                origen: "A",
                destino: "B",
                coordenadas: [
                    [0, 0],
                    [3, 4],
                    [6, 8]
                ]
            });

            expect(resultado.distanciasAcumuladas)
                .toEqual([0, 5000, 10000]);

            expect(resultado.distanciaTotal)
                .toBe(10000);
        }
    );

    test(
        "ROUTE-09: devuelve la posición inicial y final de una ruta",
        () => {
            prepararEntorno();

            const ruta = rutasTest.preparar({
                origen: "A",
                destino: "B",
                coordenadas: [
                    [0, 0],
                    [3, 4],
                    [6, 8]
                ]
            });

            const inicio =
                rutasTest.posicion(ruta, 0);

            const final =
                rutasTest.posicion(ruta, 10000);

            expect(inicio).toEqual({
                lat: 0,
                lng: 0,
                distanceTo: expect.any(Function)
            });

            expect(final).toEqual({
                lat: 8,
                lng: 6,
                distanceTo: expect.any(Function)
            });
        }
    );

    test(
        "ROUTE-10: interpola la posición dentro de un tramo",
        () => {
            prepararEntorno();

            const ruta = rutasTest.preparar({
                origen: "A",
                destino: "B",
                coordenadas: [
                    [0, 0],
                    [3, 4],
                    [6, 8]
                ]
            });

            const posicion =
                rutasTest.posicion(ruta, 2500);

            expect(posicion.lat).toBe(2);
            expect(posicion.lng).toBe(1.5);
        }
    );

    test(
        "ROUTE-11: limita la posición a los extremos de la ruta",
        () => {
            prepararEntorno();

            const ruta = rutasTest.preparar({
                origen: "A",
                destino: "B",
                coordenadas: [
                    [0, 0],
                    [3, 4],
                    [6, 8]
                ]
            });

            const antes =
                rutasTest.posicion(ruta, -100);

            const despues =
                rutasTest.posicion(ruta, 20000);

            expect(antes.lat).toBe(0);
            expect(antes.lng).toBe(0);

            expect(despues.lat).toBe(8);
            expect(despues.lng).toBe(6);
        }
    );

});
