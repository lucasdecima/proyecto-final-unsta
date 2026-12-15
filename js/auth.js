// ============================================
// CONFIGURACIÓN DE SUPABASE
// ============================================

const SUPABASE_URL = "https://ovbiongsunezeclvjgpj.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_MgubmqHLwlwnxShupDsA0A_6YZt9T8K";

let supabaseClient = null;
let usuarioAutenticado = null;

if (window.supabase && window.supabase.createClient) {
    supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY
    );
}




// ============================================
// RECUPERAR CONTRASEÑA
// ============================================

async function solicitarRecuperacionPassword() {

    const email = document.getElementById("emailRecuperacion").value.trim();

    if (!regexEmail.test(email)) {

        mostrarModal(
            "Correo inválido",
            "Ingresá una dirección de correo electrónico válida.",
            "warning"
        );

        return;
    }

    try {

        const { error } = await supabaseClient.auth.resetPasswordForEmail(
            email,
            {
                redirectTo: `${window.location.origin}/nueva-password.html`
            }
        );

        if (error) throw error;

        mostrarModal(
            "Correo enviado",
            "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña. Revisá también la carpeta de spam.",
            "success"
        );

    } catch (error) {

        console.error("Error al solicitar recuperación:", error);

        mostrarModal(
            "Error",
            error.message || "No se pudo enviar el correo de recuperación.",
            "danger"
        );

    }
}






// ============================================
// MODALES
// ============================================

function mostrarModal(titulo, mensaje, tipo = "success") {
    const header = document.getElementById("messageHeader");
    const title = document.getElementById("messageTitle");
    const text = document.getElementById("messageText");

    if (!header || !title || !text) {
        alert(mensaje);
        return null;
    }

    header.className = "modal-header text-white";

    switch (tipo) {
        case "success":
            header.classList.add("bg-success");
            break;
        case "danger":
            header.classList.add("bg-danger");
            break;
        case "warning":
            header.classList.add("bg-warning");
            break;
        default:
            header.classList.add("bg-primary");
    }

    title.textContent = titulo;
    text.textContent = mensaje;

    const modal = bootstrap.Modal.getOrCreateInstance(
        document.getElementById("messageModal")
    );

    modal.show();
    return modal;
}

function mostrarErrorConexion() {
    mostrarModal(
        "Error de conexión",
        "No se pudo conectar con Supabase. Verificá la conexión y volvé a intentarlo.",
        "danger"
    );
}

// ============================================
// VALIDACIONES
// ============================================

const regexNombre = /^[A-Za-zÁÉÍÓÚáéíóúÑñ ]+$/;
const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


function validarNombre() {
    const nombre = document.getElementById("nombre").value.trim();
    const longitud = document.getElementById("nombreLongitud");
    const letras = document.getElementById("nombreLetras");

    actualizarEstado("nombreLongitud",
        nombre.length >= 3 && nombre.length <= 30,
        "Entre 3 y 30 caracteres"
    );

    actualizarEstado("nombreLetras",
        nombre.length > 0 && regexNombre.test(nombre),
        "Solo letras y espacios"
    );
}



function validarEmail() {
    const email = document.getElementById("email").value.trim();

    actualizarEstado(
        "emailFormato",
        regexEmail.test(email),
        regexEmail.test(email)
            ? "Formato correcto"
            : "Debe tener formato usuario@dominio.com"
    );
}


// Supabase verifica si el correo puede registrarse.
// No consultamos usuarios ni contraseñas desde localStorage.
function validarEmailExiste() {
    const mensaje = document.getElementById("emailExiste");
    const email = document.getElementById("email").value.trim();

    if (!mensaje) return;

    if (email === "") {
        mensaje.textContent = "";
        mensaje.className = "validacion";
        return;
    }

    mensaje.textContent = "Se verificará al registrarte";
    mensaje.className = "validacion";
}

function validarPassword() {
    const password = document.getElementById("password").value;

    actualizarEstado(
        "passLongitud",
        password.length >= 8,
        "Mínimo 8 caracteres"
    );

    actualizarEstado(
        "passMayuscula",
        /[A-Z]/.test(password),
        "Al menos una mayúscula"
    );

    actualizarEstado(
        "passMinuscula",
        /[a-z]/.test(password),
        "Al menos una minúscula"
    );

    actualizarEstado(
        "passNumero",
        /\d/.test(password),
        "Al menos un número"
    );
}

