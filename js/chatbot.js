
// ============================================
// CHATBOT P&L BIKE - PILI
// Asistente de preguntas frecuentes por categorías
// ============================================


// ============================================
// CARGAR COMPONENTE HTML
// ============================================

async function cargarChatbot() {
    try {
        const scriptUrl = document.querySelector(
            'script[src$="chatbot.js"]'
        );

        if (!scriptUrl) {
            throw new Error("No se encontró chatbot.js");
        }

        const htmlUrl = new URL("../chatbot.html", scriptUrl.src);

        const respuesta = await fetch(htmlUrl, {
            cache: "no-store"
        });

        if (!respuesta.ok) {
            throw new Error("No se pudo cargar chatbot.html");
        }

        const html = await respuesta.text();

        const contenedor = document.createElement("div");
        contenedor.innerHTML = html;

        document.body.appendChild(contenedor);

        inicializarChatbot();

    } catch (error) {
        console.error("Error al cargar Pili:", error);
    }
}


// ============================================
// PREGUNTAS Y RESPUESTAS
// ============================================

const PREGUNTAS_FRECUENTES = [

    {
        id: "membresias",
        pregunta: "¿Qué membresías ofrece P&L BIKE?",
        respuesta:
            "P&L BIKE ofrece dos tipos de membresías:\n\n" +
            "• Quincenal: $13.000, con una vigencia de 15 días.\n" +
            "• Mensual: $20.000, con una vigencia de 30 días.\n\n" +
            "Una vez abonada la membresía, podés realizar múltiples alquileres " +
            "durante su período de vigencia, respetando los límites de uso."
    },

    {
        id: "alquiler",
        pregunta: "¿Cómo puedo alquilar una bicicleta?",
        respuesta:
            "Para alquilar una bicicleta:\n\n" +
            "1. Iniciá sesión en tu cuenta.\n" +
            "2. Verificá que tengas una membresía vigente.\n" +
            "3. Seleccioná una bicicleta disponible.\n" +
            "4. Escaneá su código QR para iniciar el alquiler.\n\n" +
            "Recordá que solamente podés tener un viaje activo a la vez."
    },

    {
        id: "tiempo",
        pregunta: "¿Cuánto tiempo puedo utilizar la bicicleta?",
        respuesta:
            "Las membresías permiten utilizar el servicio hasta 8 horas por día.\n\n" +
            "Cada viaje tiene una duración máxima de 1 hora.\n\n" +
            "Podés realizar varios alquileres durante el día, siempre que respetes " +
            "los límites establecidos."
    },

    {
        id: "devolucion",
        pregunta: "¿Cómo devuelvo la bicicleta?",
        respuesta:
            "Para finalizar tu viaje, tenés que devolver la bicicleta en una " +
            "estación activa que tenga capacidad disponible.\n\n" +
            "Al confirmar la devolución, el sistema registra la finalización " +
            "del viaje y vuelve a asignar la bicicleta a la estación seleccionada."
    },

    {
        id: "vencimiento",
        pregunta: "¿Qué pasa si vence mi membresía durante un viaje?",
        respuesta:
            "Si tu membresía vence mientras tenés un viaje activo, podés finalizar " +
            "ese viaje normalmente.\n\n" +
            "Sin embargo, no podrás iniciar nuevos alquileres hasta contar con " +
            "una membresía vigente."
    },

    {
        id: "estaciones",
        pregunta: "¿Dónde están ubicadas las estaciones?",
        respuesta:
            "P&L BIKE cuenta con siete estaciones en San Miguel de Tucumán:\n\n" +
            "• Plaza Independencia.\n" +
            "• Parque 9 de Julio.\n" +
            "• Terminal de Ómnibus.\n" +
            "• Parque Avellaneda.\n" +
            "• Plaza Urquiza.\n" +
            "• Plaza Yrigoyen.\n" +
            "• Plaza San Martín.\n\n" +
            "Podés consultar sus ubicaciones y disponibilidad desde el mapa de la aplicación."
    },

    {
        id: "danos",
        pregunta: "¿Qué hago si una bicicleta está dañada?",
        respuesta:
            "Si detectás que una bicicleta está dañada o presenta algún problema, " +
            "no la utilices.\n\n" +
            "Para realizar un reclamo o informar el inconveniente, comunicate con " +
            "nuestro equipo de atención mediante el correo electrónico."
    },

    {
        id: "qr",
        pregunta: "¿Qué hago si no puedo escanear el código QR?",
        respuesta:
            "Si tenés problemas para escanear el código QR, verificá que la cámara " +
            "tenga los permisos habilitados y que el código sea legible.\n\n" +
            "El sistema permite hasta tres intentos. Si no podés completar el " +
            "escaneo, deberás seleccionar otra bicicleta."
    },

    {
        id: "reclamos",
        pregunta: "¿Cómo puedo realizar un reclamo o una consulta específica?",
        respuesta:
            "Para reclamos, inconvenientes o consultas particulares que requieran " +
            "atención personalizada, podés comunicarte directamente con nuestro equipo.\n\n" +
            "Escribinos a contacto@pylbike.com."
    }

];


