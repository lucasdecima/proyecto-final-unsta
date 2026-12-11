
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

describe("Carga de bicicletas - Panel administrativo", () => {
    let dom;
    let window;
    let document;
    let consultas;
    let consoleError;

    const bicicletasPrueba = [
        {
            id: 1,
            codigo: "PB-001",
            estado: "disponible",
            estacion_id: 10,
            qr_codigo: "qr-pb-001"
        },
        {
            id: 2,
            codigo: "PB-002",
            estado: "alquilada",
            estacion_id: null,
            qr_codigo: "qr-pb-002"
        },
        {
            id: 3,
            codigo: "PB-003",
            estado: "mantenimiento",
            estacion_id: 20,
            qr_codigo: "qr-pb-003"
        },
        {
            id: 4,
            codigo: "PB-004",
            estado: "disponible",
            estacion_id: null,
            qr_codigo: "qr-pb-004"
        }
    ];

    const estacionesPrueba = [
        { id: 10, nombre: "Plaza Independencia" },
        { id: 20, nombre: "Parque 9 de Julio" }
    ];

    function configurarSupabase(respuestas = {}) {
        consultas = [];

        window.supabaseClient = {
            from: jest.fn(tabla => {
                const consulta = {
                    tabla,
                    columnas: null,
                    opciones: null,
                    orden: null
                };

                consultas.push(consulta);

                const respuesta = respuestas[tabla] ?? {
                    data: [],
                    error: null
                };

                const builder = {
                    select: jest.fn((columnas, opciones) => {
                        consulta.columnas = columnas;
                        consulta.opciones = opciones;
                        return builder;
                    }),

                    order: jest.fn((columna, opciones) => {
                        consulta.orden = {
                            columna,
                            opciones
                        };

                        return Promise.resolve(respuesta);
                    })
                };

                return builder;
            })
        };
    }

    beforeEach(() => {
        const htmlPath = path.join(__dirname, "../admin.html");
        const jsPath = path.join(__dirname, "../js/admin.js");

        const html = fs.readFileSync(htmlPath, "utf8");
        const adminCode = fs.readFileSync(jsPath, "utf8");

        dom = new JSDOM(html, {
            runScripts: "outside-only",
            url: "http://localhost/admin.html"
        });

        window = dom.window;
        document = window.document;

        window.bootstrap = {
            Modal: {
                getOrCreateInstance: () => ({
                    show: jest.fn(),
                    hide: jest.fn()
                })
            }
        };

        const addEventListenerOriginal =
            document.addEventListener.bind(document);

        document.addEventListener = (tipo, listener, opciones) => {
            if (tipo === "DOMContentLoaded") return;

            return addEventListenerOriginal(
                tipo,
                listener,
                opciones
            );
        };

        window.eval(`
            ${adminCode}

            window.__adminBicyclesLoadApi = {
                cargar: cargarBicicletasAdmin,
                obtenerBicicletas: () => bicicletasAdminCache,
                obtenerEstaciones: () => estacionesBicicletasAdminCache
            };
        `);

        consoleError = jest
            .spyOn(window.console, "error")
            .mockImplementation(() => {});
    });

    afterEach(() => {
        dom.window.close();
        jest.restoreAllMocks();
    });

    // --------------------------------------------------
    // BIC-LOAD-01 a BIC-LOAD-03: consultas
    // --------------------------------------------------

    test("BIC-LOAD-01: consulta bicicletas y estaciones", async () => {
        configurarSupabase({
            bicicletas: {
                data: bicicletasPrueba,
                error: null
            },
            estaciones: {
                data: estacionesPrueba,
                error: null
            }
        });

        await window.__adminBicyclesLoadApi.cargar();

        expect(consultas.map(c => c.tabla).sort()).toEqual([
            "bicicletas",
            "estaciones"
        ]);
    });

    test("BIC-LOAD-02: consulta las columnas necesarias de bicicletas", async () => {
        configurarSupabase({
            bicicletas: {
                data: bicicletasPrueba,
                error: null
            },
            estaciones: {
                data: estacionesPrueba,
                error: null
            }
        });

        await window.__adminBicyclesLoadApi.cargar();

        const consulta = consultas.find(
            c => c.tabla === "bicicletas"
        );

        expect(consulta.columnas).toBe(
            "id, codigo, estado, estacion_id, qr_codigo"
        );
    });

    test("BIC-LOAD-03: ordena bicicletas por código y estaciones por nombre", async () => {
        configurarSupabase({
            bicicletas: {
                data: bicicletasPrueba,
                error: null
            },
            estaciones: {
                data: estacionesPrueba,
                error: null
            }
        });

        await window.__adminBicyclesLoadApi.cargar();

        const consultaBicicletas = consultas.find(
            c => c.tabla === "bicicletas"
        );

        const consultaEstaciones = consultas.find(
            c => c.tabla === "estaciones"
        );

        expect(consultaBicicletas.orden).toEqual({
            columna: "codigo",
            opciones: { ascending: true }
        });

        expect(consultaEstaciones.orden).toEqual({
            columna: "nombre",
            opciones: { ascending: true }
        });
    });

    // --------------------------------------------------
    // BIC-LOAD-04 a BIC-LOAD-07: relación de datos
    // --------------------------------------------------

    test("BIC-LOAD-04: carga las bicicletas y estaciones en sus cachés", async () => {
        configurarSupabase({
            bicicletas: {
                data: bicicletasPrueba,
                error: null
            },
            estaciones: {
                data: estacionesPrueba,
                error: null
            }
        });

        await window.__adminBicyclesLoadApi.cargar();

        expect(
            window.__adminBicyclesLoadApi.obtenerBicicletas()
        ).toHaveLength(4);

        expect(
            window.__adminBicyclesLoadApi.obtenerEstaciones()
        ).toHaveLength(2);
    });

    test("BIC-LOAD-05: relaciona cada bicicleta con el nombre de su estación", async () => {
        configurarSupabase({
            bicicletas: {
                data: bicicletasPrueba,
                error: null
            },
            estaciones: {
                data: estacionesPrueba,
                error: null
            }
        });

        await window.__adminBicyclesLoadApi.cargar();

        const bicicletas =
            window.__adminBicyclesLoadApi.obtenerBicicletas();

        expect(bicicletas[0].nombreEstacion).toBe(
            "Plaza Independencia"
        );

        expect(bicicletas[2].nombreEstacion).toBe(
            "Parque 9 de Julio"
        );
    });

    test("BIC-LOAD-06: identifica como En circulación una bicicleta alquilada sin estación", async () => {
        configurarSupabase({
            bicicletas: {
                data: [bicicletasPrueba[1]],
                error: null
            },
            estaciones: {
                data: estacionesPrueba,
                error: null
            }
        });

        await window.__adminBicyclesLoadApi.cargar();

        const bicicletas =
            window.__adminBicyclesLoadApi.obtenerBicicletas();

        expect(bicicletas[0].nombreEstacion).toBe(
            "En circulación"
        );
    });

    test("BIC-LOAD-07: identifica bicicletas sin estación y no alquiladas", async () => {
        configurarSupabase({
            bicicletas: {
                data: [bicicletasPrueba[3]],
                error: null
            },
            estaciones: {
                data: estacionesPrueba,
                error: null
            }
        });

        await window.__adminBicyclesLoadApi.cargar();

        const bicicletas =
            window.__adminBicyclesApi?.obtenerBicicletas?.() ??
            window.__adminBicyclesLoadApi.obtenerBicicletas();

        expect(bicicletas[0].nombreEstacion).toBe(
            "Sin estación asignada"
        );
    });

    // --------------------------------------------------
    // BIC-LOAD-08 a BIC-LOAD-10: estados vacíos y errores
    // --------------------------------------------------

    test("BIC-LOAD-08: maneja una respuesta sin bicicletas ni estaciones", async () => {
        configurarSupabase({
            bicicletas: {
                data: null,
                error: null
            },
            estaciones: {
                data: null,
                error: null
            }
        });

        await window.__adminBicyclesLoadApi.cargar();

        expect(
            window.__adminBicyclesLoadApi.obtenerBicicletas()
        ).toEqual([]);

        expect(
            window.__adminBicyclesLoadApi.obtenerEstaciones()
        ).toEqual([]);

        expect(
            document.getElementById(
                "mensajeBicicletasAdmin"
            ).textContent
        ).toContain("Todavía no hay bicicletas registradas.");
    });

    test("BIC-LOAD-09: muestra el mensaje de error si falla la consulta de bicicletas", async () => {
        configurarSupabase({
            bicicletas: {
                data: null,
                error: { message: "Error de bicicletas" }
            },
            estaciones: {
                data: estacionesPrueba,
                error: null
            }
        });

        await window.__adminBicyclesLoadApi.cargar();

        expect(consoleError).toHaveBeenCalled();

        expect(
            document.getElementById(
                "mensajeBicicletasAdmin"
            ).textContent
        ).toContain("No se pudieron cargar las bicicletas.");

        expect(
            document.getElementById(
                "tablaBicicletasAdmin"
            ).classList.contains("d-none")
        ).toBe(true);
    });

    test("BIC-LOAD-10: muestra el mensaje de error si falla la consulta de estaciones", async () => {
        configurarSupabase({
            bicicletas: {
                data: bicicletasPrueba,
                error: null
            },
            estaciones: {
                data: null,
                error: { message: "Error de estaciones" }
            }
        });

        await window.__adminBicyclesLoadApi.cargar();

        expect(consoleError).toHaveBeenCalled();

        expect(
            document.getElementById(
                "mensajeBicicletasAdmin"
            ).textContent
        ).toContain("No se pudieron cargar las bicicletas.");

        expect(
            document.getElementById(
                "tablaBicicletasAdmin"
            ).classList.contains("d-none")
        ).toBe(true);
    });
});
