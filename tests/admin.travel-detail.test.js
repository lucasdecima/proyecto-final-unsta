
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

// Definirlos antes de importar JSDOM.
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

describe("Admin - Detalle de viajes", () => {
    let dom;
    let window;
    let modalShow;
    let getOrCreateInstance;

    const viajePrueba = {
        id: 101,
        estado: "finalizado",
        nombreUsuario: "Ana Pérez",
        codigoBicicleta: "PB-001",
        nombreEstacionOrigen: "Plaza Independencia",
        nombreEstacionDestino: "Parque 9 de Julio",
        inicio: "2026-12-10T12:00:00",
        fin: "2026-12-10T13:05:00",
        duracion_segundos: 3900,
        km: 2.5,
        tipo_plan: "mensual"
    };

    beforeEach(() => {
        modalShow = jest.fn();

        getOrCreateInstance = jest.fn(() => ({
            show: modalShow
        }));

        const html = `
            <!DOCTYPE html>
            <html>
            <body>
                <div id="contenidoDetalleViajeAdmin"></div>
                <div id="modalDetalleViajeAdmin"></div>
            </body>
            </html>
        `;

        dom = new JSDOM(html, {
            runScripts: "outside-only",
            url: "http://localhost"
        });

        window = dom.window;

        window.bootstrap = {
            Modal: {
                getOrCreateInstance
            }
        };

        const codigo = fs.readFileSync(
            path.join(__dirname, "../js/admin.js"),
            "utf8"
        );

        // Evita ejecutar la inicialización general del panel admin.
        const addEventListenerOriginal =
            window.document.addEventListener.bind(window.document);

        window.document.addEventListener = (evento, callback, opciones) => {
            if (evento === "DOMContentLoaded") return;

            return addEventListenerOriginal(evento, callback, opciones);
        };

        window.eval(`
            ${codigo}

            window.__adminTravelDetailApi = {
                establecerViajes: (datos) => {
                    viajesAdminCache = datos;
                },
                mostrarDetalle: mostrarDetalleViajeAdmin,
                obtenerEtiquetaEstado: obtenerEtiquetaEstadoViajeAdmin,
                formatearFecha: formatearFechaViajeAdmin,
                formatearDuracion: formatearDuracionViajeAdmin
            };
        `);

        window.__adminTravelDetailApi.establecerViajes([
            { ...viajePrueba }
        ]);
    });

    afterEach(() => {
        if (dom) {
            dom.window.close();
        }
    });

    test("DET-01: muestra el detalle de un viaje existente", () => {
        window.__adminTravelDetailApi.mostrarDetalle(101);

        const contenido = window.document.getElementById(
            "contenidoDetalleViajeAdmin"
        );

        expect(contenido.innerHTML).not.toBe("");
        expect(contenido.textContent).toContain("Viaje #101");
        expect(modalShow).toHaveBeenCalledTimes(1);
    });

    test("DET-02: muestra el estado y su etiqueta correspondiente", () => {
        window.__adminTravelDetailApi.mostrarDetalle(101);

        const contenido = window.document.getElementById(
            "contenidoDetalleViajeAdmin"
        );

        expect(contenido.textContent).toContain("Finalizado");

        const badge = contenido.querySelector(".badge");

        expect(badge).not.toBeNull();
        expect(badge.classList.contains("bg-success")).toBe(true);
    });

    test("DET-03: muestra el usuario y el código de bicicleta", () => {
        window.__adminTravelDetailApi.mostrarDetalle(101);

        const texto = window.document.getElementById(
            "contenidoDetalleViajeAdmin"
        ).textContent;

        expect(texto).toContain("Ana Pérez");
        expect(texto).toContain("PB-001");
    });

    test("DET-04: muestra las estaciones de origen y destino", () => {
        window.__adminTravelDetailApi.mostrarDetalle(101);

        const texto = window.document.getElementById(
            "contenidoDetalleViajeAdmin"
        ).textContent;

        expect(texto).toContain("Plaza Independencia");
        expect(texto).toContain("Parque 9 de Julio");
    });

    test("DET-05: muestra las fechas de inicio y finalización", () => {
        window.__adminTravelDetailApi.mostrarDetalle(101);

        const texto = window.document.getElementById(
            "contenidoDetalleViajeAdmin"
        ).textContent;

        const fechaInicio =
            window.__adminTravelDetailApi.formatearFecha(viajePrueba.inicio);

        const fechaFin =
            window.__adminTravelDetailApi.formatearFecha(viajePrueba.fin);

        expect(texto).toContain(fechaInicio);
        expect(texto).toContain(fechaFin);
    });

    test("DET-06: muestra la duración formateada", () => {
        window.__adminTravelDetailApi.mostrarDetalle(101);

        const texto = window.document.getElementById(
            "contenidoDetalleViajeAdmin"
        ).textContent;

        expect(texto).toContain("1 h 5 min");
    });

    test("DET-07: muestra la distancia recorrida", () => {
        window.__adminTravelDetailApi.mostrarDetalle(101);

        const texto = window.document.getElementById(
            "contenidoDetalleViajeAdmin"
        ).textContent;

        expect(texto).toContain("2,5 km");
    });

    test("DET-08: muestra el plan contratado", () => {
        window.__adminTravelDetailApi.mostrarDetalle(101);

        const texto = window.document.getElementById(
            "contenidoDetalleViajeAdmin"
        ).textContent;

        expect(texto).toContain("mensual");
    });

    test("DET-09: muestra 'No disponible' cuando no hay fecha de finalización", () => {
        window.__adminTravelDetailApi.establecerViajes([{
            ...viajePrueba,
            fin: null
        }]);

        window.__adminTravelDetailApi.mostrarDetalle(101);

        const texto = window.document.getElementById(
            "contenidoDetalleViajeAdmin"
        ).textContent;

        expect(texto).toContain("No disponible");
        expect(modalShow).toHaveBeenCalledTimes(1);
    });

    test("DET-10: muestra 'No disponible' cuando la distancia no es numérica", () => {
        window.__adminTravelDetailApi.establecerViajes([{
            ...viajePrueba,
            km: undefined
        }]);

        window.__adminTravelDetailApi.mostrarDetalle(101);

        const texto = window.document.getElementById(
            "contenidoDetalleViajeAdmin"
        ).textContent;

        expect(texto).toContain("No disponible");
    });

    test("DET-11: muestra los valores alternativos para un estado desconocido", () => {
        window.__adminTravelDetailApi.establecerViajes([{
            ...viajePrueba,
            estado: "estado_personalizado"
        }]);

        window.__adminTravelDetailApi.mostrarDetalle(101);

        const contenido = window.document.getElementById(
            "contenidoDetalleViajeAdmin"
        );

        expect(contenido.textContent).toContain("Estado personalizado");

        const badge = contenido.querySelector(".badge");

        expect(badge.classList.contains("bg-secondary")).toBe(true);
    });

 
test("DET-12: escapa contenido HTML en los datos del viaje", () => {
    const contenidoMalicioso = '<img src=x onerror="alert(1)">';

    window.__adminTravelDetailApi.establecerViajes([{
        ...viajePrueba,
        nombreUsuario: contenidoMalicioso
    }]);

    window.__adminTravelDetailApi.mostrarDetalle(101);

    const contenido = window.document.getElementById(
        "contenidoDetalleViajeAdmin"
    );

    // No debe crear una etiqueta HTML real.
    expect(contenido.querySelector("img")).toBeNull();

    // El contenido debe mostrarse como texto.
    expect(contenido.textContent).toContain(contenidoMalicioso);

    // Los caracteres de apertura y cierre deben estar escapados.
    expect(contenido.innerHTML).toContain("&lt;img");
    expect(contenido.innerHTML).toContain("&gt;");

    // No debe existir una etiqueta img ejecutable.
    expect(contenido.innerHTML).not.toContain("<img");
    });


    test("DET-13: no muestra el detalle si el viaje no existe", () => {
        window.__adminTravelDetailApi.mostrarDetalle(999);

        const contenido = window.document.getElementById(
            "contenidoDetalleViajeAdmin"
        );

        expect(contenido.innerHTML).toBe("");
        expect(modalShow).not.toHaveBeenCalled();
    });

    test("DET-14: no abre el modal si falta el contenedor del detalle", () => {
        window.document.getElementById(
            "contenidoDetalleViajeAdmin"
        ).remove();

        window.__adminTravelDetailApi.mostrarDetalle(101);

        expect(modalShow).not.toHaveBeenCalled();
    });

    test("DET-15: abre el modal de detalle correspondiente", () => {
        window.__adminTravelDetailApi.mostrarDetalle(101);

        const modal = window.document.getElementById(
            "modalDetalleViajeAdmin"
        );

        expect(getOrCreateInstance).toHaveBeenCalledWith(modal);
        expect(modalShow).toHaveBeenCalledTimes(1);
    });
});
