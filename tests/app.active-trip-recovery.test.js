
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

describe("cargarViajeActivoDesdeSupabase()", () => {
    let dom;
    let consultas;
    let respuestas;
    let supabaseMock;

    const viajePrueba = {
        id: 501,
        bicicleta_id: 12,
        estacion_origen_id: 1,
        estacion_destino_id: null,
        inicio: "2026-12-09T14:30:00.000Z",
        estado: "en_curso"
    };

    const bicicletaPrueba = {
        codigo: "PB-012"
    };

    const origenPrueba = {
        nombre: "Plaza Independencia"
    };

    const destinoPrueba = {
        nombre: "Parque Avellaneda"
    };

    function crearRespuesta(data, error = null) {
        return { data, error };
    }

    function crearConstructorConsulta(tabla) {
        const builder = {
            select: jest.fn(() => builder),
            eq: jest.fn(() => builder),
            maybeSingle: jest.fn(),
            single: jest.fn()
        };

        consultas.push({
            tabla,
            builder
        });

        const respuesta = respuestas.shift();

        builder.maybeSingle.mockResolvedValue(
            respuesta || crearRespuesta(null)
        );

        builder.single.mockResolvedValue(
            respuesta || crearRespuesta(null)
        );

        return builder;
    }

    function prepararEntorno(respuestasIniciales = []) {
        consultas = [];
        respuestas = [...respuestasIniciales];

        dom = new JSDOM(
            "<!DOCTYPE html><html><body></body></html>",
            {
                url: "http://localhost/index.html",
                runScripts: "outside-only"
            }
        );

        const documentAddEventListener =
            dom.window.document.addEventListener.bind(
                dom.window.document
            );

        jest.spyOn(
            dom.window.document,
            "addEventListener"
        ).mockImplementation((tipo, callback, opciones) => {
            if (tipo !== "DOMContentLoaded") {
                documentAddEventListener(tipo, callback, opciones);
            }
        });

        supabaseMock = {
            from: jest.fn((tabla) =>
                crearConstructorConsulta(tabla)
            )
        };

        dom.window.supabaseClient = supabaseMock;

        dom.window.eval(`
            ${appJsSource}

            usuario = { id: "usuario-test-001" };

            window.__getViajeActivo = () => viajeActivo;

            window.__ejecutarRecuperacion = () =>
                cargarViajeActivoDesdeSupabase();
        `);

        return dom.window;
    }

    afterEach(() => {
        if (dom) {
            dom.window.close();
            dom = null;
        }

        jest.restoreAllMocks();
    });

    test("VIA-01: recupera correctamente un viaje activo con destino pendiente", async () => {
        const window = prepararEntorno([
            crearRespuesta(viajePrueba),
            crearRespuesta(bicicletaPrueba),
            crearRespuesta(origenPrueba)
        ]);

        const resultado =
            await window.__ejecutarRecuperacion();

        expect(resultado).toEqual({
            id: 501,
            bicicletaId: 12,
            bicicletaCodigo: "PB-012",
            inicio: "2026-12-09T14:30:00.000Z",
            origen: "Plaza Independencia",
            destino: "A definir al devolver",
            estado: "en_curso"
        });

        expect(window.__getViajeActivo()).toEqual(resultado);
        expect(consultas).toHaveLength(3);
        expect(supabaseMock.from.mock.calls).toEqual([
            ["viajes"],
            ["bicicletas"],
            ["estaciones"]
        ]);
    });

    test("VIA-02: si no hay viaje activo, devuelve null y limpia viajeActivo", async () => {
        const window = prepararEntorno([
            crearRespuesta(null)
        ]);

        const resultado =
            await window.__ejecutarRecuperacion();

        expect(resultado).toBeNull();
        expect(window.__getViajeActivo()).toBeNull();

        // Solo debe consultar la tabla viajes.
        expect(supabaseMock.from).toHaveBeenCalledTimes(1);
        expect(supabaseMock.from).toHaveBeenCalledWith("viajes");
    });

    test("VIA-03: recupera el nombre del destino cuando está informado", async () => {
        const viajeConDestino = {
            ...viajePrueba,
            estacion_destino_id: 4
        };

        const window = prepararEntorno([
            crearRespuesta(viajeConDestino),
            crearRespuesta(bicicletaPrueba),
            crearRespuesta(origenPrueba),
            crearRespuesta(destinoPrueba)
        ]);

        const resultado =
            await window.__ejecutarRecuperacion();

        expect(resultado.destino).toBe("Parque Avellaneda");

        expect(supabaseMock.from.mock.calls).toEqual([
            ["viajes"],
            ["bicicletas"],
            ["estaciones"],
            ["estaciones"]
        ]);

        expect(consultas[3].builder.eq).toHaveBeenCalledWith(
            "id",
            4
        );
    });

    test("VIA-04: propaga el error al consultar viajes", async () => {
        const error = new Error("Error al consultar viajes");

        const window = prepararEntorno([
            crearRespuesta(null, error)
        ]);

        await expect(
            window.__ejecutarRecuperacion()
        ).rejects.toThrow("Error al consultar viajes");

        expect(supabaseMock.from).toHaveBeenCalledTimes(1);
        expect(window.__getViajeActivo()).toBeNull();
    });

    test("VIA-05: propaga el error al consultar la bicicleta", async () => {
        const error = new Error("Error al consultar bicicleta");

        const window = prepararEntorno([
            crearRespuesta(viajePrueba),
            crearRespuesta(null, error)
        ]);

        await expect(
            window.__ejecutarRecuperacion()
        ).rejects.toThrow("Error al consultar bicicleta");

        expect(supabaseMock.from.mock.calls).toEqual([
            ["viajes"],
            ["bicicletas"]
        ]);
    });

    test("VIA-06: propaga el error al consultar la estación de origen", async () => {
        const error = new Error("Error al consultar origen");

        const window = prepararEntorno([
            crearRespuesta(viajePrueba),
            crearRespuesta(bicicletaPrueba),
            crearRespuesta(null, error)
        ]);

        await expect(
            window.__ejecutarRecuperacion()
        ).rejects.toThrow("Error al consultar origen");

        expect(supabaseMock.from).toHaveBeenCalledTimes(3);
    });

    test("VIA-07: propaga el error al consultar la estación de destino", async () => {
        const viajeConDestino = {
            ...viajePrueba,
            estacion_destino_id: 4
        };

        const error = new Error("Error al consultar destino");

        const window = prepararEntorno([
            crearRespuesta(viajeConDestino),
            crearRespuesta(bicicletaPrueba),
            crearRespuesta(origenPrueba),
            crearRespuesta(null, error)
        ]);

        await expect(
            window.__ejecutarRecuperacion()
        ).rejects.toThrow("Error al consultar destino");

        expect(supabaseMock.from).toHaveBeenCalledTimes(4);
    });

    test("VIA-08: consulta cada registro utilizando los identificadores correctos", async () => {
        const window = prepararEntorno([
            crearRespuesta(viajePrueba),
            crearRespuesta(bicicletaPrueba),
            crearRespuesta(origenPrueba)
        ]);

        await window.__ejecutarRecuperacion();

        expect(consultas[0].builder.select).toHaveBeenCalledWith("*");
        expect(consultas[0].builder.eq).toHaveBeenNthCalledWith(
            1,
            "usuario_id",
            "usuario-test-001"
        );
        expect(consultas[0].builder.eq).toHaveBeenNthCalledWith(
            2,
            "estado",
            "en_curso"
        );
        expect(consultas[0].builder.maybeSingle).toHaveBeenCalled();

        expect(consultas[1].builder.select).toHaveBeenCalledWith(
            "codigo"
        );
        expect(consultas[1].builder.eq).toHaveBeenCalledWith(
            "id",
            12
        );
        expect(consultas[1].builder.single).toHaveBeenCalled();

        expect(consultas[2].builder.select).toHaveBeenCalledWith(
            "nombre"
        );
        expect(consultas[2].builder.eq).toHaveBeenCalledWith(
            "id",
            1
        );
        expect(consultas[2].builder.single).toHaveBeenCalled();
    });
});
