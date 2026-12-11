
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

describe("Panel general y navegación administrativa", () => {
    let dom;
    let window;
    let document;
    let consultas;
    let respuestas;
    let consoleError;

    const idsIndicadores = [
        "totalUsuariosAdmin",
        "totalBicicletasAdmin",
        "totalEncuestasRecibidasAdmin",
        "totalEncuestasRespondidasResumenAdmin",
        "totalEncuestasPendientesAdmin",
        "promedioSatisfaccionAdmin",
        "totalAdminsAdmin",
        "totalUsuariosComunesAdmin",
        "totalMembresiasActivasAdmin",
        "totalBicicletasDetalleAdmin",
        "bicicletasDisponiblesAdmin",
        "bicicletasAlquiladasAdmin"
    ];

    const secciones = [
        "resumen",
        "reportes",
        "encuestas",
        "usuarios",
        "membresias",
        "bicicletas",
        "estaciones",
        "viajes"
    ];

    function crearHTML() {
        return `
            <!DOCTYPE html>
            <html>
            <body>
                        <select id="filtroEstadoEstacionesAdmin">
                <option value="todos">Todos</option>
            </select>

            <table>
                <tbody id="cuerpoEstacionesAdmin"></tbody>
            </table>

            <div id="mensajeEstacionesAdmin" class="alert d-none"></div>

            <div id="totalEstacionesListadoAdmin"></div>
            <div id="estacionesActivasListadoAdmin"></div>
            <div id="bicicletasDisponiblesEstacionesAdmin"></div>
            <div id="capacidadTotalEstacionesAdmin"></div>
            <div id="cantidadEstacionesListadoAdmin"></div>

            <select id="filtroEstadoEstacionesAdmin">
                <option value="todas">Todas</option>
                <option value="activas">Activas</option>
                <option value="inactivas">Inactivas</option>
            </select>

            <table id="tablaEstacionesAdmin" class="d-none">
                <tbody id="cuerpoEstacionesAdmin"></tbody>
            </table>
                <div id="nombreAdministrador"></div>
                <div id="adminContenido"></div>

                ${idsIndicadores.map(id =>
                    `<span id="${id}"></span>`
                ).join("")}

                <nav>
                    ${secciones.map(seccion => `
                        <button
                            data-admin-section="${seccion}"
                        >${seccion}</button>
                    `).join("")}
                </nav>

                ${secciones.map(seccion => `
                    <section
                        data-admin-view="${seccion}"
                        class="d-none"
                    ></section>
                `).join("")}
            </body>
            </html>
        `;
    }

    function respuestaIndicadores() {
        return [
            { data: null, count: 20, error: null }, // perfiles
            { data: null, count: 30, error: null }, // bicicletas
            {
                data: [
                    { calificacion_general: 5 },
                    { calificacion_general: 4 },
                    { calificacion_general: 3 },
                    { calificacion_general: null }
                ],
                count: 4,
                error: null
            },
            { data: null, count: 6, error: null }, // pendientes
            { data: null, count: 10, error: null }, // recibidas
            { data: null, count: 2, error: null }, // admins
            { data: null, count: 18, error: null }, // usuarios
            { data: null, count: 12, error: null }, // membresías
            { data: null, count: 25, error: null }, // disponibles
            { data: null, count: 5, error: null }, // alquiladas
            { data: null, count: 7, error: null } // estaciones activas
        ];
    }

    function configurarSupabase(resultados = respuestaIndicadores()) {
        consultas = [];
        respuestas = [...resultados];

        window.supabaseClient = {
            from: jest.fn(tabla => {
                const consulta = {
                    tabla,
                    columnas: null,
                    opciones: null,
                    filtros: []
                };

                consultas.push(consulta);

                const resultado = respuestas.shift() ?? {
                    data: null,
                    count: null,
                    error: null
                };

                const builder = {
                    select: jest.fn((columnas, opciones) => {
                        consulta.columnas = columnas;
                        consulta.opciones = opciones;
                        return builder;
                    }),

                    eq: jest.fn((columna, valor) => {
                        consulta.filtros.push({ columna, valor });
                        return builder;
                    }),

                    then: (resolve, reject) =>
                        Promise.resolve(resultado).then(resolve, reject)
                };

                return builder;
            })
        };
    }

    function obtenerAPI() {
        const jsPath = path.join(__dirname, "../js/admin.js");
        const adminCode = fs.readFileSync(jsPath, "utf8");

        window.eval(`
            ${adminCode}

            window.__adminDashboardApi = {
                cargarIndicadores: cargarIndicadoresAdmin,
                inicializarNavegacion: inicializarNavegacionAdmin,
                mostrarSeccion: mostrarSeccionAdmin
            };
        `);

        return window.__adminDashboardApi;
    }

 beforeEach(() => {
    dom = new JSDOM(crearHTML(), {
        runScripts: "outside-only",
        url: "http://localhost/admin.html"
    });

    window = dom.window;
    document = window.document;

    window.scrollTo = jest.fn();

    // Evitar la inicialización real del panel administrativo.
    const addEventListenerOriginal =
        document.addEventListener.bind(document);

    document.addEventListener = (tipo, listener, opciones) => {
        if (tipo === "DOMContentLoaded") return;

        return addEventListenerOriginal(tipo, listener, opciones);
    };

    configurarSupabase();
    obtenerAPI();

        consoleError = jest
            .spyOn(window.console, "error")
            .mockImplementation(() => {});
    });

    afterEach(() => {
        dom.window.close();
        jest.restoreAllMocks();
    });

    // -----------------------------------------
    // INDICADORES GENERALES
    // -----------------------------------------

    test("DASH-01: consulta los perfiles registrados", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(consultas.some(c =>
            c.tabla === "profiles" &&
            c.columnas === "id" &&
            c.opciones?.count === "exact" &&
            c.opciones?.head === true
        )).toBe(true);
    });

    test("DASH-02: consulta el total de bicicletas", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(consultas.some(c =>
            c.tabla === "bicicletas" &&
            c.columnas === "id" &&
            c.opciones?.head === true &&
            c.filtros.length === 0
        )).toBe(true);
    });

    test("DASH-03: consulta las encuestas respondidas", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(consultas.some(c =>
            c.tabla === "encuestas_satisfaccion" &&
            c.filtros.some(f =>
                f.columna === "estado" &&
                f.valor === "respondida"
            )
        )).toBe(true);
    });

    test("DASH-04: consulta las encuestas pendientes", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(consultas.some(c =>
            c.tabla === "encuestas_satisfaccion" &&
            c.filtros.some(f =>
                f.columna === "estado" &&
                f.valor === "pendiente"
            )
        )).toBe(true);
    });

    test("DASH-05: consulta el total de encuestas recibidas", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        const consultasEncuestas = consultas.filter(c =>
            c.tabla === "encuestas_satisfaccion"
        );

        expect(consultasEncuestas).toHaveLength(3);
    });

    test("DASH-06: consulta los administradores por rol", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(consultas.some(c =>
            c.tabla === "profiles" &&
            c.filtros.some(f =>
                f.columna === "rol" &&
                f.valor === "admin"
            )
        )).toBe(true);
    });

    test("DASH-07: consulta los usuarios comunes por rol", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(consultas.some(c =>
            c.tabla === "profiles" &&
            c.filtros.some(f =>
                f.columna === "rol" &&
                f.valor === "usuario"
            )
        )).toBe(true);
    });

    test("DASH-08: consulta las membresías activas", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(consultas.some(c =>
            c.tabla === "suscripciones" &&
            c.filtros.some(f =>
                f.columna === "estado" &&
                f.valor === "activa"
            )
        )).toBe(true);
    });

    test("DASH-09: consulta las bicicletas disponibles", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(consultas.some(c =>
            c.tabla === "bicicletas" &&
            c.filtros.some(f =>
                f.columna === "estado" &&
                f.valor === "disponible"
            )
        )).toBe(true);
    });

    test("DASH-10: consulta las bicicletas alquiladas", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(consultas.some(c =>
            c.tabla === "bicicletas" &&
            c.filtros.some(f =>
                f.columna === "estado" &&
                f.valor === "alquilada"
            )
        )).toBe(true);
    });

    test("DASH-11: consulta solamente las estaciones activas", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(consultas.some(c =>
            c.tabla === "estaciones" &&
            c.filtros.some(f =>
                f.columna === "activa" &&
                f.valor === true
            )
        )).toBe(true);
    });

    test("DASH-12: ejecuta las once consultas previstas", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(consultas).toHaveLength(11);
    });

    test("DASH-13: muestra el total de usuarios", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(
            document.getElementById("totalUsuariosAdmin").textContent
        ).toBe("20");
    });

    test("DASH-14: suma las cinco bicicletas simuladas al total", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(
            document.getElementById("totalBicicletasAdmin").textContent
        ).toBe("35");

        expect(
            document.getElementById("totalBicicletasDetalleAdmin").textContent
        ).toBe("35");
    });

    test("DASH-15: muestra el total de encuestas recibidas", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(
            document.getElementById("totalEncuestasRecibidasAdmin").textContent
        ).toBe("10");
    });

    test("DASH-16: muestra las encuestas respondidas", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(
            document.getElementById(
                "totalEncuestasRespondidasResumenAdmin"
            ).textContent
        ).toBe("4");
    });

    test("DASH-17: muestra las encuestas pendientes", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(
            document.getElementById("totalEncuestasPendientesAdmin").textContent
        ).toBe("6");
    });

    test("DASH-18: calcula el promedio sin incluir calificaciones nulas", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(
            document.getElementById("promedioSatisfaccionAdmin").textContent
        ).toBe("4.0");
    });

    test("DASH-19: muestra el total de administradores", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(
            document.getElementById("totalAdminsAdmin").textContent
        ).toBe("2");
    });

    test("DASH-20: muestra el total de usuarios comunes", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(
            document.getElementById("totalUsuariosComunesAdmin").textContent
        ).toBe("18");
    });

    test("DASH-21: muestra las membresías activas", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(
            document.getElementById("totalMembresiasActivasAdmin").textContent
        ).toBe("12");
    });

    test("DASH-22: muestra las bicicletas disponibles sin sumar simuladas", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(
            document.getElementById("bicicletasDisponiblesAdmin").textContent
        ).toBe("25");
    });

    test("DASH-23: suma las cinco simuladas a las bicicletas alquiladas", async () => {
        await window.__adminDashboardApi.cargarIndicadores();

        expect(
            document.getElementById("bicicletasAlquiladasAdmin").textContent
        ).toBe("10");
    });

    test("DASH-24: utiliza cero cuando los conteos son nulos", async () => {
        const resultados = respuestaIndicadores().map(r => ({
            ...r,
            count: null
        }));

        resultados[2].data = [];

        configurarSupabase(resultados);

        await window.__adminDashboardApi.cargarIndicadores();

        expect(
            document.getElementById("totalUsuariosAdmin").textContent
        ).toBe("0");

        expect(
            document.getElementById("totalBicicletasAdmin").textContent
        ).toBe("5");

        expect(
            document.getElementById("bicicletasAlquiladasAdmin").textContent
        ).toBe("5");
    });

    test("DASH-25: muestra guion cuando no existen calificaciones válidas", async () => {
        const resultados = respuestaIndicadores();

        resultados[2].data = [
            { calificacion_general: null },
            { calificacion_general: null }
        ];

        configurarSupabase(resultados);

        await window.__adminDashboardApi.cargarIndicadores();

        expect(
            document.getElementById("promedioSatisfaccionAdmin").textContent
        ).toBe("—");
    });

    test("DASH-26: registra el error cuando falla una consulta", async () => {
        const resultados = respuestaIndicadores();

        resultados[0] = {
            data: null,
            count: null,
            error: new Error("Error de prueba")
        };

        configurarSupabase(resultados);

        await window.__adminDashboardApi.cargarIndicadores();

        expect(consoleError).toHaveBeenCalled();
    });

    test("DASH-27: detiene las consultas posteriores al primer error", async () => {
        const resultados = respuestaIndicadores();

        resultados[0] = {
            data: null,
            count: null,
            error: new Error("Error de prueba")
        };

        configurarSupabase(resultados);

        await window.__adminDashboardApi.cargarIndicadores();

        expect(consultas).toHaveLength(1);
    });

    // -----------------------------------------
    // NAVEGACIÓN
    // -----------------------------------------

    test("NAV-01: inicializa la navegación cuando existen botones y secciones", () => {
        window.__adminDashboardApi.inicializarNavegacion();

        expect(
            document.querySelector('[data-admin-view="resumen"]')
                .classList.contains("d-none")
        ).toBe(false);
    });

    test("NAV-02: muestra el resumen al inicializar", () => {
        window.__adminDashboardApi.inicializarNavegacion();

        const resumen = document.querySelector(
            '[data-admin-view="resumen"]'
        );

        expect(resumen.classList.contains("d-none")).toBe(false);
    });

    test("NAV-03: oculta las demás secciones al mostrar resumen", () => {
        window.__adminDashboardApi.mostrarSeccion("resumen");

        const visibles = [
            ...document.querySelectorAll("[data-admin-view]")
        ].filter(s => !s.classList.contains("d-none"));

        expect(visibles).toHaveLength(1);
        expect(visibles[0].dataset.adminView).toBe("resumen");
    });

    test("NAV-04: permite cambiar a la sección de reportes", () => {
        window.__adminDashboardApi.mostrarSeccion("reportes");

        expect(
            document.querySelector('[data-admin-view="reportes"]')
                .classList.contains("d-none")
        ).toBe(false);
    });

    test("NAV-05: permite cambiar a la sección de encuestas", () => {
        window.__adminDashboardApi.mostrarSeccion("encuestas");

        expect(
            document.querySelector('[data-admin-view="encuestas"]')
                .classList.contains("d-none")
        ).toBe(false);
    });

    test("NAV-06: permite cambiar a la sección de usuarios", () => {
        window.__adminDashboardApi.mostrarSeccion("usuarios");

        expect(
            document.querySelector('[data-admin-view="usuarios"]')
                .classList.contains("d-none")
        ).toBe(false);
    });

    test("NAV-07: permite cambiar a la sección de membresías", () => {
        window.__adminDashboardApi.mostrarSeccion("membresias");

        expect(
            document.querySelector('[data-admin-view="membresias"]')
                .classList.contains("d-none")
        ).toBe(false);
    });

    test("NAV-08: permite cambiar a la sección de bicicletas", () => {
        window.__adminDashboardApi.mostrarSeccion("bicicletas");

        expect(
            document.querySelector('[data-admin-view="bicicletas"]')
                .classList.contains("d-none")
        ).toBe(false);
    });

    test("NAV-09: permite cambiar a la sección de estaciones", () => {
        window.__adminDashboardApi.mostrarSeccion("estaciones");

        expect(
            document.querySelector('[data-admin-view="estaciones"]')
                .classList.contains("d-none")
        ).toBe(false);
    });

    test("NAV-10: permite cambiar a la sección de viajes", () => {
        window.__adminDashboardApi.mostrarSeccion("viajes");

        expect(
            document.querySelector('[data-admin-view="viajes"]')
                .classList.contains("d-none")
        ).toBe(false);
    });

    test("NAV-11: oculta todas las secciones excepto la seleccionada", () => {
        window.__adminDashboardApi.mostrarSeccion("bicicletas");

        const visibles = [
            ...document.querySelectorAll("[data-admin-view]")
        ].filter(s => !s.classList.contains("d-none"));

        expect(visibles).toHaveLength(1);
        expect(visibles[0].dataset.adminView).toBe("bicicletas");
    });

    test("NAV-12: activa las clases visuales del botón seleccionado", () => {
        window.__adminDashboardApi.mostrarSeccion("usuarios");

        const boton = document.querySelector(
            '[data-admin-section="usuarios"]'
        );

        expect(boton.classList.contains("btn-success")).toBe(true);
        expect(boton.classList.contains("text-white")).toBe(true);
        expect(boton.classList.contains("btn-light")).toBe(false);
    });

    test("NAV-13: desactiva visualmente los demás botones", () => {
        window.__adminDashboardApi.mostrarSeccion("usuarios");

        const boton = document.querySelector(
            '[data-admin-section="resumen"]'
        );

        expect(boton.classList.contains("btn-success")).toBe(false);
        expect(boton.classList.contains("btn-light")).toBe(true);
    });

    test("NAV-14: asigna aria-current al botón seleccionado", () => {
        window.__adminDashboardApi.mostrarSeccion("viajes");

        const boton = document.querySelector(
            '[data-admin-section="viajes"]'
        );

        expect(boton.getAttribute("aria-current")).toBe("page");
    });

    test("NAV-15: quita aria-current de los botones no seleccionados", () => {
        window.__adminDashboardApi.mostrarSeccion("viajes");

        const boton = document.querySelector(
            '[data-admin-section="resumen"]'
        );

        expect(boton.hasAttribute("aria-current")).toBe(false);
    });

    test("NAV-16: vuelve al inicio de la página al cambiar de sección", () => {
        window.__adminDashboardApi.mostrarSeccion("reportes");

        expect(window.scrollTo).toHaveBeenCalledWith({
            top: 0,
            behavior: "smooth"
        });
    });

    test("NAV-17: informa cuando se solicita una sección inexistente", () => {
        window.__adminDashboardApi.mostrarSeccion("seccion_inexistente");

        expect(consoleError).toHaveBeenCalled();
    });

    test("NAV-18: conserva la sección visible si se solicita una inexistente", () => {
        window.__adminDashboardApi.mostrarSeccion("resumen");

        window.__adminDashboardApi.mostrarSeccion("inexistente");

        expect(
            document.querySelector('[data-admin-view="resumen"]')
                .classList.contains("d-none")
        ).toBe(false);
    });

    test("NAV-19: los botones del menú responden al evento click", () => {
        window.__adminDashboardApi.inicializarNavegacion();

        const boton = document.querySelector(
            '[data-admin-section="bicicletas"]'
        );

        boton.click();

        expect(
            document.querySelector('[data-admin-view="bicicletas"]')
                .classList.contains("d-none")
        ).toBe(false);
    });

    test("NAV-20: informa si no existen botones de navegación", () => {
        document.querySelector("nav").remove();

        window.__adminDashboardApi.inicializarNavegacion();

        expect(consoleError).toHaveBeenCalled();
    });

    test("NAV-21: informa si no existen secciones administrativas", () => {
        document.querySelectorAll("[data-admin-view]").forEach(s => s.remove());

        window.__adminDashboardApi.inicializarNavegacion();

        expect(consoleError).toHaveBeenCalled();
    });
});
