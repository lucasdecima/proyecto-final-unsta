
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const appJsSource = fs.readFileSync(
    path.join(__dirname, "../js/app.js"),
    "utf8"
);

describe("APP - Inicio de alquiler (rentBike)", () => {
    let dom;
    let window;
    let document;
    let mocks;
    let boton;
    let rpcMock;

    const bicicletaPrueba = {
        id: 25,
        qr_codigo: "QR-TEST-025",
        codigo: "PB-025"
    };

    const alquilerPrueba = {
        viaje_id: 101,
        bicicleta_id: 25,
        bicicleta_codigo: "PB-025",
        inicio: "2026-12-09T15:00:00Z",
        estado: "en_curso"
    };

    function prepararEstadoListo() {
        window.__test.setViajeActivo(null);
        window.__test.setBicicletaSeleccionada({ ...bicicletaPrueba });
        window.__test.setQrVerificado(true);
        window.__test.setUbicacionVerificada(true);
        window.__test.setEstaciones({
            "1": {
                id: 10,
                nombre: "Plaza Independencia"
            }
        });

        document.getElementById("origen").value = "1";
    }

    beforeEach(() => {
        jest.useFakeTimers();

        dom = new JSDOM(`
            <!DOCTYPE html>
            <html>
            <body>
                <select id="origen">
                    <option value="">Seleccionar estación</option>
                    <option value="1">Plaza Independencia</option>
                </select>

                <button id="btnAlquilar">Confirmar Alquiler</button>

                <div id="rentBikeModal"></div>
                <div id="successModal"></div>

                <span id="bicicletaConfirmada"></span>
            </body>
            </html>
        `, {
            url: "http://localhost/index.html",
            runScripts: "outside-only"
        });

        window = dom.window;
        document = window.document;

        // Evita ejecutar automáticamente la inicialización de la aplicación.
        const addEventListenerOriginal =
            document.addEventListener.bind(document);

        document.addEventListener = (tipo, callback, opciones) => {
            if (tipo === "DOMContentLoaded") return;

            return addEventListenerOriginal(
                tipo,
                callback,
                opciones
            );
        };

        boton = document.getElementById("btnAlquilar");

        rpcMock = jest.fn().mockResolvedValue({
            data: [{ ...alquilerPrueba }],
            error: null
        });

        mocks = {
            mostrarModal: jest.fn(),

            consultarMembresiaActiva: jest.fn().mockResolvedValue({
                id: 1,
                tipo_plan: "mensual",
                estado: "activa"
            }),

            actualizarTiempoDisponibleHoy:
                jest.fn().mockResolvedValue(480),

            cargarEstacionesDesdeSupabase:
                jest.fn().mockResolvedValue(undefined),

            actualizarSelectEstaciones: jest.fn(),

            renderEstaciones: jest.fn(),

            actualizarIndicadoresActividadHoy:
                jest.fn().mockResolvedValue(undefined),

            mostrarViajeActivo: jest.fn(),

            mostrarBicicletasDisponibles: jest.fn()
        };

        window.supabaseClient = {
            rpc: rpcMock
        };

        window.bootstrap = {
            Modal: {
                getInstance: jest.fn().mockReturnValue({
                    hide: jest.fn()
                }),

                getOrCreateInstance: jest.fn().mockReturnValue({
                    show: jest.fn(),
                    hide: jest.fn()
                })
            }
        };

        window.__mocks = mocks;

        // Se evalúa app.js y se inyectan los mocks en el mismo contexto
        // para acceder correctamente a las variables globales lexicales.
        window.eval(`
            ${appJsSource}

            mostrarModal = window.__mocks.mostrarModal;
            consultarMembresiaActiva =
                window.__mocks.consultarMembresiaActiva;
            actualizarTiempoDisponibleHoy =
                window.__mocks.actualizarTiempoDisponibleHoy;
            cargarEstacionesDesdeSupabase =
                window.__mocks.cargarEstacionesDesdeSupabase;
            actualizarSelectEstaciones =
                window.__mocks.actualizarSelectEstaciones;
            renderEstaciones =
                window.__mocks.renderEstaciones;
            actualizarIndicadoresActividadHoy =
                window.__mocks.actualizarIndicadoresActividadHoy;
            mostrarViajeActivo =
                window.__mocks.mostrarViajeActivo;
            mostrarBicicletasDisponibles =
                window.__mocks.mostrarBicicletasDisponibles;

            window.__test = {
                setViajeActivo: value => viajeActivo = value,
                getViajeActivo: () => viajeActivo,

                setBicicletaSeleccionada:
                    value => bicicletaSeleccionada = value,

                getBicicletaSeleccionada:
                    () => bicicletaSeleccionada,

                setQrVerificado:
                    value => qrVerificado = value,

                getQrVerificado:
                    () => qrVerificado,

                setUbicacionVerificada:
                    value => ubicacionVerificada = value,

                setEstaciones:
                    value => estaciones = value
            };
        `);

        prepararEstadoListo();
    });

    afterEach(() => {
        jest.useRealTimers();

        if (dom) {
            dom.window.close();
        }
    });

    test("RB-01: impide alquilar si existe un viaje activo", async () => {
        window.__test.setViajeActivo({
            id: 50,
            estado: "en_curso"
        });

        const resultado = await window.rentBike();

        expect(resultado).toBe(false);
        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "Viaje pendiente de devolución",
            expect.any(String),
            "warning"
        );

        expect(rpcMock).not.toHaveBeenCalled();
    });

    test("RB-02: exige seleccionar una estación de origen", async () => {
        document.getElementById("origen").value = "";

        const resultado = await window.rentBike();

        expect(resultado).toBe(false);
        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "Seleccioná una estación",
            expect.any(String),
            "warning"
        );

        expect(rpcMock).not.toHaveBeenCalled();
    });

    test("RB-03: rechaza una estación que no existe", async () => {
        document.getElementById("origen").value = "99";

        const resultado = await window.rentBike();

        expect(resultado).toBe(false);
        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "Seleccioná una estación",
            expect.any(String),
            "warning"
        );

        expect(rpcMock).not.toHaveBeenCalled();
    });

    test("RB-04: exige verificar la ubicación", async () => {
        window.__test.setUbicacionVerificada(false);

        const resultado = await window.rentBike();

        expect(resultado).toBe(false);
        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "Ubicación no verificada",
            expect.any(String),
            "warning"
        );

        expect(rpcMock).not.toHaveBeenCalled();
    });

    test("RB-05: exige seleccionar una bicicleta", async () => {
        window.__test.setBicicletaSeleccionada(null);

        const resultado = await window.rentBike();

        expect(resultado).toBe(false);
        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "Seleccioná una bicicleta",
            expect.any(String),
            "warning"
        );

        expect(rpcMock).not.toHaveBeenCalled();
    });

    test("RB-06: exige verificar el QR", async () => {
        window.__test.setQrVerificado(false);

        const resultado = await window.rentBike();

        expect(resultado).toBe(false);
        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "QR no verificado",
            expect.any(String),
            "warning"
        );

        expect(rpcMock).not.toHaveBeenCalled();
    });

    test("RB-07: exige que la bicicleta tenga código QR", async () => {
        window.__test.setBicicletaSeleccionada({
            id: 25,
            qr_codigo: null
        });

        const resultado = await window.rentBike();

        expect(resultado).toBe(false);
        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "QR no verificado",
            expect.any(String),
            "warning"
        );

        expect(rpcMock).not.toHaveBeenCalled();
    });

    test("RB-08: maneja errores al consultar la membresía", async () => {
        mocks.consultarMembresiaActiva.mockRejectedValue(
            new Error("Error de consulta de membresía")
        );

        const resultado = await window.rentBike();

        expect(resultado).toBe(false);
        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "Error al consultar la membresía",
            expect.any(String),
            "danger"
        );

        expect(rpcMock).not.toHaveBeenCalled();
    });

    test("RB-09: impide alquilar sin membresía activa", async () => {
        mocks.consultarMembresiaActiva.mockResolvedValue(null);

        const resultado = await window.rentBike();

        expect(resultado).toBe(false);
        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "Membresía vencida",
            expect.any(String),
            "warning"
        );

        expect(rpcMock).not.toHaveBeenCalled();
    });

    test("RB-10: impide alquilar cuando no queda tiempo diario", async () => {
        mocks.actualizarTiempoDisponibleHoy.mockResolvedValue(0);

        const resultado = await window.rentBike();

        expect(resultado).toBe(false);
        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "Límite diario alcanzado",
            expect.any(String),
            "warning"
        );

        expect(rpcMock).not.toHaveBeenCalled();
    });

    test("RB-11: maneja errores al consultar el tiempo disponible", async () => {
        mocks.actualizarTiempoDisponibleHoy.mockRejectedValue(
            new Error("Error al consultar tiempo")
        );

        const resultado = await window.rentBike();

        expect(resultado).toBe(false);
        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "Error al verificar el tiempo disponible",
            expect.any(String),
            "danger"
        );

        expect(rpcMock).not.toHaveBeenCalled();
    });

    test("RB-12: ejecuta la RPC con los parámetros correctos", async () => {
        await window.rentBike();

        expect(rpcMock).toHaveBeenCalledWith(
            "iniciar_alquiler",
            {
                p_estacion_origen_id: 10,
                p_bicicleta_id: 25,
                p_qr_codigo: "QR-TEST-025"
            }
        );
    });

    test("RB-13: registra correctamente el viaje activo", async () => {
        const resultado = await window.rentBike();

        expect(resultado).toBe(true);

        expect(window.__test.getViajeActivo()).toEqual({
            id: 101,
            bicicletaId: 25,
            bicicletaCodigo: "PB-025",
            inicio: "2026-12-09T15:00:00Z",
            origen: "1",
            destino: "A definir al devolver",
            estado: "en_curso"
        });
    });

    test("RB-14: actualiza estaciones y disponibilidad después del alquiler", async () => {
        await window.rentBike();

        expect(
            mocks.cargarEstacionesDesdeSupabase
        ).toHaveBeenCalledTimes(1);

        expect(
            mocks.actualizarSelectEstaciones
        ).toHaveBeenCalledTimes(1);

        expect(
            mocks.renderEstaciones
        ).toHaveBeenCalledTimes(1);

        expect(
            mocks.mostrarViajeActivo
        ).toHaveBeenCalledTimes(1);
    });

    test("RB-15: limpia la bicicleta seleccionada y el estado del QR", async () => {
        await window.rentBike();

        expect(
            window.__test.getBicicletaSeleccionada()
        ).toBeNull();

        expect(
            window.__test.getQrVerificado()
        ).toBe(false);
    });

    test("RB-16: maneja una respuesta vacía de Supabase", async () => {
        rpcMock.mockResolvedValue({
            data: [],
            error: null
        });

        const resultado = await window.rentBike();

        expect(resultado).toBe(false);

        expect(window.__test.getViajeActivo()).toBeNull();

        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "No se pudo realizar el alquiler",
            "Supabase no devolvió los datos del alquiler.",
            "danger"
        );
    });

    test("RB-17: maneja errores devueltos por la RPC", async () => {
        rpcMock.mockResolvedValue({
            data: null,
            error: {
                message: "La bicicleta ya no está disponible."
            }
        });

        const resultado = await window.rentBike();

        expect(resultado).toBe(false);

        expect(window.__test.getViajeActivo()).toBeNull();

        expect(mocks.mostrarModal).toHaveBeenCalledWith(
            "No se pudo realizar el alquiler",
            "La bicicleta ya no está disponible.",
            "danger"
        );
    });

    test("RB-18: restaura el botón después de completar el proceso", async () => {
        await window.rentBike();

        expect(boton.disabled).toBe(true);
        expect(boton.textContent.trim()).toBe("Confirmar Alquiler");
    });

    test("RB-19: restaura el botón después de un error de RPC", async () => {
        rpcMock.mockResolvedValue({
            data: null,
            error: {
                message: "Error de alquiler"
            }
        });

        await window.rentBike();

        expect(boton.disabled).toBe(true);
        expect(boton.textContent.trim()).toBe("Confirmar Alquiler");
    });

    test("RB-20: muestra la bicicleta confirmada y abre el modal de éxito", async () => {
        await window.rentBike();

        expect(
            document.getElementById("bicicletaConfirmada").textContent
        ).toBe("PB-025");

        expect(
            window.bootstrap.Modal.getOrCreateInstance
        ).toHaveBeenCalledWith(
            document.getElementById("successModal")
        );
    });
});