function nombreValido(nombre) {
    return (
        nombre.length >= 3 &&
        nombre.length <= 30 &&
        regexNombre.test(nombre)
    );
}

function emailValido(email) {
    return regexEmail.test(email);
}

function passwordValida(password) {
    return (
        password.length >= 8 &&
        /[A-Z]/.test(password) &&
        /[a-z]/.test(password) &&
        /\d/.test(password)
    );
}


function actualizarEstado(id, cumple, texto) {
    const elemento = document.getElementById(id);

    if (!elemento) return;

    elemento.className = cumple
        ? "validacion ok"
        : "validacion";

    const icono = document.createElement("span");
    icono.className = "validacion-icono";
    icono.textContent = cumple ? "✓" : "×";

    elemento.replaceChildren(
        icono,
        document.createTextNode(" " + texto)
    );
}


function actualizarBotonRegistro() {
    const nombre = document.getElementById("nombre").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    const formularioValido =
        nombreValido(nombre) &&
        emailValido(email) &&
        passwordValida(password);

    document.getElementById("btnRegistrar").disabled =
        !formularioValido;
}

// ============================================
// REGISTRO CON SUPABASE AUTH
// ============================================

async function registrar() {
    if (!supabaseClient) {
        mostrarErrorConexion();
        return;
    }

    const nombre = document.getElementById("nombre").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!nombre || !email || !password) {
        mostrarModal(
            "Campos incompletos",
            "Completá todos los campos.",
            "warning"
        );
        return;
    }

    if (!nombreValido(nombre)) {
        mostrarModal(
            "Nombre inválido",
            "Ingresá un nombre de entre 3 y 30 caracteres, usando solo letras y espacios.",
            "warning"
        );
        return;
    }

    if (!emailValido(email)) {
        mostrarModal(
            "Email inválido",
            "Ingresá un correo electrónico válido.",
            "warning"
        );
        return;
    }

    if (!passwordValida(password)) {
        mostrarModal(
            "Contraseña inválida",
            "La contraseña debe tener al menos 8 caracteres, una mayúscula, una minúscula y un número.",
            "warning"
        );
        return;
    }

    const boton = document.getElementById("btnRegistrar");
    boton.disabled = true;

    try {
        const { data, error } = await supabaseClient.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    nombre: nombre
                }
            }
        });

        if (error) {
            if (
                error.message.toLowerCase().includes("already registered") ||
                error.message.toLowerCase().includes("already been registered") ||
                error.message.toLowerCase().includes("user already exists")
            ) {
                mostrarModal(
                    "Correo ya registrado",
                    "Este correo electrónico ya tiene una cuenta. Intentá iniciar sesión o recuperar tu contraseña.",
                    "warning"
                );

                return;
            }

            throw error;
        }

        // Verificar si Supabase detectó un correo existente.
        if (data.user?.identities?.length === 0) {
            mostrarModal(
                "Correo ya registrado",
                "Este correo electrónico ya tiene una cuenta. Intentá iniciar sesión o recuperar tu contraseña.",
                "warning"
            );

            return;
        }

        // Con la confirmación desactivada, esperamos una sesión inmediata.
        if (!data.session) {
            throw new Error("La cuenta fue creada, pero no se pudo iniciar la sesión.");
        }

        const mensaje =
            "Tu cuenta fue creada correctamente. Ya podés iniciar sesión.";


        const modal = mostrarModal(
            "Registro exitoso",
            mensaje,
            "success"
        );

        if (modal) {
            document.getElementById("messageModal").addEventListener(
                "hidden.bs.modal",
                () => {
                    window.location.replace("login.html");
                },
                { once: true }
            );
        } else {
            window.location.replace("login.html");
        }

    } catch (error) {
        console.error("Error durante el registro:", error);

        mostrarModal(
            "No se pudo crear la cuenta",
            traducirErrorAuth(error.message),
            "danger"
        );

    } finally {
        boton.disabled = !(
            nombreValido(document.getElementById("nombre").value.trim()) &&
            emailValido(document.getElementById("email").value.trim()) &&
            passwordValida(document.getElementById("password").value)
        );
    }
}


