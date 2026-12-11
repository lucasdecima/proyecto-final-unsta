
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

describe("Gestión de usuarios - Panel administrativo", () => {
    let dom;
    let window;
    let document;
    let consultas;
    let respuestaProfiles;
    let respuestaMembresias;
    let rpcMock;
    let modalShow;
    let consoleError;

    const usuariosPrueba = [
        {
            id: "u1",
            nombre: "Ana Pérez",
            rol: "admin",
            fecha_registro: "2026-11-01T10:00:00Z"
        },
        {
            id: "u2",
            nombre: "Juan López",
            rol: "usuario",
            fecha_registro: "2026-11-02T10:00:00Z"
        },
        {
            id: "u3",
            nombre: "María Gómez",
            rol: "usuario",
            fecha_registro: "2026-11-03T10:00:00Z"
        }
    ];

    const membresiasPrueba = [
        {
            usuario_id: "u1",
            membresia_activa: true
        },
        {
            usuario_id: "u2",
            membresia_activa: false
        }
    ];

    function configurarSupabase({
        profiles = { data: usuariosPrueba, error: null },
        membresias = { data: membresiasPrueba, error: null }
    } = {}) {
        consultas = [];

        respuestaProfiles = profiles;
        respuestaMembresias = membresias;

        window.supabaseClient = {
            from: jest.fn(tabla => {
                const consulta = {
                    tabla,
                    columnas: null,
                    orden: null
                };

                consultas.push(consulta);

                const builder = {
                    select: jest.fn(columnas => {
                        consulta.columnas = columnas;
                        return builder;
                    }),

                    order: jest.fn((columna, opciones) => {
                        consulta.orden = { columna, opciones };
                        return builder;
                    }),

                    then: (resolve, reject) =>
                        Promise.resolve(respuestaProfiles).then(
                            resolve,
                            reject
                        )
                };

                return builder;
            }),

            rpc: rpcMock
        };

        // La consulta de profiles es la única consulta .from()
        // realizada por cargarUsuariosAdmin().
    }

    function establecerUsuarios(usuarios) {
        window.__adminUsersApi.establecerDatos(usuarios);
    }

    beforeEach(() => {
        const htmlPath = path.join(__dirname, "../admin.html");
        const jsPath = path.join(__dirname, "../js/admin.js");

        const html = fs.readFileSync(htmlPath, "utf8");
        const adminCode = fs.readFileSync(jsPath, "utf8");

        dom = new JSDOM(html, {
            runScripts: "outside-only",
            url: "http://localhost/admin.html"
        });

        window = dom.window;
        document = window.document;

        const elementos = {
            mensajeUsuariosAdmin: "div",
            tablaUsuariosAdmin: "table",
            cuerpoUsuariosAdmin: "tbody",
            filtroRolUsuariosAdmin: "select",
            totalPerfilesAdmin: "span",
            totalAdministradoresUsuariosAdmin: "span",
            totalUsuariosComunesListadoAdmin: "span",
            contenidoDetalleUsuarioAdmin: "div",
            modalDetalleUsuarioAdmin: "div"
        };

        Object.entries(elementos).forEach(([id, tag]) => {
            if (!document.getElementById(id)) {
                const elemento = document.createElement(tag);
                elemento.id = id;
                document.body.appendChild(elemento);
            }
        });

        const filtro = document.getElementById(
            "filtroRolUsuariosAdmin"
        );

        filtro.innerHTML = `
            <option value="todos">Todos</option>
            <option value="admin">Administradores</option>
            <option value="usuario">Usuarios</option>
        `;

        filtro.value = "todos";

        modalShow = jest.fn();

        window.bootstrap = {
            Modal: {
                getOrCreateInstance: () => ({
                    show: modalShow,
                    hide: jest.fn()
                })
            }
        };

        const addEventListenerOriginal =
            document.addEventListener.bind(document);

        document.addEventListener = (tipo, listener, opciones) => {
            if (tipo === "DOMContentLoaded") return;

            return addEventListenerOriginal(tipo, listener, opciones);
        };

        rpcMock = jest.fn().mockImplementation(() =>
            Promise.resolve({
                data: membresiasPrueba,
                error: null
            })
        );

        window.eval(`
            ${adminCode}

            window.__adminUsersApi = {
                establecerDatos: datos => {
                    usuariosAdminCache = datos;
                },
                obtenerDatos: () => usuariosAdminCache,
                cargar: cargarUsuariosAdmin,
                actualizarIndicadores: actualizarIndicadoresUsuariosAdmin,
                renderizar: renderizarUsuariosAdmin,
                mostrarDetalle: mostrarDetalleUsuarioAdmin,
                inicializarEventos: inicializarEventosUsuariosAdmin,
                escapar: escaparTextoUsuarioAdmin,
                formatearFecha: formatearFechaUsuarioAdmin
            };
        `);

        configurarSupabase();

        consoleError = jest
            .spyOn(window.console, "error")
            .mockImplementation(() => {});
    });

    afterEach(() => {
        dom.window.close();
        jest.restoreAllMocks();
    });

    // --------------------------------------------------
    // USR-01 a USR-07: carga desde Supabase
    // --------------------------------------------------

    test("USR-01: consulta los perfiles de usuarios", async () => {
        await window.__adminUsersApi.cargar();

        expect(
            consultas.some(c => c.tabla === "profiles")
        ).toBe(true);
    });

    test("USR-02: solicita las columnas necesarias de profiles", async () => {
        await window.__adminUsersApi.cargar();

        const consulta = consultas.find(
            c => c.tabla === "profiles"
        );

        expect(consulta.columnas).toBe(
            "id, nombre, rol, fecha_registro"
        );
    });

    test("USR-03: ordena los perfiles por fecha de registro descendente", async () => {
        await window.__adminUsersApi.cargar();

        const consulta = consultas.find(
            c => c.tabla === "profiles"
        );

        expect(consulta.orden).toEqual({
            columna: "fecha_registro",
            opciones: { ascending: false }
        });
    });

    test("USR-04: consulta las membresías mediante la RPC correspondiente", async () => {
        await window.__adminUsersApi.cargar();

        expect(rpcMock).toHaveBeenCalledWith(
            "obtener_membresias_usuarios_admin"
        );
    });

    test("USR-05: guarda los usuarios recibidos en la caché", async () => {
        await window.__adminUsersApi.cargar();

        expect(
            window.__adminUsersApi.obtenerDatos()
        ).toHaveLength(3);
    });

    test("USR-06: relaciona correctamente la membresía activa", async () => {
        await window.__adminUsersApi.cargar();

        const usuarios = window.__adminUsersApi.obtenerDatos();

        expect(usuarios.find(u => u.id === "u1").membresiaActiva)
            .toBe(true);

        expect(usuarios.find(u => u.id === "u2").membresiaActiva)
            .toBe(false);
    });

    test("USR-07: considera inactiva la membresía cuando la RPC no devuelve al usuario", async () => {
        rpcMock.mockResolvedValue({
            data: [
                {
                    usuario_id: "u1",
                    membresia_activa: true
                }
            ],
            error: null
        });

        await window.__adminUsersApi.cargar();

        const usuarios = window.__adminUsersApi.obtenerDatos();

        expect(
            usuarios.find(u => u.id === "u3").membresiaActiva
        ).toBe(false);
    });

    // --------------------------------------------------
    // USR-08 a USR-11: errores y respuestas vacías
    // --------------------------------------------------

    test("USR-08: maneja una respuesta sin perfiles", async () => {
        configurarSupabase({
            profiles: { data: [], error: null },
            membresias: { data: [], error: null }
        });

        await window.__adminUsersApi.cargar();

        expect(window.__adminUsersApi.obtenerDatos()).toEqual([]);

        expect(
            document.getElementById("mensajeUsuariosAdmin").textContent
        ).toContain("Todavía no hay usuarios registrados.");
    });

    test("USR-09: informa un error al consultar profiles", async () => {
        configurarSupabase({
            profiles: {
                data: null,
                error: { message: "Error de perfiles" }
            }
        });

        await window.__adminUsersApi.cargar();

        expect(
            document.getElementById("mensajeUsuariosAdmin").textContent
        ).toContain("No se pudieron cargar los usuarios");

        expect(consoleError).toHaveBeenCalled();
    });

    test("USR-10: informa un error al consultar la RPC de membresías", async () => {
        rpcMock.mockResolvedValue({
            data: null,
            error: { message: "Error de membresías" }
        });

        await window.__adminUsersApi.cargar();

        expect(
            document.getElementById("mensajeUsuariosAdmin").textContent
        ).toContain("No se pudieron cargar los usuarios");
    });

    test("USR-11: maneja una respuesta nula de membresías sin error", async () => {
        rpcMock.mockResolvedValue({
            data: null,
            error: null
        });

        await window.__adminUsersApi.cargar();

        const usuarios = window.__adminUsersApi.obtenerDatos();

        expect(usuarios).toHaveLength(3);
        expect(usuarios.every(u => u.membresiaActiva === false))
            .toBe(true);
    });

    // --------------------------------------------------
    // USR-12 a USR-14: indicadores
    // --------------------------------------------------

    test("USR-12: calcula el total de perfiles", () => {
        establecerUsuarios(usuariosPrueba);

        window.__adminUsersApi.actualizarIndicadores();

        expect(
            document.getElementById("totalPerfilesAdmin").textContent
        ).toBe("3");
    });

    test("USR-13: cuenta los administradores", () => {
        establecerUsuarios(usuariosPrueba);

        window.__adminUsersApi.actualizarIndicadores();

        expect(
            document.getElementById(
                "totalAdministradoresUsuariosAdmin"
            ).textContent
        ).toBe("1");
    });

    test("USR-14: cuenta los usuarios comunes", () => {
        establecerUsuarios(usuariosPrueba);

        window.__adminUsersApi.actualizarIndicadores();

        expect(
            document.getElementById(
                "totalUsuariosComunesListadoAdmin"
            ).textContent
        ).toBe("2");
    });

    // --------------------------------------------------
    // USR-15 a USR-20: listado y filtros
    // --------------------------------------------------

    test("USR-15: muestra todos los perfiles", () => {
        establecerUsuarios(usuariosPrueba);

        window.__adminUsersApi.renderizar();

        expect(
            document.getElementById("cuerpoUsuariosAdmin").children
        ).toHaveLength(3);
    });

    test("USR-16: filtra solamente administradores", () => {
        establecerUsuarios(usuariosPrueba);

        document.getElementById(
            "filtroRolUsuariosAdmin"
        ).value = "admin";

        window.__adminUsersApi.renderizar();

        expect(
            document.getElementById("cuerpoUsuariosAdmin").children
        ).toHaveLength(1);
    });

    test("USR-17: filtra solamente usuarios comunes", () => {
        establecerUsuarios(usuariosPrueba);

        document.getElementById(
            "filtroRolUsuariosAdmin"
        ).value = "usuario";

        window.__adminUsersApi.renderizar();

        expect(
            document.getElementById("cuerpoUsuariosAdmin").children
        ).toHaveLength(2);
    });

    test("USR-18: muestra un mensaje cuando el filtro no tiene resultados", () => {
        establecerUsuarios(usuariosPrueba);

        document.getElementById(
            "filtroRolUsuariosAdmin"
        ).value = "inexistente";

        window.__adminUsersApi.renderizar();

        expect(
            document.getElementById("mensajeUsuariosAdmin").textContent
        ).toContain("No hay usuarios para el filtro seleccionado.");
    });

    test("USR-19: muestra el rol de cada perfil", () => {
        establecerUsuarios(usuariosPrueba);

        window.__adminUsersApi.renderizar();

        const contenido = document.getElementById(
            "cuerpoUsuariosAdmin"
        ).textContent;

        expect(contenido).toContain("Administrador");
        expect(contenido).toContain("Usuario");
    });

    test("USR-20: muestra el estado de membresía en el listado", () => {
        establecerUsuarios([
            {
                ...usuariosPrueba[0],
                membresiaActiva: true
            },
            {
                ...usuariosPrueba[1],
                membresiaActiva: false
            }
        ]);

        window.__adminUsersApi.renderizar();

        const contenido = document.getElementById(
            "cuerpoUsuariosAdmin"
        ).textContent;

        expect(contenido).toContain("Activa");
        expect(contenido).toContain("Inactiva");
    });

    // --------------------------------------------------
    // USR-21 a USR-25: detalle
    // --------------------------------------------------

    test("USR-21: muestra el detalle de un usuario existente", () => {
        establecerUsuarios([
            {
                ...usuariosPrueba[0],
                membresiaActiva: true
            }
        ]);

        window.__adminUsersApi.mostrarDetalle("u1");

        const contenido = document.getElementById(
            "contenidoDetalleUsuarioAdmin"
        ).textContent;

        expect(contenido).toContain("Ana Pérez");
        expect(contenido).toContain("Administrador");
        expect(contenido).toContain("Activa");
        expect(modalShow).toHaveBeenCalled();
    });

    test("USR-22: muestra el rol Usuario para un perfil común", () => {
        establecerUsuarios([
            {
                ...usuariosPrueba[1],
                membresiaActiva: false
            }
        ]);

        window.__adminUsersApi.mostrarDetalle("u2");

        expect(
            document.getElementById("contenidoDetalleUsuarioAdmin").textContent
        ).toContain("Usuario");
    });

    test("USR-23: muestra membresía inactiva en el detalle", () => {
        establecerUsuarios([
            {
                ...usuariosPrueba[1],
                membresiaActiva: false
            }
        ]);

        window.__adminUsersApi.mostrarDetalle("u2");

        expect(
            document.getElementById("contenidoDetalleUsuarioAdmin").textContent
        ).toContain("Inactiva");
    });

    test("USR-24: no abre el detalle si el usuario no existe", () => {
        establecerUsuarios(usuariosPrueba);

        window.__adminUsersApi.mostrarDetalle("inexistente");

        expect(modalShow).not.toHaveBeenCalled();
    });

    test("USR-25: escapa el nombre del usuario en el detalle", () => {
        establecerUsuarios([
            {
                id: "u-malicioso",
                nombre: "<img src=x onerror=alert(1)>",
                rol: "usuario",
                fecha_registro: null,
                membresiaActiva: false
            }
        ]);

        window.__adminUsersApi.mostrarDetalle("u-malicioso");

        const contenido = document.getElementById(
            "contenidoDetalleUsuarioAdmin"
        );

        expect(contenido.querySelector("img")).toBeNull();
        expect(contenido.innerHTML).toContain("&lt;img");
    });

    // --------------------------------------------------
    // USR-26 a USR-29: formato y seguridad
    // --------------------------------------------------

    test("USR-26: escapa texto HTML potencialmente malicioso", () => {
        const resultado = window.__adminUsersApi.escapar(
            "<script>alert('x')</script>"
        );

        expect(resultado).not.toContain("<script>");
        expect(resultado).toContain("&lt;script&gt;");
    });

    test("USR-27: devuelve No disponible para una fecha vacía", () => {
        expect(
            window.__adminUsersApi.formatearFecha(null)
        ).toBe("No disponible");
    });

    test("USR-28: formatea una fecha válida", () => {
        const resultado = window.__adminUsersApi.formatearFecha(
            "2026-11-01T10:00:00Z"
        );

        expect(resultado).not.toBe("No disponible");
        expect(resultado).toContain("2026");
    });

    test("USR-29: escapa el nombre en el listado", () => {
        establecerUsuarios([
            {
                id: "u-malicioso",
                nombre: "<script>alert(1)</script>",
                rol: "usuario",
                fecha_registro: null,
                membresiaActiva: false
            }
        ]);

        window.__adminUsersApi.renderizar();

        const cuerpo = document.getElementById(
            "cuerpoUsuariosAdmin"
        );

        expect(cuerpo.querySelector("script")).toBeNull();
        expect(cuerpo.innerHTML).toContain("&lt;script&gt;");
    });

    // --------------------------------------------------
    // USR-30 a USR-32: eventos
    // --------------------------------------------------

    test("USR-30: inicializa el evento change del filtro", () => {
        window.__adminUsersApi.inicializarEventos();

        expect(
            document.getElementById(
                "filtroRolUsuariosAdmin"
            ).dataset.eventoInicializado
        ).toBe("true");
    });

    test("USR-31: evita registrar eventos duplicados", () => {
        window.__adminUsersApi.inicializarEventos();
        window.__adminUsersApi.inicializarEventos();

        expect(
            document.getElementById(
                "filtroRolUsuariosAdmin"
            ).dataset.eventoInicializado
        ).toBe("true");

        expect(
            document.getElementById(
                "cuerpoUsuariosAdmin"
            ).dataset.eventoInicializado
        ).toBe("true");
    });

    test("USR-32: permite abrir el detalle desde el botón del listado", () => {
        establecerUsuarios([
            {
                ...usuariosPrueba[0],
                membresiaActiva: true
            }
        ]);

        window.__adminUsersApi.renderizar();
        window.__adminUsersApi.inicializarEventos();

        const boton = document.querySelector("[data-ver-usuario='u1']");

        boton.click();

        expect(modalShow).toHaveBeenCalled();
    });
});
