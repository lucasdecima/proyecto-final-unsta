
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

describe("Gestión de encuestas - Panel administrativo", () => {
    let dom;
    let window;
    let document;
    let consultas;
    let respuestas;
    let modalShow;
    let consoleError;

    const encuestasPrueba = [
        {
            id: 1,
            viaje_id: 101,
            usuario_id: "u1",
            calificacion_general: 5,
            estado_bicicleta: 4,
            experiencia_estacion: 5,
            comentario: "Muy buena experiencia",
            estado: "respondida",
            fecha_creacion: "2026-11-10T10:00:00Z",
            fecha_respuesta: "2026-11-10T11:00:00Z"
        },
        {
            id: 2,
            viaje_id: 102,
            usuario_id: "u2",
            calificacion_general: null,
            estado_bicicleta: null,
            experiencia_estacion: null,
            comentario: null,
            estado: "pendiente",
            fecha_creacion: "2026-11-11T10:00:00Z",
            fecha_respuesta: null
        },
        {
            id: 3,
            viaje_id: 103,
            usuario_id: "u1",
            calificacion_general: 3,
            estado_bicicleta: 4,
            experiencia_estacion: 3,
            comentario: "<script>alert('x')</script>",
            estado: "respondida",
            fecha_creacion: "2026-11-12T10:00:00Z",
            fecha_respuesta: "2026-11-12T11:00:00Z"
        }
    ];

    const usuariosPrueba = [
        { id: "u1", nombre: "Ana Pérez" },
        { id: "u2", nombre: "Juan López" }
    ];

    const viajesPrueba = [
        { id: 101, bicicleta_id: 10 },
        { id: 102, bicicleta_id: 20 },
        { id: 103, bicicleta_id: 10 }
    ];

    const bicicletasPrueba = [
        { id: 10, codigo: "PB-001" },
        { id: 20, codigo: "PB-002" }
    ];

    function configurarSupabase(nuevasRespuestas = {}) {
        respuestas = {
            encuestas_satisfaccion: {
                data: encuestasPrueba,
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
            bicicletas: {
                data: bicicletasPrueba,
                error: null
            },
            ...nuevasRespuestas
        };

        consultas = [];

        window.supabaseClient = {
            from: jest.fn(tabla => {
                const consulta = {
                    tabla,
                    columnas: null,
                    orden: null,
                    filtroIn: null
                };

                consultas.push(consulta);

                const respuesta = respuestas[tabla] ?? {
                    data: [],
                    error: null
                };

                const builder = {
                    select: jest.fn(columnas => {
                        consulta.columnas = columnas;
                        return builder;
                    }),

                    order: jest.fn((columna, opciones) => {
                        consulta.orden = { columna, opciones };
                        return builder;
                    }),

                    in: jest.fn((columna, valores) => {
                        consulta.filtroIn = { columna, valores };
                        return builder;
                    }),

                    then: (resolve, reject) =>
                        Promise.resolve(respuesta).then(resolve, reject)
                };

                return builder;
            })
        };
    }

    function establecerEncuestas(encuestas) {
        window.__adminSurveysApi.establecerDatos(encuestas);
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

        // Elementos necesarios para aislar las pruebas de esta sección.
        const elementos = {
            mensajeEncuestasAdmin: "div",
            tablaEncuestasAdmin: "table",
            cuerpoEncuestasAdmin: "tbody",
            filtroEstadoEncuestasAdmin: "select",
            totalEncuestasAdmin: "span",
            encuestasRespondidasAdmin: "span",
            encuestasPendientesAdmin: "span",
            promedioEncuestasAdmin: "span",
            tasaRespuestaEncuestasAdmin: "span",
            contenidoDetalleEncuestaAdmin: "div",
            modalDetalleEncuestaAdmin: "div"
        };

        Object.entries(elementos).forEach(([id, tag]) => {
            if (!document.getElementById(id)) {
                const elemento = document.createElement(tag);
                elemento.id = id;
                document.body.appendChild(elemento);
            }
        });

        const filtro = document.getElementById(
            "filtroEstadoEncuestasAdmin"
        );

        filtro.innerHTML = `
            <option value="todas">Todas</option>
            <option value="respondida">Respondidas</option>
            <option value="pendiente">Pendientes</option>
        `;

        filtro.value = "todas";

        modalShow = jest.fn();

        window.bootstrap = {
            Modal: {
                getOrCreateInstance: () => ({
                    show: modalShow,
                    hide: jest.fn()
                })
            }
        };

        // Evitar la inicialización completa del panel.
        const addEventListenerOriginal =
            document.addEventListener.bind(document);

        document.addEventListener = (tipo, listener, opciones) => {
            if (tipo === "DOMContentLoaded") return;

            return addEventListenerOriginal(tipo, listener, opciones);
        };

        window.eval(`
            ${adminCode}

            window.__adminSurveysApi = {
                establecerDatos: datos => {
                    encuestasAdminCache = datos;
                },
                obtenerDatos: () => encuestasAdminCache,
                cargar: cargarEncuestasAdmin,
                actualizarIndicadores: actualizarIndicadoresEncuestasAdmin,
                renderizar: renderizarEncuestasAdmin,
                mostrarDetalle: mostrarDetalleEncuestaAdmin,
                inicializarEventos: inicializarEventosEncuestasAdmin,
                escapar: escaparTextoEncuestaAdmin,
                formatearFecha: formatearFechaEncuestaAdmin
            };
        `);

        configurarSupabase();

        consoleError = jest
            .spyOn(window.console, "error")
            .mockImplementation(() => {});
    });

    afterEach(() => {
        dom.window.close();
        jest.restoreAllMocks();
    });

    // --------------------------------------------------
    // ENC-01 a ENC-07: carga de información
    // --------------------------------------------------

    test("ENC-01: consulta las encuestas de satisfacción", async () => {
        await window.__adminSurveysApi.cargar();

        expect(consultas.some(
            c => c.tabla === "encuestas_satisfaccion"
        )).toBe(true);
    });

    test("ENC-02: solicita las columnas necesarias de las encuestas", async () => {
        await window.__adminSurveysApi.cargar();

        const consulta = consultas.find(
            c => c.tabla === "encuestas_satisfaccion"
        );

        expect(consulta.columnas.replace(/\s+/g, " ").trim()).toBe(
            "id, viaje_id, usuario_id, calificacion_general, estado_bicicleta, experiencia_estacion, comentario, estado, fecha_creacion, fecha_respuesta"
        );
    });

    test("ENC-03: ordena las encuestas por fecha de creación descendente", async () => {
        await window.__adminSurveysApi.cargar();

        const consulta = consultas.find(
            c => c.tabla === "encuestas_satisfaccion"
        );

        expect(consulta.orden).toEqual({
            columna: "fecha_creacion",
            opciones: { ascending: false }
        });
    });

    test("ENC-04: consulta usuarios y viajes relacionados", async () => {
        await window.__adminSurveysApi.cargar();

        expect(consultas.map(c => c.tabla)).toEqual(
            expect.arrayContaining([
                "profiles",
                "viajes"
            ])
        );
    });

    test("ENC-05: consulta bicicletas relacionadas con los viajes", async () => {
        await window.__adminSurveysApi.cargar();

        expect(consultas.some(
            c => c.tabla === "bicicletas"
        )).toBe(true);
    });

    test("ENC-06: relaciona cada encuesta con el nombre del usuario", async () => {
        await window.__adminSurveysApi.cargar();

        const datos = window.__adminSurveysApi.obtenerDatos();

        expect(datos[0].nombreUsuario).toBe("Ana Pérez");
        expect(datos[1].nombreUsuario).toBe("Juan López");
    });

    test("ENC-07: relaciona cada encuesta con el código de bicicleta", async () => {
        await window.__adminSurveysApi.cargar();

        const datos = window.__adminSurveysApi.obtenerDatos();

        expect(datos[0].bicicleta).toBe("PB-001");
        expect(datos[1].bicicleta).toBe("PB-002");
    });

    // --------------------------------------------------
    // ENC-08 a ENC-10: datos faltantes y errores
    // --------------------------------------------------

    test("ENC-08: maneja una respuesta sin encuestas", async () => {
        configurarSupabase({
            encuestas_satisfaccion: {
                data: [],
                error: null
            }
        });

        await window.__adminSurveysApi.cargar();

        expect(window.__adminSurveysApi.obtenerDatos()).toEqual([]);

        expect(
            document.getElementById("mensajeEncuestasAdmin").textContent
        ).toContain("Todavía no hay encuestas registradas.");
    });

    test("ENC-09: informa un error al consultar encuestas", async () => {
        configurarSupabase({
            encuestas_satisfaccion: {
                data: null,
                error: { message: "Error de encuestas" }
            }
        });

        await window.__adminSurveysApi.cargar();

        expect(
            document.getElementById("mensajeEncuestasAdmin").textContent
        ).toContain("No se pudieron cargar las encuestas");

        expect(consoleError).toHaveBeenCalled();
    });

    test("ENC-10: informa un error al consultar usuarios relacionados", async () => {
        configurarSupabase({
            profiles: {
                data: null,
                error: { message: "Error de usuarios" }
            }
        });

        await window.__adminSurveysApi.cargar();

        expect(
            document.getElementById("mensajeEncuestasAdmin").textContent
        ).toContain("No se pudieron cargar las encuestas");
    });

    // --------------------------------------------------
    // ENC-11 a ENC-14: indicadores
    // --------------------------------------------------

    test("ENC-11: calcula el total de encuestas", () => {
        window.__adminSurveysApi.actualizarIndicadores(encuestasPrueba);

        expect(
            document.getElementById("totalEncuestasAdmin").textContent
        ).toBe("3");
    });

    test("ENC-12: cuenta encuestas respondidas y pendientes", () => {
        window.__adminSurveysApi.actualizarIndicadores(encuestasPrueba);

        expect(
            document.getElementById("encuestasRespondidasAdmin").textContent
        ).toBe("2");

        expect(
            document.getElementById("encuestasPendientesAdmin").textContent
        ).toBe("1");
    });

    test("ENC-13: calcula el promedio solo con encuestas respondidas calificadas", () => {
        window.__adminSurveysApi.actualizarIndicadores(encuestasPrueba);

        expect(
            document.getElementById("promedioEncuestasAdmin").textContent
        ).toBe("4,00/5");
    });

    test("ENC-14: calcula la tasa de respuesta sobre el total", () => {
        window.__adminSurveysApi.actualizarIndicadores(encuestasPrueba);

        expect(
            document.getElementById("tasaRespuestaEncuestasAdmin").textContent
        ).toBe("66,67%");
    });

    // --------------------------------------------------
    // ENC-15 a ENC-20: filtros y renderizado
    // --------------------------------------------------

    test("ENC-15: muestra todas las encuestas", () => {
        establecerEncuestas(encuestasPrueba);

        window.__adminSurveysApi.renderizar();

        expect(
            document.getElementById("cuerpoEncuestasAdmin").children
        ).toHaveLength(3);
    });

    test("ENC-16: filtra solamente encuestas respondidas", () => {
        establecerEncuestas(encuestasPrueba);

        document.getElementById(
            "filtroEstadoEncuestasAdmin"
        ).value = "respondida";

        window.__adminSurveysApi.renderizar();

        expect(
            document.getElementById("cuerpoEncuestasAdmin").children
        ).toHaveLength(2);
    });

    test("ENC-17: filtra solamente encuestas pendientes", () => {
        establecerEncuestas(encuestasPrueba);

        document.getElementById(
            "filtroEstadoEncuestasAdmin"
        ).value = "pendiente";

        window.__adminSurveysApi.renderizar();

        expect(
            document.getElementById("cuerpoEncuestasAdmin").children
        ).toHaveLength(1);
    });

    test("ENC-18: muestra un mensaje cuando el filtro no tiene resultados", () => {
        establecerEncuestas(encuestasPrueba);

        document.getElementById(
            "filtroEstadoEncuestasAdmin"
        ).value = "inexistente";

        window.__adminSurveysApi.renderizar();

        expect(
            document.getElementById("mensajeEncuestasAdmin").textContent
        ).toContain("No hay encuestas para el filtro seleccionado.");
    });

    test("ENC-19: muestra el estado de cada encuesta", () => {
        establecerEncuestas(encuestasPrueba);

        window.__adminSurveysApi.renderizar();

        const contenido = document.getElementById(
            "cuerpoEncuestasAdmin"
        ).textContent;

        expect(contenido).toContain("Respondida");
        expect(contenido).toContain("Pendiente");
    });

    
test("ENC-20: muestra el nombre y la bicicleta en el listado", () => {
    establecerEncuestas([
        {
            ...encuestasPrueba[0],
            nombreUsuario: "Ana Pérez",
            bicicleta: "PB-001"
        },
        {
            ...encuestasPrueba[1],
            nombreUsuario: "Juan López",
            bicicleta: "PB-002"
        },
        {
            ...encuestasPrueba[2],
            nombreUsuario: "Ana Pérez",
            bicicleta: "PB-001"
        }
    ]);

    window.__adminSurveysApi.renderizar();

    const contenido = document.getElementById(
        "cuerpoEncuestasAdmin"
    ).textContent;

    expect(contenido).toContain("Ana Pérez");
    expect(contenido).toContain("PB-001");
});


    // --------------------------------------------------
    // ENC-21 a ENC-25: detalle
    // --------------------------------------------------

test("ENC-21: muestra el detalle de una encuesta respondida", () => {
    establecerEncuestas([
        {
            ...encuestasPrueba[0],
            nombreUsuario: "Ana Pérez",
            bicicleta: "PB-001"
        }
    ]);

    window.__adminSurveysApi.mostrarDetalle(1);

    const contenido = document.getElementById(
        "contenidoDetalleEncuestaAdmin"
    ).textContent;

    expect(contenido).toContain("Ana Pérez");
    expect(contenido).toContain("PB-001");
    expect(contenido).toContain("5/5");
    expect(modalShow).toHaveBeenCalled();
});


    test("ENC-22: muestra el comentario de una encuesta respondida", () => {
        establecerEncuestas(encuestasPrueba);

        window.__adminSurveysApi.mostrarDetalle(1);

        expect(
            document.getElementById("contenidoDetalleEncuestaAdmin").textContent
        ).toContain("Muy buena experiencia");
    });

    test("ENC-23: muestra que una encuesta pendiente todavía no fue respondida", () => {
        establecerEncuestas(encuestasPrueba);

        window.__adminSurveysApi.mostrarDetalle(2);

        expect(
            document.getElementById("contenidoDetalleEncuestaAdmin").textContent
        ).toContain("Esta encuesta todavía no fue respondida.");
    });

test("ENC-24: muestra sin respuesta cuando una calificación es nula", () => {
    establecerEncuestas([
        {
            ...encuestasPrueba[0],
            nombreUsuario: "Ana Pérez",
            bicicleta: "PB-001",
            estado: "respondida",
            calificacion_general: null
        }
    ]);

    window.__adminSurveysApi.mostrarDetalle(1);

    expect(
        document.getElementById("contenidoDetalleEncuestaAdmin").textContent
    ).toContain("Sin respuesta");
});

    test("ENC-25: no abre el detalle si la encuesta no existe", () => {
        establecerEncuestas(encuestasPrueba);

        window.__adminSurveysApi.mostrarDetalle(999);

        expect(modalShow).not.toHaveBeenCalled();
    });

    // --------------------------------------------------
    // ENC-26 a ENC-29: seguridad y formato
    // --------------------------------------------------

    test("ENC-26: escapa texto HTML potencialmente malicioso", () => {
        const resultado = window.__adminSurveysApi.escapar(
            "<script>alert('x')</script>"
        );

        expect(resultado).not.toContain("<script>");
        expect(resultado).toContain("&lt;script&gt;");
    });

    test("ENC-27: protege el comentario malicioso en el detalle", () => {
        establecerEncuestas(encuestasPrueba);

        window.__adminSurveysApi.mostrarDetalle(3);

        const contenido = document.getElementById(
            "contenidoDetalleEncuestaAdmin"
        );

        expect(contenido.querySelector("script")).toBeNull();
        expect(contenido.innerHTML).toContain("&lt;script&gt;");
    });

    test("ENC-28: devuelve No disponible para una fecha vacía", () => {
        expect(
            window.__adminSurveysApi.formatearFecha(null)
        ).toBe("No disponible");
    });

    test("ENC-29: formatea una fecha válida", () => {
        const resultado = window.__adminSurveysApi.formatearFecha(
            "2026-11-10T10:00:00Z"
        );

        expect(resultado).not.toBe("No disponible");
        expect(resultado).toContain("2026");
    });

    // --------------------------------------------------
    // ENC-30 a ENC-32: eventos
    // --------------------------------------------------

    test("ENC-30: inicializa el evento change del filtro", () => {
        establecerEncuestas(encuestasPrueba);

        window.__adminSurveysApi.inicializarEventos();

        const filtro = document.getElementById(
            "filtroEstadoEncuestasAdmin"
        );

        expect(filtro.dataset.eventoInicializado).toBe("true");
    });

    test("ENC-31: evita registrar eventos duplicados", () => {
        window.__adminSurveysApi.inicializarEventos();
        window.__adminSurveysApi.inicializarEventos();

        expect(
            document.getElementById(
                "filtroEstadoEncuestasAdmin"
            ).dataset.eventoInicializado
        ).toBe("true");

        expect(
            document.getElementById(
                "cuerpoEncuestasAdmin"
            ).dataset.eventoInicializado
        ).toBe("true");
    });

    test("ENC-32: permite abrir el detalle desde el botón del listado", () => {
        establecerEncuestas(encuestasPrueba);

        window.__adminSurveysApi.renderizar();
        window.__adminSurveysApi.inicializarEventos();

        const boton = document.querySelector("[data-ver-encuesta='1']");

        boton.click();

        expect(modalShow).toHaveBeenCalled();
    });
});
