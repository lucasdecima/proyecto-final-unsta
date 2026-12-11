
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

describe("Gestión de bicicletas - Panel administrativo", () => {
    let dom;
    let window;
    let document;
    let modalShow;

    const bicicletasPrueba = [
        {
            id: 1,
            codigo: "PB-001",
            estado: "disponible",
            estacion_id: 10,
            qr_codigo: "qr-pb-001",
            nombreEstacion: "Plaza Independencia"
        },
        {
            id: 2,
            codigo: "PB-002",
            estado: "alquilada",
            estacion_id: null,
            qr_codigo: "qr-pb-002",
            nombreEstacion: "En circulación"
        },
        {
            id: 3,
            codigo: "PB-003",
            estado: "mantenimiento",
            estacion_id: 20,
            qr_codigo: "qr-pb-003",
            nombreEstacion: "Parque 9 de Julio"
        },
        {
            id: 4,
            codigo: "PB-004",
            estado: "disponible",
            estacion_id: null,
            qr_codigo: "qr-pb-004",
            nombreEstacion: "Sin estación asignada"
        }
    ];

    const estacionesPrueba = [
        { id: 10, nombre: "Plaza Independencia" },
        { id: 20, nombre: "Parque 9 de Julio" }
    ];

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
            Modal: class {
                constructor() {}
                show() {
                    modalShow();
                }
                static getOrCreateInstance() {
                    return {
                        show: modalShow,
                        hide: jest.fn()
                    };
                }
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

        // Se expone una API de pruebas sin modificar admin.js.
        window.eval(`
            ${adminCode}

            window.__adminBicyclesApi = {
                establecerDatos: (bicicletas, estaciones) => {
                    bicicletasAdminCache = bicicletas;
                    estacionesBicicletasAdminCache = estaciones;
                },
                obtenerBicicletas: () => bicicletasAdminCache,
                obtenerEstaciones: () => estacionesBicicletasAdminCache,
                actualizarIndicadores: actualizarIndicadoresBicicletasAdmin,
                cargarFiltroEstaciones: cargarFiltroEstacionesBicicletasAdmin,
                renderizar: renderizarBicicletasAdmin,
                mostrarDetalle: mostrarDetalleBicicletaAdmin,
                inicializarEventos: inicializarEventosBicicletasAdmin,
                escapar: escaparTextoBicicletaAdmin
            };
        `);

        window.__adminBicyclesApi.establecerDatos(
        bicicletasPrueba.map(bicicleta => ({ ...bicicleta })),
        estacionesPrueba.map(estacion => ({ ...estacion }))
    );
    });

    afterEach(() => {
        dom.window.close();
        jest.restoreAllMocks();
    });

    // --------------------------------------------------
    // BIC-01 a BIC-04: indicadores
    // --------------------------------------------------

    test("BIC-01: calcula la cantidad total de bicicletas", () => {
        window.__adminBicyclesApi.actualizarIndicadores();

        expect(
            document.getElementById("totalBicicletasListadoAdmin").textContent
        ).toBe("4");
    });

    test("BIC-02: calcula correctamente las bicicletas disponibles", () => {
        window.__adminBicyclesApi.actualizarIndicadores();

        expect(
            document.getElementById("bicicletasDisponiblesListadoAdmin").textContent
        ).toBe("2");
    });

    test("BIC-03: calcula correctamente las bicicletas alquiladas", () => {
        window.__adminBicyclesApi.actualizarIndicadores();

        expect(
            document.getElementById("bicicletasAlquiladasListadoAdmin").textContent
        ).toBe("1");
    });

    test("BIC-04: calcula correctamente las bicicletas en mantenimiento", () => {
        window.__adminBicyclesApi.actualizarIndicadores();

        expect(
            document.getElementById("bicicletasMantenimientoListadoAdmin").textContent
        ).toBe("1");
    });

    test("BIC-05: muestra indicadores en cero cuando no hay bicicletas", () => {
        window.__adminBicyclesApi.establecerDatos([], estacionesPrueba);

        window.__adminBicyclesApi.actualizarIndicadores();

        expect(
            document.getElementById("totalBicicletasListadoAdmin").textContent
        ).toBe("0");

        expect(
            document.getElementById("bicicletasDisponiblesListadoAdmin").textContent
        ).toBe("0");

        expect(
            document.getElementById("bicicletasAlquiladasListadoAdmin").textContent
        ).toBe("0");

        expect(
            document.getElementById("bicicletasMantenimientoListadoAdmin").textContent
        ).toBe("0");
    });

    // --------------------------------------------------
    // BIC-06 a BIC-09: filtro de estaciones
    // --------------------------------------------------

    test("BIC-06: carga las estaciones en el filtro", () => {
        window.__adminBicyclesApi.cargarFiltroEstaciones();

        const filtro = document.getElementById(
            "filtroEstacionBicicletasAdmin"
        );

        expect(filtro.textContent).toContain("Plaza Independencia");
        expect(filtro.textContent).toContain("Parque 9 de Julio");
    });

    test("BIC-07: conserva la opción para todas las estaciones", () => {
        window.__adminBicyclesApi.cargarFiltroEstaciones();

        const filtro = document.getElementById(
            "filtroEstacionBicicletasAdmin"
        );

        expect(
            Array.from(filtro.options).some(
                opcion => opcion.value === "todas"
            )
        ).toBe(true);
    });

    test("BIC-08: no duplica estaciones al volver a cargar el filtro", () => {
        window.__adminBicyclesApi.cargarFiltroEstaciones();
        window.__adminBicyclesApi.cargarFiltroEstaciones();

        const filtro = document.getElementById(
            "filtroEstacionBicicletasAdmin"
        );

        const opcionesEstacion10 = Array.from(filtro.options).filter(
            opcion => opcion.value === "10"
        );

        expect(opcionesEstacion10).toHaveLength(1);
    });

    test("BIC-09: deja el filtro con la opción general si no hay estaciones", () => {
        window.__adminBicyclesApi.establecerDatos(
            bicicletasPrueba,
            []
        );

        window.__adminBicyclesApi.cargarFiltroEstaciones();

        const filtro = document.getElementById(
            "filtroEstacionBicicletasAdmin"
        );

        expect(filtro.options.length).toBe(1);
        expect(filtro.options[0].value).toBe("todas");
    });

    // --------------------------------------------------
    // BIC-10 a BIC-15: renderizado y filtros
    // --------------------------------------------------

    test("BIC-10: renderiza todas las bicicletas", () => {
        window.__adminBicyclesApi.renderizar();

        const filas = document.querySelectorAll(
            "#cuerpoBicicletasAdmin tr"
        );

        expect(filas).toHaveLength(4);
    });

    test("BIC-11: muestra el código de las bicicletas", () => {
        window.__adminBicyclesApi.renderizar();

        const cuerpo = document.getElementById("cuerpoBicicletasAdmin");

        expect(cuerpo.textContent).toContain("PB-001");
        expect(cuerpo.textContent).toContain("PB-002");
        expect(cuerpo.textContent).toContain("PB-003");
        expect(cuerpo.textContent).toContain("PB-004");
    });

    test("BIC-12: muestra En circulación cuando está alquilada y no tiene estación", () => {
        window.__adminBicyclesApi.renderizar();

        const cuerpo = document.getElementById("cuerpoBicicletasAdmin");

        expect(cuerpo.textContent).toContain("En circulación");
    });

    test("BIC-13: muestra Sin estación asignada cuando no tiene estación y no está alquilada", () => {
        window.__adminBicyclesApi.renderizar();

        const cuerpo = document.getElementById("cuerpoBicicletasAdmin");

        expect(cuerpo.textContent).toContain("Sin estación asignada");
    });

    test("BIC-14: filtra bicicletas por estado", () => {
        document.getElementById(
            "filtroEstadoBicicletasAdmin"
        ).value = "disponible";

        window.__adminBicyclesApi.renderizar();

        const filas = document.querySelectorAll(
            "#cuerpoBicicletasAdmin tr"
        );

        expect(filas).toHaveLength(2);
        expect(
            document.getElementById("cuerpoBicicletasAdmin").textContent
        ).toContain("PB-001");
        expect(
            document.getElementById("cuerpoBicicletasAdmin").textContent
        ).not.toContain("PB-003");
    });

    test("BIC-15: filtra bicicletas por estación", () => {
        document.getElementById(
            "filtroEstacionBicicletasAdmin"
        ).innerHTML = `
            <option value="todas">Todas</option>
            <option value="10">Plaza Independencia</option>
            <option value="20">Parque 9 de Julio</option>
        `;

        document.getElementById(
            "filtroEstacionBicicletasAdmin"
        ).value = "10";

        window.__adminBicyclesApi.renderizar();

        const filas = document.querySelectorAll(
            "#cuerpoBicicletasAdmin tr"
        );

        expect(filas).toHaveLength(1);
        expect(
            document.getElementById("cuerpoBicicletasAdmin").textContent
        ).toContain("PB-001");
    });

    // --------------------------------------------------
    // BIC-16 a BIC-18: estados sin resultados
    // --------------------------------------------------

    test("BIC-16: muestra mensaje cuando no existen bicicletas", () => {
        window.__adminBicyclesApi.establecerDatos([], estacionesPrueba);

        window.__adminBicyclesApi.renderizar();

        expect(
            document.getElementById("tablaBicicletasAdmin").classList.contains("d-none")
        ).toBe(true);

        expect(
            document.getElementById("mensajeBicicletasAdmin").classList.contains("d-none")
        ).toBe(false);
    });

    test("BIC-17: muestra mensaje cuando los filtros no devuelven resultados", () => {
        document.getElementById(
            "filtroEstadoBicicletasAdmin"
        ).value = "mantenimiento";

        window.__adminBicyclesApi.establecerDatos(
            [bicicletasPrueba[0]],
            estacionesPrueba
        );

        window.__adminBicyclesApi.renderizar();

        expect(
            document.querySelectorAll("#cuerpoBicicletasAdmin tr")
        ).toHaveLength(0);

        expect(
            document.getElementById("tablaBicicletasAdmin").classList.contains("d-none")
        ).toBe(true);
    });

    test("BIC-18: actualiza la cantidad de registros mostrados", () => {
        window.__adminBicyclesApi.renderizar();

        expect(
            document.getElementById("cantidadBicicletasListadoAdmin").textContent
        ).toContain("4");
    });

    // --------------------------------------------------
    // BIC-19 a BIC-21: detalle
    // --------------------------------------------------

    test("BIC-19: muestra el detalle de una bicicleta existente", () => {
        window.__adminBicyclesApi.mostrarDetalle(1);

        const contenido = document.getElementById(
            "contenidoDetalleBicicletaAdmin"
        );

        expect(contenido.textContent).toContain("PB-001");
        expect(contenido.textContent).toContain("Disponible");
        expect(contenido.textContent).toContain("Plaza Independencia");
        expect(modalShow).toHaveBeenCalled();
    });

    test("BIC-20: muestra el código QR en el detalle", () => {
        window.__adminBicyclesApi.mostrarDetalle(1);

        const contenido = document.getElementById(
            "contenidoDetalleBicicletaAdmin"
        );

        expect(contenido.textContent).toContain("qr-pb-001");
    });

    test("BIC-21: no abre el detalle si la bicicleta no existe", () => {
        window.__adminBicyclesApi.mostrarDetalle(999);

        expect(modalShow).not.toHaveBeenCalled();
    });

    // --------------------------------------------------
    // BIC-22 a BIC-23: seguridad HTML
    // --------------------------------------------------

    test("BIC-22: no interpreta código malicioso como HTML en el listado", () => {
        const bicicletaMaliciosa = {
            ...bicicletasPrueba[0],
            codigo: '<img src=x onerror="alert(1)">'
        };

        window.__adminBicyclesApi.establecerDatos(
            [bicicletaMaliciosa],
            estacionesPrueba
        );

        window.__adminBicyclesApi.renderizar();

        const cuerpo = document.getElementById("cuerpoBicicletasAdmin");

        expect(cuerpo.querySelector("img")).toBeNull();
        expect(cuerpo.textContent).toContain(
            '<img src=x onerror="alert(1)">'
        );
    });

    test("BIC-23: escapa contenido HTML en el detalle", () => {
        const bicicletaMaliciosa = {
            ...bicicletasPrueba[0],
            codigo: '<img src=x onerror="alert(1)">'
        };

        window.__adminBicyclesApi.establecerDatos(
            [bicicletaMaliciosa],
            estacionesPrueba
        );

        window.__adminBicyclesApi.mostrarDetalle(1);

        const contenido = document.getElementById(
            "contenidoDetalleBicicletaAdmin"
        );

        expect(contenido.querySelector("img")).toBeNull();
        expect(contenido.textContent).toContain(
            '<img src=x onerror="alert(1)">'
        );
    });
});