// ============================================
// TRADUCCIÓN DE ERRORES DE AUTENTICACIÓN
// ============================================

function traducirErrorAuth(mensaje) {
    const error = (mensaje || "").toLowerCase();

    if (
        error.includes("already registered") ||
        error.includes("already been registered") ||
        error.includes("user already exists")
    ) {
        return "No se pudo crear la cuenta con esos datos. Si ya tenés una cuenta, intentá iniciar sesión.";
    }

    if (error.includes("password")) {
        return "La contraseña no cumple los requisitos de Supabase.";
    }

    if (error.includes("invalid email")) {
        return "El correo electrónico no tiene un formato válido.";
    }

    if (error.includes("rate limit")) {
        return "Se realizaron demasiados intentos. Esperá unos minutos y volvé a intentarlo.";
    }

    return mensaje || "Ocurrió un error inesperado. Intentá nuevamente.";
}

// ============================================
// INICIO DE SESIÓN CON SUPABASE AUTH
// ============================================

async function login() {
    if (!supabaseClient) {
        mostrarErrorConexion();
        return;
    }

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    const tipoAccesoSeleccionado =
    document.querySelector('input[name="tipoAcceso"]:checked')?.value;

    if (!tipoAccesoSeleccionado) {
        mostrarModal(
            "Seleccioná un tipo de acceso",
            "Elegí si querés ingresar como Cliente o Administrador.",
            "warning"
        );
    
        return;
    }

    if (!email || !password) {
        mostrarModal(
            "Campos incompletos",
            "Ingresá tu correo y contraseña.",
            "warning"
        );
        return;
    }

    try {
        const { data, error } =
            await supabaseClient.auth.signInWithPassword({
                email: email,
                password: password
            });

        if (error) {
            let mensaje = "Verificá tu correo y contraseña e intentá nuevamente.";

            if (
                error.message.toLowerCase().includes("email not confirmed")
            ) {
                mensaje = "Primero tenés que confirmar tu correo electrónico. Revisá tu bandeja de entrada.";
            }

            mostrarModal("No se pudo iniciar sesión", mensaje, "danger");
            return;
        }

        const usuarioAuth = data.user;

        // Obtenemos el nombre guardado en el perfil de Supabase.
        const { data: perfil, error: errorPerfil } =
            await supabaseClient
                .from("profiles")
                .select("nombre, fecha_registro, rol")
                .eq("id", usuarioAuth.id)
                .maybeSingle();

            if (errorPerfil || !perfil) {
            console.error("No se pudo consultar el perfil:", errorPerfil);
            
            await supabaseClient.auth.signOut();
            
            mostrarModal(
                "Error al verificar la cuenta",
                "No se pudo obtener tu perfil. Intentá iniciar sesión nuevamente.",
                "danger"
            );
         return;
}

        const nombre =
        perfil.nombre ||
        usuarioAuth.user_metadata?.nombre ||
                "Usuario";

                const rol = perfil.rol;

                // Verificamos que el rol sea válido.
                if (!["usuario", "admin"].includes(rol)) {
                
                    await supabaseClient.auth.signOut();
                
                    mostrarModal(
                        "Rol no válido",
                        "No se pudo verificar el tipo de cuenta. Contactá al administrador.",
                        "danger"
                    );
                
                    return;
                }
                
                // Verificamos que coincida con la opción seleccionada.
                if (tipoAccesoSeleccionado !== rol) {
                
                    await supabaseClient.auth.signOut();
                
                    mostrarModal(
                        "Tipo de acceso incorrecto",
                        rol === "admin"
                            ? "Esta cuenta tiene permisos de administrador. Seleccioná Administrador para ingresar."
                            : "Esta cuenta corresponde a un cliente. Seleccioná Cliente para ingresar.",
                        "warning"
                    );
                
                    return;
                }

        // Datos del usuario autenticado.
        usuarioAutenticado = {
            id: usuarioAuth.id,
            nombre: nombre,
            email: usuarioAuth.email,
            fechaRegistro: perfil.fecha_registro || null,
            rol: rol
        };

        // Si es administrador, ingresa al panel administrativo.
        if (rol === "admin") {
            window.location.replace("admin.html");
            return;
        }

        // Si es usuario común, conservamos el modal de bienvenida.
        const welcomeName = document.getElementById("welcomeName");

        if (welcomeName) {
            welcomeName.textContent = nombre;
        }

        const welcomeElement = document.getElementById("welcomeModal");

        if (!welcomeElement) {
            window.location.replace("index.html");
            return;
        }

        const modal = bootstrap.Modal.getOrCreateInstance(welcomeElement);

        modal.show();

        welcomeElement.addEventListener("hidden.bs.modal", () => {
            window.location.replace("index.html");
        }, { once: true });

        setTimeout(() => {
            modal.hide();
        }, 3000);


    } catch (error) {
        console.error("Error durante el inicio de sesión:", error);
        mostrarErrorConexion();
    }
}

