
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

describe("Testing del historial de viajes - app.js", () => {
    let dom;
    let window;
    let fromMock;
    let consultas;

    const viajesPrueba = [
        {
            id: 101,
            bicicleta_id: 1,
            estacion_origen_id: 10,
            estacion_destino_id: 20,
            inicio: "2026-12-08T10:00:00.000Z",
            fin: "2026-12-08T10:35:00.000Z",
            duracion_segundos: 2100,
            km: 2.5,
            estado: "finalizado"
        },
        {
            id: 102,
            bicicleta_id: 2,
            estacion_origen_id: 20,
            estacion_destino_id: 30,
            inicio: "2026-12-07T15:00:00.000Z",
            fin: "2026-12-07T15:45:00.000Z",
            duracion_segundos: 2700,
            km: 3.2,
            estado: "finalizado"
        }
    ];

    const estacionesPrueba = [
        { id: 10, nombre: "Plaza Independencia" },
        { id: 20, nombre: "Parque 9 de Julio" },
        { id: 30, nombre: "Terminal de Ómnibus" }
    ];

    const bicicletasPrueba = [
        { id: 1, codigo: "PB-001" },
        { id: 2, codigo: "PB-002" }
    ];

    function crearConsulta(tabla) {
        const consulta = {
            select: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            order: jest.fn(),
            in: jest.fn()
        };

        if (tabla === "viajes") {
            consulta.order.mockImplementation(() =>
                Promise.resolve(consultas.viajes)
            );
        }

        if (tabla === "estaciones") {
            consulta.in.mockImplementation(() =>
                Promise.resolve(consultas.estaciones)
            );
        }

        if (tabla === "bicicletas") {
            consulta.in.mockImplementation(() =>
                Promise.resolve(consultas.bicicletas)
            );
        }

        return consulta;
    }

    function crearDOM() {
        dom = new JSDOM(
            `<!DOCTYPE html>
            <html>
            <body></body>
            </html>`,
            {
                runScripts: "outside-only",
                url: "http://localhost/index.html"
            }
        );

        window = dom.window;

        const addEventListenerOriginal =
            window.document.addEventListener.bind(window.document);

        window.document.addEventListener = (
            evento,
            callback,
            opciones
        ) => {
            if (evento === "DOMContentLoaded") return;

            return addEventListenerOriginal(
                evento,
                callback,
                opciones
            );
        };

        fromMock = jest.fn((tabla) => crearConsulta(tabla));

        window.supabaseClient = {
            from: fromMock
        };

        window.eval(`
        ${appJsSource}
    
        usuario = { id: "usuario-test-001" };
    
        window.__getTripsForTest = () => trips;
    `);
    }

    function configurarRespuestas({
        viajes = { data: viajesPrueba, error: null },
        estaciones = { data: estacionesPrueba, error: null },
        bicicletas = { data: bicicletasPrueba, error: null }
    } = {}) {
        consultas = {
            viajes,
            estaciones,
            bicicletas
        };
    }

    beforeEach(() => {
        crearDOM();
        configurarRespuestas();
    });

    afterEach(() => {
        if (dom) {
            dom.window.close();
        }

        jest.clearAllMocks();
    });

    test("HIS-01: consulta únicamente los viajes finalizados del usuario", async () => {
        await window.cargarHistorialDesdeSupabase();

        expect(fromMock).toHaveBeenCalledWith("viajes");

        const consultaViajes = fromMock.mock.results[0].value;

        const columnasConsultadas =
        consultaViajes.select.mock.calls[0][0]
            .replace(/\s+/g, " ")
            .trim();

        expect(columnasConsultadas).toBe(
            "id, bicicleta_id, estacion_origen_id, estacion_destino_id, inicio, fin, duracion_segundos, km, estado"
        );

        expect(consultaViajes.eq).toHaveBeenNthCalledWith(
            1,
            "usuario_id",
            "usuario-test-001"
        );

        expect(consultaViajes.eq).toHaveBeenNthCalledWith(
            2,
            "estado",
            "finalizado"
        );

        expect(consultaViajes.order).toHaveBeenCalledWith(
            "inicio",
            { ascending: false }
        );
    });

    test("HIS-02: obtiene los nombres de estaciones y códigos de bicicletas", async () => {
        await window.cargarHistorialDesdeSupabase();

        expect(fromMock).toHaveBeenCalledWith("estaciones");
        expect(fromMock).toHaveBeenCalledWith("bicicletas");

        const consultaEstaciones = fromMock.mock.results[1].value;
        const consultaBicicletas = fromMock.mock.results[2].value;

        expect(consultaEstaciones.select).toHaveBeenCalledWith(
            "id, nombre"
        );

        expect(consultaEstaciones.in).toHaveBeenCalledWith(
            "id",
            [10, 20, 30]
        );

        expect(consultaBicicletas.select).toHaveBeenCalledWith(
            "id, codigo"
        );

        expect(consultaBicicletas.in).toHaveBeenCalledWith(
            "id",
            [1, 2]
        );
    });

    test("HIS-03: transforma correctamente los viajes recibidos", async () => {
        await window.cargarHistorialDesdeSupabase();

        const historial = window.__getTripsForTest()

        expect(historial).toHaveLength(2);

        expect(historial[0]).toMatchObject({
            id: 101,
            bicicletaId: 1,
            bicicletaCodigo: "PB-001",
            origen: "Plaza Independencia",
            destino: "Parque 9 de Julio",
            km: 2.5,
            duracionSegundos: 2100,
            estado: "finalizado"
        });

        expect(historial[1]).toMatchObject({
            id: 102,
            bicicletaId: 2,
            bicicletaCodigo: "PB-002",
            origen: "Parque 9 de Julio",
            destino: "Terminal de Ómnibus",
            km: 3.2,
            duracionSegundos: 2700,
            estado: "finalizado"
        });
    });

    test("HIS-04: deja el historial vacío cuando no existen viajes", async () => {
        configurarRespuestas({
            viajes: {
                data: [],
                error: null
            }
        });

        await window.cargarHistorialDesdeSupabase();

        expect(window.__getTripsForTest()).toEqual([]);

        // No necesita consultar las tablas relacionadas.
        expect(fromMock).toHaveBeenCalledTimes(1);
    });

    test("HIS-05: propaga el error si falla la consulta de viajes", async () => {
        configurarRespuestas({
            viajes: {
                data: null,
                error: { message: "Error al consultar viajes" }
            }
        });

        await expect(
            window.cargarHistorialDesdeSupabase()
        ).rejects.toMatchObject({
            message: "Error al consultar viajes"
        });

        expect(fromMock).toHaveBeenCalledTimes(1);
    });

    test("HIS-06: propaga el error si falla la consulta de estaciones", async () => {
        configurarRespuestas({
            estaciones: {
                data: null,
                error: { message: "Error al consultar estaciones" }
            }
        });

        await expect(
            window.cargarHistorialDesdeSupabase()
        ).rejects.toMatchObject({
            message: "Error al consultar estaciones"
        });
    });

    test("HIS-07: propaga el error si falla la consulta de bicicletas", async () => {
        configurarRespuestas({
            bicicletas: {
                data: null,
                error: { message: "Error al consultar bicicletas" }
            }
        });

        await expect(
            window.cargarHistorialDesdeSupabase()
        ).rejects.toMatchObject({
            message: "Error al consultar bicicletas"
        });
    });
    
    test("HIS-08: diagnóstico de usuario no autenticado", async () => {
        const diagnostico = await window.eval(`
            (async () => {
                usuario = null;
    
                const antes = {
                    usuario: usuario,
                    tieneId: Boolean(usuario?.id)
                };
    
                let errorCapturado = null;
    
                try {
                    await cargarHistorialDesdeSupabase();
                } catch (error) {
                    errorCapturado = error.message;
                }
    
                return {
                    antes,
                    errorCapturado,
                    cantidadViajes: window.__getTripsForTest().length
                };
            })();
        `);
    
        console.log("DIAGNÓSTICO HIS-08:", diagnostico);
        console.log("LLAMADAS SUPABASE:", fromMock.mock.calls);
    
        expect(diagnostico.antes.usuario).toBeNull();
        expect(diagnostico.antes.tieneId).toBe(false);
    });

});
