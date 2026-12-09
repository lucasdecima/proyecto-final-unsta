
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

const authScript = fs.readFileSync(
    path.join(process.cwd(), "js", "auth.js"),
    "utf8"
);

describe("Pruebas de comportamiento de auth.js", () => {
    let dom;
    let window;
    let supabaseMock;
    let profileQuery;
    let modalMock;

    beforeEach(() => {
        profileQuery = {
            select: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            maybeSingle: jest.fn()
        };

        supabaseMock = {
            auth: {
                signUp: jest.fn(),
                signInWithPassword: jest.fn(),
                signOut: jest.fn(),
                getSession: jest.fn(),
                resetPasswordForEmail: jest.fn(),
                updateUser: jest.fn()
            },
            from: jest.fn(() => profileQuery)
        };

        dom = new JSDOM(`
        <!DOCTYPE html>
        <html>
        <body>
            <input id="nombre" value="">
            <div id="nombreLongitud"></div>
            <div id="nombreLetras"></div>
    
            <input id="email" value="">
            <div id="emailFormato"></div>
    
            <input id="password" value="">
            <button id="btnRegistrar"></button>

                <input id="loginEmail" value="">
                <input id="loginPassword" value="">

                <input
                    type="radio"
                    name="tipoAcceso"
                    value="usuario"
                    id="accesoUsuario"
                >

                <input
                    type="radio"
                    name="tipoAcceso"
                    value="admin"
                    id="accesoAdmin"
                >

                <div id="messageModal"></div>
                <div id="messageHeader"></div>
                <h5 id="messageTitle"></h5>
                <p id="messageText"></p>
            </body>
            </html>
        `, {
            url: "http://localhost/login.html",
            runScripts: "outside-only"
        });

        window = dom.window;

        modalMock = {
            show: jest.fn(),
            hide: jest.fn()
        };

        window.bootstrap = {
            Modal: {
                getOrCreateInstance: jest.fn(() => modalMock)
            }
        };

        window.supabase = {
            createClient: jest.fn(() => supabaseMock)
        };

        window.console.error = jest.fn();

        window.eval(authScript);
    });

    afterEach(() => {
        dom.window.close();
        jest.clearAllMocks();
    });

    test("impide registrar una cuenta con campos vacíos", async () => {
        await window.registrar();

        expect(supabaseMock.auth.signUp).not.toHaveBeenCalled();

        expect(window.document.getElementById("messageTitle").textContent)
            .toBe("Campos incompletos");

        expect(modalMock.show).toHaveBeenCalled();
    });

    test("registra una cuenta con datos válidos", async () => {
        window.document.getElementById("nombre").value = "Paula";
        window.document.getElementById("email").value = "paula@test.com";
        window.document.getElementById("password").value = "Password123";

        supabaseMock.auth.signUp.mockResolvedValue({
            data: {
                session: null
            },
            error: null
        });

        await window.registrar();

        expect(supabaseMock.auth.signUp).toHaveBeenCalledWith({
            email: "paula@test.com",
            password: "Password123",
            options: {
                data: {
                    nombre: "Paula"
                }
            }
        });

        expect(window.document.getElementById("messageTitle").textContent)
            .toBe("Registro exitoso");

        expect(modalMock.show).toHaveBeenCalled();
    });

    test("impide iniciar sesión si no se seleccionó un tipo de acceso", async () => {
        window.document.getElementById("loginEmail").value = "paula@test.com";
        window.document.getElementById("loginPassword").value = "Password123";

        await window.login();

        expect(supabaseMock.auth.signInWithPassword).not.toHaveBeenCalled();

        expect(window.document.getElementById("messageTitle").textContent)
            .toBe("Seleccioná un tipo de acceso");
    });

    test("muestra un error si Supabase rechaza las credenciales", async () => {
        window.document.getElementById("loginEmail").value = "paula@test.com";
        window.document.getElementById("loginPassword").value = "Incorrecta123";
        window.document.getElementById("accesoUsuario").checked = true;

        supabaseMock.auth.signInWithPassword.mockResolvedValue({
            data: null,
            error: {
                message: "Invalid login credentials"
            }
        });

        await window.login();

        expect(supabaseMock.auth.signInWithPassword).toHaveBeenCalled();

        expect(supabaseMock.from).not.toHaveBeenCalled();

        expect(window.document.getElementById("messageTitle").textContent)
            .toBe("No se pudo iniciar sesión");
    });

    test("cierra la sesión si el rol real no coincide con el seleccionado", async () => {
        window.document.getElementById("loginEmail").value = "paula@test.com";
        window.document.getElementById("loginPassword").value = "Password123";
        window.document.getElementById("accesoAdmin").checked = true;

        supabaseMock.auth.signInWithPassword.mockResolvedValue({
            data: {
                user: {
                    id: "usuario-001",
                    email: "paula@test.com",
                    user_metadata: {
                        nombre: "Paula"
                    }
                }
            },
            error: null
        });

        profileQuery.maybeSingle.mockResolvedValue({
            data: {
                nombre: "Paula",
                fecha_registro: null,
                rol: "usuario"
            },
            error: null
        });

        supabaseMock.auth.signOut.mockResolvedValue({
            error: null
        });

        await window.login();

        expect(supabaseMock.from).toHaveBeenCalledWith("profiles");

        expect(supabaseMock.auth.signOut).toHaveBeenCalled();

        expect(window.document.getElementById("messageTitle").textContent)
            .toBe("Tipo de acceso incorrecto");
    });


    test("impide solicitar recuperación con un correo inválido", async () => {
        const email = window.document.createElement("input");
        email.id = "emailRecuperacion";
        email.value = "correo-invalido";
        window.document.body.appendChild(email);

        await window.solicitarRecuperacionPassword();

        expect(supabaseMock.auth.resetPasswordForEmail).not.toHaveBeenCalled();

        expect(window.document.getElementById("messageTitle").textContent)
            .toBe("Correo inválido");
    });

    test("solicita recuperación con correo válido y URL correcta", async () => {
        const email = window.document.createElement("input");
        email.id = "emailRecuperacion";
        email.value = "paula@test.com";
        window.document.body.appendChild(email);

        supabaseMock.auth.resetPasswordForEmail.mockResolvedValue({
            error: null
        });

        await window.solicitarRecuperacionPassword();

        expect(supabaseMock.auth.resetPasswordForEmail).toHaveBeenCalledWith(
            "paula@test.com",
            {
                redirectTo: "http://localhost/nueva-password.html"
            }
        );

        expect(window.document.getElementById("messageTitle").textContent)
            .toBe("Correo enviado");
    });

    test("impide actualizar la contraseña si no cumple los requisitos", async () => {
        const nueva = window.document.createElement("input");
        nueva.id = "nuevaPassword";
        nueva.value = "corta";

        const confirmar = window.document.createElement("input");
        confirmar.id = "confirmarPassword";
        confirmar.value = "corta";

        window.document.body.append(nueva, confirmar);

        await window.actualizarPassword();

        expect(supabaseMock.auth.getSession).not.toHaveBeenCalled();
        expect(supabaseMock.auth.updateUser).not.toHaveBeenCalled();

        expect(window.document.getElementById("messageTitle").textContent)
            .toBe("Contraseña inválida");
    });

    test("impide actualizar la contraseña si las dos contraseñas no coinciden", async () => {
        const nueva = window.document.createElement("input");
        nueva.id = "nuevaPassword";
        nueva.value = "Password123";

        const confirmar = window.document.createElement("input");
        confirmar.id = "confirmarPassword";
        confirmar.value = "Password456";

        window.document.body.append(nueva, confirmar);

        await window.actualizarPassword();

        expect(supabaseMock.auth.getSession).not.toHaveBeenCalled();
        expect(supabaseMock.auth.updateUser).not.toHaveBeenCalled();

        expect(window.document.getElementById("messageTitle").textContent)
            .toBe("Las contraseñas no coinciden");
    });

    test("no permite actualizar la contraseña si no existe una sesión", async () => {
        const nueva = window.document.createElement("input");
        nueva.id = "nuevaPassword";
        nueva.value = "Password123";

        const confirmar = window.document.createElement("input");
        confirmar.id = "confirmarPassword";
        confirmar.value = "Password123";

        window.document.body.append(nueva, confirmar);

        supabaseMock.auth.getSession.mockResolvedValue({
            data: { session: null },
            error: null
        });

        await window.actualizarPassword();

        expect(supabaseMock.auth.updateUser).not.toHaveBeenCalled();

        expect(window.document.getElementById("messageTitle").textContent)
            .toBe("Enlace inválido o vencido");
    });

    test("actualiza la contraseña cuando existe una sesión válida", async () => {
        const nueva = window.document.createElement("input");
        nueva.id = "nuevaPassword";
        nueva.value = "Password123";

        const confirmar = window.document.createElement("input");
        confirmar.id = "confirmarPassword";
        confirmar.value = "Password123";

        window.document.body.append(nueva, confirmar);

        supabaseMock.auth.getSession.mockResolvedValue({
            data: {
                session: {
                    user: { id: "usuario-001" }
                }
            },
            error: null
        });

        supabaseMock.auth.updateUser.mockResolvedValue({
            error: null
        });

        await window.actualizarPassword();

        expect(supabaseMock.auth.updateUser).toHaveBeenCalledWith({
            password: "Password123"
        });

        expect(window.document.getElementById("messageTitle").textContent)
            .toBe("Contraseña actualizada");
    });

    test("verifica correctamente una sesión de usuario en una página privada", async () => {
        dom.reconfigure({
            url: "http://localhost/index.html"
        });
    
        supabaseMock.auth.getSession.mockResolvedValue({
            data: {
                session: {
                    user: {
                        id: "usuario-001",
                        email: "paula@test.com"
                    }
                }
            },
            error: null
        });
    
        profileQuery.maybeSingle.mockResolvedValue({
            data: {
                nombre: "Paula",
                fecha_registro: null,
                rol: "usuario"
            },
            error: null
        });
    
        const resultado = await window.verificarSesion();
    
        expect(supabaseMock.auth.getSession).toHaveBeenCalled();
        expect(supabaseMock.from).toHaveBeenCalledWith("profiles");
        expect(resultado).toBe(true);
    });
    
    test("rechaza una sesión cuyo perfil no existe", async () => {
        dom.reconfigure({
            url: "http://localhost/index.html"
        });
    
        supabaseMock.auth.getSession.mockResolvedValue({
            data: {
                session: {
                    user: {
                        id: "usuario-001",
                        email: "paula@test.com"
                    }
                }
            },
            error: null
        });
    
        profileQuery.maybeSingle.mockResolvedValue({
            data: null,
            error: null
        });
    
        const resultado = await window.verificarSesion();
    
        expect(supabaseMock.auth.getSession).toHaveBeenCalled();
        expect(supabaseMock.from).toHaveBeenCalledWith("profiles");
        expect(resultado).toBe(false);
    });
    
test("cierra la sesión correctamente", async () => {
    supabaseMock.auth.signOut.mockResolvedValue({
        error: null
    });

    await window.confirmarCerrarSesion();

    expect(supabaseMock.auth.signOut).toHaveBeenCalled();
});
});