// ============================================
// CATEGORÍAS
// ============================================

const CATEGORIAS = [
    {
        id: "membresias",
        nombre: "Membresías y pagos",
        icono: "💳",
        preguntas: ["membresias", "vencimiento"]
    },
    {
        id: "alquileres",
        nombre: "Alquileres y devoluciones",
        icono: "🚲",
        preguntas: ["alquiler", "tiempo", "devolucion"]
    },
    {
        id: "estaciones",
        nombre: "Estaciones y bicicletas",
        icono: "📍",
        preguntas: ["estaciones", "danos"]
    },
    {
        id: "ayuda",
        nombre: "Problemas y consultas",
        icono: "❓",
        preguntas: ["qr", "reclamos"]
    }
];


// ============================================
// INICIALIZAR INTERFAZ
// ============================================

function inicializarChatbot() {

    const toggle = document.getElementById("chatbot-toggle");
    const ventana = document.getElementById("chatbot-window");
    const cerrar = document.getElementById("chatbot-close");

    const mensajes = document.getElementById("chatbot-messages");
    const opciones = document.getElementById("chatbot-options");

    if (!toggle || !ventana || !cerrar || !mensajes || !opciones) {
        console.error("No se encontraron todos los elementos de Pili.");
        return;
    }

    // Abrir chatbot: siempre comienza desde el menú principal.
    toggle.addEventListener("click", () => {
        reiniciarConversacion(ventana, mensajes, opciones);
        ventana.classList.add("chatbot-open");
        ventana.setAttribute("aria-hidden", "false");
        toggle.setAttribute("aria-expanded", "true");
    });

    // Cerrar chatbot y limpiar la conversación.
    cerrar.addEventListener("click", () => {
        cerrarConversacion(ventana, toggle, mensajes, opciones);
    });

    // Mostrar menú principal al iniciar.
    reiniciarConversacion(ventana, mensajes, opciones);
}


// ============================================
// REINICIAR CONVERSACIÓN
// ============================================

function reiniciarConversacion(ventana, mensajes, opciones) {

    mensajes.replaceChildren();

    ventana.classList.remove("chatbot-answer-mode");

    mostrarMenuPrincipal(opciones);
}


// ============================================
// MOSTRAR MENÚ PRINCIPAL
// ============================================

function mostrarMenuPrincipal(contenedor) {

    contenedor.replaceChildren();

    const titulo = document.createElement("p");
    titulo.classList.add("chatbot-section-title");
    titulo.textContent = "¿En qué puedo ayudarte?";

    const descripcion = document.createElement("p");
    descripcion.classList.add("chatbot-section-description");
    descripcion.textContent = "Seleccioná una categoría para consultar.";

    contenedor.appendChild(titulo);
    contenedor.appendChild(descripcion);

    CATEGORIAS.forEach((categoria) => {

        const boton = document.createElement("button");

        boton.type = "button";
        boton.classList.add(
            "chatbot-option",
            "chatbot-category-option"
        );

        boton.textContent =
            categoria.icono + "  " + categoria.nombre;

        boton.addEventListener("click", () => {
            mostrarPreguntasCategoria(categoria, contenedor);
        });

        contenedor.appendChild(boton);

    });

}


// ============================================
// MOSTRAR PREGUNTAS DE UNA CATEGORÍA
// ============================================

