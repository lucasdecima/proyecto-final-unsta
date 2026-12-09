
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

describe("APP - Viaje activo y reloj", () => {
    let dom;
    let window;
    let document;

    let actualizarBotonAlquilerMock;
    let iniciarRelojMock;
    let detenerRelojMock;

    beforeEach(() => {
        dom = new JSDOM(`
            <!DOCTYPE html>
            <html>
            <body>
                <div id="viajeActivoCard" class="d-none"></div>

                <select id="estacionDevolucion"></select>

                <span id="bicicletaActiva"></span>
                <span id="origenViaje"></span>
                <span id="destinoViaje"></span>
                <span id="relojViaje"></span>

                <div id="alertaTiempoViaje"></div>
            </body>
            </html>
        `, {
            url: "http://localhost/index.html",
            runScripts: "outside-only"
        });

        window = dom.window;
        document = window.document;

        // Evitar que se ejecute la inicialización de la aplicación.
        const addEventListenerOriginal =
            document.addEventListener.bind(document);

        document.addEventListener = function (tipo, callback, opciones) {
            if (tipo === "DOMContentLoaded") return;

            return addEventListenerOriginal(tipo, callback, opciones);
        };

        // Crear los mocks en el entorno de Jest.
        actualizarBotonAlquilerMock = jest.fn();
        iniciarRelojMock = jest.fn();
        detenerRelojMock = jest.fn();

        // Exponerlos en el entorno de JSDOM.
        window.__mockActualizarBotonAlquiler =
            actualizarBotonAlquilerMock;

        window.__mockIniciarRelojViaje =
            iniciarRelojMock;

        window.__mockDetenerRelojViaje =
            detenerRelojMock;

        // Evaluar app.js una sola vez por entorno.
        window.eval(`
            ${appJsSource}

            // Estado inicial controlado para las pruebas.
            usuario = null;
            viajeActivo = null;

            estaciones = {
                "Plaza Independencia": { id: 1 },
                "Parque 9 de Julio": { id: 2 },
                "Terminal de Ómnibus": { id: 3 }
            };

            // Sustituir funciones que no necesitamos ejecutar.
            actualizarBotonAlquiler =
                window.__mockActualizarBotonAlquiler;

            iniciarRelojViaje =
                window.__mockIniciarRelojViaje;

            detenerRelojViaje =
                window.__mockDetenerRelojViaje;

            // Helpers para controlar las variables internas.
            window.__setViajeActivo = (valor) => {
                viajeActivo = valor;
            };

            window.__setHoraServidor = (hora, performanceBase) => {
                horaServidorBaseMs = hora;
                performanceBaseMs = performanceBase;
            };

            window.__getViajeActivo = () => viajeActivo;
        `);
    });

    afterEach(() => {
        if (dom) {
            dom.window.close();
        }

        jest.restoreAllMocks();
    });

    test("AT-01: muestra la tarjeta cuando existe un viaje activo", () => {
        window.__setViajeActivo({
            id: 101,
            bicicletaCodigo: "PB-001",
            origen: "Plaza Independencia",
            destino: "En curso",
            inicio: "2026-12-09T10:00:00"
        });

        window.mostrarViajeActivo();

        expect(
            document.getElementById("viajeActivoCard")
                .classList.contains("d-none")
        ).toBe(false);
    });

    test("AT-02: oculta la tarjeta cuando no existe un viaje activo", () => {
        window.__setViajeActivo(null);

        window.mostrarViajeActivo();

        expect(
            document.getElementById("viajeActivoCard")
                .classList.contains("d-none")
        ).toBe(true);

        expect(detenerRelojMock).toHaveBeenCalled();
    });

    test("AT-03: muestra correctamente los datos del viaje activo", () => {
        window.__setViajeActivo({
            id: 101,
            bicicletaCodigo: "PB-001",
            origen: "Plaza Independencia",
            destino: "En curso",
            inicio: "2026-12-09T10:00:00"
        });

        window.mostrarViajeActivo();

        expect(document.getElementById("bicicletaActiva").textContent)
            .toBe("PB-001");

        expect(document.getElementById("origenViaje").textContent)
            .toBe("Plaza Independencia");

        expect(document.getElementById("destinoViaje").textContent)
            .toBe("En curso");
    });

    test("AT-04: carga las estaciones disponibles como opciones de devolución", () => {
        window.__setViajeActivo({
            id: 101,
            bicicletaCodigo: "PB-001",
            origen: "Plaza Independencia",
            destino: "En curso",
            inicio: "2026-12-09T10:00:00"
        });

        window.mostrarViajeActivo();

        const opciones = [
            ...document.getElementById("estacionDevolucion").options
        ];

        expect(opciones).toHaveLength(4);

        expect(opciones.map(opcion => opcion.textContent)).toEqual([
            "Seleccioná dónde devolver la bicicleta",
            "Plaza Independencia",
            "Parque 9 de Julio",
            "Terminal de Ómnibus"
        ]);
    });

    test("AT-05: deja inicialmente sin seleccionar una estación", () => {
        window.__setViajeActivo({
            id: 101,
            bicicletaCodigo: "PB-001",
            origen: "Plaza Independencia",
            destino: "En curso",
            inicio: "2026-12-09T10:00:00"
        });

        window.mostrarViajeActivo();

        expect(
            document.getElementById("estacionDevolucion").value
        ).toBe("");
    });

    test("AT-06: inicia el reloj cuando existe un viaje activo", () => {
        window.__setViajeActivo({
            id: 101,
            bicicletaCodigo: "PB-001",
            origen: "Plaza Independencia",
            destino: "En curso",
            inicio: "2026-12-09T10:00:00"
        });

        window.mostrarViajeActivo();

        expect(iniciarRelojMock).toHaveBeenCalled();
    });

    test("AT-07: muestra --:--:-- cuando la fecha de inicio es inválida", () => {
        window.__setViajeActivo({
            id: 101,
            inicio: "fecha-invalida"
        });

        window.actualizarRelojViaje();

        expect(document.getElementById("relojViaje").textContent)
            .toBe("--:--:--");
    });

    test("AT-08: muestra --:--:-- cuando no existe sincronización horaria", () => {
        window.__setViajeActivo({
            id: 101,
            inicio: "2026-12-09T10:00:00"
        });

        window.__setHoraServidor(NaN, NaN);

        window.actualizarRelojViaje();

        expect(document.getElementById("relojViaje").textContent)
            .toBe("--:--:--");
    });

    test("AT-09: calcula correctamente el tiempo transcurrido", () => {
        const inicio = Date.parse("2026-12-09T10:00:00");

        window.__setViajeActivo({
            id: 101,
            inicio: "2026-12-09T10:00:00"
        });

        // Simular que transcurrieron 30 minutos y 15 segundos.
        window.__setHoraServidor(
            inicio + 30 * 60 * 1000 + 15 * 1000,
            window.performance.now()
        );

        window.actualizarRelojViaje();

        expect(document.getElementById("relojViaje").textContent)
            .toBe("00:30:15");
    });

    test("AT-10: muestra alerta cuando alcanza los 60 minutos", () => {
        const inicio = Date.parse("2026-12-09T10:00:00");

        window.__setViajeActivo({
            id: 101,
            inicio: "2026-12-09T10:00:00"
        });

        window.__setHoraServidor(
            inicio + 60 * 60 * 1000,
            window.performance.now()
        );

        window.actualizarRelojViaje();

        const alerta = document.getElementById("alertaTiempoViaje");

        expect(alerta.className)
            .toContain("alert-danger");

        expect(alerta.textContent)
            .toContain("límite de 60 minutos");
    });

    test("AT-11: muestra alerta normal antes de alcanzar los 60 minutos", () => {
        const inicio = Date.parse("2026-12-09T10:00:00");

        window.__setViajeActivo({
            id: 101,
            inicio: "2026-12-09T10:00:00"
        });

        window.__setHoraServidor(
            inicio + 59 * 60 * 1000,
            window.performance.now()
        );

        window.actualizarRelojViaje();

        const alerta = document.getElementById("alertaTiempoViaje");

        expect(alerta.className)
            .toContain("alert-success");

        expect(alerta.textContent)
            .toContain("Tiempo máximo por viaje: 60 minutos.");
    });

    test("AT-12: no actualiza el reloj cuando no existe viaje activo", () => {
        window.__setViajeActivo(null);

        document.getElementById("relojViaje").textContent = "SIN CAMBIOS";

        window.actualizarRelojViaje();

        expect(document.getElementById("relojViaje").textContent)
            .toBe("SIN CAMBIOS");
    });

    test("AT-13: no permite que el tiempo transcurrido sea negativo", () => {
        const inicio = Date.parse("2026-12-09T10:00:00");

        window.__setViajeActivo({
            id: 101,
            inicio: "2026-12-09T10:00:00"
        });

        window.__setHoraServidor(
            inicio - 10 * 60 * 1000,
            window.performance.now()
        );

        window.actualizarRelojViaje();

        expect(document.getElementById("relojViaje").textContent)
            .toBe("00:00:00");
    });
});

