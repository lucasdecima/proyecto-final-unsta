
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

describe("APP - Finalización de viaje", () => {
    let dom;
    let window;
    let document;

    let rpcMock;
    let mostrarModalMock;
    let mostrarModalReporteMock;
    let invitarEncuestaMock;
    let modalReporteErrorMock;

    let mocks;

    beforeEach(() => {
        dom = new JSDOM(`
            <!DOCTYPE html>
            <html>
            <body>
                <select id="estacionDevolucion">
                    <option value="">Seleccionar estación</option>
                    <option value="2">Parque 9 de Julio</option>
                </select>

                <button id="btnFinalizarViaje">
                    Finalizar viaje
                </button>

                <div id="viajeActivoCard"></div>

                <div id="messageModal"></div>
            </body>
            </html>
        `, {
            url: "http://localhost/index.html",
            runScripts: "outside-only"
        });

        window = dom.window;
        document = window.document;

        // Evitar la inicialización automática de la aplicación.
        const addEventListenerOriginal =
            document.addEventListener.bind(document);

        document.addEventListener = function (tipo, callback, opciones) {
            if (tipo === "DOMContentLoaded") return;

            return addEventListenerOriginal(tipo, callback, opciones);
        };

        // Simular la consulta de encuesta.
        const encuestaQuery = {
            select: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            maybeSingle: jest.fn().mockResolvedValue({
                data: null,
                error: null
            })
        };

        // Simular Supabase.
        rpcMock = jest.fn().mockResolvedValue({
            data: [{ km: 2.4 }],
            error: null
        });

        window.supabaseClient = {
            rpc: rpcMock,
            from: jest.fn().mockReturnValue(encuestaQuery)
        };

        // Mock de mostrarModal.
        mostrarModalMock = jest.fn((titulo) => {
            if (
                titulo === "¡Devolución exitosa!" ||
                titulo === "Reporte registrado" ||
                titulo === "No se pudo registrar el reporte"
            ) {
                document
                    .getElementById("messageModal")
                    .dispatchEvent(
                        new window.Event("hidden.bs.modal")
                    );
            }
        });

        // Mock del modal opcional de desperfectos.
        mostrarModalReporteMock = jest.fn()
            .mockResolvedValue("omitido");

        // Mock de la invitación a responder encuesta.
        invitarEncuestaMock = jest.fn();

        // Mock del mensaje de error del reporte.
        modalReporteErrorMock = jest.fn()
            .mockReturnValue("Error simulado del reporte.");

        // Funciones auxiliares de la aplicación.
        mocks = {
            actualizarTiempoDisponibleHoy: jest.fn()
                .mockResolvedValue(),

            cargarHistorialDesdeSupabase: jest.fn()
                .mockResolvedValue(),

            renderTrips: jest.fn(),

            actualizarEstadisticas: jest.fn(),

            cargarCargosPendientesDesdeSupabase: jest.fn()
                .mockResolvedValue(),

            actualizarIndicadoresActividadHoy: jest.fn()
                .mockResolvedValue(),

            cargarEstacionesDesdeSupabase: jest.fn()
                .mockResolvedValue(),

            actualizarSelectEstaciones: jest.fn(),

            renderEstaciones: jest.fn(),

            cargarEncuestasPendientesDesdeSupabase: jest.fn()
                .mockResolvedValue(),

            detenerRelojViaje: jest.fn(),

            actualizarBotonAlquiler: jest.fn()
        };

        // Exponer los mocks en JSDOM.
        window.__mocks = mocks;
        window.__mostrarModalMock = mostrarModalMock;
        window.__mostrarModalReporteMock = mostrarModalReporteMock;
        window.__invitarEncuestaMock = invitarEncuestaMock;
        window.__modalReporteErrorMock = modalReporteErrorMock;
        window.__encuestaQuery = encuestaQuery;

        // Cargar app.js y sustituir dependencias.
        window.eval(`
            ${appJsSource}

            usuario = { id: "usuario-test-001" };

            viajeActivo = {
                id: 101,
                bicicletaCodigo: "PB-001"
            };

            actualizarTiempoDisponibleHoy =
                window.__mocks.actualizarTiempoDisponibleHoy;

            cargarHistorialDesdeSupabase =
                window.__mocks.cargarHistorialDesdeSupabase;

            renderTrips =
                window.__mocks.renderTrips;

            actualizarEstadisticas =
                window.__mocks.actualizarEstadisticas;

            cargarCargosPendientesDesdeSupabase =
                window.__mocks.cargarCargosPendientesDesdeSupabase;

            actualizarIndicadoresActividadHoy =
                window.__mocks.actualizarIndicadoresActividadHoy;

            cargarEstacionesDesdeSupabase =
                window.__mocks.cargarEstacionesDesdeSupabase;

            actualizarSelectEstaciones =
                window.__mocks.actualizarSelectEstaciones;

            renderEstaciones =
                window.__mocks.renderEstaciones;

            cargarEncuestasPendientesDesdeSupabase =
                window.__mocks.cargarEncuestasPendientesDesdeSupabase;

            detenerRelojViaje =
                window.__mocks.detenerRelojViaje;

            actualizarBotonAlquiler =
                window.__mocks.actualizarBotonAlquiler;

            mostrarModal =
                window.__mostrarModalMock;

            mostrarModalReporteDesperfecto =
                window.__mostrarModalReporteMock;

            invitarAResponderEncuesta =
                window.__invitarEncuestaMock;

            modalReporteError =
                window.__modalReporteErrorMock;

            window.__setViajeActivo = (valor) => {
                viajeActivo = valor;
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

    test("FT-01: no permite finalizar cuando no existe un viaje activo", async () => {
        window.__setViajeActivo(null);

        await window.finalizarViaje();

        expect(rpcMock).not.toHaveBeenCalled();

        expect(mostrarModalMock).toHaveBeenCalledWith(
            "No hay un viaje activo",
            "No encontramos un viaje pendiente de devolución.",
            "warning"
        );
    });

    test("FT-02: no permite finalizar si no se seleccionó una estación", async () => {
        window.__setViajeActivo({
            id: 101
        });

        document.getElementById("estacionDevolucion").value = "";

        await window.finalizarViaje();

        expect(rpcMock).not.toHaveBeenCalled();

        expect(mostrarModalMock).toHaveBeenCalledWith(
            "Seleccioná una estación",
            "Debés indicar dónde devolvés la bicicleta.",
            "warning"
        );
    });

    test("FT-03: ejecuta correctamente la RPC y actualiza la aplicación", async () => {
        document.getElementById("estacionDevolucion").value = "2";

        await window.finalizarViaje();

        // Verificar la llamada a Supabase.
        expect(rpcMock).toHaveBeenCalledWith(
            "finalizar_alquiler",
            {
                p_viaje_id: 101,
                p_estacion_devolucion_id: 2
            }
        );

        // Verificar que el viaje activo se haya limpiado.
        expect(window.__getViajeActivo()).toBeNull();

        // Verificar las actualizaciones posteriores.
        expect(mocks.detenerRelojViaje).toHaveBeenCalled();

        expect(mocks.actualizarBotonAlquiler).toHaveBeenCalled();

        expect(mocks.actualizarTiempoDisponibleHoy)
            .toHaveBeenCalled();

        expect(mocks.cargarHistorialDesdeSupabase)
            .toHaveBeenCalled();

        expect(mocks.renderTrips).toHaveBeenCalled();

        expect(mocks.actualizarEstadisticas)
            .toHaveBeenCalled();

        expect(mocks.cargarCargosPendientesDesdeSupabase)
            .toHaveBeenCalled();

        expect(mocks.actualizarIndicadoresActividadHoy)
            .toHaveBeenCalled();

        expect(mocks.cargarEstacionesDesdeSupabase)
            .toHaveBeenCalled();

        expect(mocks.actualizarSelectEstaciones)
            .toHaveBeenCalled();

        expect(mocks.renderEstaciones).toHaveBeenCalled();

        expect(mostrarModalMock).toHaveBeenCalledWith(
            "¡Devolución exitosa!",
            expect.stringContaining("2.4 km"),
            "success"
        );

        // Verificar que el reporte opcional se haya ofrecido.
        expect(mostrarModalReporteMock)
            .toHaveBeenCalledWith(101);

        // Verificar que la tarjeta del viaje se oculte.
        expect(
            document.getElementById("viajeActivoCard")
                .classList.contains("d-none")
        ).toBe(true);

        // Verificar que el botón se restaure.
        const boton = document.getElementById("btnFinalizarViaje");

        expect(boton.disabled).toBe(false);
        expect(boton.textContent).toBe("Finalizar viaje");
    });

    test("FT-04: maneja un error devuelto por Supabase", async () => {
        document.getElementById("estacionDevolucion").value = "2";

        rpcMock.mockResolvedValue({
            data: null,
            error: {
                message: "Error simulado de Supabase."
            }
        });

        await window.finalizarViaje();

        expect(rpcMock).toHaveBeenCalled();

        expect(mostrarModalMock).toHaveBeenCalledWith(
            "Error al finalizar el viaje",
            "Error simulado de Supabase.",
            "danger"
        );

        // El viaje debe seguir activo porque la devolución falló.
        expect(window.__getViajeActivo()).not.toBeNull();

        // El botón debe recuperarse.
        const boton = document.getElementById("btnFinalizarViaje");

        expect(boton.disabled).toBe(false);
        expect(boton.textContent).toBe("Finalizar viaje");
    });

    test("FT-05: maneja una respuesta vacía de Supabase", async () => {
        document.getElementById("estacionDevolucion").value = "2";

        rpcMock.mockResolvedValue({
            data: [],
            error: null
        });

        await window.finalizarViaje();

        expect(mostrarModalMock).toHaveBeenCalledWith(
            "Error al finalizar el viaje",
            "Supabase no devolvió los datos de la devolución.",
            "danger"
        );

        expect(window.__getViajeActivo()).not.toBeNull();

        const boton = document.getElementById("btnFinalizarViaje");

        expect(boton.disabled).toBe(false);
        expect(boton.textContent).toBe("Finalizar viaje");
    });

    test("FT-06: continúa con la devolución aunque falle la consulta de encuestas", async () => {
        document.getElementById("estacionDevolucion").value = "2";

        window.__encuestaQuery.maybeSingle.mockResolvedValue({
            data: null,
            error: {
                message: "Error al consultar encuestas."
            }
        });

        await window.finalizarViaje();

        // La devolución no debe revertirse por el error de encuestas.
        expect(window.__getViajeActivo()).toBeNull();

        expect(mostrarModalMock).toHaveBeenCalledWith(
            "¡Devolución exitosa!",
            expect.stringContaining("2.4 km"),
            "success"
        );

        expect(mostrarModalReporteMock)
            .toHaveBeenCalledWith(101);

        expect(
            mostrarModalMock.mock.calls.some(
                llamada => llamada[0] === "Error al finalizar el viaje"
            )
        ).toBe(false);
    });

    test("FT-07: muestra confirmación cuando se registra un reporte de desperfecto", async () => {
        document.getElementById("estacionDevolucion").value = "2";

        mostrarModalReporteMock.mockResolvedValue("enviado");

        await window.finalizarViaje();

        expect(mostrarModalMock).toHaveBeenCalledWith(
            "Reporte registrado",
            expect.stringContaining("Gracias por informar el desperfecto"),
            "success"
        );

        expect(mostrarModalReporteMock)
            .toHaveBeenCalledWith(101);
    });

    test("FT-08: informa el error si falla el reporte de desperfecto", async () => {
        document.getElementById("estacionDevolucion").value = "2";

        mostrarModalReporteMock.mockResolvedValue("error");

        await window.finalizarViaje();

        expect(modalReporteErrorMock).toHaveBeenCalled();

        expect(mostrarModalMock).toHaveBeenCalledWith(
            "No se pudo registrar el reporte",
            "Error simulado del reporte.",
            "danger"
        );

        // El reporte fallido no debe revertir la devolución.
        expect(window.__getViajeActivo()).toBeNull();
    });
});
