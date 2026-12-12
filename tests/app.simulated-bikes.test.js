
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

describe("Bicicletas simuladas y movimiento urbano", () => {
    let dom;
    let window;
    let testApi;
    let marcadores;
    let intervalos;
    let capasEliminadas;
    let tiempoActual;

    function crearLeafletSimulado() {
        marcadores = [];
        capasEliminadas = [];

        return {
            latLng(lat, lng) {
                return {
                    lat,
                    lng,
                    distanceTo(otro) {
                        return Math.hypot(
                            otro.lat - lat,
                            otro.lng - lng
                        ) * 1000;
                    }
                };
            },

            divIcon: jest.fn(config => config),

            marker: jest.fn((posicion, opciones) => {
                const marcador = {
                    posicion,
                    opciones,
                    popup: null,
                    popupActualizado: null,

                    addTo(mapa) {
                        this.mapa = mapa;
                        return this;
                    },

                    bindPopup(contenido) {
                        this.popup = contenido;
                        return this;
                    },

                    setPopupContent(contenido) {
                        this.popupActualizado = contenido;
                    },

                    setLatLng(nuevaPosicion) {
                        this.posicion = nuevaPosicion;
                        return this;
                    }
                };

                marcadores.push(marcador);
                return marcador;
            })
        };
    }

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

        window.L = crearLeafletSimulado();

        intervalos = [];

        window.setInterval = jest.fn((callback, tiempo) => {
            const intervalo = {
                callback,
                tiempo,
                id: intervalos.length + 1
            };

            intervalos.push(intervalo);
            return intervalo.id;
        });

        window.clearInterval = jest.fn();

        tiempoActual = 1000;

        Object.defineProperty(window.performance, "now", {
            configurable: true,
            value: jest.fn(() => tiempoActual)
        });

        window.fetch = jest.fn();

        window.eval(`
            ${appJsSource}

            // Datos simulados de estaciones.
            estaciones = {
                "Plaza Independencia": { id: 1 },
                "Parque 9 de Julio": { id: 2 },
                "Terminal": { id: 3 }
            };

            coordenadasEstaciones = {
                "Plaza Independencia": [-26.8304, -65.2038],
                "Parque 9 de Julio": [-26.8245, -65.1878],
                "Terminal": [-26.8359, -65.1941]
            };

            mapaLeaflet = {
                removeLayer: function(capa) {
                    window.__capasEliminadas.push(capa);
                }
            };

            bicicletasAnimadas = [];
            rutasBicicletas = [];
            firmaRutasCargadas = null;
            rutasBicicletasCargando = false;
            intervaloBicicletas = null;

            window.__rutasTest = {

                obtenerClave: () => CLAVE_CACHE_RUTAS,

                generarFirma: estaciones =>
                    generarFirmaRutas(estaciones),

                obtenerEstaciones: () =>
                    obtenerEstacionesParaRutas(),

                crear: () => crearBicicletasAnimadas(),

                iniciar: () => iniciarBicicletasAnimadas(),

                mover: () => moverBicicletasAnimadas(),

                preparar: ruta => prepararRutaBicicleta(ruta),

                obtenerEstado: () => ({
                    bicicletas: bicicletasAnimadas,
                    rutas: rutasBicicletas,
                    firma: firmaRutasCargadas,
                    cargando: rutasBicicletasCargando,
                    intervalo: intervaloBicicletas
                }),

                configurar: datos => {
                    if (datos.mapa !== undefined) {
                        mapaLeaflet = datos.mapa;
                    }

                    if (datos.rutas !== undefined) {
                        rutasBicicletas = datos.rutas;
                    }

                    if (datos.bicicletas !== undefined) {
                        bicicletasAnimadas = datos.bicicletas;
                    }

                    if (datos.firma !== undefined) {
                        firmaRutasCargadas = datos.firma;
                    }

                    if (datos.cargando !== undefined) {
                        rutasBicicletasCargando = datos.cargando;
                    }

                    if (datos.intervalo !== undefined) {
                        intervaloBicicletas = datos.intervalo;
                    }
                }
            };
        `);

        window.__capasEliminadas = capasEliminadas;

        testApi = window.__rutasTest;

        return window;
    }

    function rutasSimuladas() {
        return [
            {
                origen: "Plaza Independencia",
                destino: "Parque 9 de Julio",
                coordenadas: [
                    [-65.2038, -26.8304],
                    [-65.2000, -26.8280],
                    [-65.1970, -26.8260]
                ]
            },
            {
                origen: "Parque 9 de Julio",
                destino: "Terminal",
                coordenadas: [
                    [-65.1878, -26.8245],
                    [-65.1900, -26.8270],
                    [-65.1941, -26.8359]
                ]
            },
            {
                origen: "Terminal",
                destino: "Plaza Independencia",
                coordenadas: [
                    [-65.1941, -26.8359],
                    [-65.2000, -26.8330],
                    [-65.2038, -26.8304]
                ]
            }
        ];
    }

    function respuestaRutas() {
        return {
            ok: true,
            status: 200,
            json: jest.fn().mockResolvedValue({
                code: "Ok",
                routes: [{
                    geometry: {
                        coordinates: [
                            [-65.2038, -26.8304],
                            [-65.2000, -26.8280],
                            [-65.1970, -26.8260]
                        ]
                    }
                }]
            })
        };
    }

    afterEach(() => {
        if (dom) {
            dom.window.close();
            dom = null;
        }

        jest.restoreAllMocks();
    });

    test("BIKE-01: crea exactamente cinco marcadores", () => {
        prepararEntorno();

        testApi.configurar({
            rutas: rutasSimuladas().map(ruta =>
                testApi.preparar(ruta)
            )
        });

        testApi.crear();

        const estado = testApi.obtenerEstado();

        expect(estado.bicicletas).toHaveLength(5);
        expect(marcadores).toHaveLength(5);
        expect(window.L.marker).toHaveBeenCalledTimes(5);
    });

    test("BIKE-02: distribuye las bicicletas entre las rutas", () => {
        prepararEntorno();

        testApi.configurar({
            rutas: rutasSimuladas().map(ruta =>
                testApi.preparar(ruta)
            )
        });

        testApi.crear();

        const bicicletas =
            testApi.obtenerEstado().bicicletas;

        expect(
            bicicletas.every(b => b.indiceRuta >= 0)
        ).toBe(true);

        expect(
            bicicletas.every(
                b => b.indiceRuta < rutasSimuladas().length
            )
        ).toBe(true);
    });

    test("BIKE-03: configura los marcadores como interactivos", () => {
        prepararEntorno();

        testApi.configurar({
            rutas: rutasSimuladas().map(ruta =>
                testApi.preparar(ruta)
            )
        });

        testApi.crear();

        marcadores.forEach(marcador => {
            expect(marcador.opciones.interactive).toBe(true);
            expect(marcador.opciones.zIndexOffset).toBe(1000);

            expect(marcador.popup).toContain(
                "Bicicleta simulada"
            );

            expect(marcador.popup).toContain("En circulación");
            expect(marcador.popup).not.toContain("Recorrido:");
            expect(marcador.popup).not.toContain("Plaza Independencia");
            expect(marcador.popup).not.toContain("Parque 9 de Julio");
        });
    });

    test("BIKE-04: no inicia si no existe el mapa", async () => {
        prepararEntorno();

        testApi.configurar({ mapa: null });

        await testApi.iniciar();

        expect(window.fetch).not.toHaveBeenCalled();
        expect(testApi.obtenerEstado().bicicletas).toHaveLength(0);
    });

    test("BIKE-05: no inicia con menos de dos estaciones", async () => {
        prepararEntorno();

        window.eval(`
            estaciones = {
                "Plaza Independencia": { id: 1 }
            };

            coordenadasEstaciones = {
                "Plaza Independencia": [-26.8304, -65.2038]
            };
        `);

        await testApi.iniciar();

        expect(window.fetch).not.toHaveBeenCalled();
        expect(testApi.obtenerEstado().bicicletas).toHaveLength(0);
    });

    test("BIKE-06: no inicia si ya hay una carga en curso", async () => {
        prepararEntorno();

        testApi.configurar({ cargando: true });

        await testApi.iniciar();

        expect(window.fetch).not.toHaveBeenCalled();
        expect(testApi.obtenerEstado().bicicletas).toHaveLength(0);
    });

    test("BIKE-07: reutiliza rutas cacheadas y crea cinco bicicletas", async () => {
        prepararEntorno();

        const estaciones = testApi.obtenerEstaciones();
        const firma = testApi.generarFirma(estaciones);

        window.localStorage.setItem(
            testApi.obtenerClave(),
            JSON.stringify({
                firma,
                fecha: Date.now(),
                rutas: rutasSimuladas()
            })
        );

        await testApi.iniciar();

        const resultado = testApi.obtenerEstado();

        expect(resultado.bicicletas).toHaveLength(5);
        expect(resultado.rutas).toHaveLength(3);
        expect(window.fetch).not.toHaveBeenCalled();
        expect(intervalos).toHaveLength(1);
    });

    test("BIKE-08: evita reiniciar las mismas rutas", async () => {
        prepararEntorno();

        const estacionesRuta = [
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
            },
            {
                id: 3,
                nombre: "Terminal",
                lat: -26.8359,
                lng: -65.1941
            }
        ];

        const firma = JSON.stringify(
            estacionesRuta.map(e => [
                e.id, e.nombre, e.lat, e.lng
            ])
        );

        testApi.configurar({
            firma,
            bicicletas: Array.from({ length: 5 }, () => ({}))
        });

        await testApi.iniciar();

        expect(window.fetch).not.toHaveBeenCalled();
        expect(intervalos).toHaveLength(0);
    });

    test("BIKE-09: elimina un intervalo anterior antes de reiniciar", async () => {
        prepararEntorno();

        const estaciones = testApi.obtenerEstaciones();
        const firma = testApi.generarFirma(estaciones);

        testApi.configurar({
            intervalo: 99
        });

        window.localStorage.setItem(
            testApi.obtenerClave(),
            JSON.stringify({
                firma,
                fecha: Date.now(),
                rutas: rutasSimuladas()
            })
        );

        await testApi.iniciar();

        expect(window.clearInterval).toHaveBeenCalledWith(99);
        expect(intervalos).toHaveLength(1);
    });

    test("BIKE-10: mueve las bicicletas según el tiempo transcurrido", () => {
        prepararEntorno();

        const rutas = rutasSimuladas().map(ruta =>
            testApi.preparar(ruta)
        );

        const posicionInicial = {
            lat: rutas[0].puntos[0].lat,
            lng: rutas[0].puntos[0].lng
        };

        const marcador = {
            setLatLng: jest.fn()
        };

        testApi.configurar({
            rutas,
            bicicletas: [{
                marcador,
                indiceRuta: 0,
                distanciaRecorrida: 0,
                ultimaActualizacion: 1000
            }]
        });

        tiempoActual = 2000;

        testApi.mover();

        expect(marcador.setLatLng).toHaveBeenCalledTimes(1);

        const nuevaPosicion =
            marcador.setLatLng.mock.calls[0][0];

        expect(nuevaPosicion).toEqual(
            expect.objectContaining({
                lat: expect.any(Number),
                lng: expect.any(Number)
            })
        );

        expect(
            nuevaPosicion.lat !== posicionInicial.lat ||
            nuevaPosicion.lng !== posicionInicial.lng
        ).toBe(true);
    });

    test("BIKE-11: cambia al siguiente recorrido al llegar al destino", () => {
        prepararEntorno();

        const rutas = rutasSimuladas().map(ruta =>
            testApi.preparar(ruta)
        );

        const marcador = {
            setLatLng: jest.fn(),
            setPopupContent: jest.fn()
        };

        testApi.configurar({
            rutas,
            bicicletas: [{
                marcador,
                indiceRuta: 0,
                distanciaRecorrida: rutas[0].distanciaTotal - 1,
                ultimaActualizacion: 1000
            }]
        });

        tiempoActual = 2000;

        testApi.mover();

        const bicicleta =
            testApi.obtenerEstado().bicicletas[0];

        expect(bicicleta.indiceRuta).toBe(1);

        expect(marcador.setPopupContent)
            .toHaveBeenCalledWith(
                expect.stringContaining("Bicicleta simulada")
            );

        expect(marcador.setPopupContent.mock.calls[0][0])
            .toContain("En circulación");

        expect(marcador.setPopupContent.mock.calls[0][0])
            .not.toContain("Recorrido:");
    });

    test("BIKE-12: no falla cuando no existen rutas para mover", () => {
        prepararEntorno();

        testApi.configurar({
            rutas: [],
            bicicletas: []
        });

        expect(() => testApi.mover()).not.toThrow();
    });
});
