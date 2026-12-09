
const fs = require("fs");
const path = require("path");

const root = process.cwd();

function leerScript(nombre) {
    const ruta = path.join(root, "js", nombre);

    if (!fs.existsSync(ruta)) {
        throw new Error(`No se encontró el archivo: ${ruta}`);
    }

    return fs.readFileSync(ruta, "utf8");
}

const auth = leerScript("auth.js");
const app = leerScript("app.js");
const admin = leerScript("admin.js");

describe("Contrato de auth.js", () => {
    test("contiene el registro con Supabase Auth", () => {
        expect(auth).toMatch(/async function registrar\s*\(/);
        expect(auth).toContain("supabaseClient.auth.signUp");
    });

    test("contiene el inicio de sesión", () => {
        expect(auth).toMatch(/async function login\s*\(/);
        expect(auth).toContain("signInWithPassword");
    });

    test("consulta el perfil del usuario autenticado", () => {
        expect(auth).toContain('.from("profiles")');
        expect(auth).toContain(".maybeSingle()");
    });

    test("verifica el rol antes de permitir el acceso", () => {
        expect(auth).toContain('["usuario", "admin"]');
        expect(auth).toContain("tipoAccesoSeleccionado !== rol");
    });

    test("incluye recuperación de contraseña", () => {
        expect(auth).toContain("resetPasswordForEmail");
        expect(auth).toContain("nueva-password.html");
    });

    test("incluye cierre y verificación de sesión", () => {
        expect(auth).toContain("supabaseClient.auth.signOut");
        expect(auth).toMatch(/async function verificarSesion\s*\(/);
        expect(auth).toContain("supabaseClient.auth.getSession");
    });
});

describe("Contrato de app.js", () => {
    test("incluye el inicio de alquiler mediante RPC", () => {
        expect(app).toContain('"iniciar_alquiler"');
        expect(app).toContain("p_estacion_origen_id");
        expect(app).toContain("p_bicicleta_id");
        expect(app).toContain("p_qr_codigo");
    });

    test("incluye la finalización del alquiler", () => {
        expect(app).toContain('"finalizar_alquiler"');
    });

    test("incluye la consulta del tiempo diario", () => {
        expect(app).toContain('"obtener_estado_tiempo_hoy"');
    });

    test("incluye el procesamiento del pago de membresía", () => {
        expect(app).toContain('"procesar_pago_membresia_simulada"');
    });

    test("incluye el pago de penalizaciones", () => {
        expect(app).toContain('"procesar_pago_penalizaciones"');
    });

    test("incluye la respuesta de encuestas", () => {
        expect(app).toContain('"responder_encuesta"');
    });

    test("incluye el reporte de bicicletas dañadas", () => {
        expect(app).toContain('"reportar_bicicleta_danada"');
    });
});

describe("Contrato de admin.js", () => {
    test("incluye la consulta de membresías de usuarios", () => {
        expect(admin).toContain('"obtener_membresias_usuarios_admin"');
    });

    test("incluye la gestión de reportes mediante RPC", () => {
        expect(admin).toContain('"gestionar_reporte_bicicleta"');
    });

    test("incluye las secciones principales del administrador", () => {
        const secciones = [
            "resumen",
            "reportes",
            "encuestas",
            "usuarios",
            "membresias",
            "bicicletas",
            "estaciones",
            "viajes"
        ];

        secciones.forEach(seccion => {
            expect(admin).toContain(`"${seccion}"`);
        });
    });

    test("incluye la verificación de permisos administrativos mediante RPC", () => {
        expect(admin).toContain('"gestionar_reporte_bicicleta"');
        expect(admin).toContain('"obtener_membresias_usuarios_admin"');
    });
});
