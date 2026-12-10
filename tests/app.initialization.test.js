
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

describe("Inicialización de app.js", () => {
    let dom;
    let window;
    let callbacks;
    let mocks;

    function crearMocks() {
        return {
            cargarEstacionesPublicasDesdeSupabase: jest.fn(async () => {}),
            renderMapaPublico: jest.fn(),

            verificarSesion: jest.fn(async () => true),
            actualizarEstadoMembresiaHome: jest.fn(),
            actualizarVistaMembresiaAlquiler: jest.fn(),
            mostrarPasoAlquiler: jest.fn(),
            avanzarPasoAlquiler: jest.fn(),
            retrocederPasoAlquiler: jest.fn(),
            mostrarModal: jest.fn(),

            cargarEstacionesDesdeSupabase: jest.fn(async () => {}),
            cargarViajeActivoDesdeSupabase: jest.fn(async () => {}),
            cargarHistorialDesdeSupabase: jest.fn(async () => {}),
            actualizarTiempoDisponibleHoy: jest.fn(async () => {}),
            iniciarActualizacionTiempoDisponible: jest.fn(),
            actualizarIndicadoresActividadHoy: jest.fn(async () => {}),
            cargarCargosPendientesDesdeSupabase: jest.fn(async () => {}),
            cargarEncuestasPendientesDesdeSupabase: jest.fn(async () => {}),

            filtrarViajes: jest.fn(),
            ordenarViajes: jest.fn(),
            verificarUbicacion: jest.fn(),
            limpiarSeleccionBicicleta: jest.fn(),
            escanearQR: jest.fn(),
            validarQRPopup: jest.fn(),

            renderTrips: jest.fn(),
            actualizarEstadisticas: jest.fn(),
            renderEstaciones: jest.fn(),
            actualizarSelectEstaciones: jest.fn(),
            mostrarViajeActivo: jest.fn(),
            actualizarBotonAlquiler: jest.fn()
        };
    }

    function crearDOM(ruta = "/index.html") {
        const elementos = [
            "rentBikeModal",
            "nombreUsuario",
            "emailUsuario",
            "cantidadViajes",
            "fechaRegistro",
            "btnContinuarPaso",
            "contenedorPlanesMembresia",
            "paymentModal",
            "btnPasoAnterior",
            "buscarViaje",
            "ordenViajes",
            "btnGeolocalizacion",
            "origen",
            "estadoGeolocalizacion",
            "btnEscanearQR",
            "btnValidarQRModal",
            "listaEncuestasPendientes"
        ];

        const html = `
            <!DOCTYPE html>
            <html>
                <body>
                    ${elementos.map(id =>
                        `<div id="${id}"></div>`
                    ).join("")}
                </body>
            </html>
        `;

        dom = new JSDOM(html, {
            url: `http://localhost${ruta}`,
            runScripts: "outside-only"
        });

        window = dom.window;
        callbacks = [];

        const addEventListenerOriginal =
            window.document.addEventListener.bind(window.document);

        jest.spyOn(
            window.document,
            "addEventListener"
        ).mockImplementation((tipo, callback, opciones) => {
            if (tipo === "DOMContentLoaded") {
                callbacks.push(callback);
                return;
            }

            addEventListenerOriginal(tipo, callback, opciones);
        });

        mocks = crearMocks();

        window.__mocks = mocks;

        window.eval(`
            ${appJsSource}

            // Preparación del usuario y estado inicial.
            usuarioAutenticado = {
                id: "usuario-test-001",
                nombre: "Usuario de prueba",
                email: "test@ejemplo.com",
                fechaRegistro: "2026-01-15T12:00:00.000Z"
            };

            usuario = null;

            if (typeof trips !== "undefined") {
                trips.length = 0;
            }

            // Reemplazo de funciones por mocks.
            cargarEstacionesPublicasDesdeSupabase =
                window.__mocks.cargarEstacionesPublicasDesdeSupabase;

            renderMapaPublico =
                window.__mocks.renderMapaPublico;

            verificarSesion =
                window.__mocks.verificarSesion;

            actualizarEstadoMembresiaHome =
                window.__mocks.actualizarEstadoMembresiaHome;

            actualizarVistaMembresiaAlquiler =
                window.__mocks.actualizarVistaMembresiaAlquiler;

            mostrarPasoAlquiler =
                window.__mocks.mostrarPasoAlquiler;

            avanzarPasoAlquiler =
                window.__mocks.avanzarPasoAlquiler;

            retrocederPasoAlquiler =
                window.__mocks.retrocederPasoAlquiler;

            mostrarModal =
                window.__mocks.mostrarModal;

            cargarEstacionesDesdeSupabase =
                window.__mocks.cargarEstacionesDesdeSupabase;

            cargarViajeActivoDesdeSupabase =
                window.__mocks.cargarViajeActivoDesdeSupabase;

            cargarHistorialDesdeSupabase =
                window.__mocks.cargarHistorialDesdeSupabase;

            actualizarTiempoDisponibleHoy =
                window.__mocks.actualizarTiempoDisponibleHoy;

            iniciarActualizacionTiempoDisponible =
                window.__mocks.iniciarActualizacionTiempoDisponible;

            actualizarIndicadoresActividadHoy =
                window.__mocks.actualizarIndicadoresActividadHoy;

            cargarCargosPendientesDesdeSupabase =
                window.__mocks.cargarCargosPendientesDesdeSupabase;

            cargarEncuestasPendientesDesdeSupabase =
                window.__mocks.cargarEncuestasPendientesDesdeSupabase;

            filtrarViajes =
                window.__mocks.filtrarViajes;

            ordenarViajes =
                window.__mocks.ordenarViajes;

            verificarUbicacion =
                window.__mocks.verificarUbicacion;

            limpiarSeleccionBicicleta =
                window.__mocks.limpiarSeleccionBicicleta;

            escanearQR =
                window.__mocks.escanearQR;

            validarQRPopup =
                window.__mocks.validarQRPopup;

            renderTrips =
                window.__mocks.renderTrips;

            actualizarEstadisticas =
                window.__mocks.actualizarEstadisticas;

            renderEstaciones =
                window.__mocks.renderEstaciones;

            actualizarSelectEstaciones =
                window.__mocks.actualizarSelectEstaciones;

            mostrarViajeActivo =
                window.__mocks.mostrarViajeActivo;

            actualizarBotonAlquiler =
                window.__mocks.actualizarBotonAlquiler;

            window.__inicializarAplicacion = callbacks =>
                callbacks[callbacks.length - 1]();
        `);

        return window;
    }

    async function ejecutarInicializacion() {
        const callback = callbacks[callbacks.length - 1];

        return await callback();
    }

    afterEach(() => {
        if (dom) {
            dom.window.close();
            dom = null;
        }

        jest.restoreAllMocks();
    });

    test("INI-01: registra los tres eventos DOMContentLoaded", () => {
        crearDOM();

        expect(callbacks).toHaveLength(3);
    });

    test("INI-02: en página pública carga estaciones y renderiza el mapa", async () => {
        crearDOM("/app.html");

        await ejecutarInicializacion();

        expect(
            mocks.cargarEstacionesPublicasDesdeSupabase
        ).toHaveBeenCalledTimes(1);

        expect(
            mocks.renderMapaPublico
        ).toHaveBeenCalledTimes(1);

        expect(mocks.verificarSesion).not.toHaveBeenCalled();
        expect(
            mocks.cargarEstacionesDesdeSupabase
        ).not.toHaveBeenCalled();
    });

    test("INI-03: si falla la carga pública, registra el error y no continúa", async () => {
        crearDOM("/app.html");

        mocks.cargarEstacionesPublicasDesdeSupabase.mockRejectedValue(
            new Error("Error de conexión")
        );

        const errorSpy = jest
            .spyOn(window.console, "error")
            .mockImplementation(() => {});

        await ejecutarInicializacion();

        expect(errorSpy).toHaveBeenCalled();
        expect(mocks.renderMapaPublico).not.toHaveBeenCalled();
        expect(mocks.verificarSesion).not.toHaveBeenCalled();
    });

    test("INI-04: si la sesión no es válida, detiene la inicialización privada", async () => {
        crearDOM("/index.html");

        mocks.verificarSesion.mockResolvedValue(false);

        await ejecutarInicializacion();

        expect(mocks.verificarSesion).toHaveBeenCalledTimes(1);
        expect(
            mocks.actualizarEstadoMembresiaHome
        ).not.toHaveBeenCalled();

        expect(
            mocks.cargarEstacionesDesdeSupabase
        ).not.toHaveBeenCalled();
    });

    test("INI-05: con sesión válida carga el perfil del usuario", async () => {
        crearDOM("/index.html");

        await ejecutarInicializacion();

        expect(window.document.getElementById("nombreUsuario").textContent)
            .toBe("Usuario de prueba");

        expect(window.document.getElementById("emailUsuario").textContent)
            .toBe("test@ejemplo.com");

        expect(window.document.getElementById("fechaRegistro").textContent)
            .not.toBe("-");

        expect(
            mocks.actualizarEstadoMembresiaHome
        ).toHaveBeenCalledTimes(1);
    });

    test("INI-06: ejecuta las consultas principales en el orden esperado", async () => {
        crearDOM("/index.html");

        const orden = [];

        mocks.cargarEstacionesDesdeSupabase.mockImplementation(async () => {
            orden.push("estaciones");
        });

        mocks.cargarViajeActivoDesdeSupabase.mockImplementation(async () => {
            orden.push("viaje");
        });

        mocks.cargarHistorialDesdeSupabase.mockImplementation(async () => {
            orden.push("historial");
        });

        mocks.actualizarTiempoDisponibleHoy.mockImplementation(async () => {
            orden.push("tiempo");
        });

        await ejecutarInicializacion();

        expect(orden).toEqual([
            "estaciones",
            "viaje",
            "historial",
            "tiempo"
        ]);

        expect(
            mocks.iniciarActualizacionTiempoDisponible
        ).toHaveBeenCalledTimes(1);

        expect(
            mocks.actualizarIndicadoresActividadHoy
        ).toHaveBeenCalledTimes(1);
    });

    test("INI-07: si falla una consulta principal, muestra el modal y detiene la carga", async () => {
        crearDOM("/index.html");

        mocks.cargarViajeActivoDesdeSupabase.mockRejectedValue(
            new Error("Error al cargar viaje")
        );

        await ejecutarInicializacion();

        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "Error al cargar los datos",
            expect.stringContaining("No pudimos obtener la información"),
            "danger"
        );

        expect(
            mocks.cargarHistorialDesdeSupabase
        ).not.toHaveBeenCalled();

        expect(
            mocks.cargarCargosPendientesDesdeSupabase
        ).not.toHaveBeenCalled();
    });

    test("INI-08: carga cargos y encuestas después de las consultas principales", async () => {
        crearDOM("/index.html");

        await ejecutarInicializacion();

        expect(
            mocks.cargarCargosPendientesDesdeSupabase
        ).toHaveBeenCalledTimes(1);

        expect(
            mocks.cargarEncuestasPendientesDesdeSupabase
        ).toHaveBeenCalledTimes(1);
    });

    test("INI-09: si falla la carga de encuestas, muestra el mensaje y continúa", async () => {
        crearDOM("/index.html");

        mocks.cargarEncuestasPendientesDesdeSupabase.mockRejectedValue(
            new Error("Error al cargar encuestas")
        );

        const errorSpy = jest
            .spyOn(window.console, "error")
            .mockImplementation(() => {});

        await ejecutarInicializacion();

        expect(errorSpy).toHaveBeenCalled();

        expect(
            window.document.getElementById("listaEncuestasPendientes").innerHTML
        ).toContain("No se pudieron consultar las encuestas");

        expect(mocks.renderTrips).toHaveBeenCalledTimes(1);
        expect(mocks.renderEstaciones).toHaveBeenCalledTimes(1);
    });

    test("INI-10: registra los eventos principales de la aplicación privada", async () => {
        crearDOM("/index.html");

        await ejecutarInicializacion();

        const ids = [
            "rentBikeModal",
            "btnContinuarPaso",
            "btnPasoAnterior",
            "buscarViaje",
            "ordenViajes",
            "btnGeolocalizacion",
            "origen",
            "btnEscanearQR",
            "btnValidarQRModal"
        ];

        ids.forEach(id => {
            const elemento = window.document.getElementById(id);

            expect(elemento).not.toBeNull();
        });

        expect(mocks.mostrarPasoAlquiler).toHaveBeenCalledWith(1);

        expect(mocks.renderTrips).toHaveBeenCalledTimes(1);
        expect(mocks.actualizarEstadisticas).toHaveBeenCalledTimes(1);
        expect(mocks.renderEstaciones).toHaveBeenCalledTimes(1);
        expect(mocks.actualizarSelectEstaciones).toHaveBeenCalledTimes(1);
        expect(mocks.mostrarViajeActivo).toHaveBeenCalledTimes(1);
        expect(mocks.actualizarBotonAlquiler).toHaveBeenCalledTimes(1);
    });


test("INI-11: si no existe usuario autenticado, detiene la inicialización y contempla la redirección al login", async () => {
    crearDOM("/index.html");

    window.eval(`
        usuarioAutenticado = null;
    `);

    await ejecutarInicializacion();

    // Comprueba que la inicialización se detuvo.
    expect(
        mocks.actualizarEstadoMembresiaHome
    ).not.toHaveBeenCalled();

    expect(
        mocks.cargarEstacionesDesdeSupabase
    ).not.toHaveBeenCalled();

    expect(
        mocks.cargarCargosPendientesDesdeSupabase
    ).not.toHaveBeenCalled();

    // Comprueba que el código contempla la redirección.
    const codigoNormalizado = appJsSource.replace(/\s+/g, " ");

    expect(codigoNormalizado).toMatch(
        /if\s*\(!usuario\)\s*\{\s*window\.location\.replace\("login\.html"\);\s*return;\s*\}/
    );
});

test("INI-12: trata la ruta raíz como aplicación privada", async () => {
    crearDOM("/");

    await ejecutarInicializacion();

    expect(mocks.verificarSesion).toHaveBeenCalledTimes(1);

    expect(
        mocks.cargarEstacionesDesdeSupabase
    ).toHaveBeenCalledTimes(1);

    expect(
        mocks.cargarEstacionesPublicasDesdeSupabase
    ).not.toHaveBeenCalled();
});

test("INI-13: si fallan los indicadores, registra el error sin interrumpir la inicialización", async () => {
    crearDOM("/index.html");

    const errorSpy = jest
        .spyOn(window.console, "error")
        .mockImplementation(() => {});

    mocks.actualizarIndicadoresActividadHoy.mockRejectedValue(
        new Error("Error indicadores")
    );

    await ejecutarInicializacion();

    // Permite que se ejecute el catch de la promesa de indicadores.
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(errorSpy).toHaveBeenCalledWith(
        "Error al actualizar los indicadores de actividad:",
        expect.any(Error)
    );

    expect(mocks.renderTrips).toHaveBeenCalledTimes(1);
});

test("INI-14: registra el evento show.bs.modal para actualizar la membresía", async () => {
    crearDOM("/index.html");

    await ejecutarInicializacion();

    const modal = window.document.getElementById("rentBikeModal");

    const evento = new window.Event("show.bs.modal");

    modal.dispatchEvent(evento);

    expect(
        mocks.actualizarVistaMembresiaAlquiler
    ).toHaveBeenCalledTimes(1);

    expect(
        mocks.mostrarPasoAlquiler
    ).toHaveBeenCalledWith(1);
});

});
