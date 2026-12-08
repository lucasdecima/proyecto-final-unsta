
// ============================================
// CHATBOT P&L BIKE
// ============================================

const CHATBOT_SUPABASE_URL =
    "https://ovbiongsunezeclvjgpj.supabase.co";

const CHATBOT_PUBLISHABLE_KEY =
    "sb_publishable_MgubmqHLwlwnxShupDsA0A_6YZt9T8K";

const CHATBOT_FUNCTION_URL =
    `${CHATBOT_SUPABASE_URL}/functions/v1/chatbot`;


// ============================================
// CARGAR COMPONENTE HTML
// ============================================

async function cargarChatbot() {
    try {
        const scriptActual = document.currentScript;

        // Obtenemos la ubicación de chatbot.html
        // a partir de la ubicación de chatbot.js.
        const scriptUrl = document.querySelector(
            'script[src$="chatbot.js"]'
        );

        if (!scriptUrl) {
            console.error("No se encontró chatbot.js");
            return;
        }

        const htmlUrl = new URL(
            "../chatbot.html",
            scriptUrl.src
        );

        const respuesta = await fetch(htmlUrl);

        if (!respuesta.ok) {
            throw new Error("No se pudo cargar chatbot.html");
        }

        const html = await respuesta.text();

        const contenedor = document.createElement("div");
        contenedor.innerHTML = html;

        document.body.appendChild(contenedor);

        inicializarChatbot();

    } catch (error) {
        console.error("Error al cargar el chatbot:", error);
    }
}


// ============================================
// INICIALIZAR INTERFAZ
// ============================================

function inicializarChatbot() {
    const toggle = document.getElementById("chatbot-toggle");
    const ventana = document.getElementById("chatbot-window");
    const cerrar = document.getElementById("chatbot-close");

    const formulario = document.getElementById("chatbot-form");
    const input = document.getElementById("chatbot-input");
    const botonEnviar = document.getElementById("chatbot-send");

    const mensajes = document.getElementById("chatbot-messages");
    const typing = document.getElementById("chatbot-typing");

    if (
        !toggle ||
        !ventana ||
        !cerrar ||
        !formulario ||
        !input ||
        !botonEnviar ||
        !mensajes ||
        !typing
    ) {
        console.error("No se encontraron todos los elementos del chatbot.");
        return;
    }
    // Historial temporal de la conversación.
    let historialConversacion = [];

    const MAX_MENSAJES_HISTORIAL = 10;
    // Abrir chatbot.
    toggle.addEventListener("click", () => {
        ventana.classList.add("chatbot-open");
        toggle.setAttribute("aria-expanded", "true");
        input.focus();
    });

    // Cerrar chatbot.
    cerrar.addEventListener("click", () => {
        ventana.classList.remove("chatbot-open");
        toggle.setAttribute("aria-expanded", "false");
    });

    // Enviar mensaje.
    formulario.addEventListener("submit", async (event) => {
        event.preventDefault();

        const mensaje = input.value.trim();

        if (!mensaje || mensaje.length > 1200) {
            return;
        }

        agregarMensaje(mensaje, "user", mensajes);

        input.value = "";
        input.disabled = true;
        botonEnviar.disabled = true;

        typing.hidden = false;
        mensajes.scrollTop = mensajes.scrollHeight;

        try {
            const respuesta = await fetch(CHATBOT_FUNCTION_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "apikey": CHATBOT_PUBLISHABLE_KEY
                },
                body: JSON.stringify({
                    message: mensaje,
                    history: historialConversacion
                })
            });

            const resultado = await respuesta.json();

            if (!respuesta.ok) {
                throw new Error(
                    resultado.error ||
                    resultado.message ||
                    obtenerMensajeError(respuesta.status)
                );
            }

            if (!resultado.answer) {
                throw new Error(
                    "No se recibió una respuesta válida del asistente."
                );
            }

            agregarMensaje(
                resultado.answer,
                "bot",
                mensajes
            );
            
            // Guardar el intercambio exitoso en el historial.
            historialConversacion.push(
                {
                    role: "user",
                    parts: [{ text: mensaje }]
                },
                {
                    role: "model",
                    parts: [{ text: resultado.answer }]
                }
            );
            
            // Conservar únicamente los últimos 10 mensajes.
            historialConversacion = historialConversacion.slice(
                -MAX_MENSAJES_HISTORIAL
            );

        
        } catch (error) {
            console.error("Error del chatbot:", error);

            let mensajeError;

            if (error instanceof TypeError) {
                mensajeError =
                    "No pudimos conectar con el asistente. Verificá tu conexión e intentá nuevamente.";
            } else {
                mensajeError =
                    error.message ||
                    "El asistente está experimentando una demora temporal. Intentá nuevamente en unos minutos.";
            }

            agregarMensaje(
                mensajeError,
                "bot",
                mensajes
            );


        } finally {
            typing.hidden = true;
            input.disabled = false;
            botonEnviar.disabled = false;
            input.focus();
            mensajes.scrollTop = mensajes.scrollHeight;
        }
    });
}


// ============================================
// AGREGAR MENSAJES A LA CONVERSACIÓN
// ============================================


function agregarMensaje(texto, tipo, contenedor) {
    const mensaje = document.createElement("div");

    mensaje.classList.add(
        "chatbot-message",
        tipo === "user"
            ? "chatbot-message-user"
            : "chatbot-message-bot"
    );

    const contenido = document.createElement("div");

    contenido.classList.add("chatbot-message-content");
    contenido.innerHTML = DOMPurify.sanitize(marked.parse(texto));

    mensaje.appendChild(contenido);
    contenedor.appendChild(mensaje);

    contenedor.scrollTop = contenedor.scrollHeight;
}



// ============================================
// MENSAJES SEGÚN EL ERROR HTTP
// ============================================

function obtenerMensajeError(status) {
    switch (status) {
        case 401:
            return "No se pudo autorizar la conexión con el asistente.";

        case 429:
            return "Alcanzaste el límite de consultas. Esperá un momento e intentá nuevamente.";

        case 503:
            return "El servicio está temporalmente ocupado. Intentá nuevamente más tarde.";

        case 502:
            return "El asistente no está disponible en este momento.";

        default:
            return "Ocurrió un error al comunicarse con el asistente.";
    }
}


// ============================================
// INICIO
// ============================================

document.addEventListener("DOMContentLoaded", cargarChatbot);