// ============================================
// CIERRE DE SESIÓN
// ============================================

function cerrarSesion() {
    const elemento = document.getElementById("logoutModal");

    if (!elemento) {
        confirmarCerrarSesion();
        return;
    }

    const modal = bootstrap.Modal.getOrCreateInstance(elemento);
    modal.show();
}

async function confirmarCerrarSesion() {
    try {
        if (supabaseClient) {
            const { error } = await supabaseClient.auth.signOut();

            if (error) throw error;
        }

        usuarioAutenticado = null;

        window.location.replace("app.html");

    } catch (error) {
        console.error("Error al cerrar sesión:", error);

        mostrarModal(
            "Error",
            "No se pudo cerrar la sesión correctamente. Intentá nuevamente.",
            "danger"
        );
    }
}

// ============================================
// FONDO ANIMADO DE BICICLETAS
// ============================================

function crearFondoBicis() {
    const fondo = document.getElementById("fondoBicis");

    if (!fondo) return;

    fondo.innerHTML = "";

    const filas = 12;
    const espacioVertical = 8;
    const espacioHorizontal = 6.5;
    const columnas = Math.ceil(100 / espacioHorizontal) + 8;

    for (let fila = 0; fila < filas; fila++) {
        const offset = fila % 2 === 0
            ? 0
            : espacioHorizontal / 2;

        for (let col = -4; col < columnas; col++) {
            const bici = document.createElement("div");

            bici.className = "bici";
            bici.textContent = "🚲";
            bici.style.top = `${4 + fila * espacioVertical}%`;
            bici.style.left = `${col * espacioHorizontal + offset}%`;

            const duracion = 35;
            bici.style.animationDelay =
                `${-(col * (duracion / columnas))}s`;

            fondo.appendChild(bici);
        }
    }
}

// ============================================
// VERIFICACIÓN DE SESIÓN EN PÁGINAS PRIVADAS
// ============================================

async function verificarSesion() {

    const rutaActual = window.location.pathname;

    const esPaginaAdmin = rutaActual.endsWith("/admin.html");

    const esPaginaIndex =
        rutaActual.endsWith("/index.html") ||
        rutaActual === "/" ||
        rutaActual.endsWith("/");

    const esPaginaPrivada = esPaginaAdmin || esPaginaIndex;

    // Las páginas públicas no requieren autenticación.
    if (!esPaginaPrivada) {
        return true;
    }

    usuarioAutenticado = null;

    if (!supabaseClient) {
        window.location.replace("login.html");
        return false;
    }

    try {
        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error || !data.session) {
            window.location.replace("login.html");
            return false;
        }

        const usuarioAuth = data.session.user;

        const { data: perfil, error: errorPerfil } =
            await supabaseClient
                .from("profiles")
                .select("nombre, fecha_registro, rol")
                .eq("id", usuarioAuth.id)
                .maybeSingle();

        if (errorPerfil || !perfil) {
            console.error(
                "Error al verificar el perfil:",
                errorPerfil
            );

            usuarioAutenticado = null;

            window.location.replace("login.html");
            return false;
        }

        const rol = perfil.rol;

        if (!["usuario", "admin"].includes(rol)) {
            usuarioAutenticado = null;

            window.location.replace("login.html");
            return false;
        }

        // Protección del panel administrativo.
        if (esPaginaAdmin && rol !== "admin") {
            window.location.replace("index.html");
            return false;
        }

        // El administrador ingresa a su panel.
        if (esPaginaIndex && rol === "admin") {
            window.location.replace("admin.html");
            return false;
        }

        usuarioAutenticado = {
            id: usuarioAuth.id,
            nombre:
                perfil.nombre ||
                usuarioAuth.user_metadata?.nombre ||
                "Usuario",
            email: usuarioAuth.email,
            fechaRegistro: perfil.fecha_registro || null,
            rol: rol
        };

        return true;

    } catch (error) {
        console.error(
            "Error al verificar la sesión:",
            error
        );

        usuarioAutenticado = null;
        window.location.replace("login.html");
        return false;
    }
}

