
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");
describe("Gestión de membresías - Panel administrativo", () => {
    let dom;
    let window;
    let document;
    let consultas;
    let modalShow;
    let consoleError;
    let respuestasSupabase;

    const ahora = new Date();

    const fechaPasada = new Date(
        ahora.getTime() - 24 * 60 * 60 * 1000
    ).toISOString();

    const fechaFutura = new Date(
        ahora.getTime() + 24 * 60 * 60 * 1000
    ).toISOString();

    const fechaMuyFutura = new Date(
        ahora.getTime() + 30 * 24 * 60 * 60 * 1000
    ).toISOString();

    const membresiasPrueba = [
        {
            id: 1,
            usuario_id: "u1",
            fecha_inicio: fechaPasada,
            fecha_fin: fechaFutura,
            estado: "activa",
            creado_en: fechaPasada,
            tipo_plan: "quincenal"
        },
        {
            id: 2,
            usuario_id: "u2",
            fecha_inicio: fechaPasada,
            fecha_fin: fechaFutura,
            estado: "pendiente",
            creado_en: fechaPasada,
            tipo_plan: "mensual"
        },
        {
            id: 3,
            usuario_id: "u3",
            fecha_inicio: fechaPasada,
            fecha_fin: fechaPasada,
            estado: "vencida",
            creado_en: fechaPasada,
            tipo_plan: "mensual"
        },
        {
            id: 4,
            usuario_id: "u4",
            fecha_inicio: fechaPasada,
            fecha_fin: fechaFutura,
            estado: "cancelada",
            creado_en: fechaPasada,
            tipo_plan: "quincenal"
        }
    ];

    const usuariosPrueba = [
        { id: "u1", nombre: "Ana Pérez" },
        { id: "u2", nombre: "Luis Gómez" },
        { id: "u3", nombre: "María López" },
        { id: "u4", nombre: "Juan Díaz" }
    ];

    function crearHTML() {
        document.body.innerHTML = `
            <div id="mensajeMembresiasAdmin"></div>

            <div id="tablaMembresiasAdmin">
                <table>
                    <tbody id="cuerpoMembresiasAdmin"></tbody>
                </table>
            </div>

            <span id="totalMembresiasAdmin"></span>
            <span id="membresiasActivasAdmin"></span>
            <span id="membresiasPendientesAdmin"></span>
            <span id="membresiasVencidasAdmin"></span>
            <span id="membresiasCanceladasAdmin"></span>

            <select id="filtroEstadoMembresiasAdmin">
                <option value="todos">Todos</option>
                <option value="activa">Activa</option>
                <option value="pendiente">Pendiente</option>
                <option value="vencida">Vencida</option>
                <option value="cancelada">Cancelada</option>
            </select>

            <select id="filtroPlanMembresiasAdmin">
                <option value="todos">Todos</option>
                <option value="quincenal">Quincenal</option>
                <option value="mensual">Mensual</option>
            </select>

            <div id="modalDetalleMembresiaAdmin"></div>
            <div id="contenidoDetalleMembresiaAdmin"></div>
        `;
    }

    function configurarSupabase(respuestas = {}) {
        consultas = [];
        respuestasSupabase = respuestas;

        window.supabaseClient = {
            from: jest.fn(tabla => {
                const consulta = {
                    tabla,
                    columnas: null,
                    opciones: null,
                    orden: null,
                    filtroIn: null
                };

                consultas.push(consulta);

                const respuesta = respuestasSupabase[tabla] ?? {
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

                    in: jest.fn((columna, valores) => {
                        consulta.filtroIn = {
                            columna,
                            valores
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

    function establecerMembresias(datos = membresiasPrueba) {
        window.__adminMembershipsApi.establecerDatos(
            datos.map(m => ({
                ...m,
                nombreUsuario: usuariosPrueba.find(
                    u => u.id === m.usuario_id
                )?.nombre ?? "Usuario no disponible",
                vigentePorFechas:
                    m.estado === "activa" &&
                    Boolean(m.fecha_inicio) &&
                    Boolean(m.fecha_fin) &&
                    new Date(m.fecha_inicio) <= new Date() &&
                    new Date(m.fecha_fin) > new Date()
            }))
        );
    }

    beforeEach(() => {
        const jsPath = path.join(__dirname, "../js/admin.js");
        const adminCode = fs.readFileSync(jsPath, "utf8");

        dom = new JSDOM("<!DOCTYPE html><html><body></body></html>", {
            runScripts: "outside-only",
            url: "http://localhost/admin.html"
        });

        window = dom.window;
        document = window.document;

        crearHTML();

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

        configurarSupabase({
            suscripciones: {
                data: membresiasPrueba,
                error: null
            },
            profiles: {
                data: usuariosPrueba,
                error: null
            }
        });

        window.eval(`
            ${adminCode}

            window.__adminMembershipsApi = {
                establecerDatos: datos => {
                    membresiasAdminCache = datos;
                },

                obtenerDatos: () => membresiasAdminCache,

                cargar: cargarMembresiasAdmin,
                actualizarIndicadores: actualizarIndicadoresMembresiasAdmin,
                renderizar: renderizarMembresiasAdmin,
                mostrarDetalle: mostrarDetalleMembresiaAdmin,
                inicializarEventos: inicializarEventosMembresiasAdmin,
                formatearFecha: formatearFechaMembresiaAdmin,
                escapar: escaparTextoMembresiaAdmin
            };
        `);

        establecerMembresias();

        consoleError = jest
            .spyOn(window.console, "error")
            .mockImplementation(() => {});
    });

    afterEach(() => {
        dom.window.close();
        jest.restoreAllMocks();
    });

    // --------------------------------------------------
    // MEM-01 a MEM-08: carga de membresías
    // --------------------------------------------------

    test("MEM-01: consulta la tabla suscripciones", async () => {
        await window.__adminMembershipsApi.cargar();

        expect(
            consultas.some(c => c.tabla === "suscripciones")
        ).toBe(true);
    });

    test("MEM-02: solicita las columnas necesarias de suscripciones", async () => {
        await window.__adminMembershipsApi.cargar();

        const consulta = consultas.find(
            c => c.tabla === "suscripciones"
        );

        expect(consulta.columnas.replace(/\s+/g, " ").trim()).toBe(
            "id, usuario_id, fecha_inicio, fecha_fin, estado, creado_en, tipo_plan"
        );
    });

    test("MEM-03: ordena las suscripciones por fecha de creación descendente", async () => {
        await window.__adminMembershipsApi.cargar();

        const consulta = consultas.find(
            c => c.tabla === "suscripciones"
        );

        expect(consulta.orden).toEqual({
            columna: "creado_en",
            opciones: { ascending: false }
        });
    });

    test("MEM-04: consulta los perfiles relacionados", async () => {
        await window.__adminMembershipsApi.cargar();

        expect(
            consultas.some(c => c.tabla === "profiles")
        ).toBe(true);
    });

    test("MEM-05: consulta los usuarios mediante sus IDs", async () => {
        await window.__adminMembershipsApi.cargar();

        const consulta = consultas.find(
            c => c.tabla === "profiles"
        );

        expect(consulta.filtroIn).toEqual({
            columna: "id",
            valores: ["u1", "u2", "u3", "u4"]
        });
    });

    test("MEM-06: relaciona cada membresía con el nombre del usuario", async () => {
        await window.__adminMembershipsApi.cargar();

        const datos = window.__adminMembershipsApi.obtenerDatos();

        expect(datos.find(m => m.id === 1).nombreUsuario).toBe("Ana Pérez");
        expect(datos.find(m => m.id === 2).nombreUsuario).toBe("Luis Gómez");
    });

    test("MEM-07: asigna Usuario no disponible cuando no encuentra el perfil", async () => {
        configurarSupabase({
            suscripciones: {
                data: [membresiasPrueba[0]],
                error: null
            },
            profiles: {
                data: [],
                error: null
            }
        });

        await window.__adminMembershipsApi.cargar();

        expect(
            window.__adminMembershipsApi.obtenerDatos()[0].nombreUsuario
        ).toBe("Usuario no disponible");
    });

    test("MEM-08: no consulta perfiles cuando no existen membresías", async () => {
        configurarSupabase({
            suscripciones: {
                data: [],
                error: null
            }
        });

        await window.__adminMembershipsApi.cargar();

        expect(
            consultas.some(c => c.tabla === "profiles")
        ).toBe(false);

        expect(
            window.__adminMembershipsApi.obtenerDatos()
        ).toHaveLength(0);
    });

    // --------------------------------------------------
    // MEM-09 a MEM-16: vigencia por fechas
    // --------------------------------------------------

    test("MEM-09: considera vigente una membresía activa dentro de sus fechas", async () => {
        configurarSupabase({
            suscripciones: {
                data: [{
                    ...membresiasPrueba[0],
                    fecha_inicio: fechaPasada,
                    fecha_fin: fechaFutura
                }],
                error: null
            },
            profiles: {
                data: [usuariosPrueba[0]],
                error: null
            }
        });

        await window.__adminMembershipsApi.cargar();

        expect(
            window.__adminMembershipsApi.obtenerDatos()[0].vigentePorFechas
        ).toBe(true);
    });

    test("MEM-10: considera no vigente una membresía cuya fecha de inicio es futura", async () => {
        configurarSupabase({
            suscripciones: {
                data: [{
                    ...membresiasPrueba[0],
                    fecha_inicio: fechaFutura,
                    fecha_fin: fechaMuyFutura
                }],
                error: null
            },
            profiles: {
                data: [usuariosPrueba[0]],
                error: null
            }
        });

        await window.__adminMembershipsApi.cargar();

        expect(
            window.__adminMembershipsApi.obtenerDatos()[0].vigentePorFechas
        ).toBe(false);
    });

    test("MEM-11: considera no vigente una membresía cuya fecha de vencimiento ya pasó", async () => {
        configurarSupabase({
            suscripciones: {
                data: [{
                    ...membresiasPrueba[0],
                    fecha_inicio: fechaPasada,
                    fecha_fin: fechaPasada
                }],
                error: null
            },
            profiles: {
                data: [usuariosPrueba[0]],
                error: null
            }
        });

        await window.__adminMembershipsApi.cargar();

        expect(
            window.__adminMembershipsApi.obtenerDatos()[0].vigentePorFechas
        ).toBe(false);
    });

    test("MEM-12: considera no vigente una membresía pendiente aunque sus fechas estén dentro del período", async () => {
        configurarSupabase({
            suscripciones: {
                data: [{
                    ...membresiasPrueba[0],
                    estado: "pendiente"
                }],
                error: null
            },
            profiles: {
                data: [usuariosPrueba[0]],
                error: null
            }
        });

        await window.__adminMembershipsApi.cargar();

        expect(
            window.__adminMembershipsApi.obtenerDatos()[0].vigentePorFechas
        ).toBe(false);
    });

    test("MEM-13: considera no vigente una membresía cancelada aunque sus fechas sean válidas", async () => {
        configurarSupabase({
            suscripciones: {
                data: [{
                    ...membresiasPrueba[0],
                    estado: "cancelada"
                }],
                error: null
            },
            profiles: {
                data: [usuariosPrueba[0]],
                error: null
            }
        });

        await window.__adminMembershipsApi.cargar();

        expect(
            window.__adminMembershipsApi.obtenerDatos()[0].vigentePorFechas
        ).toBe(false);
    });

    test("MEM-14: considera no vigente una membresía sin fecha de inicio", async () => {
        configurarSupabase({
            suscripciones: {
                data: [{
                    ...membresiasPrueba[0],
                    fecha_inicio: null
                }],
                error: null
            },
            profiles: {
                data: [usuariosPrueba[0]],
                error: null
            }
        });

        await window.__adminMembershipsApi.cargar();

        expect(
            window.__adminMembershipsApi.obtenerDatos()[0].vigentePorFechas
        ).toBe(false);
    });

    test("MEM-15: considera no vigente una membresía sin fecha de vencimiento", async () => {
        configurarSupabase({
            suscripciones: {
                data: [{
                    ...membresiasPrueba[0],
                    fecha_fin: null
                }],
                error: null
            },
            profiles: {
                data: [usuariosPrueba[0]],
                error: null
            }
        });

        await window.__adminMembershipsApi.cargar();

        expect(
            window.__adminMembershipsApi.obtenerDatos()[0].vigentePorFechas
        ).toBe(false);
    });

    test("MEM-16: conserva la membresía aunque el perfil relacionado no exista", async () => {
        configurarSupabase({
            suscripciones: {
                data: [membresiasPrueba[0]],
                error: null
            },
            profiles: {
                data: [],
                error: null
            }
        });

        await window.__adminMembershipsApi.cargar();

        expect(
            window.__adminMembershipsApi.obtenerDatos()
        ).toHaveLength(1);
    });

    // --------------------------------------------------
    // MEM-17 a MEM-21: indicadores
    // --------------------------------------------------

    test("MEM-17: calcula el total de membresías", () => {
        window.__adminMembershipsApi.actualizarIndicadores();

        expect(
            document.getElementById("totalMembresiasAdmin").textContent
        ).toBe("4");
    });

    test("MEM-18: calcula las membresías activas por estado", () => {
        window.__adminMembershipsApi.actualizarIndicadores();

        expect(
            document.getElementById("membresiasActivasAdmin").textContent
        ).toBe("1");
    });

    test("MEM-19: calcula las membresías pendientes por estado", () => {
        window.__adminMembershipsApi.actualizarIndicadores();

        expect(
            document.getElementById("membresiasPendientesAdmin").textContent
        ).toBe("1");
    });

    test("MEM-20: calcula las membresías vencidas por estado", () => {
        window.__adminMembershipsApi.actualizarIndicadores();

        expect(
            document.getElementById("membresiasVencidasAdmin").textContent
        ).toBe("1");
    });

    test("MEM-21: calcula las membresías canceladas por estado", () => {
        window.__adminMembershipsApi.actualizarIndicadores();

        expect(
            document.getElementById("membresiasCanceladasAdmin").textContent
        ).toBe("1");
    });

    // --------------------------------------------------
    // MEM-22 a MEM-27: renderizado y filtros
    // --------------------------------------------------

    test("MEM-22: muestra todas las membresías con los filtros en todos", () => {
        window.__adminMembershipsApi.renderizar();

        expect(
            document.querySelectorAll("#cuerpoMembresiasAdmin tr")
        ).toHaveLength(4);
    });

    test("MEM-23: muestra el nombre del usuario en la tabla", () => {
        window.__adminMembershipsApi.renderizar();

        expect(
            document.getElementById("cuerpoMembresiasAdmin").textContent
        ).toContain("Ana Pérez");
    });

    test("MEM-24: muestra el plan quincenal correctamente", () => {
        window.__adminMembershipsApi.renderizar();

        expect(
            document.getElementById("cuerpoMembresiasAdmin").textContent
        ).toContain("Quincenal");
    });

    test("MEM-25: filtra las membresías por estado", () => {
        document.getElementById(
            "filtroEstadoMembresiasAdmin"
        ).value = "activa";

        window.__adminMembershipsApi.renderizar();

        expect(
            document.querySelectorAll("#cuerpoMembresiasAdmin tr")
        ).toHaveLength(1);

        expect(
            document.getElementById("cuerpoMembresiasAdmin").textContent
        ).toContain("Ana Pérez");
    });

    test("MEM-26: filtra las membresías por plan", () => {
        document.getElementById(
            "filtroPlanMembresiasAdmin"
        ).value = "mensual";

        window.__adminMembershipsApi.renderizar();

        expect(
            document.querySelectorAll("#cuerpoMembresiasAdmin tr")
        ).toHaveLength(2);
    });

    test("MEM-27: combina los filtros de estado y plan", () => {
        document.getElementById(
            "filtroEstadoMembresiasAdmin"
        ).value = "pendiente";

        document.getElementById(
            "filtroPlanMembresiasAdmin"
        ).value = "mensual";

        window.__adminMembershipsApi.renderizar();

        expect(
            document.querySelectorAll("#cuerpoMembresiasAdmin tr")
        ).toHaveLength(1);

        expect(
            document.getElementById("cuerpoMembresiasAdmin").textContent
        ).toContain("Luis Gómez");
    });

    // --------------------------------------------------
    // MEM-28 a MEM-31: estados vacíos y errores
    // --------------------------------------------------

    test("MEM-28: muestra mensaje cuando no hay membresías registradas", () => {
        establecerMembresias([]);

        window.__adminMembershipsApi.renderizar();

        expect(
            document.getElementById("mensajeMembresiasAdmin").textContent
        ).toContain("Todavía no hay membresías registradas");

        expect(
            document.getElementById("tablaMembresiasAdmin").classList
        ).toContain("d-none");
    });

    test("MEM-29: muestra mensaje cuando los filtros no encuentran resultados", () => {
        document.getElementById(
            "filtroEstadoMembresiasAdmin"
        ).value = "cancelada";

        document.getElementById(
            "filtroPlanMembresiasAdmin"
        ).value = "mensual";

        window.__adminMembershipsApi.renderizar();

        expect(
            document.getElementById("mensajeMembresiasAdmin").textContent
        ).toContain("No hay membresías para los filtros seleccionados");
    });

    test("MEM-30: maneja error al consultar suscripciones", async () => {
        configurarSupabase({
            suscripciones: {
                data: null,
                error: { message: "Error de suscripciones" }
            }
        });

        await window.__adminMembershipsApi.cargar();

        expect(consoleError).toHaveBeenCalled();
        expect(
            document.getElementById("mensajeMembresiasAdmin").textContent
        ).toContain("No se pudieron cargar las membresías");
    });

    test("MEM-31: maneja error al consultar perfiles", async () => {
        configurarSupabase({
            suscripciones: {
                data: [membresiasPrueba[0]],
                error: null
            },
            profiles: {
                data: null,
                error: { message: "Error de perfiles" }
            }
        });

        await window.__adminMembershipsApi.cargar();

        expect(consoleError).toHaveBeenCalled();
        expect(
            document.getElementById("mensajeMembresiasAdmin").textContent
        ).toContain("No se pudieron cargar las membresías");
    });

    // --------------------------------------------------
    // MEM-32 a MEM-36: detalle y eventos
    // --------------------------------------------------

    test("MEM-32: muestra el detalle de una membresía existente", () => {
        window.__adminMembershipsApi.mostrarDetalle(1);

        expect(
            document.getElementById("contenidoDetalleMembresiaAdmin").textContent
        ).toContain("Ana Pérez");

        expect(modalShow).toHaveBeenCalled();
    });

    test("MEM-33: muestra la duración de 15 días para el plan quincenal", () => {
        window.__adminMembershipsApi.mostrarDetalle(1);

        expect(
            document.getElementById("contenidoDetalleMembresiaAdmin").textContent
        ).toContain("15 días");
    });

    test("MEM-34: muestra la duración de 30 días para el plan mensual", () => {
        window.__adminMembershipsApi.mostrarDetalle(2);

        expect(
            document.getElementById("contenidoDetalleMembresiaAdmin").textContent
        ).toContain("30 días");
    });

    test("MEM-35: no abre el detalle si la membresía no existe", () => {
        window.__adminMembershipsApi.mostrarDetalle(999);

        expect(modalShow).not.toHaveBeenCalled();
    });

    test("MEM-36: inicializa los eventos de los filtros y del detalle", () => {
        window.__adminMembershipsApi.inicializarEventos();

        expect(
            document.getElementById("filtroEstadoMembresiasAdmin")
                .dataset.eventoInicializado
        ).toBe("true");

        expect(
            document.getElementById("filtroPlanMembresiasAdmin")
                .dataset.eventoInicializado
        ).toBe("true");

        expect(
            document.getElementById("cuerpoMembresiasAdmin")
                .dataset.eventoInicializado
        ).toBe("true");
    });

    // --------------------------------------------------
    // MEM-37 a MEM-40: eventos y auxiliares
    // --------------------------------------------------

    test("MEM-37: el evento change del filtro de estado actualiza la tabla", () => {
        window.__adminMembershipsApi.inicializarEventos();

        const filtro = document.getElementById(
            "filtroEstadoMembresiasAdmin"
        );

        filtro.value = "activa";
        filtro.dispatchEvent(new window.Event("change"));

        expect(
            document.querySelectorAll("#cuerpoMembresiasAdmin tr")
        ).toHaveLength(1);
    });

    test("MEM-38: el evento change del filtro de plan actualiza la tabla", () => {
        window.__adminMembershipsApi.inicializarEventos();

        const filtro = document.getElementById(
            "filtroPlanMembresiasAdmin"
        );

        filtro.value = "quincenal";
        filtro.dispatchEvent(new window.Event("change"));

        expect(
            document.querySelectorAll("#cuerpoMembresiasAdmin tr")
        ).toHaveLength(2);
    });

    test("MEM-39: el botón Ver detalle abre la membresía correspondiente", () => {
        window.__adminMembershipsApi.renderizar();
        window.__adminMembershipsApi.inicializarEventos();

        const boton = document.querySelector(
            '[data-ver-membresia="1"]'
        );

        boton.dispatchEvent(new window.MouseEvent("click", {
            bubbles: true
        }));

        expect(modalShow).toHaveBeenCalled();

        expect(
            document.getElementById("contenidoDetalleMembresiaAdmin").textContent
        ).toContain("Ana Pérez");
    });

    test("MEM-40: no duplica la inicialización de eventos", () => {
        const cuerpo = document.getElementById(
            "cuerpoMembresiasAdmin"
        );

        const addEventListenerSpy = jest.spyOn(
            cuerpo,
            "addEventListener"
        );

        window.__adminMembershipsApi.inicializarEventos();
        window.__adminMembershipsApi.inicializarEventos();

        expect(addEventListenerSpy).toHaveBeenCalledTimes(1);
    });
});
