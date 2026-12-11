
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

describe("Gestión de reportes - Panel administrativo", () => {
    let dom;
    let window;
    let document;
    let consultas;
    let modalShow;
    let modalHide;
    let consoleError;

    const reportesPrueba = [
        {
            id: 101,
            bicicleta_id: 1,
            usuario_id: "user-1",
            viaje_id: 11,
            estado: "pendiente",
            tipo_problema: "Freno",
            descripcion: "El freno delantero no funciona",
            observaciones_admin: null,
            fecha_reporte: "2026-11-20T10:00:00Z",
            codigoBicicleta: "PB-001",
            nombreUsuario: "Usuario Uno",
            nombreEstacion: "Plaza Independencia"
        },
        {
            id: 102,
            bicicleta_id: 2,
            usuario_id: "user-2",
            viaje_id: 12,
            estado: "en_revision",
            tipo_problema: "Rueda",
            descripcion: "Problema en la rueda",
            observaciones_admin: "Revisar",
            fecha_reporte: "2026-11-21T10:00:00Z",
            codigoBicicleta: "PB-002",
            nombreUsuario: "Usuario Dos",
            nombreEstacion: "Parque 9 de Julio"
        },
        {
            id: 103,
            bicicleta_id: 3,
            usuario_id: "user-1",
            viaje_id: 13,
            estado: "resuelto",
            tipo_problema: "Cadena",
            descripcion: "Cadena floja",
            observaciones_admin: null,
            fecha_reporte: "2026-11-22T10:00:00Z",
            codigoBicicleta: "PB-003",
            nombreUsuario: "Usuario Uno",
            nombreEstacion: "Plaza Independencia"
        },
        {
            id: 104,
            bicicleta_id: 4,
            usuario_id: "user-2",
            viaje_id: 14,
            estado: "descartado",
            tipo_problema: "Otro",
            descripcion: "Reporte descartado",
            observaciones_admin: null,
            fecha_reporte: "2026-11-23T10:00:00Z",
            codigoBicicleta: "PB-004",
            nombreUsuario: "Usuario Dos",
            nombreEstacion: "Parque 9 de Julio"
        }
    ];

    const bicicletasPrueba = [
        { id: 1, codigo: "PB-001" },
        { id: 2, codigo: "PB-002" },
        { id: 3, codigo: "PB-003" },
        { id: 4, codigo: "PB-004" }
    ];

    const usuariosPrueba = [
        { id: "user-1", nombre: "Usuario Uno" },
        { id: "user-2", nombre: "Usuario Dos" }
    ];

    const viajesPrueba = [
        { id: 11, estacion_destino_id: 10 },
        { id: 12, estacion_destino_id: 20 },
        { id: 13, estacion_destino_id: 10 },
        { id: 14, estacion_destino_id: 20 }
    ];

    const estacionesPrueba = [
        { id: 10, nombre: "Plaza Independencia" },
        { id: 20, nombre: "Parque 9 de Julio" }
    ];

    const estacionesConCapacidad = [
        {
            id: 10,
            nombre: "Plaza Independencia",
            bicis_disponibles: 3,
            capacidad_maxima: 6
        },
        {
            id: 20,
            nombre: "Parque 9 de Julio",
            bicis_disponibles: 8,
            capacidad_maxima: 8
        },
        {
            id: 30,
            nombre: "Plaza Urquiza",
            bicis_disponibles: 2,
            capacidad_maxima: 6
        }
    ];

    function configurarSupabase(respuestas = {}) {
        consultas = [];

        const rpc = jest.fn().mockResolvedValue({
            data: { success: true },
            error: null
        });

        window.supabaseClient = {
            from: jest.fn(tabla => {
                const consulta = {
                    tabla,
                    columnas: null,
                    opciones: null,
                    filtros: [],
                    orden: null,
                    valoresIn: null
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

                    in: jest.fn((columna, valores) => {
                        consulta.valoresIn = {
                            columna,
                            valores
                        };
                        return builder;
                    }),

                    eq: jest.fn((columna, valor) => {
                        consulta.filtros.push({
                            columna,
                            valor
                        });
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
            }),

            rpc
        };

        return rpc;
    }

    function respuestasCompletas() {
        return {
            reportes_bicicletas: {
                data: reportesPrueba,
                error: null
            },
            bicicletas: {
                data: bicicletasPrueba,
                error: null
            },
            profiles: {
                data: usuariosPrueba,
                error: null
            },
            viajes: {
                data: viajesPrueba,
                error: null
            },
            estaciones: {
                data: estacionesPrueba,
                error: null
            }
        };
    }

    function agregarEstacionSeleccionada(id = "10") {
        const selector = document.getElementById(
            "estacionDestinoReporteAdmin"
        );

        selector.innerHTML = `
            <option value="">Seleccioná una estación</option>
            <option value="10">Plaza Independencia</option>
            <option value="20">Parque 9 de Julio</option>
        `;

        selector.value = id;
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
        modalHide = jest.fn();

        window.bootstrap = {
            Modal: {
                getOrCreateInstance: () => ({
                    show: modalShow,
                    hide: modalHide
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

            window.__adminReportsApi = {
                cargar: cargarReportesAdmin,
                mostrarListado: mostrarListadoReportesAdmin,
                abrir: abrirGestionReporteAdmin,
                confirmar: confirmarGestionReporteAdmin,

                establecerGestion: (reporteId, estado) => {
                    reporteGestionSeleccionadoAdmin = reporteId;
                    nuevoEstadoReporteAdmin = estado;
                },

                obtenerGestion: () => ({
                    reporteId: reporteGestionSeleccionadoAdmin,
                    estado: nuevoEstadoReporteAdmin
                }),

                reemplazarRecargas: () => {
                    cargarReportesAdmin = async () => {};
                    cargarIndicadoresAdmin = async () => {};
                }
            };
        `);

        configurarSupabase(respuestasCompletas());

        consoleError = jest
            .spyOn(window.console, "error")
            .mockImplementation(() => {});
    });

    afterEach(() => {
        dom.window.close();
        jest.restoreAllMocks();
    });

    // --------------------------------------------------
    // REP-01 a REP-06: carga de reportes
    // --------------------------------------------------

    test("REP-01: consulta los reportes de bicicletas", async () => {
        await window.__adminReportsApi.cargar();

        expect(consultas[0].tabla).toBe("reportes_bicicletas");
        expect(consultas[0].columnas).toBe("*");
    });

    test("REP-02: ordena los reportes por fecha descendente", async () => {
        await window.__adminReportsApi.cargar();

        expect(consultas[0].orden).toEqual({
            columna: "fecha_reporte",
            opciones: { ascending: false }
        });
    });

    test("REP-03: muestra un mensaje cuando no existen reportes", async () => {
        configurarSupabase({
            reportes_bicicletas: {
                data: [],
                error: null
            }
        });

        await window.__adminReportsApi.cargar();

        expect(
            document.getElementById("contenidoReportesAdmin").textContent
        ).toContain("Todavía no hay reportes de bicicletas.");
    });

    test("REP-04: relaciona reportes con bicicletas, usuarios y viajes", async () => {
        await window.__adminReportsApi.cargar();

        const contenido = document.getElementById(
            "contenidoReportesAdmin"
        ).textContent;

        expect(contenido).toContain("PB-001");
        expect(contenido).toContain("Usuario Uno");
        expect(contenido).toContain("Plaza Independencia");
    });

    test("REP-05: consulta las estaciones de devolución relacionadas", async () => {
        await window.__adminReportsApi.cargar();

        const consulta = consultas.find(
            c => c.tabla === "estaciones"
        );

        expect(consulta).toBeDefined();
        expect(consulta.valoresIn).toEqual({
            columna: "id",
            valores: [10, 20]
        });
    });

    test("REP-06: muestra un error si falla la consulta principal", async () => {
        configurarSupabase({
            reportes_bicicletas: {
                data: null,
                error: { message: "Error de reportes" }
            }
        });

        await window.__adminReportsApi.cargar();

        expect(consoleError).toHaveBeenCalled();

        expect(
            document.getElementById("contenidoReportesAdmin").textContent
        ).toContain("No se pudieron cargar los reportes.");
    });

    // --------------------------------------------------
    // REP-07 a REP-12: listado, estados y filtros
    // --------------------------------------------------

    test("REP-07: muestra los cuatro estados posibles", () => {
        window.__adminReportsApi.mostrarListado(reportesPrueba);

        const contenido = document.getElementById(
            "contenidoReportesAdmin"
        ).textContent;

        expect(contenido).toContain("Pendiente");
        expect(contenido).toContain("En revisión");
        expect(contenido).toContain("Resuelto");
        expect(contenido).toContain("Descartado");
    });

    test("REP-08: ordena los reportes por prioridad de estado", () => {
        const reportesInvertidos = [
            reportesPrueba[3],
            reportesPrueba[2],
            reportesPrueba[1],
            reportesPrueba[0]
        ];

        window.__adminReportsApi.mostrarListado(reportesInvertidos);

        const lista = document.getElementById("listaReportesAdmin");
        const texto = lista.textContent;

        expect(texto.indexOf("PB-001")).toBeLessThan(
            texto.indexOf("PB-002")
        );

        expect(texto.indexOf("PB-002")).toBeLessThan(
            texto.indexOf("PB-003")
        );

        expect(texto.indexOf("PB-003")).toBeLessThan(
            texto.indexOf("PB-004")
        );
    });

    test("REP-09: muestra botones de gestión en reportes pendientes", () => {
        window.__adminReportsApi.mostrarListado([
            reportesPrueba[0]
        ]);

        const botones = document.querySelectorAll(
            "#listaReportesAdmin [data-gestionar-reporte]"
        );

        expect(botones.length).toBe(3);
    });

    test("REP-10: muestra botones de gestión en reportes en revisión", () => {
        window.__adminReportsApi.mostrarListado([
            reportesPrueba[1]
        ]);

        const botones = document.querySelectorAll(
            "#listaReportesAdmin [data-gestionar-reporte]"
        );

        expect(botones.length).toBe(2);
    });

    test("REP-11: no muestra botones de gestión en reportes finalizados", () => {
        window.__adminReportsApi.mostrarListado([
            reportesPrueba[2],
            reportesPrueba[3]
        ]);

        const botones = document.querySelectorAll(
            "#listaReportesAdmin [data-gestionar-reporte]"
        );

        expect(botones).toHaveLength(0);
    });

    test("REP-12: filtra reportes por estado", () => {
        window.__adminReportsApi.mostrarListado(reportesPrueba);

        const filtro = document.getElementById(
            "filtroEstadoReportes"
        );

        filtro.value = "pendiente";

        filtro.dispatchEvent(
            new window.Event("change", { bubbles: true })
        );

        const lista = document.getElementById("listaReportesAdmin");

        expect(lista.textContent).toContain("PB-001");
        expect(lista.textContent).not.toContain("PB-002");
        expect(lista.textContent).not.toContain("PB-003");
    });

    // --------------------------------------------------
    // REP-13 a REP-17: apertura del modal
    // --------------------------------------------------

    test("REP-13: abre el modal para pasar un reporte a revisión", async () => {
        await window.__adminReportsApi.abrir(101, "en_revision");

        expect(modalShow).toHaveBeenCalled();

        expect(
            document.getElementById("grupoEstacionReporteAdmin")
                .classList.contains("d-none")
        ).toBe(true);
    });

    test("REP-14: no consulta estaciones al pasar un reporte a revisión", async () => {
        configurarSupabase({});

        await window.__adminReportsApi.abrir(101, "en_revision");

        expect(consultas).toHaveLength(0);
    });

    test("REP-15: consulta solamente estaciones activas para estados finales", async () => {
        configurarSupabase({
            estaciones: {
                data: estacionesConCapacidad,
                error: null
            }
        });

        await window.__adminReportsApi.abrir(101, "resuelto");

        const consulta = consultas.find(
            c => c.tabla === "estaciones"
        );

        expect(consulta.filtros).toContainEqual({
            columna: "activa",
            valor: true
        });
    });

    test("REP-16: excluye estaciones sin capacidad disponible", async () => {
        configurarSupabase({
            estaciones: {
                data: estacionesConCapacidad,
                error: null
            }
        });

        await window.__adminReportsApi.abrir(101, "resuelto");

        const selector = document.getElementById(
            "estacionDestinoReporteAdmin"
        );

        expect(selector.textContent).toContain("Plaza Independencia");
        expect(selector.textContent).toContain("Plaza Urquiza");
        expect(selector.textContent).not.toContain("Parque 9 de Julio");
    });

    test("REP-17: muestra un error si no hay estaciones con capacidad", async () => {
        configurarSupabase({
            estaciones: {
                data: [
                    {
                        id: 10,
                        nombre: "Plaza Independencia",
                        bicis_disponibles: 6,
                        capacidad_maxima: 6
                    }
                ],
                error: null
            }
        });

        await window.__adminReportsApi.abrir(101, "resuelto");

        expect(
            document.getElementById("errorGestionReporteAdmin").textContent
        ).toContain("No hay estaciones activas con capacidad disponible.");

        expect(modalShow).not.toHaveBeenCalled();
    });

    // --------------------------------------------------
    // REP-18 a REP-25: confirmación de gestión
    // --------------------------------------------------

    test("REP-18: no confirma si no se identificó el reporte", async () => {
        const rpc = configurarSupabase({});

        window.__adminReportsApi.establecerGestion(null, "en_revision");

        await window.__adminReportsApi.confirmar();

        expect(rpc).not.toHaveBeenCalled();

        expect(
            document.getElementById("errorGestionReporteAdmin").textContent
        ).toContain("No se identificó el reporte");
    });

    test("REP-19: exige estación para resolver un reporte", async () => {
        const rpc = configurarSupabase({});

        window.__adminReportsApi.establecerGestion(101, "resuelto");

        agregarEstacionSeleccionada("");

        await window.__adminReportsApi.confirmar();

        expect(rpc).not.toHaveBeenCalled();

        expect(
            document.getElementById("errorGestionReporteAdmin").textContent
        ).toContain("Seleccioná una estación de destino.");
    });

    test("REP-20: envía la RPC correcta para pasar a revisión", async () => {
        const rpc = configurarSupabase({});

        window.__adminReportsApi.reemplazarRecargas();
        window.__adminReportsApi.establecerGestion(
            101,
            "en_revision"
        );

        document.getElementById(
            "observacionesReporteAdmin"
        ).value = "Revisar bicicleta";

        await window.__adminReportsApi.confirmar();

        expect(rpc).toHaveBeenCalledWith(
            "gestionar_reporte_bicicleta",
            {
                p_reporte_id: 101,
                p_nuevo_estado: "en_revision",
                p_estacion_destino_id: null,
                p_observaciones_admin: "Revisar bicicleta"
            }
        );
    });

    test("REP-21: envía la RPC correcta para resolver un reporte", async () => {
        const rpc = configurarSupabase({});

        window.__adminReportsApi.reemplazarRecargas();
        window.__adminReportsApi.establecerGestion(
            101,
            "resuelto"
        );

        agregarEstacionSeleccionada("10");

        await window.__adminReportsApi.confirmar();

        expect(rpc).toHaveBeenCalledWith(
            "gestionar_reporte_bicicleta",
            {
                p_reporte_id: 101,
                p_nuevo_estado: "resuelto",
                p_estacion_destino_id: 10,
                p_observaciones_admin: null
            }
        );
    });

    test("REP-22: envía la RPC correcta para descartar un reporte", async () => {
        const rpc = configurarSupabase({});

        window.__adminReportsApi.reemplazarRecargas();
        window.__adminReportsApi.establecerGestion(
            102,
            "descartado"
        );

        agregarEstacionSeleccionada("20");

        await window.__adminReportsApi.confirmar();

        expect(rpc).toHaveBeenCalledWith(
            "gestionar_reporte_bicicleta",
            {
                p_reporte_id: 102,
                p_nuevo_estado: "descartado",
                p_estacion_destino_id: 20,
                p_observaciones_admin: null
            }
        );
    });

    test("REP-23: convierte observaciones vacías en null", async () => {
        const rpc = configurarSupabase({});

        window.__adminReportsApi.reemplazarRecargas();
        window.__adminReportsApi.establecerGestion(
            101,
            "en_revision"
        );

        document.getElementById(
            "observacionesReporteAdmin"
        ).value = "   ";

        await window.__adminReportsApi.confirmar();

        expect(rpc).toHaveBeenCalledWith(
            "gestionar_reporte_bicicleta",
            expect.objectContaining({
                p_observaciones_admin: null
            })
        );
    });

    test("REP-24: muestra el error devuelto por la RPC", async () => {
        const rpc = configurarSupabase({});

        rpc.mockResolvedValue({
            data: null,
            error: { message: "No se pudo actualizar el reporte" }
        });

        window.__adminReportsApi.establecerGestion(
            101,
            "en_revision"
        );

        await window.__adminReportsApi.confirmar();

        expect(
            document.getElementById("errorGestionReporteAdmin").textContent
        ).toContain("No se pudo actualizar el reporte");

        expect(consoleError).toHaveBeenCalled();
    });

    test("REP-25: restablece el botón después de finalizar la operación", async () => {
        configurarSupabase({});

        window.__adminReportsApi.reemplazarRecargas();
        window.__adminReportsApi.establecerGestion(
            101,
            "en_revision"
        );

        const boton = document.getElementById(
            "btnConfirmarGestionReporteAdmin"
        );

        await window.__adminReportsApi.confirmar();

        expect(boton.disabled).toBe(false);
        expect(boton.textContent).toBe("Confirmar gestión");
    });
});
