
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

describe("Gestión de estaciones - Panel administrativo", () => {
    let dom;
    let window;
    let document;
    let consultas;
    let modalShow;
    let consoleError;

    const estacionesPrueba = [
        {
            id: 10,
            nombre: "Plaza Independencia",
            activa: true,
            bicis_disponibles: 2,
            capacidad_maxima: 4,
            latitud: -26.8304,
            longitud: -65.2038
        },
        {
            id: 20,
            nombre: "Parque 9 de Julio",
            activa: false,
            bicis_disponibles: 1,
            capacidad_maxima: 2,
            latitud: -26.8245,
            longitud: -65.1878
        }
    ];

    const bicicletasPrueba = [
        { id: 1, estacion_id: 10, estado: "disponible" },
        { id: 2, estacion_id: 10, estado: "disponible" },
        { id: 3, estacion_id: 10, estado: "mantenimiento" },
        { id: 4, estacion_id: 20, estado: "disponible" },
        { id: 5, estacion_id: null, estado: "alquilada" }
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
                        return builder;
                    }),

                    then: (resolve, reject) => {
                        return Promise.resolve(respuesta).then(
                            resolve,
                            reject
                        );
                    }
                };

                return builder;
            })
        };
    }

    function cargarDatosIniciales() {
        configurarSupabase({
            estaciones: {
                data: estacionesPrueba,
                error: null
            },
            bicicletas: {
                data: bicicletasPrueba,
                error: null
            }
        });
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

        modalShow = jest.fn();

        window.bootstrap = {
            Modal: {
                getOrCreateInstance: () => ({
                    show: modalShow,
                    hide: jest.fn()
                })
            }
        };

        // Evita ejecutar la inicialización completa del panel.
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

            window.__adminStationsApi = {
                establecerDatos: (estaciones, bicicletas) => {
                    estacionesAdminCache = estaciones;
                    bicicletasEstacionesAdminCache = bicicletas;
                },

                obtenerEstaciones: () => estacionesAdminCache,
                obtenerBicicletas: () => bicicletasEstacionesAdminCache,

                cargar: cargarEstacionesAdmin,
                actualizarIndicadores: actualizarIndicadoresEstacionesAdmin,
                contarAsignadas: contarBicicletasAsignadasEstacionAdmin,
                renderizar: renderizarEstacionesAdmin,
                mostrarDetalle: mostrarDetalleEstacionAdmin,
                inicializarEventos: inicializarEventosEstacionesAdmin
            };
        `);

        cargarDatosIniciales();

        window.__adminStationsApi.establecerDatos(
            estacionesPrueba.map(estacion => ({ ...estacion })),
            bicicletasPrueba.map(bicicleta => ({ ...bicicleta }))
        );

        consoleError = jest
    .spyOn(window.console, "error")
    .mockImplementation(() => {});

    });

    afterEach(() => {
        dom.window.close();
        jest.restoreAllMocks();
    });

    // --------------------------------------------------
    // EST-01 a EST-04: carga desde Supabase
    // --------------------------------------------------

    test("EST-01: consulta estaciones y bicicletas", async () => {
        await window.__adminStationsApi.cargar();

        expect(consultas.map(c => c.tabla).sort()).toEqual([
            "bicicletas",
            "estaciones"
        ]);
    });

    test("EST-02: solicita las columnas necesarias de estaciones", async () => {
        await window.__adminStationsApi.cargar();

        const consulta = consultas.find(
            c => c.tabla === "estaciones"
        );

        expect(
            consulta.columnas.replace(/\s+/g, " ").trim()
        ).toBe(
            "id, nombre, activa, bicis_disponibles, capacidad_maxima, latitud, longitud"
        );
    });

    test("EST-03: solicita las columnas necesarias de bicicletas", async () => {
        await window.__adminStationsApi.cargar();

        const consulta = consultas.find(
            c => c.tabla === "bicicletas"
        );

        expect(consulta.columnas).toBe(
            "id, estacion_id, estado"
        );
    });

    test("EST-04: ordena las estaciones por nombre ascendente", async () => {
        await window.__adminStationsApi.cargar();

        const consulta = consultas.find(
            c => c.tabla === "estaciones"
        );

        expect(consulta.orden).toEqual({
            columna: "nombre",
            opciones: { ascending: true }
        });
    });

    // --------------------------------------------------
    // EST-05 a EST-07: cachés y respuestas vacías
    // --------------------------------------------------

    test("EST-05: guarda las estaciones y bicicletas recibidas", async () => {
        await window.__adminStationsApi.cargar();

        expect(
            window.__adminStationsApi.obtenerEstaciones()
        ).toHaveLength(2);

        expect(
            window.__adminStationsApi.obtenerBicicletas()
        ).toHaveLength(5);
    });

    test("EST-06: maneja una respuesta sin estaciones", async () => {
        configurarSupabase({
            estaciones: {
                data: null,
                error: null
            },
            bicicletas: {
                data: bicicletasPrueba,
                error: null
            }
        });

        await window.__adminStationsApi.cargar();

        expect(
            window.__adminStationsApi.obtenerEstaciones()
        ).toEqual([]);

        expect(
            document.getElementById("mensajeEstacionesAdmin").textContent
        ).toContain("No hay estaciones para el filtro seleccionado.");
    });

    test("EST-07: maneja una respuesta sin bicicletas", async () => {
        configurarSupabase({
            estaciones: {
                data: estacionesPrueba,
                error: null
            },
            bicicletas: {
                data: null,
                error: null
            }
        });

        await window.__adminStationsApi.cargar();

        expect(
            window.__adminStationsApi.obtenerBicicletas()
        ).toEqual([]);

        expect(
            window.__adminStationsApi.obtenerEstaciones()
        ).toHaveLength(2);
    });

    // --------------------------------------------------
    // EST-08 a EST-09: errores de consulta
    // --------------------------------------------------

    test("EST-08: muestra un error si falla la consulta de estaciones", async () => {
        configurarSupabase({
            estaciones: {
                data: null,
                error: { message: "Error de estaciones" }
            },
            bicicletas: {
                data: bicicletasPrueba,
                error: null
            }
        });

        await window.__adminStationsApi.cargar();

        expect(consoleError).toHaveBeenCalled();

        const mensaje = document.getElementById(
            "mensajeEstacionesAdmin"
        );

        expect(mensaje.textContent).toBe(
            "No se pudieron cargar las estaciones."
        );

        expect(mensaje.classList.contains("alert-danger")).toBe(true);
        expect(mensaje.classList.contains("d-none")).toBe(false);
    });

    test("EST-09: muestra un error si falla la consulta de bicicletas", async () => {
        configurarSupabase({
            estaciones: {
                data: estacionesPrueba,
                error: null
            },
            bicicletas: {
                data: null,
                error: { message: "Error de bicicletas" }
            }
        });

        await window.__adminStationsApi.cargar();

        expect(consoleError).toHaveBeenCalled();

        const mensaje = document.getElementById(
            "mensajeEstacionesAdmin"
        );

        expect(mensaje.textContent).toBe(
            "No se pudieron cargar las estaciones."
        );

        expect(mensaje.classList.contains("alert-danger")).toBe(true);
        expect(mensaje.classList.contains("d-none")).toBe(false);
    });

    // --------------------------------------------------
    // EST-10 a EST-13: indicadores
    // --------------------------------------------------

    test("EST-10: calcula el total de estaciones", () => {
        window.__adminStationsApi.actualizarIndicadores();

        expect(
            document.getElementById(
                "totalEstacionesListadoAdmin"
            ).textContent
        ).toBe("2");
    });

    test("EST-11: cuenta solamente las estaciones activas", () => {
        window.__adminStationsApi.actualizarIndicadores();

        expect(
            document.getElementById(
                "estacionesActivasListadoAdmin"
            ).textContent
        ).toBe("1");
    });

    test("EST-12: suma las bicicletas disponibles de las estaciones", () => {
        window.__adminStationsApi.actualizarIndicadores();

        expect(
            document.getElementById(
                "bicicletasDisponiblesEstacionesAdmin"
            ).textContent
        ).toBe("3");
    });

    test("EST-13: suma la capacidad máxima de todas las estaciones", () => {
        window.__adminStationsApi.actualizarIndicadores();

        expect(
            document.getElementById(
                "capacidadTotalEstacionesAdmin"
            ).textContent
        ).toBe("6");
    });

    // --------------------------------------------------
    // EST-14 a EST-16: bicicletas asignadas
    // --------------------------------------------------

    test("EST-14: cuenta las bicicletas asignadas a una estación", () => {
        expect(
            window.__adminStationsApi.contarAsignadas(10)
        ).toBe(3);
    });

    test("EST-15: incluye bicicletas en mantenimiento en el conteo", () => {
        const cantidad =
            window.__adminStationsApi.contarAsignadas(10);

        expect(cantidad).toBe(3);
    });

    test("EST-16: no cuenta bicicletas sin estación asignada", () => {
        expect(
            window.__adminStationsApi.contarAsignadas(999)
        ).toBe(0);
    });

    // --------------------------------------------------
    // EST-17 a EST-21: renderizado y ocupación
    // --------------------------------------------------

    test("EST-17: renderiza todas las estaciones", () => {
        window.__adminStationsApi.renderizar();

        expect(
            document.querySelectorAll("#cuerpoEstacionesAdmin tr")
        ).toHaveLength(2);
    });

    test("EST-18: muestra nombre y estado de las estaciones", () => {
        window.__adminStationsApi.renderizar();

        const cuerpo = document.getElementById(
            "cuerpoEstacionesAdmin"
        );

        expect(cuerpo.textContent).toContain("Plaza Independencia");
        expect(cuerpo.textContent).toContain("Parque 9 de Julio");
        expect(cuerpo.textContent).toContain("Activa");
        expect(cuerpo.textContent).toContain("Inactiva");
    });

    test("EST-19: calcula la ocupación sobre la capacidad máxima", () => {
        window.__adminStationsApi.renderizar();

        const filas = document.querySelectorAll(
            "#cuerpoEstacionesAdmin tr"
        );

        // Plaza Independencia: 3 bicicletas asignadas / capacidad 4.
        expect(filas[0].textContent).toContain("75.0%");
    });

    test("EST-20: limita la barra visual al 100% si se supera la capacidad", () => {
        const estacionSobreocupada = {
            ...estacionesPrueba[0],
            capacidad_maxima: 2
        };

        window.__adminStationsApi.establecerDatos(
            [estacionSobreocupada],
            bicicletasPrueba
        );

        window.__adminStationsApi.renderizar();

        const barra = document.querySelector(
            "#cuerpoEstacionesAdmin .progress-bar"
        );

        expect(barra.getAttribute("style")).toContain("width: 100%");
        expect(
            document.getElementById("cuerpoEstacionesAdmin").textContent
        ).toContain("150.0%");
    });

    test("EST-21: calcula ocupación cero cuando la capacidad es cero", () => {
        const estacionSinCapacidad = {
            ...estacionesPrueba[0],
            capacidad_maxima: 0
        };

        window.__adminStationsApi.establecerDatos(
            [estacionSinCapacidad],
            bicicletasPrueba
        );

        window.__adminStationsApi.renderizar();

        expect(
            document.getElementById("cuerpoEstacionesAdmin").textContent
        ).toContain("0.0%");
    });

    // --------------------------------------------------
    // EST-22 a EST-24: filtros
    // --------------------------------------------------

    test("EST-22: filtra solamente las estaciones activas", () => {
        document.getElementById(
            "filtroEstadoEstacionesAdmin"
        ).value = "activas";

        window.__adminStationsApi.renderizar();

        const filas = document.querySelectorAll(
            "#cuerpoEstacionesAdmin tr"
        );

        expect(filas).toHaveLength(1);
        expect(filas[0].textContent).toContain("Plaza Independencia");
    });

    test("EST-23: filtra solamente las estaciones inactivas", () => {
        document.getElementById(
            "filtroEstadoEstacionesAdmin"
        ).value = "inactivas";

        window.__adminStationsApi.renderizar();

        const filas = document.querySelectorAll(
            "#cuerpoEstacionesAdmin tr"
        );

        expect(filas).toHaveLength(1);
        expect(filas[0].textContent).toContain("Parque 9 de Julio");
    });

    test("EST-24: muestra mensaje cuando el filtro no devuelve resultados", () => {
        window.__adminStationsApi.establecerDatos(
            [],
            bicicletasPrueba
        );

        window.__adminStationsApi.renderizar();

        expect(
            document.getElementById("tablaEstacionesAdmin")
                .classList.contains("d-none")
        ).toBe(true);

        expect(
            document.getElementById("mensajeEstacionesAdmin").textContent
        ).toContain("No hay estaciones para el filtro seleccionado.");
    });

    // --------------------------------------------------
    // EST-25 a EST-28: detalle de estación
    // --------------------------------------------------

    test("EST-25: muestra el detalle de una estación existente", () => {
        window.__adminStationsApi.mostrarDetalle(10);

        const contenido = document.getElementById(
            "contenidoDetalleEstacionAdmin"
        );

        expect(contenido.textContent).toContain("Plaza Independencia");
        expect(contenido.textContent).toContain("Activa");
        expect(modalShow).toHaveBeenCalled();
    });

    test("EST-26: muestra bicicletas disponibles, asignadas y capacidad", () => {
        window.__adminStationsApi.mostrarDetalle(10);

        const contenido = document.getElementById(
            "contenidoDetalleEstacionAdmin"
        );

        expect(contenido.textContent).toContain("2");
        expect(contenido.textContent).toContain("3");
        expect(contenido.textContent).toContain("4");
    });

    test("EST-27: muestra las coordenadas de la estación", () => {
        window.__adminStationsApi.mostrarDetalle(10);

        const contenido = document.getElementById(
            "contenidoDetalleEstacionAdmin"
        );

        expect(contenido.textContent).toContain("-26.8304");
        expect(contenido.textContent).toContain("-65.2038");
    });

    test("EST-28: no abre el detalle si la estación no existe", () => {
        window.__adminStationsApi.mostrarDetalle(999);

        expect(modalShow).not.toHaveBeenCalled();
    });

    // --------------------------------------------------
    // EST-29 a EST-31: eventos
    // --------------------------------------------------

    test("EST-29: inicializa el evento change del filtro", () => {
        const filtro = document.getElementById(
            "filtroEstadoEstacionesAdmin"
        );

        const spy = jest.spyOn(filtro, "addEventListener");

        window.__adminStationsApi.inicializarEventos();

        expect(spy).toHaveBeenCalledWith(
            "change",
            expect.any(Function)
        );
    });

    test("EST-30: permite abrir el detalle desde el botón del listado", () => {
        window.__adminStationsApi.renderizar();
        window.__adminStationsApi.inicializarEventos();

        const boton = document.querySelector(
            '[data-ver-estacion-admin="10"]'
        );

        boton.dispatchEvent(
            new window.MouseEvent("click", {
                bubbles: true
            })
        );

        expect(modalShow).toHaveBeenCalled();
    });

    test("EST-31: evita registrar eventos duplicados", () => {
        const filtro = document.getElementById(
            "filtroEstadoEstacionesAdmin"
        );

        const spy = jest.spyOn(filtro, "addEventListener");

        window.__adminStationsApi.inicializarEventos();
        window.__adminStationsApi.inicializarEventos();

        expect(spy).toHaveBeenCalledTimes(1);
    });

    // --------------------------------------------------
    // EST-32: seguridad HTML
    // --------------------------------------------------

    test("EST-32: escapa nombres maliciosos en el listado y detalle", () => {
        const estacionMaliciosa = {
            ...estacionesPrueba[0],
            nombre: '<img src=x onerror="alert(1)">'
        };

        window.__adminStationsApi.establecerDatos(
            [estacionMaliciosa],
            bicicletasPrueba
        );

        window.__adminStationsApi.renderizar();

        const cuerpo = document.getElementById(
            "cuerpoEstacionesAdmin"
        );

        expect(cuerpo.querySelector("img")).toBeNull();
        expect(cuerpo.textContent).toContain(
            '<img src=x onerror="alert(1)">'
        );

        window.__adminStationsApi.mostrarDetalle(10);

        const contenido = document.getElementById(
            "contenidoDetalleEstacionAdmin"
        );

        expect(contenido.querySelector("img")).toBeNull();
        expect(contenido.textContent).toContain(
            '<img src=x onerror="alert(1)">'
        );
    });
});
