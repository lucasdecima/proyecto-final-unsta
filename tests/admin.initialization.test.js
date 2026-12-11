
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

describe("Inicialización y protección del panel administrativo", () => {
    let dom;
    let window;
    let document;
    let callbackDOMContentLoaded;

    let verificarSesionMock;
    let inicializarNavegacionMock;
    let cargarIndicadoresMock;

    async function ejecutarInicializacion() {
        await callbackDOMContentLoaded();
    }

    beforeEach(() => {
        const jsPath = path.join(__dirname, "../js/admin.js");
        const adminCode = fs.readFileSync(jsPath, "utf8");

        dom = new JSDOM(`
            <!DOCTYPE html>
            <html>
                <body>
                    <span id="nombreAdministrador"></span>
                    <div id="adminContenido" style="display: none;"></div>
                </body>
            </html>
        `, {
            runScripts: "outside-only",
            url: "http://localhost/admin.html"
        });

        window = dom.window;
        document = window.document;

        callbackDOMContentLoaded = null;

        const addEventListenerOriginal =
            document.addEventListener.bind(document);

        document.addEventListener = (tipo, listener, opciones) => {
            if (tipo === "DOMContentLoaded") {
                callbackDOMContentLoaded = listener;
                return;
            }

            return addEventListenerOriginal(tipo, listener, opciones);
        };

        verificarSesionMock = jest.fn();

      verificarSesionMock = jest.fn();

inicializarNavegacionMock = jest.fn();

cargarIndicadoresMock = jest.fn()
    .mockResolvedValue(undefined);

window.verificarSesion = verificarSesionMock;

window.__inicializarNavegacionSpy =
    inicializarNavegacionMock;

window.__cargarIndicadoresSpy =
    cargarIndicadoresMock;

// Aislamos las llamadas internas sin modificar admin.js.
const adminCodePrueba = adminCode
    .replace(
        "inicializarNavegacionAdmin();",
        "window.__inicializarNavegacionSpy();"
    )
    .replace(
        "await cargarIndicadoresAdmin();",
        "await window.__cargarIndicadoresSpy();"
    );

window.eval(adminCodePrueba);

        expect(callbackDOMContentLoaded).toEqual(expect.any(Function));
    });

    afterEach(() => {
        dom.window.close();
        jest.restoreAllMocks();
    });

    // --------------------------------------------------
    // INI-01 a INI-03: verificación de sesión
    // --------------------------------------------------

    test("INI-01: verifica la sesión al iniciar el panel", async () => {
        verificarSesionMock.mockResolvedValue(false);

        await ejecutarInicializacion();

        expect(verificarSesionMock).toHaveBeenCalledTimes(1);
    });

    test("INI-02: detiene la inicialización si la sesión no está permitida", async () => {
        verificarSesionMock.mockResolvedValue(false);

        window.usuarioAutenticado = {
            id: "usuario-1",
            nombre: "Usuario",
            rol: "admin"
        };

        await ejecutarInicializacion();

        expect(inicializarNavegacionMock).not.toHaveBeenCalled();
        expect(cargarIndicadoresMock).not.toHaveBeenCalled();

        expect(
            document.getElementById("adminContenido").style.display
        ).toBe("none");
    });

    test("INI-03: continúa si la sesión está permitida", async () => {
        verificarSesionMock.mockResolvedValue(true);

        window.usuarioAutenticado = {
            id: "admin-1",
            nombre: "Administradora",
            rol: "admin"
        };

        await ejecutarInicializacion();

        expect(verificarSesionMock).toHaveBeenCalledTimes(1);
        expect(inicializarNavegacionMock).toHaveBeenCalledTimes(1);
        expect(cargarIndicadoresMock).toHaveBeenCalledTimes(1);
    });

    // --------------------------------------------------
    // INI-04 a INI-06: control de rol
    // --------------------------------------------------

    test("INI-04: no inicializa el panel si no existe usuario autenticado", async () => {
        verificarSesionMock.mockResolvedValue(true);

        window.usuarioAutenticado = null;

        await ejecutarInicializacion();

        expect(inicializarNavegacionMock).not.toHaveBeenCalled();
        expect(cargarIndicadoresMock).not.toHaveBeenCalled();

        expect(
            document.getElementById("adminContenido").style.display
        ).toBe("none");
    });

    test("INI-05: no inicializa el panel para un usuario común", async () => {
        verificarSesionMock.mockResolvedValue(true);

        window.usuarioAutenticado = {
            id: "usuario-2",
            nombre: "Usuario común",
            rol: "usuario"
        };

        await ejecutarInicializacion();

        expect(inicializarNavegacionMock).not.toHaveBeenCalled();
        expect(cargarIndicadoresMock).not.toHaveBeenCalled();

        expect(
            document.getElementById("adminContenido").style.display
        ).toBe("none");
    });

    test("INI-06: no permite el acceso si el rol no está definido", async () => {
        verificarSesionMock.mockResolvedValue(true);

        window.usuarioAutenticado = {
            id: "usuario-3",
            nombre: "Sin rol"
        };

        await ejecutarInicializacion();

        expect(inicializarNavegacionMock).not.toHaveBeenCalled();
        expect(cargarIndicadoresMock).not.toHaveBeenCalled();
    });

    // --------------------------------------------------
    // INI-07 a INI-09: inicialización del administrador
    // --------------------------------------------------

    test("INI-07: muestra el nombre del administrador autenticado", async () => {
        verificarSesionMock.mockResolvedValue(true);

        window.usuarioAutenticado = {
            id: "admin-2",
            nombre: "Paula Administradora",
            rol: "admin"
        };

        await ejecutarInicializacion();

        expect(
            document.getElementById("nombreAdministrador").textContent
        ).toBe("Paula Administradora");
    });

    test("INI-08: muestra el contenido del panel para un administrador", async () => {
        verificarSesionMock.mockResolvedValue(true);

        window.usuarioAutenticado = {
            id: "admin-3",
            nombre: "Admin",
            rol: "admin"
        };

        await ejecutarInicializacion();

        expect(
            document.getElementById("adminContenido").style.display
        ).toBe("block");
    });

    test("INI-09: inicializa navegación e indicadores únicamente para administradores", async () => {
        verificarSesionMock.mockResolvedValue(true);

        window.usuarioAutenticado = {
            id: "admin-4",
            nombre: "Admin",
            rol: "admin"
        };

        await ejecutarInicializacion();

        expect(inicializarNavegacionMock).toHaveBeenCalledTimes(1);
        expect(cargarIndicadoresMock).toHaveBeenCalledTimes(1);
    });

});
