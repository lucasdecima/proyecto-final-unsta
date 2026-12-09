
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

describe("APP - Penalizaciones y pagos", () => {
    let dom;
    let window;
    let document;

    let consultaResponse;
    let queryBuilder;

    let rpcMock;
    let validarDatosTarjetaMock;
    let mostrarModalMock;

    let botonPago;
    let botonConfirmar;

    beforeEach(() => {
        dom = new JSDOM(`
            <!DOCTYPE html>
            <html>
            <body>
                <div id="listaCargosPendientes"></div>
                <span id="cantidadCargosPendientes"></span>
                <span id="totalCargosPendientes"></span>

                <button id="btnPagarCargos">Pagar cargos</button>

                <div id="mensajeCargosPendientes" class="d-none"></div>

                <button id="btnConfirmarPagoPenalizaciones">
                    Confirmar pago
                </button>

                <div id="errorPagoPenalizaciones" class="d-none"></div>

                <div id="penaltyPaymentModal"></div>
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

        botonPago = document.getElementById("btnPagarCargos");
        botonConfirmar = document.getElementById(
            "btnConfirmarPagoPenalizaciones"
        );

        // Respuesta inicial de la consulta de penalizaciones.
        consultaResponse = {
            data: [
                {
                    id: 1,
                    viaje_id: 101,
                    minutos_excedidos: 5,
                    importe: 500,
                    fecha: "2026-12-08T10:00:00"
                },
                {
                    id: 2,
                    viaje_id: 102,
                    minutos_excedidos: 10,
                    importe: 1000,
                    fecha: "2026-12-09T10:00:00"
                }
            ],
            error: null
        };

        // Simular el constructor de consultas de Supabase.
        queryBuilder = {
            select: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),

            order: jest.fn(() => Promise.resolve(consultaResponse))
        };

        // Simular RPC de pago.
        rpcMock = jest.fn().mockResolvedValue({
            data: [
                {
                    cantidad_penalizaciones: 2,
                    importe_total: 1500
                }
            ],
            error: null
        });

        window.supabaseClient = {
            from: jest.fn().mockReturnValue(queryBuilder),
            rpc: rpcMock
        };

        // Simular validación de los datos de tarjeta.
        validarDatosTarjetaMock = jest.fn()
            .mockResolvedValue(null);

        window.__validarDatosTarjetaMock =
            validarDatosTarjetaMock;

        // Simular los mensajes modales.
        mostrarModalMock = jest.fn();

        window.__mostrarModalMock =
            mostrarModalMock;

        // Simular Bootstrap Modal.
        const modalElemento = document.getElementById(
            "penaltyPaymentModal"
        );

        const modalBootstrapMock = {
            hide: jest.fn(() => {
                modalElemento.dispatchEvent(
                    new window.Event("hidden.bs.modal")
                );
            })
        };

        window.bootstrap = {
            Modal: {
                getInstance: jest.fn()
                    .mockReturnValue(modalBootstrapMock)
            }
        };

        window.__modalBootstrapMock = modalBootstrapMock;

        // Cargar app.js y sustituir únicamente las dependencias externas.
        window.eval(`
            ${appJsSource}

            usuario = {
                id: "usuario-test-001"
            };

            validarDatosTarjetaPenalizaciones =
                window.__validarDatosTarjetaMock;

            mostrarModal =
                window.__mostrarModalMock;
        `);
    });

    afterEach(() => {
        if (dom) {
            dom.window.close();
        }

        jest.restoreAllMocks();
    });

    // --------------------------------------------------
    // CONSULTA DE PENALIZACIONES
    // --------------------------------------------------

    test("PEN-01: consulta las penalizaciones del usuario autenticado", async () => {
        await window.cargarCargosPendientesDesdeSupabase();

        expect(window.supabaseClient.from)
            .toHaveBeenCalledWith("penalizaciones");

        expect(queryBuilder.select)
            .toHaveBeenCalledWith(
                "id, viaje_id, minutos_excedidos, importe, fecha"
            );

        expect(queryBuilder.eq).toHaveBeenNthCalledWith(
            1,
            "usuario_id",
            "usuario-test-001"
        );

        expect(queryBuilder.eq).toHaveBeenNthCalledWith(
            2,
            "estado",
            "pendiente"
        );

        expect(queryBuilder.order).toHaveBeenCalledWith(
            "fecha",
            { ascending: false }
        );
    });

    test("PEN-02: calcula correctamente la cantidad y el importe total", async () => {
        await window.cargarCargosPendientesDesdeSupabase();

        expect(
            document.getElementById("cantidadCargosPendientes").textContent
        ).toBe("2");

        expect(
            document.getElementById("totalCargosPendientes").textContent
        ).toBe(window.formatearImporte(1500));
    });

    test("PEN-03: muestra los detalles de cada penalización", async () => {
        await window.cargarCargosPendientesDesdeSupabase();

        const lista = document.getElementById("listaCargosPendientes");

        expect(lista.textContent)
            .toContain("Cargo por exceso de tiempo");

        expect(lista.textContent)
            .toContain("Viaje #101");

        expect(lista.textContent)
            .toContain("Viaje #102");

        expect(lista.textContent)
            .toContain("5 minutos excedidos");

        expect(lista.textContent)
            .toContain("10 minutos excedidos");

        expect(lista.textContent)
            .toContain(window.formatearImporte(500));

        expect(lista.textContent)
            .toContain(window.formatearImporte(1000));

        expect(botonPago.disabled).toBe(false);
    });

    test("PEN-04: informa cuando no existen cargos pendientes", async () => {
        consultaResponse = {
            data: [],
            error: null
        };

        await window.cargarCargosPendientesDesdeSupabase();

        expect(
            document.getElementById("cantidadCargosPendientes").textContent
        ).toBe("0");

        expect(
            document.getElementById("totalCargosPendientes").textContent
        ).toBe(window.formatearImporte(0));

        expect(
            document.getElementById("listaCargosPendientes").textContent
        ).toContain("No tenés cargos pendientes de pago.");

        expect(botonPago.disabled).toBe(true);
    });

    test("PEN-05: maneja errores al consultar penalizaciones", async () => {
        consultaResponse = {
            data: null,
            error: {
                message: "Error simulado al consultar penalizaciones."
            }
        };

        await window.cargarCargosPendientesDesdeSupabase();

        expect(
            document.getElementById("cantidadCargosPendientes").textContent
        ).toBe("0");

        expect(
            document.getElementById("totalCargosPendientes").textContent
        ).toBe(window.formatearImporte(0));

        expect(
            document.getElementById("listaCargosPendientes").textContent
        ).toContain(
            "No se pudieron consultar los cargos pendientes."
        );

        expect(
            document.getElementById("mensajeCargosPendientes").textContent
        ).toBe("Error simulado al consultar penalizaciones.");

        expect(botonPago.disabled).toBe(true);
    });

    // --------------------------------------------------
    // VALIDACIÓN Y PROCESAMIENTO DEL PAGO
    // --------------------------------------------------

    test("PEN-06: no procesa el pago cuando falla la validación de tarjeta", async () => {
        validarDatosTarjetaMock.mockResolvedValue(
            "El número de tarjeta no es válido."
        );

        await window.procesarPagoPenalizaciones();

        expect(validarDatosTarjetaMock).toHaveBeenCalled();

        expect(rpcMock).not.toHaveBeenCalled();

        expect(
            document.getElementById("errorPagoPenalizaciones").textContent
        ).toBe("El número de tarjeta no es válido.");

        expect(botonConfirmar.disabled).toBe(false);
        expect(botonConfirmar.textContent.trim()).toBe("Confirmar pago");
    });

    test("PEN-07: ejecuta la RPC de pago cuando la validación es correcta", async () => {
        await window.procesarPagoPenalizaciones();

        expect(rpcMock).toHaveBeenCalledWith(
            "procesar_pago_penalizaciones"
        );
    });

    test("PEN-08: muestra la confirmación después de un pago exitoso", async () => {
        await window.procesarPagoPenalizaciones();

        expect(mostrarModalMock).toHaveBeenCalledWith(
            "¡Pago aprobado!",
            expect.stringContaining("2 penalizaciones"),
            "success"
        );

        expect(mostrarModalMock.mock.calls[0][1])
            .toContain(window.formatearImporte(1500));
    });

    test("PEN-09: cierra el modal de pago y actualiza los cargos pendientes", async () => {
        await window.procesarPagoPenalizaciones();

        expect(window.bootstrap.Modal.getInstance)
            .toHaveBeenCalledWith(
                document.getElementById("penaltyPaymentModal")
            );

        expect(window.__modalBootstrapMock.hide)
            .toHaveBeenCalled();

        // La consulta inicializa el estado de cargos pendientes.
        // La segunda consulta corresponde a la actualización posterior al pago.
        expect(window.supabaseClient.from)
            .toHaveBeenCalledTimes(1);
    });

    test("PEN-10: maneja errores devueltos por la RPC de pago", async () => {
        rpcMock.mockResolvedValue({
            data: null,
            error: {
                message: "Error simulado al procesar el pago."
            }
        });

        await window.procesarPagoPenalizaciones();

        expect(rpcMock).toHaveBeenCalled();

        expect(
            document.getElementById("errorPagoPenalizaciones").textContent
        ).toBe("Error simulado al procesar el pago.");

        expect(mostrarModalMock).not.toHaveBeenCalled();

        expect(botonConfirmar.disabled).toBe(false);
        expect(botonConfirmar.textContent).toBe("Confirmar pago");
    });

    test("PEN-11: informa errores cuando Supabase devuelve una respuesta sin datos", async () => {
        rpcMock.mockResolvedValue({
            data: [],
            error: null
        });

        await window.procesarPagoPenalizaciones();

        expect(rpcMock).toHaveBeenCalled();

        expect(
            document.getElementById("errorPagoPenalizaciones").textContent
        ).not.toBe("");

        expect(mostrarModalMock).not.toHaveBeenCalled();

        expect(botonConfirmar.disabled).toBe(false);
        expect(botonConfirmar.textContent).toBe("Confirmar pago");
    });

    test("PEN-12: continúa el proceso si no encuentra una instancia Bootstrap del modal", async () => {
        window.bootstrap.Modal.getInstance.mockReturnValue(null);

        await window.procesarPagoPenalizaciones();

        expect(rpcMock).toHaveBeenCalledWith(
            "procesar_pago_penalizaciones"
        );

        expect(mostrarModalMock).toHaveBeenCalledWith(
            "¡Pago aprobado!",
            expect.any(String),
            "success"
        );

        expect(botonConfirmar.disabled).toBe(false);
        expect(botonConfirmar.textContent).toBe("Confirmar pago");
    });
});
