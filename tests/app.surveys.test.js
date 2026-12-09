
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

describe("Testing de encuestas de satisfacción - app.js", () => {
    let dom;
    let window;
    let document;
    let rpcMock;
    let fromMock;
    let queryMock;
    let modalShowMock;
    let modalHideMock;

    function crearDOM() {
        dom = new JSDOM(
            `<!DOCTYPE html>
            <html>
            <body>
                <span id="cantidadEncuestasPendientes"></span>
                <div id="listaEncuestasPendientes"></div>

                <input id="encuestaId" value="">
                <input id="calificacionGeneral" value="">
                <input id="estadoBicicleta" value="">
                <input id="experienciaEstacion" value="">
                <textarea id="comentarioEncuesta"></textarea>

                <div id="errorEncuesta"></div>
                <button id="btnGuardarEncuesta">Enviar encuesta</button>

                <div id="encuestaRespuestaModal"></div>
                <div id="mensajeEncuestas"></div>
            </body>
            </html>`,
            {
                runScripts: "outside-only",
                url: "http://localhost/index.html"
            }
        );

        window = dom.window;
        document = window.document;

        const addEventListenerOriginal =
            document.addEventListener.bind(document);

        document.addEventListener = (evento, callback, opciones) => {
            if (evento === "DOMContentLoaded") return;

            return addEventListenerOriginal(
                evento,
                callback,
                opciones
            );
        };

        modalShowMock = jest.fn();
        modalHideMock = jest.fn();

        window.bootstrap = {
            Modal: {
                getOrCreateInstance: jest.fn(() => ({
                    show: modalShowMock,
                    hide: modalHideMock
                })),
                getInstance: jest.fn(() => ({
                    show: modalShowMock,
                    hide: modalHideMock
                }))
            }
        };

        queryMock = {
            select: jest.fn(),
            eq: jest.fn(),
            order: jest.fn()
        };

        queryMock.select.mockReturnValue(queryMock);
        queryMock.eq.mockReturnValue(queryMock);

        fromMock = jest.fn(() => queryMock);

        rpcMock = jest.fn();

        window.supabaseClient = {
            from: fromMock,
            rpc: rpcMock
        };

        // Se carga app.js y se asigna el usuario dentro de la misma evaluación.
        window.eval(`
            ${appJsSource}
            usuario = { id: "usuario-test-001" };
        `);
    }

    beforeEach(() => {
        crearDOM();
    });

    afterEach(() => {
        if (dom) {
            dom.window.close();
        }
        jest.clearAllMocks();
    });

    test("ENC-01: consulta las encuestas pendientes del usuario actual", async () => {
        queryMock.order.mockResolvedValue({
            data: [],
            error: null
        });

        await window.cargarEncuestasPendientesDesdeSupabase();

        expect(fromMock).toHaveBeenCalledWith("encuestas_satisfaccion");

        expect(queryMock.select).toHaveBeenCalledWith(
            "id, viaje_id, fecha_creacion, estado"
        );

        expect(queryMock.eq).toHaveBeenNthCalledWith(
            1,
            "usuario_id",
            "usuario-test-001"
        );

        expect(queryMock.eq).toHaveBeenNthCalledWith(
            2,
            "estado",
            "pendiente"
        );

        expect(queryMock.order).toHaveBeenCalledWith(
            "fecha_creacion",
            { ascending: false }
        );
    });

    test("ENC-02: muestra correctamente la lista vacía", async () => {
        queryMock.order.mockResolvedValue({
            data: [],
            error: null
        });

        await window.cargarEncuestasPendientesDesdeSupabase();

        expect(
            document.getElementById("cantidadEncuestasPendientes").textContent
        ).toBe("0");

        expect(
            document.getElementById("listaEncuestasPendientes").textContent
        ).toContain("No tenés encuestas pendientes");
    });

    test("ENC-03: muestra la cantidad de encuestas recibidas", () => {
        window.mostrarEncuestasPendientes([
            {
                id: 10,
                viaje_id: 100,
                fecha_creacion: "2026-12-01T12:00:00",
                estado: "pendiente"
            },
            {
                id: 11,
                viaje_id: 101,
                fecha_creacion: "2026-12-02T12:00:00",
                estado: "pendiente"
            }
        ]);

        expect(
            document.getElementById("cantidadEncuestasPendientes").textContent
        ).toBe("2");
    });
    test("ENC-04: muestra los datos y permite abrir una encuesta", () => {
        window.mostrarEncuestasPendientes([
            {
                id: 10,
                viaje_id: 100,
                fecha_creacion: "2026-12-01T12:00:00",
                estado: "pendiente"
            }
        ]);
    
        const lista = document.getElementById(
            "listaEncuestasPendientes"
        );
    
        expect(lista.textContent).toContain("100");
        expect(lista.textContent.toLowerCase()).toContain("pendiente");
    
        const boton = lista.querySelector("button");
    
        expect(boton).not.toBeNull();
    
        boton.click();
    
        expect(document.getElementById("encuestaId").value).toBe("10");
        expect(modalShowMock).toHaveBeenCalled();
    });

    test("ENC-05: abre una encuesta y asigna su identificador", () => {
        window.abrirEncuesta(10);

        expect(document.getElementById("encuestaId").value).toBe("10");
        expect(modalShowMock).toHaveBeenCalled();
    });

    test("ENC-06: limpia los campos al abrir una nueva encuesta", () => {
        document.getElementById("calificacionGeneral").value = "5";
        document.getElementById("estadoBicicleta").value = "4";
        document.getElementById("experienciaEstacion").value = "3";
        document.getElementById("comentarioEncuesta").value = "Comentario anterior";
        document.getElementById("errorEncuesta").textContent = "Error anterior";

        window.abrirEncuesta(15);

        expect(document.getElementById("calificacionGeneral").value).toBe("");
        expect(document.getElementById("estadoBicicleta").value).toBe("");
        expect(document.getElementById("experienciaEstacion").value).toBe("");
        expect(document.getElementById("comentarioEncuesta").value).toBe("");
        expect(document.getElementById("errorEncuesta").textContent).toBe("");
    });

    test("ENC-07: no envía una respuesta si faltan calificaciones", async () => {
        document.getElementById("encuestaId").value = "10";
        document.getElementById("calificacionGeneral").value = "";
        document.getElementById("estadoBicicleta").value = "4";
        document.getElementById("experienciaEstacion").value = "5";

        await window.guardarRespuestaEncuesta();

        expect(rpcMock).not.toHaveBeenCalled();
        expect(
            document.getElementById("errorEncuesta").textContent
        ).not.toBe("");
    });

    test("ENC-08: rechaza calificaciones fuera del rango de 1 a 5", async () => {
        document.getElementById("encuestaId").value = "10";
        document.getElementById("calificacionGeneral").value = "6";
        document.getElementById("estadoBicicleta").value = "4";
        document.getElementById("experienciaEstacion").value = "5";

        await window.guardarRespuestaEncuesta();

        expect(rpcMock).not.toHaveBeenCalled();
        expect(
            document.getElementById("errorEncuesta").textContent
        ).not.toBe("");
    });

    test("ENC-09: rechaza comentarios que superan los 1000 caracteres", async () => {
        document.getElementById("encuestaId").value = "10";
        document.getElementById("calificacionGeneral").value = "5";
        document.getElementById("estadoBicicleta").value = "4";
        document.getElementById("experienciaEstacion").value = "5";
        document.getElementById("comentarioEncuesta").value = "A".repeat(1001);

        await window.guardarRespuestaEncuesta();

        expect(rpcMock).not.toHaveBeenCalled();
        expect(
            document.getElementById("errorEncuesta").textContent
        ).not.toBe("");
    });

    test("ENC-10: no envía una respuesta sin un ID de encuesta válido", async () => {
        document.getElementById("encuestaId").value = "";
        document.getElementById("calificacionGeneral").value = "5";
        document.getElementById("estadoBicicleta").value = "4";
        document.getElementById("experienciaEstacion").value = "5";

        await window.guardarRespuestaEncuesta();

        expect(rpcMock).not.toHaveBeenCalled();
        expect(
            document.getElementById("errorEncuesta").textContent
        ).not.toBe("");
    });

    test("ENC-11: propaga errores al consultar encuestas pendientes", async () => {
        queryMock.order.mockResolvedValue({
            data: null,
            error: new Error("Error de consulta")
        });
    
        await expect(
            window.cargarEncuestasPendientesDesdeSupabase()
        ).rejects.toMatchObject({
            message: "Error de consulta"
        });
    
        expect(fromMock).toHaveBeenCalledWith("encuestas_satisfaccion");
    });
});