function mostrarPreguntasCategoria(categoria, contenedor) {

    contenedor.replaceChildren();

    const titulo = document.createElement("p");
    titulo.classList.add("chatbot-section-title");
    titulo.textContent = categoria.nombre;

    const descripcion = document.createElement("p");
    descripcion.classList.add("chatbot-section-description");
    descripcion.textContent = "Elegí una de las siguientes preguntas.";

    contenedor.appendChild(titulo);
    contenedor.appendChild(descripcion);

    categoria.preguntas.forEach((idPregunta) => {

        const item = PREGUNTAS_FRECUENTES.find(
            (pregunta) => pregunta.id === idPregunta
        );

        if (!item) return;

        const boton = document.createElement("button");

        boton.type = "button";
        boton.classList.add(
            "chatbot-option",
            "chatbot-question-option"
        );

        boton.textContent = item.pregunta;

        boton.addEventListener("click", () => {
            mostrarRespuesta(item, contenedor);
        });

        contenedor.appendChild(boton);

    });

    // Volver desde las preguntas al menú principal.
    const volver = document.createElement("button");

    volver.type = "button";
    volver.classList.add(
        "chatbot-option",
        "chatbot-back-option"
    );

    volver.textContent = "← Volver a las categorías";

    volver.addEventListener("click", () => {
        mostrarMenuPrincipal(contenedor);
    });

    contenedor.appendChild(volver);

}


// ============================================
// MOSTRAR RESPUESTA
// ============================================

function mostrarRespuesta(item, opciones) {

    const mensajes = document.getElementById("chatbot-messages");
    const ventana = document.getElementById("chatbot-window");

    if (!mensajes || !ventana) return;

    mensajes.replaceChildren();

    ventana.classList.add("chatbot-answer-mode");

    // Pregunta seleccionada por el cliente.
    agregarMensaje(item.pregunta, "user", mensajes);

    // Respuesta de Pili.
    agregarMensaje(item.respuesta, "bot", mensajes);

    mensajes.scrollTop = 0;

    // Opciones disponibles al finalizar la respuesta.
    mostrarAccionesFinales(opciones);

}


// ============================================
// ACCIONES DESPUÉS DE LA RESPUESTA
// ============================================

function mostrarAccionesFinales(contenedor) {

    contenedor.replaceChildren();

    const titulo = document.createElement("p");
    titulo.classList.add("chatbot-section-title");
    titulo.textContent = "¿Qué querés hacer ahora?";

    contenedor.appendChild(titulo);

    // Volver al menú principal.
    const volver = document.createElement("button");

    volver.type = "button";
    volver.classList.add(
        "chatbot-option",
        "chatbot-action-option"
    );

    volver.textContent = "⌂  Volver al menú principal";

    volver.addEventListener("click", () => {

        const mensajes = document.getElementById("chatbot-messages");
        const ventana = document.getElementById("chatbot-window");

        mensajes.replaceChildren();
        ventana.classList.remove("chatbot-answer-mode");

        mostrarMenuPrincipal(contenedor);

    });

    contenedor.appendChild(volver);

    // Cerrar conversación.
    const cerrar = document.createElement("button");

    cerrar.type = "button";
    cerrar.classList.add(
        "chatbot-option",
        "chatbot-close-option"
    );

    cerrar.textContent = "✕  Cerrar conversación";

    cerrar.addEventListener("click", () => {

        const ventana = document.getElementById("chatbot-window");
        const toggle = document.getElementById("chatbot-toggle");
        const mensajes = document.getElementById("chatbot-messages");

        cerrarConversacion(
            ventana,
            toggle,
            mensajes,
            contenedor
        );

    });

    contenedor.appendChild(cerrar);

}


// ============================================
// AGREGAR MENSAJES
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

    // textContent evita interpretar contenido como HTML.
    contenido.textContent = texto;

    mensaje.appendChild(contenido);
    contenedor.appendChild(mensaje);

}


// ============================================
// CERRAR Y LIMPIAR CONVERSACIÓN
// ============================================

function cerrarConversacion(
    ventana,
    toggle,
    mensajes,
    opciones
) {

    ventana.classList.remove(
        "chatbot-open",
        "chatbot-answer-mode"
    );

    ventana.setAttribute("aria-hidden", "true");

    toggle.setAttribute("aria-expanded", "false");

    mensajes.replaceChildren();

    mostrarMenuPrincipal(opciones);

    toggle.focus();

}


// ============================================
// INICIO
// ============================================

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", cargarChatbot);
} else {
    cargarChatbot();
}