// ============================================
// INICIALIZACIÓN
// ============================================

document.addEventListener("DOMContentLoaded", () => {
    if (document.getElementById("nombre")) {
        document
            .getElementById("nombre")
            .addEventListener("input", () => {
                validarNombre();
                actualizarBotonRegistro();
            });

        document
            .getElementById("email")
            .addEventListener("input", () => {
                validarEmail();
                validarEmailExiste();
                actualizarBotonRegistro();
            });

        document
            .getElementById("password")
            .addEventListener("input", () => {
                validarPassword();
                actualizarBotonRegistro();
            });

        validarNombre();
        validarEmail();
        validarPassword();
        actualizarBotonRegistro();
    }

    crearFondoBicis();

    // Permitir enviar con Enter.
    document.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;

        if (document.getElementById("loginEmail")) {
            e.preventDefault();
            login();
            return;
        }

        if (document.getElementById("btnRegistrar")) {
            e.preventDefault();

            const boton = document.getElementById("btnRegistrar");

            if (!boton.disabled) {
                registrar();
            }
        }
    });
});
// ============================================
// PROTECCIÓN AL VOLVER A UNA PÁGINA PRIVADA
// ============================================

window.addEventListener("pageshow", async (event) => {

    const rutaActual = window.location.pathname;

    const esPaginaPrivada =
        rutaActual.endsWith("/index.html") ||
        rutaActual.endsWith("/admin.html") ||
        rutaActual === "/" ||
        rutaActual.endsWith("/");

    if (!esPaginaPrivada) return;

    if (event.persisted) {
        await verificarSesion();
    }

});


// ============================================
// ACTUALIZAR CONTRASEÑA
// ============================================

async function actualizarPassword() {

    const nuevaPassword = document.getElementById("nuevaPassword").value;
    const confirmarPassword = document.getElementById("confirmarPassword").value;

   if (!passwordValida(nuevaPassword)) {
    mostrarModal(
        "Contraseña inválida",
        "La contraseña debe tener al menos 8 caracteres, una mayúscula, una minúscula y un número.",
        "warning"
    );
    return;
    }

    if (nuevaPassword !== confirmarPassword) {
        mostrarModal(
            "Las contraseñas no coinciden",
            "Verificá que ambas contraseñas sean iguales.",
            "warning"
        );
        return;
    }

    try {
        const { data, error: errorSesion } =
            await supabaseClient.auth.getSession();

        if (errorSesion) throw errorSesion;

        if (!data.session) {
            mostrarModal(
                "Enlace inválido o vencido",
                "Solicitá nuevamente la recuperación de contraseña.",
                "warning"
            );
            return;
        }

        const { error } = await supabaseClient.auth.updateUser({
            password: nuevaPassword
        });

        if (error) throw error;

        const modal = mostrarModal(
            "Contraseña actualizada",
            "Tu contraseña se actualizó correctamente. Ahora podés iniciar sesión.",
            "success"
        );

        if (modal) {
            document.getElementById("messageModal").addEventListener(
                "hidden.bs.modal",
                async () => {
                    await supabaseClient.auth.signOut();
                    window.location.href = "app.html";
                },
                { once: true }
            );
        }

    } catch (error) {
        console.error("Error al actualizar contraseña:", error);

        mostrarModal(
            "Error",
            error.message || "No se pudo actualizar la contraseña.",
            "danger"
        );
    }
}


// ============================================
// EXPORTACIONES PARA TESTING CON JEST
// ============================================

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        nombreValido,
        emailValido,
        passwordValida
    };
}
