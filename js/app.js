//======================================================
// VARIABLES GLOBALES
//======================================================
let usuario = null;
let trips = [];
let tipoPlanSeleccionado = null;
let cargosPendientes = [];
let intentosVerificacionUbicacion = 0;
let ubicacionVerificada = false;
let bicicletaSeleccionada = null;
let qrVerificado = false;
let intentosQRPorBicicleta = {};
let pasoAlquilerActual = 1;

const PLANES_MEMBRESIA = {
    quincenal: {
        nombre: "Membresía quincenal",
        dias: 15,
        importe: 13000
    },
    mensual: {
        nombre: "Membresía mensual",
        dias: 30,
        importe: 20000
    }
};

function iconoBicicleta(clase = "") {
    return `
        <svg
            class="icono-bicicleta ${clase}"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 64 40"
            width="28"
            height="22"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <circle cx="13" cy="27" r="9"/>
            <circle cx="51" cy="27" r="9"/>
            <path d="M13 27 L23 11 L34 27 L13 27"/>
            <path d="M23 11 L40 11 L51 27"/>
            <path d="M34 27 L40 11"/>
            <path d="M19 11 H27"/>
            <path d="M37 7 H43"/>
        </svg>
    `;
}

function seleccionarPlan(tipo) {

    const botonContinuar = document.getElementById("btnContinuarPaso");

    if (!PLANES_MEMBRESIA[tipo]) {
        tipoPlanSeleccionado = null;
        botonContinuar.disabled = true;
        return;
    }

    tipoPlanSeleccionado = tipo;

    const plan = PLANES_MEMBRESIA[tipo];

    document.getElementById("tituloPagoMembresia").textContent =
        `💳 Pago de ${plan.nombre.toLowerCase()}`;

    document.getElementById("importeMembresiaModal").textContent =
        `${formatearImporte(plan.importe)} ARS`;

    document.getElementById("detalleMembresiaModal").textContent =
        `${plan.nombre} - ${plan.dias} días`;

    // Habilitar Continuar porque ya se seleccionó un plan.
    botonContinuar.disabled = false;
}
//======================================================
// MEMBRESÍAS
//======================================================

async function consultarMembresiaActiva() {

    const { data, error } = await supabaseClient
        .rpc("obtener_membresia_activa");

    if (error) {
        throw error;
    }

    return data?.[0] ?? null;
}


async function actualizarEstadoMembresiaHome() {

    const estado = document.getElementById("estadoMembresiaHome");
    const alerta = document.getElementById("alertaMembresiaHome");
    const icono = document.getElementById("iconoMembresiaHome");

    if (!estado || !alerta || !icono) return;

    try {
        const membresia = await consultarMembresiaActiva();

        alerta.classList.remove("alert-success", "alert-danger");

        if (membresia) {
            const plan = PLANES_MEMBRESIA[membresia.tipo_plan];

            estado.textContent =
                `${plan?.nombre || "Membresía activa"} - Vigente hasta el ${new Date(membresia.fecha_fin).toLocaleDateString("es-AR")}.`;

            alerta.classList.add("alert-success");
            estado.classList.remove("text-danger");
            estado.classList.add("text-success");

            icono.className = "bi bi-check-circle-fill me-2";

        } else {
            estado.textContent = "No tenés una membresía activa.";

            alerta.classList.add("alert-danger");
            estado.classList.remove("text-success");
            estado.classList.add("text-danger");

            icono.className = "bi bi-exclamation-triangle-fill me-2";
        }

    } catch (error) {
        console.error("Error al consultar la membresía del inicio:", error);

        estado.textContent = "No pudimos consultar tu membresía.";

        alerta.classList.remove("alert-success");
        alerta.classList.add("alert-danger");

        estado.classList.remove("text-success");
        estado.classList.add("text-danger");

        icono.className = "bi bi-exclamation-triangle-fill me-2";
    }
}

async function actualizarVistaMembresiaAlquiler() {
    const estadoMembresia = document.getElementById("estadoMembresiaAlquiler");
    const flujoAlquiler = document.getElementById("contenedorFlujoAlquiler");
    const planesMembresia = document.getElementById("contenedorPlanesMembresia");
    const btnAlquilar = document.getElementById("btnAlquilar");

    try {
        estadoMembresia.textContent = "Consultando tu membresía...";
        estadoMembresia.className = "alert alert-info";

        flujoAlquiler.classList.add("d-none");
        planesMembresia.classList.add("d-none");
        btnAlquilar.disabled = true;

        const membresia = await consultarMembresiaActiva();
        console.log("Membresía recibida por la interfaz:", membresia);

        if (membresia) {
            const plan = PLANES_MEMBRESIA[membresia.tipo_plan];

            estadoMembresia.textContent =
                `Tenés una ${plan?.nombre || "membresía activa"}. ` +
                `Vigente hasta el ${new Date(membresia.fecha_fin).toLocaleDateString("es-AR")}.`;

            estadoMembresia.className = "alert alert-success";

            flujoAlquiler.classList.remove("d-none");
            planesMembresia.classList.add("d-none");

        } else {
            estadoMembresia.textContent =
                "No tenés una membresía activa. Elegí un plan para comenzar a alquilar.";

            estadoMembresia.className = "alert alert-warning";

            flujoAlquiler.classList.add("d-none");
            planesMembresia.classList.remove("d-none");
        }

    } catch (error) {
        console.error("Error al consultar la membresía:", error);

        estadoMembresia.textContent =
            "No pudimos consultar tu membresía. Intentá nuevamente.";

        estadoMembresia.className = "alert alert-danger";

        flujoAlquiler.classList.add("d-none");
        planesMembresia.classList.add("d-none");
        btnAlquilar.disabled = true;
    }
}


function verificarUbicacion() {

    const estado = document.getElementById("estadoGeolocalizacion");
    const boton = document.getElementById("btnGeolocalizacion");

    const origen = document.getElementById("origen").value;

    // Validar que se haya seleccionado una estación.
    if (!origen) {
        estado.textContent =
            "Primero seleccioná una estación de origen.";

        estado.className = "alert alert-warning mt-2 mb-0";

        ubicacionVerificada = false;
        document.getElementById("btnContinuarPaso").disabled = true;

        return;
    }

    // Obtener las coordenadas de la estación seleccionada.
    const coordenadas = coordenadasEstaciones[origen];

    if (!coordenadas) {
    estado.textContent =
        "No encontramos las coordenadas de esta estación. Intentá nuevamente.";

    estado.className = "alert alert-danger mt-2 mb-0";

    ubicacionVerificada = false;
    document.getElementById("btnContinuarPaso").disabled = true;

    return;
    }

    boton.disabled = true;
    boton.textContent = "Verificando ubicación...";

    estado.textContent =
        "Comprobando tu proximidad a la estación...";

    estado.className = "alert alert-info mt-2 mb-0";

    // Contar el intento de verificación.
    intentosVerificacionUbicacion++;

    document.getElementById("btnContinuarPaso").disabled = true;

    const intento = intentosVerificacionUbicacion;

    // Simular la ubicación del usuario en la estación seleccionada.
    const ubicacionSimulada = {
        latitud: coordenadas[0],
        longitud: coordenadas[1]
    };

    console.log("Verificación de ubicación:", {
        intento: intento,
        estacion: origen,
        latitud: ubicacionSimulada.latitud,
        longitud: ubicacionSimulada.longitud
    });

    // Generar resultado aleatorio.
    const probabilidadFallo = Math.random();

    // Cada 4 intentos: posibilidad de advertencia.
    if (intento % 4 === 0 && probabilidadFallo < 0.75) {

        ubicacionVerificada = false;

        estado.textContent =
            "⚠️ No pudimos confirmar tu ubicación con precisión. Volvé a intentar la verificación.";

        estado.className = "alert alert-warning mt-2 mb-0";

        console.log("Advertencia simulada en el intento:", intento);

    }

    // Cada 2 intentos, excepto los múltiplos de 4: posibilidad de error.
    else if (
        intento % 2 === 0 &&
        intento % 4 !== 0 &&
        probabilidadFallo < 0.75
    ) {

        ubicacionVerificada = false;

        estado.textContent =
            "❌ No pudimos verificar tu ubicación. Parece que no estás cerca de una estación. Intentá nuevamente.";

        estado.className = "alert alert-danger mt-2 mb-0";

        console.log("Error simulado en el intento:", intento);

    }

    // Si no se activa ningún fallo, la verificación es exitosa.
    else {

        ubicacionVerificada = true;

        estado.textContent =
            "¡Ubicación verificada correctamente! Avanzando al siguiente paso...";

        estado.className = "alert alert-success mt-2 mb-0";

        console.log("Verificación exitosa en el intento:", intento);

        // Avanzar automáticamente al paso 2.
        setTimeout(() => {
            if (ubicacionVerificada) {
                avanzarPasoAlquiler();
            }
        }, 1200);
    }

    boton.disabled = false;

    boton.textContent = ubicacionVerificada
        ? "📍 Ubicación verificada"
        : "📍 Reintentar verificación";
}

function limpiarSeleccionBicicleta() {
    bicicletaSeleccionada = null;
    qrVerificado = false;

    document.getElementById("contenedorBicicletas").classList.add("d-none");
    document.getElementById("listaBicicletas").innerHTML = "";
    document.getElementById("contenedorQR").classList.add("d-none");

    const resultado = document.getElementById("resultadoQR");
    resultado.className = "alert d-none mt-2";
    resultado.textContent = "";

    const botonQR = document.getElementById("btnEscanearQR");
    botonQR.disabled = false;
    botonQR.innerHTML = "Escanear QR";

    document.getElementById("btnAlquilar").disabled = true;
}

function mostrarBicicletasDisponibles() {

    const origen = document.getElementById("origen").value;
    const contenedor = document.getElementById("contenedorBicicletas");
    const lista = document.getElementById("listaBicicletas");

    const estacion = estaciones[origen];

    lista.replaceChildren();

    bicicletaSeleccionada = null;

    document.getElementById("contenedorQR").classList.add("d-none");
    document.getElementById("btnAlquilar").disabled = true;

    if (!estacion || estacion.bicicletas.length === 0) {

        contenedor.classList.add("d-none");

        mostrarMensaje(
            "Sin bicicletas disponibles",
            "La estación seleccionada no tiene bicicletas disponibles. Elegí otra estación.",
            "warning"
        );

        return;
    }

    estacion.bicicletas.forEach(bicicleta => {

        const boton = document.createElement("button");

        boton.className = "btn btn-outline-success w-100 text-start mb-2";

        // textContent evita interpretar el código como HTML.
        boton.textContent = "🚲 " + bicicleta.codigo;

        boton.addEventListener("click", () => {
            seleccionarBicicleta(bicicleta);
        });

        lista.appendChild(boton);
    });

    contenedor.classList.remove("d-none");
}

function seleccionarBicicleta(bicicleta) {
    bicicletaSeleccionada = bicicleta;
    qrVerificado = false;

    document.getElementById("btnContinuarPaso").disabled = true;

    const botonQR = document.getElementById("btnEscanearQR");
    botonQR.disabled = false;
    botonQR.innerHTML = "Escanear código QR";

    // Inicializar contador para esta bicicleta si todavía no existe
    if (intentosQRPorBicicleta[bicicleta.id] === undefined) {
        intentosQRPorBicicleta[bicicleta.id] = 0;
    }

    // Marcar visualmente la bicicleta seleccionada
    document.querySelectorAll("#listaBicicletas .bicicleta-item")
    .forEach(elemento => {
        elemento.classList.remove(
            "active",
            "border-success",
            "btn-success",
            "text-white"
        );

        elemento.classList.add("btn-outline-success");
    });

    const botonSeleccionado = [...document.querySelectorAll("#listaBicicletas button")]
        .find(boton => boton.textContent.includes(bicicleta.codigo));

    if (botonSeleccionado) {
        botonSeleccionado.classList.add("active", "border-success");
    }

    // Mostrar código de bicicleta
    document.getElementById("codigoBicicletaSeleccionada").textContent =
        bicicleta.codigo;

    // Mostrar sección QR
    const contenedorQR = document.getElementById("contenedorQR");
    contenedorQR.classList.remove("d-none");

    // Desplazarse automáticamente hasta la verificación QR
    requestAnimationFrame(() => {
        contenedorQR.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });

    // Reiniciar resultado visual
    const resultado = document.getElementById("resultadoQR");
    resultado.className = "alert d-none mt-2";
    resultado.textContent = "";

    // Actualizar intentos disponibles
    actualizarIntentosQR();

    // Deshabilitar confirmación hasta completar las validaciones
    document.getElementById("btnAlquilar").disabled = true;

    console.log("Bicicleta seleccionada:", bicicleta);
}

function escanearQR() {
    if (!bicicletaSeleccionada || qrVerificado) return;

    const intentosRealizados =
        intentosQRPorBicicleta[bicicletaSeleccionada.id] || 0;

    if (intentosRealizados >= 3) return;

    document.getElementById("codigoBicicletaQRModal").textContent =
        bicicletaSeleccionada.codigo;

    const resultado = document.getElementById("resultadoQRModal");
    resultado.className = "alert d-none mt-3";
    resultado.textContent = "";

    document.getElementById("qrImagenContainer")
    .classList.add("d-none");

    const botonValidar = document.getElementById("btnValidarQRModal");
    botonValidar.disabled = false;
    botonValidar.innerHTML = "Validar QR";

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("qrScannerModal")
    ).show();
}

function actualizarIntentosQR() {
    if (!bicicletaSeleccionada) return;

    const intentosRealizados =
        intentosQRPorBicicleta[bicicletaSeleccionada.id] || 0;

    const disponibles = 3 - intentosRealizados;

    document.getElementById("intentosQR").textContent =
        `Intentos disponibles: ${disponibles}`;
}

function validarQRPopup() {
    if (!bicicletaSeleccionada || qrVerificado) return;

    const bicicleta = bicicletaSeleccionada;
    const boton = document.getElementById("btnValidarQRModal");
    const resultado = document.getElementById("resultadoQRModal");
    const imagenQR = document.getElementById("qrImagenContainer");

    const intentosRealizados =
        intentosQRPorBicicleta[bicicleta.id] || 0;

    if (intentosRealizados >= 3) return;

    // Mostrar la imagen QR y ocultar resultados anteriores.
    imagenQR.classList.remove("d-none");

    resultado.className = "alert d-none mt-3";
    resultado.textContent = "";

    boton.disabled = true;
    boton.innerHTML =
        '<span class="spinner-border spinner-border-sm me-2"></span>Escaneando...';

    // Simular el escaneo durante 5 segundos.
    setTimeout(() => {

        // Ocultar la imagen antes de mostrar el resultado.
        imagenQR.classList.add("d-none");

        const lecturaCorrecta = Math.random() < 0.75;

        intentosQRPorBicicleta[bicicleta.id] =
            (intentosQRPorBicicleta[bicicleta.id] || 0) + 1;

        const codigoLeido = lecturaCorrecta
            ? bicicleta.qr_codigo
            : "QR-INVALIDO";

        if (codigoLeido && codigoLeido === bicicleta.qr_codigo) {

            qrVerificado = true;

            resultado.className = "alert alert-success mt-3";
            resultado.textContent =
                "¡Código QR verificado correctamente!";

            boton.innerHTML = "✓ Verificado";

            document.getElementById("btnEscanearQR").innerHTML =
                "✓ QR verificado";

            document.getElementById("btnEscanearQR").disabled = true;

            actualizarIntentosQR();

        setTimeout(() => {
        
            bootstrap.Modal.getOrCreateInstance(
                document.getElementById("qrScannerModal")
            ).hide();
        
            const resultadoPrincipal =
                document.getElementById("resultadoQR");
        
            resultadoPrincipal.className =
                "alert alert-success mt-2";
        
            resultadoPrincipal.textContent =
                `¡QR verificado! Bicicleta ${bicicleta.codigo} identificada.`;
        
            // Habilitar la continuación y avanzar automáticamente al paso 3.
            document.getElementById("btnContinuarPaso").disabled = false;
        
            avanzarPasoAlquiler();
        
        }, 1200);

        } else {

            const intentosActuales =
                intentosQRPorBicicleta[bicicleta.id];

            actualizarIntentosQR();

            if (intentosActuales >= 3) {

                resultado.className = "alert alert-danger mt-3";
                resultado.textContent =
                    "Se agotaron los 3 intentos. Deberás seleccionar otra bicicleta.";

                boton.innerHTML = "Intentos agotados";

                setTimeout(() => {

                    bootstrap.Modal.getOrCreateInstance(
                        document.getElementById("qrScannerModal")
                    ).hide();

                    setTimeout(() => {

                        bicicletaSeleccionada = null;
                        qrVerificado = false;

                        document.getElementById("btnContinuarPaso").disabled = true;

                        document.getElementById("contenedorQR")
                            .classList.add("d-none");

                        mostrarBicicletasDisponibles();

                    }, 300);

                }, 1500);

            } else {

                resultado.className = "alert alert-warning mt-3";
                resultado.textContent =
                    `No se pudo validar el QR. Intento ${intentosActuales} de 3. Podés volver a intentar.`;

                boton.disabled = false;
                boton.innerHTML = "↻ Volver a validar";
            }
        }

        console.log("Resultado de validación QR:", {
            bicicleta: bicicleta.codigo,
            intentos: intentosQRPorBicicleta[bicicleta.id],
            verificado: qrVerificado
        });

    }, 5000);
}

//======================================================
// PAGO SIMULADO DE MEMBRESÍA
//======================================================


async function obtenerPeriodoServidorHoy() {

    const { data, error } = await supabaseClient
        .rpc("obtener_periodo_servidor_hoy");

    if (error) {
        throw error;
    }

    if (!data || data.length === 0) {
        throw new Error(
            "No se pudo obtener la fecha del servidor."
        );
    }

    const periodo = data[0];

    const [anio, mes] = periodo.fecha_servidor
        .split("-")
        .map(Number);

    if (
        !Number.isInteger(anio) ||
        !Number.isInteger(mes) ||
        !periodo.inicio_dia ||
        !periodo.inicio_manana
    ) {
        throw new Error(
            "Supabase devolvió un período de fecha inválido."
        );
    }

    return {
        anio,
        mes,
        inicioDia: periodo.inicio_dia,
        inicioManana: periodo.inicio_manana
    };
}



async function validarDatosTarjeta() {

    const numero = document.getElementById("numeroTarjeta").value
        .replace(/\s/g, "");

    const vencimiento = document.getElementById("vencimientoTarjeta").value.trim();

    const codigo = document.getElementById("codigoSeguridad").value.trim();

    // Validar los 16 dígitos de la tarjeta.
    if (!/^\d{16}$/.test(numero)) {
        return "El número de tarjeta debe contener 16 dígitos.";
    }

    // Validar formato MM/AA.
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(vencimiento)) {
        return "Ingresá un vencimiento válido en formato MM/AA.";
    }

    // Validar código de seguridad.
    if (!/^\d{3}$/.test(codigo)) {
        return "El código de seguridad debe contener 3 dígitos.";
    }

    // Consultar fecha actual del servidor.
    let periodo;

    try {
        periodo = await obtenerPeriodoServidorHoy();
    } catch (error) {
        console.error("Error al consultar la fecha del servidor:", error);

        return "No se pudo verificar la fecha de vencimiento. Revisá tu conexión e intentá nuevamente.";
    }

    // Comparar el vencimiento con el mes y año de Argentina.
    const [mes, anio] = vencimiento.split("/").map(Number);

    const anioVencimiento = 2000 + anio;

    if (
        anioVencimiento < periodo.anio ||
        (
            anioVencimiento === periodo.anio &&
            mes < periodo.mes
        )
    ) {
        return "La tarjeta está vencida. Ingresá una fecha posterior al mes actual.";
    }

    return null;
}

async function validarDatosTarjetaPenalizaciones() {

    const numero = document.getElementById("numeroTarjetaPenalizaciones").value
        .replace(/\s/g, "");

    const vencimiento = document.getElementById("vencimientoTarjetaPenalizaciones").value.trim();

    const codigo = document.getElementById("codigoSeguridadPenalizaciones").value.trim();

    if (!/^\d{16}$/.test(numero)) {
        return "El número de tarjeta debe contener exactamente 16 dígitos.";
    }

    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(vencimiento)) {
        return "Ingresá un vencimiento válido en formato MM/AA.";
    }

    if (!/^\d{3}$/.test(codigo)) {
        return "El código de seguridad debe contener exactamente 3 dígitos.";
    }

    // Consultar fecha actual del servidor.
    let periodo;

    try {
        periodo = await obtenerPeriodoServidorHoy();
    } catch (error) {
        console.error("Error al consultar la fecha del servidor:", error);

        return "No se pudo verificar la fecha de vencimiento. Revisá tu conexión e intentá nuevamente.";
    }

    const [mes, anio] = vencimiento.split("/").map(Number);

    const anioVencimiento = 2000 + anio;

    if (
        anioVencimiento < periodo.anio ||
        (
            anioVencimiento === periodo.anio &&
            mes < periodo.mes
        )
    ) {
        return "La tarjeta está vencida. Ingresá una fecha posterior al mes actual.";
    }

    return null;
}


function formatearVencimiento(input) {
    let valor = input.value.replace(/\D/g, "");

    if (valor.length > 2) {
        valor = valor.substring(0, 2) + "/" + valor.substring(2, 4);
    }

    input.value = valor;
}


async function procesarPagoMembresia() {
    const boton = document.getElementById("btnPagar");
    const mensajeError = document.getElementById("errorPago");
    

    mensajeError.classList.add("d-none");
    mensajeError.textContent = "";

    if (!tipoPlanSeleccionado || !PLANES_MEMBRESIA[tipoPlanSeleccionado]) {
        mensajeError.textContent = "Seleccioná una membresía antes de continuar.";
        mensajeError.classList.remove("d-none");
        return;
    }

    const errorValidacion = await validarDatosTarjeta();
    if (errorValidacion) {
        mensajeError.textContent = errorValidacion;
        mensajeError.classList.remove("d-none");
        return;
    }

    boton.disabled = true;
    boton.textContent = "Procesando pago...";

    try {
        const { data, error } = await supabaseClient.rpc(
            "procesar_pago_membresia_simulada",
            {
                p_tipo_plan: tipoPlanSeleccionado
            }
        );

        if (error) throw error;

        if (!data || !data.length) {
            throw new Error("No se recibió la confirmación del pago.");
        }

        console.log("Pago de membresía registrado:", data);

        const paymentModalElement = document.getElementById("paymentModal");
        const paymentModal = bootstrap.Modal.getInstance(paymentModalElement);

        if (paymentModal) {
            const modalCerrado = new Promise(resolve => {
                paymentModalElement.addEventListener(
                    "hidden.bs.modal",
                    resolve,
                    { once: true }
                );
            });

            paymentModal.hide();
            await modalCerrado;
        }

        // 1. Guardar los datos del plan contratado.
const plan = PLANES_MEMBRESIA[tipoPlanSeleccionado];

// 2. Limpiar los datos de la tarjeta.
document.getElementById("numeroTarjeta").value = "";
document.getElementById("vencimientoTarjeta").value = "";
document.getElementById("codigoSeguridad").value = "";

// 3. Actualizar el tiempo disponible.
// Si falla esta consulta, no debemos considerar fallido el pago.
try {
    await actualizarTiempoDisponibleHoy();
} catch (error) {
    console.error("Error al actualizar el tiempo disponible:", error);
}

// 4. Consultar nuevamente la membresía y habilitar el alquiler.
await actualizarVistaMembresiaAlquiler();

// 5. Actualizar también la membresía que se muestra en el inicio.
await actualizarEstadoMembresiaHome();

// 6. Preparar el primer paso del alquiler.
ubicacionVerificada = false;
pasoAlquilerActual = 1;

mostrarPasoAlquiler(1);

// 7. Limpiar el plan seleccionado.
tipoPlanSeleccionado = null;

// 8. Mostrar la confirmación del pago.
mostrarModal(
    "¡Membresía activada!",
    `Tu ${plan.nombre.toLowerCase()} fue registrada correctamente. Importe: ${formatearImporte(plan.importe)} ARS. Vigencia: ${plan.dias} días. Ya podés comenzar a alquilar una bicicleta.`,
    "success"
);

    } catch (error) {
        console.error("Error al procesar el pago:", error);

        mensajeError.textContent =
            error.message || "No se pudo procesar el pago. Intentá nuevamente.";

        mensajeError.classList.remove("d-none");

    } finally {
        boton.disabled = false;
        boton.textContent = "Pagar";
    }
}

// =========================
// CONFIGURACIÓN DE ALQUILER
// =========================

const MAX_TIEMPO_VIAJE = 60 * 60 * 1000; // 1 hora por viaje

const MAX_TIEMPO_DIARIO = 8 * 60 * 60; // 8 horas en segundos

let claveViajeActivo = null;
let viajeActivo = null;

let relojIntervalo = null;
let intervaloTiempoDisponible = null;

// Referencia horaria sincronizada con Supabase.
let horaServidorBaseMs = null;
let performanceBaseMs = null;

let estaciones = {}

// ============================================
// CONFIGURACIÓN DEL MAPA INTERACTIVO
// ============================================

let mapaLeaflet = null;
let marcadoresEstaciones = {};


// Inicializar mapa interactivo
function inicializarMapa(publico = false) {

    const elementoMapa = document.getElementById("mapa");

    if (!elementoMapa || typeof L === "undefined") {
        console.error("No se pudo cargar Leaflet o encontrar el contenedor del mapa.");
        return;
    }

    if (mapaLeaflet) return;

    const opciones = publico
        ? {
            zoomControl: false,
            scrollWheelZoom: false,
            doubleClickZoom: false,
            touchZoom: false,
            boxZoom: false,
            keyboard: false,
            minZoom: 14,
            maxZoom: 14
        }
        : {};

    mapaLeaflet = L.map(elementoMapa, opciones)
        .setView([-26.829, -65.195], 14);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(mapaLeaflet);
}


function crearIconoEstacionPublica() {
    return L.divIcon({
        className: "marcador-estacion-publica",
        html: `
            <svg width="42" height="52" viewBox="0 0 100 120"
                 xmlns="http://www.w3.org/2000/svg">
                <path
                    d="M50 5 C25 5 8 23 8 47 C8 76 50 112 50 112
                       C50 112 92 76 92 47 C92 23 75 5 50 5Z"
                    fill="#16A34A"
                />
                <g fill="none" stroke="white" stroke-width="5"
                   stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="34" cy="65" r="10"/>
                    <circle cx="68" cy="65" r="10"/>
                    <path d="M34 65 L45 43 L57 65 L34 65
                             M45 43 L56 43 L68 65
                             M49 65 L68 65
                             M41 51 L45 43
                             M53 39 H60"/>
                </g>
            </svg>
        `,
        iconSize: [42, 52],
        iconAnchor: [21, 52],
        popupAnchor: [0, -48]
    });
}

// ============================================
// CREAR MARCADORES DE LAS ESTACIONES
// ============================================

function actualizarMarcadoresMapa() {

    if (!mapaLeaflet) {
        return;
    }

    // Eliminar los marcadores anteriores
    Object.values(marcadoresEstaciones).forEach(marcador => {
        mapaLeaflet.removeLayer(marcador);
    });

    marcadoresEstaciones = {};

    // Recorrer las estaciones disponibles
    Object.entries(estaciones).forEach(([nombre, datos]) => {

        const coordenadas = coordenadasEstaciones[nombre];

        // Si la estación no tiene coordenadas, no mostrarla
        if (!coordenadas) {
            console.warn("No hay coordenadas para la estación:", nombre);
            return;
        }

        const cantidad = datos.bicis;
        const estado = obtenerEstadoEstacion(cantidad);

        // Crear marcador personalizado
        const icono = L.divIcon({
            className: "marcador-bici-wrapper",
            html: `
                <div class="marcador-bici-contenido ${estado.cardClase}">
                    <span class="marcador-bici-icono">
                        ${iconoBicicleta()}
                    </span>
                    <span class="marcador-bici-cantidad">${cantidad}</span>
                </div>
            `,
            iconSize: [70, 50],
            iconAnchor: [35, 25],
            popupAnchor: [0, -25]
        });

        const marcador = L.marker(coordenadas, {
            icon: icono
        }).addTo(mapaLeaflet);

       // Contenido seguro para el tooltip.
            const contenidoTooltip = document.createElement("div");

            const tituloTooltip = document.createElement("strong");
            tituloTooltip.textContent = nombre;

            const direccionTooltip = document.createElement("div");
            direccionTooltip.textContent =
                `Dirección: ${datos.direccion || "No disponible"}`;

            contenidoTooltip.append(tituloTooltip, direccionTooltip);

            // PC: mostrar nombre y dirección al pasar el mouse.
            marcador.bindTooltip(contenidoTooltip, {
                direction: "top",
                offset: [0, -12],
                opacity: 0.95
            });

            // Celular: conservar el popup con disponibilidad y agregar dirección.
            const contenidoPopup = document.createElement("div");
            contenidoPopup.className = "text-center";

            const tituloPopup = document.createElement("strong");
            tituloPopup.textContent = nombre;

            const direccionPopup = document.createElement("div");
            direccionPopup.textContent =
                `Dirección: ${datos.direccion || "No disponible"}`;

            const separador = document.createElement("hr");
            separador.className = "my-2";

            const disponibilidad = document.createElement("div");
            disponibilidad.innerHTML =
                `${iconoBicicleta("me-1")} ${cantidad} bicicletas disponibles`;

            const estadoPopup = document.createElement("div");
            estadoPopup.textContent = estado.texto;

            contenidoPopup.append(
                tituloPopup,
                direccionPopup,
                separador,
                disponibilidad,
                estadoPopup
            );

            marcador.bindPopup(contenidoPopup);

                    marcadoresEstaciones[nombre] = marcador;
                });
            }
//======================================================
// NAVEGACIÓN DEL FLUJO DE ALQUILER
//======================================================

function mostrarPasoAlquiler(paso) {

    pasoAlquilerActual = paso;

    // Mostrar únicamente el paso correspondiente.
    for (let i = 1; i <= 3; i++) {
        document.getElementById(`pasoAlquiler${i}`)
            .classList.toggle("d-none", i !== paso);
    }

    // Actualizar indicadores.
    for (let i = 1; i <= 3; i++) {
        const indicador = document.getElementById(`indicadorPaso${i}`);

        indicador.classList.toggle("activo", i === paso);
        indicador.classList.toggle("completado", i < paso);
    }

    // Actualizar barra de progreso.
    document.getElementById("barraProgresoAlquiler").style.width =
        `${paso * 33.33}%`;

    // Mostrar u ocultar botones.
    const anterior = document.getElementById("btnPasoAnterior");
    const continuar = document.getElementById("btnContinuarPaso");
    const confirmar = document.getElementById("btnAlquilar");

    anterior.classList.toggle("d-none", paso === 1);
    continuar.classList.toggle("d-none", paso === 3);
    confirmar.classList.toggle("d-none", paso !== 3);

    // Habilitar los botones según las validaciones.
    if (paso === 1) {
        continuar.disabled = !ubicacionVerificada;
    }

    if (paso === 2) {
        continuar.disabled = !(
            bicicletaSeleccionada && qrVerificado
        );
    }

    if (paso === 3) {
        confirmar.disabled = !(
            bicicletaSeleccionada && qrVerificado
        );

        actualizarResumenAlquiler();
    }
}

function avanzarPasoAlquiler() {

    if (pasoAlquilerActual === 1) {

        if (!ubicacionVerificada) {
            mostrarModal(
                "Ubicación no verificada",
                "Primero necesitás verificar tu ubicación para continuar.",
                "warning"
            );
            return;
        }

        // Cargar las bicicletas de la estación seleccionada.
        mostrarBicicletasDisponibles();

        if (!estaciones[document.getElementById("origen").value]
            ?.bicicletas?.length) {
            return;
        }

        mostrarPasoAlquiler(2);
        return;
    }

    if (pasoAlquilerActual === 2) {

        if (!bicicletaSeleccionada || !qrVerificado) {
            mostrarModal(
                "Verificación pendiente",
                "Seleccioná una bicicleta y verificá su código QR para continuar.",
                "warning"
            );
            return;
        }

        mostrarPasoAlquiler(3);
    }
}


function retrocederPasoAlquiler() {

    if (pasoAlquilerActual === 2) {
        mostrarPasoAlquiler(1);
        return;
    }

    if (pasoAlquilerActual === 3) {
        mostrarPasoAlquiler(2);
    }
}


function actualizarResumenAlquiler() {

    if (!bicicletaSeleccionada) return;

    const origen = document.getElementById("origen").value;

    document.getElementById("resumenBicicleta").textContent =
        bicicletaSeleccionada.codigo;

    document.getElementById("resumenEstacion").textContent =
        origen;

    // Consultar el plan vigente para mostrarlo en el resumen.
    consultarMembresiaActiva()
        .then(membresia => {

            const nombrePlan =
                PLANES_MEMBRESIA[membresia?.tipo_plan]?.nombre;

            document.getElementById("resumenMembresia").textContent =
                nombrePlan || "Membresía activa";

        })
        .catch(error => {
            console.error("Error al consultar la membresía:", error);

            document.getElementById("resumenMembresia").textContent =
                "Membresía activa";
        });
}



//======================================================
// FUNCIONES DE NAVEGACIÓN
//======================================================

async function showSection(sectionId) {

    document
        .getElementById("home")
        .classList.add("d-none");

    document
        .getElementById("viajes")
        .classList.add("d-none");

    document
        .getElementById("perfil")
        .classList.add("d-none");

    document
        .getElementById(sectionId)
        .classList.remove("d-none");

    // Volver al inicio de la página al cambiar de sección.
    if (sectionId === "home" || sectionId === "viajes") {
        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }

    // Actualizar el historial al ingresar a la sección Viajes.
    if (sectionId === "viajes") {

        try {

            await cargarHistorialDesdeSupabase();

            renderTrips();

            actualizarEstadisticas();

        } catch (error) {

            console.error(
                "Error al actualizar el historial de viajes:",
                error
            );

        }
    }
}

//======================================================
// MAPA Y ESTACIONES
//======================================================


async function cargarEstacionesDesdeSupabase() {

    if (!supabaseClient) {
        throw new Error("El cliente de Supabase no está inicializado.");
    }

    // Consultar estaciones y bicicletas en paralelo.
    const [
        { data: estacionesDB, error: errorEstaciones },
        { data: bicicletasDB, error: errorBicicletas }
    ] = await Promise.all([
        supabaseClient
            .from("estaciones")
            .select("id, nombre, direccion, latitud, longitud, capacidad_maxima, activa")
            .eq("activa", true)
            .order("id"),

        supabaseClient
            .from("bicicletas")
            .select("id, codigo, estacion_id, estado, qr_codigo")
    ]);

    if (errorEstaciones) {
        throw errorEstaciones;
    }

    if (errorBicicletas) {
        throw errorBicicletas;
    }

    const estacionesActualizadas = {};
    const coordenadasActualizadas = {};

    // Preparar las estaciones.
    estacionesDB.forEach(estacion => {

        estacionesActualizadas[estacion.nombre] = {
            id: estacion.id,
            direccion: estacion.direccion || "",
            bicis: 0,
            capacidad: estacion.capacidad_maxima,
            latitud: Number(estacion.latitud),
            longitud: Number(estacion.longitud),
            bicicletas: []
        };

        coordenadasActualizadas[estacion.nombre] = [
            Number(estacion.latitud),
            Number(estacion.longitud)
        ];
    });

    // Crear un índice para localizar estaciones por ID.
    const estacionesPorId = new Map(
        estacionesDB.map(estacion => [
            String(estacion.id),
            estacion
        ])
    );

    // Asociar las bicicletas disponibles a sus estaciones.
    bicicletasDB.forEach(bicicleta => {

        if (
            bicicleta.estado !== "disponible" ||
            bicicleta.estacion_id === null
        ) {
            return;
        }

        const estacion = estacionesPorId.get(
            String(bicicleta.estacion_id)
        );

        if (!estacion) {
            return;
        }

        const estacionActual =
            estacionesActualizadas[estacion.nombre];

        estacionActual.bicicletas.push({
            id: bicicleta.id,
            codigo: bicicleta.codigo,
            qr_codigo: bicicleta.qr_codigo
        });

        estacionActual.bicis =
            estacionActual.bicicletas.length;
    });

    // Actualizar los datos globales.
    estaciones = estacionesActualizadas;
    coordenadasEstaciones = coordenadasActualizadas;

    console.log("Estaciones cargadas:", estaciones);

    return estaciones;
}


async function cargarEstacionesPublicasDesdeSupabase() {

    const { data, error } = await supabaseClient
        .from("estaciones")
        .select("id, nombre, direccion, latitud, longitud")        .eq("activa", true)
        .order("id");

    if (error) throw error;

    estaciones = {};
    coordenadasEstaciones = {};

    data.forEach(estacion => {

        estaciones[estacion.nombre] = {
            id: estacion.id,
            direccion: estacion.direccion || ""
        };

        coordenadasEstaciones[estacion.nombre] = [
            Number(estacion.latitud),
            Number(estacion.longitud)
        ];

    });

    console.log("Estaciones públicas cargadas:", estaciones);
}


function renderMapaPublico() {

    inicializarMapa(true);

    if (!mapaLeaflet) return;

    Object.entries(estaciones).forEach(([nombre, datos]) => {

        const coordenadas = coordenadasEstaciones[nombre];

        if (!coordenadas) return;

        const marcador = L.marker(coordenadas, {
            icon: crearIconoEstacionPublica()
        }).addTo(mapaLeaflet);

        // Contenido seguro del nombre y la dirección.
        const contenido = document.createElement("div");

        const titulo = document.createElement("strong");
        titulo.textContent = nombre;

        const direccion = document.createElement("div");
        direccion.textContent =
            `Dirección: ${datos.direccion || "No disponible"}`;

        contenido.append(titulo, direccion);

        // PC: mostrar información al pasar el mouse.
        marcador.bindTooltip(contenido.cloneNode(true), {
            direction: "top",
            offset: [0, -12],
            opacity: 0.95
        });

        // Celular: mostrar información al tocar el marcador.
        marcador.bindPopup(contenido);
    });
}



function obtenerDistancia(origen, destino) {
    if (origen === destino) return 0;
    return distancias[origen]?.[destino] ?? null;
}

function obtenerEstadoEstacion(cantidad){

    if(cantidad >= 3){

        return{

            texto:"🟢 Disponible",

            textoClase:"text-success",

            cardClase:"estado-disponible"

        };

    }

    if(cantidad >= 1){

        return{

            texto:"🟡 Pocas bicicletas",

            textoClase:"text-warning",

            cardClase:"estado-pocas"

        };

    }

    return{

        texto:"🔴 Sin disponibilidad",

        textoClase:"text-danger",

        cardClase:"estado-vacia"

    };

}

function renderEstaciones() {

    const mapa = document.getElementById("mapa");

    if (!mapa) return;

    // Inicializar el mapa si todavía no existe.
    inicializarMapa();

    if (!mapaLeaflet) return;

    // Actualizar los marcadores con los datos de Supabase.
    actualizarMarcadoresMapa();
    iniciarBicicletasAnimadas();
}




    function actualizarSelectEstaciones() {

        const origen = document.getElementById("origen");

        if (!origen) {
            return;
        }

        origen.innerHTML = `
            <option value="">Seleccioná una estación</option>
        `;

        Object.entries(estaciones).forEach(([nombre, datos]) => {

            const opcion = document.createElement("option");

            opcion.value = nombre;

            opcion.textContent =
                `${nombre} (${datos.bicis} disponibles)`;

            opcion.disabled = datos.bicis === 0;

            origen.appendChild(opcion);
        });

    }


function actualizarDistancia() {

    const origen =
        document.getElementById("origen").value;

    const destino =
        document.getElementById("destino").value;

    const info =
        document.getElementById("distanceInfo");

    if (origen === destino) {
        info.textContent =
            "Elegí dos estaciones distintas";
        return;
    }

    const km = obtenerDistancia(origen, destino);

    info.textContent =
        km !== null
            ? `Distancia estimada : ${km} km`
            : "Distancia no disponible para esta ruta";
}




//======================================================
// ALQUILER DE BICICLETAS
//======================================================

function actualizarBotonAlquiler() {

    const boton = document.getElementById("btnAbrirAlquiler");

    if (!boton) return;

    if (viajeActivo) {

        boton.disabled = true;
        boton.textContent = "Alquiler en curso";
        boton.title = "Primero debés devolver la bicicleta actual.";

    } else {

        boton.disabled = false;
        boton.textContent = "Alquilar Bicicleta";
        boton.title = "";

    }
}

async function rentBike() {

    const boton = document.getElementById("btnAlquilar");

    // 1. Verificar que no exista un viaje activo.
    if (viajeActivo) {
        mostrarModal(
            "Viaje pendiente de devolución",
            "Tenés una bicicleta pendiente de devolución. Finalizá tu viaje actual antes de iniciar otro alquiler.",
            "warning"
        );
        return false;
    }

    // 2. Validar estación de origen.
    const origen = document.getElementById("origen").value;

    if (!origen || !estaciones[origen]) {
        mostrarModal(
            "Seleccioná una estación",
            "Debés seleccionar una estación de origen.",
            "warning"
        );
        return false;
    }

    // 3. Validar ubicación.
    if (!ubicacionVerificada) {
        mostrarModal(
            "Ubicación no verificada",
            "Primero necesitás verificar tu ubicación en la estación seleccionada.",
            "warning"
        );
        return false;
    }

    // 4. Validar bicicleta seleccionada.
    if (!bicicletaSeleccionada) {
        mostrarModal(
            "Seleccioná una bicicleta",
            "Elegí una bicicleta disponible para continuar.",
            "warning"
        );
        return false;
    }

    // 5. Validar QR.
    if (!qrVerificado || !bicicletaSeleccionada.qr_codigo) {
        mostrarModal(
            "QR no verificado",
            "Necesitás verificar el código QR de la bicicleta antes de confirmar el alquiler.",
            "warning"
        );
        return false;
    }

    // 6. Consultar membresía activa.
    let membresia;

    try {
        membresia = await consultarMembresiaActiva();

    } catch (error) {
        console.error("Error al consultar la membresía:", error);

        mostrarModal(
            "Error al consultar la membresía",
            "No pudimos verificar tu membresía. Intentá nuevamente.",
            "danger"
        );

        return false;
    }

    if (!membresia) {
        mostrarModal(
            "Membresía vencida",
            "Necesitás una membresía activa para iniciar un alquiler.",
            "warning"
        );

        return false;
    }

    // 7. Verificar tiempo disponible del día.
    try {
        const tiempoDisponible =
            await actualizarTiempoDisponibleHoy();

        if (tiempoDisponible <= 0) {
            mostrarModal(
                "Límite diario alcanzado",
                "Alcanzaste el límite máximo de 8 horas de alquiler por día. Podrás volver a alquilar mañana.",
                "warning"
            );

            return false;
        }

    } catch (error) {
        console.error("Error al verificar el tiempo disponible:", error);

        mostrarModal(
            "Error al verificar el tiempo disponible",
            "No pudimos consultar tu tiempo de alquiler. Intentá nuevamente.",
            "danger"
        );

        return false;
    }

    // 8. Confirmar alquiler mediante Supabase.
    boton.disabled = true;
    boton.innerHTML = `
        <span class="spinner-border spinner-border-sm me-2"></span>
        Alquilando bicicleta...
    `;

    try {
        const { data, error } = await supabaseClient.rpc(
            "iniciar_alquiler",
            {
                p_estacion_origen_id: estaciones[origen].id,
                p_bicicleta_id: bicicletaSeleccionada.id,
                p_qr_codigo: bicicletaSeleccionada.qr_codigo
            }
        );

        if (error) throw error;

        if (!data || data.length === 0) {
            throw new Error(
                "Supabase no devolvió los datos del alquiler."
            );
        }

        const alquiler = data[0];

        // 9. Registrar el viaje activo en memoria.
        viajeActivo = {
            id: alquiler.viaje_id,
            bicicletaId: alquiler.bicicleta_id,
            bicicletaCodigo: alquiler.bicicleta_codigo,
            inicio: alquiler.inicio,
            origen: origen,
            destino: "A definir al devolver",
            estado: alquiler.estado
        };
        actualizarIndicadoresActividadHoy().catch(error => {
            console.error(
                "Error al actualizar los indicadores de actividad:",
                error
            );
        });

        console.log("Alquiler registrado correctamente:", alquiler);

        // 10. Actualizar estaciones y disponibilidad.
        await cargarEstacionesDesdeSupabase();

        actualizarSelectEstaciones();
        renderEstaciones();

        // 11. Limpiar selección y estado del QR.
        bicicletaSeleccionada = null;
        qrVerificado = false;

        // 12. Cerrar el modal de alquiler.
        const rentModalElement =
            document.getElementById("rentBikeModal");

        const rentModal =
            bootstrap.Modal.getInstance(rentModalElement);

        if (rentModal) {
            rentModal.hide();
        }

        // 13. Sincronizar la hora del servidor y actualizar el tiempo.
        await actualizarTiempoDisponibleHoy();

        // Mostrar el viaje activo con el reloj ya sincronizado.
        mostrarViajeActivo();

        // 14. Mostrar confirmación.
        document.getElementById("bicicletaConfirmada").textContent =
        viajeActivo.bicicletaCodigo || `ID: ${viajeActivo.bicicletaId}`;

        const successModal = bootstrap.Modal.getOrCreateInstance(
        document.getElementById("successModal")
    );

        successModal.show();
        setTimeout(() => {
            successModal.hide();
        }, 2500);

        return true;

    } catch (error) {
        console.error("Error al iniciar el alquiler:", error);

        mostrarModal(
            "No se pudo realizar el alquiler",
            error.message || "Ocurrió un error al registrar el alquiler.",
            "danger"
        );

        // Actualizar disponibilidad por si la bicicleta
        // fue alquilada por otro usuario.
        try {

            qrVerificado = false;

            await cargarEstacionesDesdeSupabase();
            actualizarSelectEstaciones();
            renderEstaciones();
            mostrarBicicletasDisponibles();
        } catch (errorActualizacion) {
            console.error(
                "Error al actualizar las bicicletas:",
                errorActualizacion
            );
        }

        return false;

    } finally {
        boton.innerHTML = "Confirmar Alquiler";
        boton.disabled = !(bicicletaSeleccionada && qrVerificado);
    }
}




async function cargarViajeActivoDesdeSupabase() {

    // 1. Buscar el viaje que todavía está en curso.
    const { data, error } = await supabaseClient
        .from("viajes")
        .select("*")
        .eq("usuario_id", usuario.id)
        .eq("estado", "en_curso")
        .maybeSingle();

    if (error) throw error;

    // Si no hay viaje activo, no hay nada que recuperar.
    if (!data) {
        viajeActivo = null;
        return null;
    }

    // 2. Consultar la bicicleta del viaje.
    const { data: bicicleta, error: errorBicicleta } =
        await supabaseClient
            .from("bicicletas")
            .select("codigo")
            .eq("id", data.bicicleta_id)
            .single();

    if (errorBicicleta) throw errorBicicleta;

    // 3. Consultar la estación de origen.
    const { data: origen, error: errorOrigen } =
        await supabaseClient
            .from("estaciones")
            .select("nombre")
            .eq("id", data.estacion_origen_id)
            .single();

    if (errorOrigen) throw errorOrigen;

    // 4. El destino todavía puede ser NULL si el viaje sigue activo.
    let nombreDestino = "A definir al devolver";

    if (data.estacion_destino_id !== null) {

        const { data: destino, error: errorDestino } =
            await supabaseClient
                .from("estaciones")
                .select("nombre")
                .eq("id", data.estacion_destino_id)
                .single();

        if (errorDestino) throw errorDestino;

        nombreDestino = destino.nombre;
    }

    // 5. Reconstruir el viaje activo.
    viajeActivo = {
        id: data.id,
        bicicletaId: data.bicicleta_id,
        bicicletaCodigo: bicicleta.codigo,
        inicio: data.inicio,
        origen: origen.nombre,
        destino: nombreDestino,
        estado: data.estado
    };

    return viajeActivo;
}


async function actualizarIndicadoresActividadHoy() {

    const periodo = await obtenerPeriodoServidorHoy();

    const inicioDia = Date.parse(periodo.inicioDia);
    const inicioManana = Date.parse(periodo.inicioManana);

    if (
        !Number.isFinite(inicioDia) ||
        !Number.isFinite(inicioManana)
    ) {
        throw new Error(
            "Los límites del día devueltos por el servidor son inválidos."
        );
    }

    // Viajes finalizados durante el día argentino actual.
    const alquileresFinalizadosHoy = trips.filter(viaje => {

        if (!viaje.fin) return false;

        const fechaFin = Date.parse(viaje.fin);

        return (
            Number.isFinite(fechaFin) &&
            fechaFin >= inicioDia &&
            fechaFin < inicioManana
        );

    }).length;

    // Viajes en curso del usuario actual.
    const alquileresEnCurso = viajeActivo ? 1 : 0;

    const elementoFinalizados =
        document.getElementById("alquileresFinalizadosHoy");

    const elementoEnCurso =
        document.getElementById("alquileresEnCurso");

    if (elementoFinalizados) {
        elementoFinalizados.textContent = alquileresFinalizadosHoy;
    }

    if (elementoEnCurso) {
        elementoEnCurso.textContent = alquileresEnCurso;
    }
}




async function cargarHistorialDesdeSupabase() {

    // Verificar que exista un usuario autenticado.
    if (!usuario?.id) {
        trips = [];
        throw new Error("No hay un usuario autenticado para consultar el historial.");
    }

    // Consultar los viajes finalizados del usuario.
    const { data: viajes, error } = await supabaseClient
        .from("viajes")
        .select(`
            id,
            bicicleta_id,
            estacion_origen_id,
            estacion_destino_id,
            inicio,
            fin,
            duracion_segundos,
            km,
            estado
        `)
        .eq("usuario_id", usuario.id)
        .eq("estado", "finalizado")
        .order("inicio", { ascending: false });

    if (error) throw error;

    if (!viajes || viajes.length === 0) {
        trips = [];
        return;
    }

    // Obtener los IDs de estaciones y bicicletas utilizados.
    const estacionesIds = [
        ...new Set(
            viajes.flatMap(viaje => [
                viaje.estacion_origen_id,
                viaje.estacion_destino_id
            ]).filter(id => id !== null && id !== undefined)
        )
    ];

    const bicicletasIds = [
        ...new Set(
            viajes
                .map(viaje => viaje.bicicleta_id)
                .filter(id => id !== null && id !== undefined)
        )
    ];

    // Consultar los nombres de las estaciones.
    let estacionesDB = [];

    if (estacionesIds.length > 0) {

        const { data, error: errorEstaciones } =
            await supabaseClient
                .from("estaciones")
                .select("id, nombre")
                .in("id", estacionesIds);

        if (errorEstaciones) throw errorEstaciones;

        estacionesDB = data || [];
    }

    // Consultar los códigos de las bicicletas.
    let bicicletasDB = [];

    if (bicicletasIds.length > 0) {

        const { data, error: errorBicicletas } =
            await supabaseClient
                .from("bicicletas")
                .select("id, codigo")
                .in("id", bicicletasIds);

        if (errorBicicletas) throw errorBicicletas;

        bicicletasDB = data || [];
    }

    // Crear mapas para relacionar los IDs con sus nombres.
    const nombresEstaciones = Object.fromEntries(
        estacionesDB.map(estacion => [
            estacion.id,
            estacion.nombre
        ])
    );

    const codigosBicicletas = Object.fromEntries(
        bicicletasDB.map(bicicleta => [
            bicicleta.id,
            bicicleta.codigo
        ])
    );

    // Adaptar los datos de Supabase al formato de la aplicación.
    trips = viajes.map(viaje => {

        const kilometros = Number(viaje.km);
        const duracion = Number(viaje.duracion_segundos);

        return {
            id: viaje.id,
            bicicletaId: viaje.bicicleta_id,
            bicicletaCodigo: codigosBicicletas[viaje.bicicleta_id] || "-",
            fecha: viaje.fin
                ? new Date(viaje.fin).toLocaleString("es-AR")
                : "-",
            timestamp: new Date(viaje.inicio).getTime(),
            origen: nombresEstaciones[viaje.estacion_origen_id] || "-",
            destino: nombresEstaciones[viaje.estacion_destino_id] || "-",
            km: Number.isFinite(kilometros) ? kilometros : 0,
            duracionSegundos: Number.isFinite(duracion) ? duracion : 0,
            inicio: viaje.inicio,
            fin: viaje.fin,
            estado: viaje.estado
        };
    });
}



function mostrarViajeActivo() {
    const tarjeta = document.getElementById("viajeActivoCard");
    const selector = document.getElementById("estacionDevolucion");

    if (!viajeActivo) {
        actualizarBotonAlquiler();
        tarjeta.classList.add("d-none");
        detenerRelojViaje();
        return;
    }

    tarjeta.classList.remove("d-none");
    actualizarBotonAlquiler();

    document.getElementById("bicicletaActiva").textContent =
        viajeActivo.bicicletaCodigo;

    document.getElementById("origenViaje").textContent =
        viajeActivo.origen;

    document.getElementById("destinoViaje").textContent =
        viajeActivo.destino;

    // Cargamos las estaciones disponibles como lugares de devolución.
    selector.replaceChildren();
    
    const opcionInicial = document.createElement("option");
    opcionInicial.value = "";
    opcionInicial.textContent =
        "Seleccioná dónde devolver la bicicleta";
    
    selector.appendChild(opcionInicial);
    
    Object.entries(estaciones).forEach(([nombre, estacion]) => {
        const opcion = document.createElement("option");
    
        opcion.value = String(estacion.id);
        opcion.textContent = nombre;
    
        selector.appendChild(opcion);
    });
    
    selector.value = "";

    iniciarRelojViaje();
}


function iniciarRelojViaje() {
    detenerRelojViaje();

    actualizarRelojViaje();

    relojIntervalo = setInterval(() => {
        actualizarRelojViaje();
    }, 1000);
}

function detenerRelojViaje() {
    if (relojIntervalo) {
        clearInterval(relojIntervalo);
        relojIntervalo = null;
    }
}


function actualizarRelojViaje() {
    if (!viajeActivo) return;

    const inicio = Date.parse(viajeActivo.inicio);

    if (!Number.isFinite(inicio)) {
        document.getElementById("relojViaje").textContent =
            "--:--:--";
        return;
    }

    // Verificar que el reloj esté sincronizado con Supabase.
    if (
        !Number.isFinite(horaServidorBaseMs) ||
        !Number.isFinite(performanceBaseMs)
    ) {
        document.getElementById("relojViaje").textContent =
            "--:--:--";
        return;
    }

    // Calcular la hora actual estimada a partir del servidor.
    const ahoraServidorEstimado =
        horaServidorBaseMs +
        (performance.now() - performanceBaseMs);

    const transcurrido = Math.max(
        0,
        ahoraServidorEstimado - inicio
    );

    const horas = Math.floor(transcurrido / 3600000);
    const minutos = Math.floor((transcurrido % 3600000) / 60000);
    const segundos = Math.floor((transcurrido % 60000) / 1000);

    document.getElementById("relojViaje").textContent =
        [horas, minutos, segundos]
            .map(valor => String(valor).padStart(2, "0"))
            .join(":");

    const alerta = document.getElementById("alertaTiempoViaje");

    if (transcurrido >= MAX_TIEMPO_VIAJE) {
        alerta.className = "alert alert-danger mt-3 mb-3";
        alerta.textContent =
            "🔴 ¡Tiempo máximo alcanzado! Se cumplió el límite de 60 minutos. Por favor, dirigite a una estación para devolver la bicicleta.";
    } else {
        alerta.className = "alert alert-success mt-3 mb-3";
        alerta.textContent =
            "🟢 Tiempo máximo por viaje: 60 minutos.";
    }
}


async function finalizarViaje() {

    if (!viajeActivo) {
        mostrarModal(
            "No hay un viaje activo",
            "No encontramos un viaje pendiente de devolución.",
            "warning"
        );
        return;
    }

    const selector = document.getElementById("estacionDevolucion");
    const estacionId = Number(selector.value);

    if (!estacionId) {
        mostrarModal(
            "Seleccioná una estación",
            "Debés indicar dónde devolvés la bicicleta.",
            "warning"
        );
        return;
    }

    const boton = document.getElementById("btnFinalizarViaje");

    boton.disabled = true;
    boton.innerHTML = `
        <span class="spinner-border spinner-border-sm me-2"></span>
        Finalizando viaje...
    `;

    try {

        const viajeId = viajeActivo.id;

        const { data, error } = await supabaseClient.rpc(
            "finalizar_alquiler",
            {
                p_viaje_id: viajeId,
                p_estacion_devolucion_id: estacionId
            }
        );

        if (error) throw error;

        if (!data || data.length === 0) {
            throw new Error("Supabase no devolvió los datos de la devolución.");
        }

        const resultado = data[0];

        viajeActivo = null;
        detenerRelojViaje();
        actualizarBotonAlquiler();

        await actualizarTiempoDisponibleHoy();

        // Recargar el historial para incorporar el viaje recién finalizado.
        await cargarHistorialDesdeSupabase();

        // Actualizar visualmente el historial y sus estadísticas.
        renderTrips();
        actualizarEstadisticas();

        // Actualizar los cargos pendientes de penalización.
        await cargarCargosPendientesDesdeSupabase();

        // Actualizar los indicadores de actividad.
        actualizarIndicadoresActividadHoy().catch(error => {
            console.error(
                "Error al actualizar los indicadores de actividad:",
                error
            );
        });


        await cargarEstacionesDesdeSupabase();
        actualizarSelectEstaciones();
        renderEstaciones();

        document.getElementById("viajeActivoCard").classList.add("d-none");

        // Consultar si se generó una encuesta pendiente.
        let encuestaPendiente = null;

        try {

            const { data: encuestas, error: errorEncuestas } =
                await supabaseClient
                    .from("encuestas_satisfaccion")
                    .select("id")
                    .eq("viaje_id", viajeId)
                    .eq("usuario_id", usuario.id)
                    .eq("estado", "pendiente")
                    .maybeSingle();

            if (errorEncuestas) throw errorEncuestas;

            encuestaPendiente = encuestas;

            await cargarEncuestasPendientesDesdeSupabase();

        } catch (errorEncuestas) {

            console.error(
                "Error al actualizar las encuestas pendientes:",
                errorEncuestas
            );

        }

        // Esperar siempre a que se cierre la confirmación de devolución.
        const modalDevolucion = document.getElementById("messageModal");

        const modalCerrado = new Promise(resolve => {

            modalDevolucion.addEventListener(
                "hidden.bs.modal",
                resolve,
                { once: true }
            );

        });

        // Mostrar confirmación de devolución.
        mostrarModal(
            "¡Devolución exitosa!",
            `La bicicleta fue devuelta correctamente. Distancia recorrida: ${resultado.km} km.`,
            "success"
        );

        // Esperar a que el usuario cierre la confirmación.
        await modalCerrado;

        // Ofrecer el reporte opcional de desperfectos.
        const resultadoReporte = await mostrarModalReporteDesperfecto(viajeId);

        // Informar el resultado del reporte sin confundirlo con la devolución.
        if (resultadoReporte === "enviado") {

            const esperaConfirmacionReporte = new Promise(resolve => {

                modalDevolucion.addEventListener(
                    "hidden.bs.modal",
                    resolve,
                    { once: true }
                );

            });

            mostrarModal(
                "Reporte registrado",
                "Gracias por informar el desperfecto. La bicicleta quedó fuera de servicio hasta que sea revisada.",
                "success"
            );

            await esperaConfirmacionReporte;

        } else if (resultadoReporte === "error") {

            const esperaErrorReporte = new Promise(resolve => {

                modalDevolucion.addEventListener(
                    "hidden.bs.modal",
                    resolve,
                    { once: true }
                );

            });

            mostrarModal(
                "No se pudo registrar el reporte",
                modalReporteError(),
                "danger"
            );

            await esperaErrorReporte;

        }

        // Invitar a responder la encuesta únicamente cuando
        // todos los modales anteriores se hayan cerrado.
        if (encuestaPendiente) {
            invitarAResponderEncuesta(encuestaPendiente.id);
        }

    } catch (error) {

        console.error("Error al finalizar el viaje:", error);

        mostrarModal(
            "Error al finalizar el viaje",
            error.message || "No se pudo registrar la devolución. Intentá nuevamente.",
            "danger"
        );

    } finally {

        boton.disabled = false;
        boton.textContent = "Finalizar viaje";

    }
}


function modalReporteError() {

    const modal = document.getElementById("reporteDesperfectoModal");

    return modal.dataset.errorReporte ||
        "Ocurrió un error inesperado al registrar el desperfecto.";

}

//======================================================
// ENCUESTAS DE SATISFACCIÓN
//======================================================
async function cargarEncuestasPendientesDesdeSupabase() {

    if (!usuario?.id) {
        console.error("No hay un usuario autenticado para consultar las encuestas.");
        return;
    }

    const { data, error } = await supabaseClient
        .from("encuestas_satisfaccion")
        .select("id, viaje_id, fecha_creacion, estado")
        .eq("usuario_id", usuario.id)
        .eq("estado", "pendiente")
        .order("fecha_creacion", { ascending: false });

    if (error) {
        throw error;
    }

    mostrarEncuestasPendientes(data || []);
}

function mostrarEncuestasPendientes(encuestas) {

    const lista = document.getElementById("listaEncuestasPendientes");
    const cantidad = document.getElementById("cantidadEncuestasPendientes");

    if (!lista || !cantidad) {
        console.error("No se encontraron los elementos HTML de encuestas.");
        return;
    }

    if (!Array.isArray(encuestas)) {
        console.error("Los datos de encuestas no tienen un formato válido.");
        return;
    }

    // Actualizar el contador.
    cantidad.textContent = encuestas.length;

    // Limpiar el contenido anterior.
    lista.replaceChildren();

    // Mostrar un mensaje si no hay encuestas pendientes.
    if (encuestas.length === 0) {

        const mensaje = document.createElement("p");
        mensaje.className = "text-muted mb-0";
        mensaje.textContent =
            "No tenés encuestas pendientes. ¡Gracias por utilizar P&L BIKE!";

        lista.appendChild(mensaje);
        return;
    }

    // Crear cada encuesta utilizando elementos del DOM.
    encuestas.forEach(encuesta => {

        const contenedor = document.createElement("div");
        contenedor.className = "border rounded p-3 mb-3";

        const fila = document.createElement("div");
        fila.className =
            "d-flex justify-content-between align-items-center flex-wrap gap-2";

        const informacion = document.createElement("div");

        const titulo = document.createElement("strong");
        titulo.textContent = `Encuesta del viaje #${encuesta.viaje_id}`;

        const fechaElemento = document.createElement("div");
        fechaElemento.className = "text-muted small";

        const fecha = new Date(encuesta.fecha_creacion);

        fechaElemento.textContent = Number.isNaN(fecha.getTime())
            ? "Fecha no disponible"
            : `Fecha: ${fecha.toLocaleDateString("es-AR")}`;

        const estado = document.createElement("span");
        estado.className = "badge bg-warning text-dark mt-2";
        estado.textContent = "Pendiente";

        informacion.append(titulo, fechaElemento, estado);

        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "btn btn-success btn-sm";

        const icono = document.createElement("i");
        icono.className = "bi bi-star me-1";

        boton.append(icono, document.createTextNode("Responder encuesta"));

        const encuestaId = Number(encuesta.id);

        if (Number.isSafeInteger(encuestaId) && encuestaId > 0) {
            boton.addEventListener("click", () => {
                abrirEncuesta(encuestaId);
            });
        } else {
            boton.disabled = true;
            console.error("ID de encuesta inválido:", encuesta.id);
        }

        fila.append(informacion, boton);
        contenedor.appendChild(fila);
        lista.appendChild(contenedor);
    });
}

function abrirEncuesta(encuestaId) {

    // Validar el ID de la encuesta.
    const id = Number(encuestaId);

    if (!Number.isSafeInteger(id) || id <= 0) {
        console.error("El ID de la encuesta no es válido.");
        return;
    }

    // Obtener los elementos del formulario.
    const campoId = document.getElementById("encuestaId");
    const calificacion = document.getElementById("calificacionGeneral");
    const estadoBicicleta = document.getElementById("estadoBicicleta");
    const experienciaEstacion = document.getElementById("experienciaEstacion");
    const comentario = document.getElementById("comentarioEncuesta");
    const error = document.getElementById("errorEncuesta");
    const boton = document.getElementById("btnGuardarEncuesta");
    const modalElemento = document.getElementById("encuestaRespuestaModal");

    if (
        !campoId ||
        !calificacion ||
        !estadoBicicleta ||
        !experienciaEstacion ||
        !comentario ||
        !error ||
        !boton ||
        !modalElemento
    ) {
        console.error("No se encontraron todos los elementos del formulario de encuesta.");
        return;
    }

    // Guardar el ID validado.
    campoId.value = id;

    // Limpiar las respuestas anteriores.
    calificacion.value = "";
    estadoBicicleta.value = "";
    experienciaEstacion.value = "";
    comentario.value = "";

    // Limpiar mensajes de error anteriores.
    error.textContent = "";
    error.classList.add("d-none");

    // Restablecer el botón.
    boton.disabled = false;
    boton.textContent = "Enviar encuesta";

    // Abrir el modal.
    const modal = bootstrap.Modal.getOrCreateInstance(modalElemento);
    modal.show();
}

function invitarAResponderEncuesta(encuestaId) {

    const modal = document.getElementById("encuestaInvitacionModal");

    modal.dataset.encuestaId = encuestaId;

    const instancia = bootstrap.Modal.getOrCreateInstance(modal);

    instancia.show();
}


function responderEncuestaInvitacion() {

    const modal = document.getElementById("encuestaInvitacionModal");

    const encuestaId = modal.dataset.encuestaId;

    modal.addEventListener(
        "hidden.bs.modal",
        function () {
            abrirEncuesta(encuestaId);
        },
        { once: true }
    );

    bootstrap.Modal.getInstance(modal).hide();
}



async function guardarRespuestaEncuesta() {

    const encuestaId = Number(document.getElementById("encuestaId").value);
    const calificacionGeneral = Number(document.getElementById("calificacionGeneral").value);
    const estadoBicicleta = Number(document.getElementById("estadoBicicleta").value);
    const experienciaEstacion = Number(document.getElementById("experienciaEstacion").value);
    const comentario = document.getElementById("comentarioEncuesta").value.trim();

    const errorEncuesta = document.getElementById("errorEncuesta");
    const btnGuardar = document.getElementById("btnGuardarEncuesta");

    errorEncuesta.classList.add("d-none");
    errorEncuesta.textContent = "";

    // Validar el ID de la encuesta.
    if (!Number.isSafeInteger(encuestaId) || encuestaId <= 0) {
        errorEncuesta.textContent = "La encuesta seleccionada no es válida.";
        errorEncuesta.classList.remove("d-none");
        return;
    }

    // Validar las tres calificaciones.
    const calificaciones = [
        calificacionGeneral,
        estadoBicicleta,
        experienciaEstacion
    ];

    if (!calificaciones.every(
        valor => Number.isInteger(valor) && valor >= 1 && valor <= 5
    )) {
        errorEncuesta.textContent =
            "Completá las tres calificaciones con valores entre 1 y 5.";
        errorEncuesta.classList.remove("d-none");
        return;
    }

    // Validar el comentario.
    if (comentario.length > 1000) {
        errorEncuesta.textContent =
            "El comentario no puede superar los 1000 caracteres.";
        errorEncuesta.classList.remove("d-none");
        return;
    }

    btnGuardar.disabled = true;
    btnGuardar.textContent = "Guardando...";

    try {

        // Guardar la respuesta directamente en Supabase.
        const { error } = await supabaseClient.rpc("responder_encuesta", {
            p_encuesta_id: encuestaId,
            p_calificacion_general: calificacionGeneral,
            p_estado_bicicleta: estadoBicicleta,
            p_experiencia_estacion: experienciaEstacion,
            p_comentario: comentario || null
        });

        if (error) {
            throw error;
        }

        // Cerrar el modal.
        const modalElemento = document.getElementById("encuestaRespuestaModal");
        const modal = bootstrap.Modal.getInstance(modalElemento);

        if (modal) {
            modal.hide();
        }

        // Informar que la respuesta se guardó correctamente.
        const mensaje = document.getElementById("mensajeEncuestas");

        mensaje.textContent = "¡Gracias por compartir tu opinión!";
        mensaje.classList.remove("d-none", "alert-danger");
        mensaje.classList.add("alert-success");

        // Actualizar el listado sin confundir un error de consulta
        // con un error al guardar la respuesta.
        try {
            await cargarEncuestasPendientesDesdeSupabase();
        } catch (errorActualizacion) {
            console.error(
                "La respuesta se guardó, pero no se pudo actualizar el listado:",
                errorActualizacion
            );
        }

    } catch (error) {

        console.error("Error al guardar la encuesta:", error);

        errorEncuesta.textContent =
            error.message || "No se pudo guardar la encuesta. Intentá nuevamente.";

        errorEncuesta.classList.remove("d-none");

    } finally {

        btnGuardar.disabled = false;
        btnGuardar.textContent = "Enviar encuesta";

    }
}

/****REPORTAR BICICLETA*/

function mostrarModalReporteDesperfecto(viajeId) {

    const modal = document.getElementById("reporteDesperfectoModal");

    document.getElementById("tipoProblemaBicicleta").value = "";
    document.getElementById("descripcionDesperfecto").value = "";

    modal.dataset.viajeId = viajeId;
    modal.dataset.reporteResultado = "";
    modal.dataset.errorReporte = "";

    return new Promise(resolve => {

        modal.addEventListener(
            "hidden.bs.modal",
            function () {

                resolve(
                    modal.dataset.reporteResultado || "omitido"
                );

            },
            { once: true }
        );

        bootstrap.Modal.getOrCreateInstance(modal).show();

    });
}


//ENVIAR EL REPORTE A SUPABASE //

async function enviarReporteDesperfecto() {

    const modal = document.getElementById("reporteDesperfectoModal");

    const viajeId = Number(modal.dataset.viajeId);

    const tipoProblema = document.getElementById(
        "tipoProblemaBicicleta"
    ).value;

    const descripcion = document.getElementById(
        "descripcionDesperfecto"
    ).value.trim();

    const boton = document.getElementById(
        "btnEnviarReporteDesperfecto"
    );

    if (!tipoProblema) {

        document.getElementById("tipoProblemaBicicleta").reportValidity();
        return;
    
    }

    boton.disabled = true;
    boton.innerHTML = `
        <span class="spinner-border spinner-border-sm me-2"></span>
        Enviando...
    `;

    try {

        const { data, error } = await supabaseClient.rpc(
            "reportar_bicicleta_danada",
            {
                p_viaje_id: viajeId,
                p_tipo_problema: tipoProblema,
                p_descripcion: descripcion || null
            }
        );

        if (error) throw error;

        if (!data) {
            throw new Error("Supabase no devolvió el identificador del reporte.");
        }

        modal.dataset.reporteResultado = "enviado";

        // La RPC ya registró el reporte y actualizó el inventario.
        // Recargamos las estaciones para reflejar la bicicleta en mantenimiento.
        try {

            await cargarEstacionesDesdeSupabase();

            actualizarSelectEstaciones();
            renderEstaciones();

        } catch (errorActualizacion) {

            console.error(
                "El reporte se registró, pero no se pudo actualizar la vista de estaciones:",
                errorActualizacion
            );

        }

    } catch (error) {

        console.error("Error al reportar el desperfecto:", error);

        modal.dataset.reporteResultado = "error";
        modal.dataset.errorReporte = error.message ||
            "No se pudo registrar el reporte.";

    } finally {

        boton.disabled = false;
        boton.textContent = "Enviar reporte";

        bootstrap.Modal.getOrCreateInstance(modal).hide();

    }
}

//======================================================
// PERFIL Y ESTADÍSTICAS
//======================================================


//**********CARGOS PENDIENTES*******//


function formatearImporte(importe) {
    return Number(importe).toLocaleString("es-AR", {
        style: "currency",
        currency: "ARS"
    });
}


async function cargarCargosPendientesDesdeSupabase() {

    const lista = document.getElementById("listaCargosPendientes");
    const cantidad = document.getElementById("cantidadCargosPendientes");
    const total = document.getElementById("totalCargosPendientes");
    const boton = document.getElementById("btnPagarCargos");
    const mensaje = document.getElementById("mensajeCargosPendientes");

    boton.disabled = true;
    lista.innerHTML = `
        <p class="text-muted mb-0">
            Consultando cargos pendientes...
        </p>
    `;

    mensaje.classList.add("d-none");

    try {

        const { data, error } = await supabaseClient
            .from("penalizaciones")
            .select("id, viaje_id, minutos_excedidos, importe, fecha")
            .eq("usuario_id", usuario.id)
            .eq("estado", "pendiente")
            .order("fecha", { ascending: false });

        if (error) throw error;

        cargosPendientes = data || [];

        cantidad.textContent = cargosPendientes.length;

        const importeTotal = cargosPendientes.reduce(
            (acumulado, cargo) =>
                acumulado + Number(cargo.importe),
            0
        );

        total.textContent = formatearImporte(importeTotal);

        if (cargosPendientes.length === 0) {

            lista.innerHTML = `
                <p class="text-muted mb-0">
                    No tenés cargos pendientes de pago.
                </p>
            `;

            boton.disabled = true;
            return;
        }

        lista.innerHTML = cargosPendientes.map(cargo => {

            const fecha = new Date(cargo.fecha)
                .toLocaleString("es-AR");

            return `
                <div class="border rounded p-3 mb-2">
                    <div class="d-flex justify-content-between align-items-center">

                        <div>
                            <strong>Cargo por exceso de tiempo</strong>

                            <div class="text-muted small">
                                Viaje #${Number(cargo.viaje_id)}
                            </div>

                            <div class="text-muted small">
                                ${Number(cargo.minutos_excedidos)} minutos excedidos
                            </div>

                            <div class="text-muted small">
                                ${fecha}
                            </div>
                        </div>

                        <strong class="text-danger">
                            ${formatearImporte(cargo.importe)}
                        </strong>

                    </div>
                </div>
            `;

        }).join("");

        boton.disabled = false;

    } catch (error) {

        console.error("Error al consultar cargos pendientes:", error);

        cargosPendientes = [];

        cantidad.textContent = "0";
        total.textContent = formatearImporte(0);

        lista.innerHTML = `
            <p class="text-danger mb-0">
                No se pudieron consultar los cargos pendientes.
            </p>
        `;

        mensaje.textContent =
            error.message || "Ocurrió un error al consultar los cargos.";

        mensaje.className = "alert alert-danger mt-3";
        mensaje.classList.remove("d-none");

        boton.disabled = true;
    }
}

async function pagarCargosPendientes() {

    if (cargosPendientes.length === 0) {

        mostrarModal(
            "Sin cargos pendientes",
            "No tenés cargos pendientes para pagar.",
            "info"
        );

        return;
    }

    // Calcular el total de los cargos pendientes.
    const total = cargosPendientes.reduce(
        (acumulado, cargo) => acumulado + Number(cargo.importe),
        0
    );

    // Mostrar el importe en el nuevo modal.
    document.getElementById("totalPenalizacionesModal").textContent =
        formatearImporte(total);

    // Limpiar los campos de tarjeta.
    document.getElementById("numeroTarjetaPenalizaciones").value = "";
    document.getElementById("vencimientoTarjetaPenalizaciones").value = "";
    document.getElementById("codigoSeguridadPenalizaciones").value = "";

    // Limpiar errores anteriores.
    const errorPago = document.getElementById("errorPagoPenalizaciones");
    errorPago.textContent = "";
    errorPago.classList.add("d-none");

    // Abrir el modal de pago.
    const modal = bootstrap.Modal.getOrCreateInstance(
        document.getElementById("penaltyPaymentModal")
    );

    modal.show();
}



async function procesarPagoPenalizaciones() {

    const boton = document.getElementById("btnConfirmarPagoPenalizaciones");
    const mensajeError = document.getElementById("errorPagoPenalizaciones");

    mensajeError.textContent = "";
    mensajeError.classList.add("d-none");

    // Validar los datos ingresados.
    const errorValidacion = await validarDatosTarjetaPenalizaciones();
    if (errorValidacion) {
        mensajeError.textContent = errorValidacion;
        mensajeError.classList.remove("d-none");
        return;
    }

    boton.disabled = true;
    boton.textContent = "Procesando pago...";

    try {

        // Procesar el pago mediante la función de Supabase.
        const { data, error } = await supabaseClient.rpc(
            "procesar_pago_penalizaciones"
        );

        if (error) throw error;

        const resultado = data[0];

        console.log("Pago de penalizaciones registrado:", resultado);

        // Cerrar el modal de pago.
        const modalElemento = document.getElementById("penaltyPaymentModal");
        const modal = bootstrap.Modal.getInstance(modalElemento);

        if (modal) {
            const modalCerrado = new Promise(resolve => {
                modalElemento.addEventListener(
                    "hidden.bs.modal",
                    resolve,
                    { once: true }
                );
            });

            modal.hide();

            await modalCerrado;
        }

        // Actualizar los cargos pendientes.
        await cargarCargosPendientesDesdeSupabase();

        // Mostrar confirmación.
        mostrarModal(
        "¡Pago aprobado!",
        `Se pagaron ${resultado.cantidad_penalizaciones} penalizaciones por ${formatearImporte(resultado.importe_total)}.`,
        "success"
        );

    } catch (error) {

        console.error("Error al procesar el pago de penalizaciones:", error);

        mensajeError.textContent =
            error.message || "No se pudo procesar el pago. Intentá nuevamente.";

        mensajeError.classList.remove("d-none");

    } finally {

        boton.disabled = false;
        boton.textContent = "Confirmar pago";

    }
}



async function actualizarTiempoDisponibleHoy() {

    // Consultar a Supabase el tiempo utilizado durante el día argentino.
    const { data, error } = await supabaseClient
        .rpc("obtener_estado_tiempo_hoy");

    if (error) throw error;

    if (!data || data.length === 0) {
        throw new Error(
            "No se pudo obtener el tiempo utilizado del día."
        );
    }

    // Sincronizar la referencia horaria con Supabase.
    const horaServidor = Date.parse(data[0].hora_servidor);

    if (!Number.isFinite(horaServidor)) {
        throw new Error("Supabase devolvió una hora de servidor inválida.");
    }

    horaServidorBaseMs = horaServidor;
    performanceBaseMs = performance.now();

    const tiempoUtilizado =
        Number(data[0].tiempo_utilizado_segundos) || 0;

    // Consultar la membresía activa.
    const membresia = await consultarMembresiaActiva();

    // Ambas membresías tienen el mismo límite diario.
    const limiteDiario = membresia
        ? MAX_TIEMPO_DIARIO
        : 0;

    const tiempoRestante = Math.max(
        0,
        limiteDiario - tiempoUtilizado
    );

    const horas = Math.floor(tiempoRestante / 3600);

    const minutos = Math.floor(
        (tiempoRestante % 3600) / 60
    );

    const elementoTiempoHome =
        document.getElementById("tiempoDisponibleHoyHome");

    const elementoTiempoPerfil =
        document.getElementById("tiempoDisponibleHoyPerfil");

    const textoTiempo = !membresia
        ? "Requiere membresía activa"
        : `${horas} h ${minutos} min`;

    if (elementoTiempoHome) {
        elementoTiempoHome.textContent = textoTiempo;
    }

    if (elementoTiempoPerfil) {
        elementoTiempoPerfil.textContent = textoTiempo;
    }

    return tiempoRestante;
}




async function actualizarBicicletasAlquiladasHoy() {

    const periodo = await obtenerPeriodoServidorHoy();

    const { count, error } = await supabaseClient
        .from("viajes")
        .select("id", { count: "exact", head: true })
        .gte("inicio", periodo.inicioDia)
        .lt("inicio", periodo.inicioManana)
        .in("estado", ["finalizado", "en_curso"]);

    if (error) throw error;

    const elemento = document.getElementById(
        "bicicletasAlquiladasHoy"
    );

    if (elemento) {
        elemento.textContent = count ?? 0;
    }
}




function iniciarActualizacionTiempoDisponible() {

    // Evitar crear más de un intervalo.
    if (intervaloTiempoDisponible !== null) {
        clearInterval(intervaloTiempoDisponible);
    }

    // Actualizar el tiempo disponible cada 60 segundos.
    intervaloTiempoDisponible = setInterval(async () => {
        try {
            await actualizarTiempoDisponibleHoy();
        } catch (error) {
            console.error(
                "Error al actualizar el tiempo disponible:",
                error
            );
        }
    }, 60000);
}



function actualizarEstadisticas() {
    let km = 0;
    let viajeMasLargo = 0;

    const contador = {};
    const estacionesUtilizadas = new Set();

    trips.forEach(viaje => {
        const distancia = Number(viaje.km) || 0;

        km += distancia;

        if (distancia > viajeMasLargo) {
            viajeMasLargo = distancia;
        }

        estacionesUtilizadas.add(viaje.origen);
        estacionesUtilizadas.add(viaje.destino);

        contador[viaje.origen] =
            (contador[viaje.origen] || 0) + 1;
    });

    document.getElementById("cantidadViajes").textContent =
        trips.length;

    document.getElementById("kmTotales").textContent =
        km.toFixed(1);

    document.getElementById("viajeMasLargo").textContent =
        viajeMasLargo.toFixed(1);

    document.getElementById("promedioKm").textContent =
        trips.length ? (km / trips.length).toFixed(1) : "0";

    document.getElementById("estacionesUsadas").textContent =
        estacionesUtilizadas.size;

    // Obtener el último viaje por fecha de finalización.
    const ultimo = [...trips].sort(
        (a, b) => new Date(b.fin) - new Date(a.fin)
    )[0];

    document.getElementById("ultimoViaje").textContent =
        ultimo ? ultimo.fecha : "Sin viajes";

    // Obtener la estación de origen más utilizada.
    let favorita = "-";
    let max = 0;

    for (const estacion in contador) {
        if (contador[estacion] > max) {
            favorita = estacion;
            max = contador[estacion];
        }
    }

    document.getElementById("estacionFavorita").textContent =
        favorita;
}

//======================================================
// HISTORIAL DE VIAJES
//======================================================

function renderTrips() {

    const table = document.getElementById("tripTable");

    if (!table) return;

    // Limpiar el historial anterior.
    table.replaceChildren();

    // Copiar el arreglo para no modificar el historial original.
    let viajesMostrar = [...trips];

    // Aplicar búsqueda.
    const buscador = document.getElementById("buscarViaje");

    const texto = buscador
        ? buscador.value.toLowerCase().trim()
        : "";

    if (texto) {
        viajesMostrar = viajesMostrar.filter(viaje =>
            [
                viaje.id,
                viaje.fecha,
                viaje.origen,
                viaje.destino,
                viaje.bicicletaCodigo,
                viaje.km
            ].join(" ").toLowerCase().includes(texto)
        );
    }

    // Aplicar ordenamiento.
    const orden = document.getElementById("ordenViajes")?.value;

    switch (orden) {

        case "recientes":
            viajesMostrar.sort(
                (a, b) => new Date(b.inicio) - new Date(a.inicio)
            );
            break;

        case "antiguos":
            viajesMostrar.sort(
                (a, b) => new Date(a.inicio) - new Date(b.inicio)
            );
            break;

        case "kmMayor":
            viajesMostrar.sort(
                (a, b) => Number(b.km) - Number(a.km)
            );
            break;

        case "kmMenor":
            viajesMostrar.sort(
                (a, b) => Number(a.km) - Number(b.km)
            );
            break;
    }

    // Mostrar mensaje si no hay viajes.
    if (viajesMostrar.length === 0) {

        const fila = document.createElement("tr");
        const celda = document.createElement("td");

        celda.colSpan = 5;
        celda.className = "text-center text-muted";
        celda.textContent = "No hay viajes registrados.";

        fila.appendChild(celda);
        table.appendChild(fila);

        return;
    }

    // Crear las filas y celdas de forma segura.
    viajesMostrar.forEach(viaje => {

        const fila = document.createElement("tr");

        const kilometros = Number(viaje.km);

        const valores = [
            viaje.id,
            viaje.fecha,
            viaje.origen,
            viaje.destino,
            Number.isFinite(kilometros)
                ? `${kilometros.toFixed(1)} km`
                : "No disponible"
        ];

        valores.forEach(valor => {

            const celda = document.createElement("td");
            celda.textContent = valor ?? "";

            fila.appendChild(celda);
        });

        table.appendChild(fila);
    });
}

function filtrarViajes() {
    renderTrips();
}

function ordenarViajes() {
    renderTrips();
}


function eliminarHistorial() {
    const modal = bootstrap.Modal.getInstance(
        document.getElementById("deleteHistoryModal")
    );

    if (modal) modal.hide();

    mostrarModal(
        "Historial protegido",
        "Los viajes registrados se conservan en la base de datos y no pueden eliminarse desde esta pantalla.",
        "warning"
    );
}


// ============================================
// BICICLETAS SIMULADAS EN MOVIMIENTO
// Rutas urbanas mediante OpenStreetMap / OSRM
// ============================================

let bicicletasAnimadas = [];
let intervaloBicicletas = null;

let rutasBicicletas = [];
let rutasBicicletasCargando = false;
let firmaRutasCargadas = null;

const URL_ROUTING_BICICLETAS =
    "https://routing.openstreetmap.de/routed-bike/route/v1/driving";

const CLAVE_CACHE_RUTAS = "plbike_rutas_osm_v1";

const VELOCIDAD_BICICLETAS = 8; // metros por segundo
const INTERVALO_ANIMACION = 50;
const DURACION_CACHE_RUTAS = 30 * 24 * 60 * 60 * 1000;


// Esperar entre solicitudes para respetar el límite del servicio.
function esperar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}


// Obtener las estaciones ordenadas por ID.
function obtenerEstacionesParaRutas() {

    return Object.entries(coordenadasEstaciones)
        .map(([nombre, coordenadas]) => ({
            nombre,
            id: estaciones[nombre]?.id,
            lat: Number(coordenadas[0]),
            lng: Number(coordenadas[1])
        }))
        .filter(estacion =>
            Number.isFinite(estacion.lat) &&
            Number.isFinite(estacion.lng)
        )
        .sort((a, b) => Number(a.id) - Number(b.id));
}


// Identificar los recorridos según las coordenadas actuales.
function generarFirmaRutas(estacionesRuta) {

    return JSON.stringify(
        estacionesRuta.map(estacion => [
            estacion.id,
            estacion.nombre,
            estacion.lat,
            estacion.lng
        ])
    );
}


// Consultar las rutas guardadas en el navegador.
function obtenerRutasCacheadas(firma) {

    try {

        const cache = JSON.parse(
            localStorage.getItem(CLAVE_CACHE_RUTAS)
        );

        if (
            !cache ||
            cache.firma !== firma ||
            !Array.isArray(cache.rutas) ||
            cache.rutas.length === 0 ||
            Date.now() - cache.fecha > DURACION_CACHE_RUTAS
        ) {
            return null;
        }

        return cache.rutas;

    } catch (error) {

        console.warn("No se pudo leer la caché de rutas:", error);
        return null;

    }
}


// Guardar las geometrías para evitar consultas repetidas.
function guardarRutasCacheadas(firma, rutas) {

    try {

        localStorage.setItem(
            CLAVE_CACHE_RUTAS,
            JSON.stringify({
                firma,
                fecha: Date.now(),
                rutas
            })
        );

    } catch (error) {

        console.warn("No se pudieron guardar las rutas:", error);

    }
}


// Calcular el circuito completo entre las estaciones.
async function calcularRutasBicicletas(estacionesRuta) {

    const rutas = [];

    for (let i = 0; i < estacionesRuta.length; i++) {

        const origen = estacionesRuta[i];

        const destino =
            estacionesRuta[(i + 1) % estacionesRuta.length];

        const coordenadas =
            `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;

        const url =
            `${URL_ROUTING_BICICLETAS}/${coordenadas}` +
            "?overview=full&geometries=geojson&steps=false";

        const respuesta = await fetch(url);

        if (!respuesta.ok) {
            throw new Error(
                `Error HTTP ${respuesta.status} al calcular la ruta.`
            );
        }

        const resultado = await respuesta.json();

        if (
            resultado.code !== "Ok" ||
            !resultado.routes?.length ||
            !resultado.routes[0].geometry?.coordinates?.length
        ) {
            throw new Error(
                `No se encontró una ruta entre ${origen.nombre} y ${destino.nombre}.`
            );
        }

        rutas.push({
            origen: origen.nombre,
            destino: destino.nombre,
            coordenadas: resultado.routes[0].geometry.coordinates
        });

        console.log(
            `Ruta calculada: ${origen.nombre} → ${destino.nombre}`
        );

        // El servicio público admite como máximo
        // una solicitud por segundo.
        if (i < estacionesRuta.length - 1) {
            await esperar(1100);
        }
    }

    return rutas;
}


// Convertir la geometría GeoJSON a puntos Leaflet
// y calcular la distancia acumulada de cada tramo.
function prepararRutaBicicleta(datosRuta) {

    const puntos = datosRuta.coordenadas.map(
        ([lng, lat]) => L.latLng(lat, lng)
    );

    const distanciasAcumuladas = [0];

    for (let i = 1; i < puntos.length; i++) {

        const distancia =
            puntos[i - 1].distanceTo(puntos[i]);

        distanciasAcumuladas.push(
            distanciasAcumuladas[i - 1] + distancia
        );
    }

    return {
        origen: datosRuta.origen,
        destino: datosRuta.destino,
        puntos,
        distanciasAcumuladas,
        distanciaTotal:
            distanciasAcumuladas[distanciasAcumuladas.length - 1]
    };
}


// Obtener la posición de una bicicleta sobre una ruta.
// La interpolación se realiza entre puntos consecutivos
// de la geometría vial, no entre estaciones.
function obtenerPosicionEnRuta(ruta, distancia) {

    if (distancia <= 0) {
        return ruta.puntos[0];
    }

    if (distancia >= ruta.distanciaTotal) {
        return ruta.puntos[ruta.puntos.length - 1];
    }

    let indice = 1;

    while (
        indice < ruta.distanciasAcumuladas.length &&
        ruta.distanciasAcumuladas[indice] < distancia
    ) {
        indice++;
    }

    const distanciaAnterior =
        ruta.distanciasAcumuladas[indice - 1];

    const distanciaSiguiente =
        ruta.distanciasAcumuladas[indice];

    const longitudTramo =
        distanciaSiguiente - distanciaAnterior;

    const progreso =
        (distancia - distanciaAnterior) / longitudTramo;

    const origen = ruta.puntos[indice - 1];
    const destino = ruta.puntos[indice];

    return L.latLng(
        origen.lat + (destino.lat - origen.lat) * progreso,
        origen.lng + (destino.lng - origen.lng) * progreso
    );
}


// Crear los cinco marcadores una vez calculadas las rutas.
function crearBicicletasAnimadas() {

    for (let i = 0; i < 5; i++) {

        const indiceRuta = i % rutasBicicletas.length;

        const ruta = rutasBicicletas[indiceRuta];

        // Distribuir las bicicletas a lo largo del circuito.
        const distanciaInicial =
            ruta.distanciaTotal * ((i * 0.18) % 1);

        const posicionInicial =
            obtenerPosicionEnRuta(ruta, distanciaInicial);

        const icono = L.divIcon({
            className: "bicicleta-movil-wrapper",
            html: `
                <div class="bicicleta-movil">
                    ${iconoBicicleta("bicicleta-en-movimiento")}
                </div>
            `,
            iconSize: [40, 30],
            iconAnchor: [20, 15]
        });

        const marcador = L.marker(posicionInicial, {
            icon: icono,
            zIndexOffset: 1000,
            interactive: true
        }).addTo(mapaLeaflet);

            marcador.bindPopup(`
            <strong>Bicicleta simulada</strong><br>
            Estado: En circulación
        `);

        bicicletasAnimadas.push({
            marcador,
            indiceRuta,
            distanciaRecorrida: distanciaInicial,
            ultimaActualizacion: performance.now()
        });
    }
}


// Inicializar las rutas y los marcadores.
async function iniciarBicicletasAnimadas() {

    if (!mapaLeaflet || rutasBicicletasCargando) return;

    const estacionesRuta = obtenerEstacionesParaRutas();

    if (estacionesRuta.length < 2) {
        console.warn(
            "No hay suficientes estaciones para animar bicicletas."
        );
        return;
    }

    const firma = generarFirmaRutas(estacionesRuta);

    // Si ya están cargadas las mismas rutas, no reiniciar.
    if (
        firma === firmaRutasCargadas &&
        bicicletasAnimadas.length === 5
    ) {
        return;
    }

    rutasBicicletasCargando = true;

    // Limpiar una animación anterior si fuera necesario.
    if (intervaloBicicletas) {
        clearInterval(intervaloBicicletas);
        intervaloBicicletas = null;
    }

    bicicletasAnimadas.forEach(bicicleta => {
        mapaLeaflet.removeLayer(bicicleta.marcador);
    });

    bicicletasAnimadas = [];

    try {

        // Intentar recuperar las rutas guardadas.
        let rutasGuardadas = obtenerRutasCacheadas(firma);

        // Si no hay caché válida, consultar OpenStreetMap.
        if (!rutasGuardadas) {

            console.log("Calculando recorridos urbanos...");

            rutasGuardadas =
                await calcularRutasBicicletas(estacionesRuta);

            guardarRutasCacheadas(firma, rutasGuardadas);
        }

        rutasBicicletas = rutasGuardadas.map(
            prepararRutaBicicleta
        );

        if (
            rutasBicicletas.length !== estacionesRuta.length ||
            rutasBicicletas.some(ruta =>
                ruta.puntos.length < 2 ||
                !Number.isFinite(ruta.distanciaTotal) ||
                ruta.distanciaTotal <= 0
            )
        ) {
            throw new Error(
                "Las rutas calculadas no tienen geometrías válidas."
            );
        }

        crearBicicletasAnimadas();

        firmaRutasCargadas = firma;

        intervaloBicicletas = setInterval(
            moverBicicletasAnimadas,
            INTERVALO_ANIMACION
        );

        console.log(
            "Cinco bicicletas animadas iniciadas con rutas urbanas."
        );

    } catch (error) {

        console.error(
            "No se pudieron cargar los recorridos de las bicicletas:",
            error
        );

        console.warn(
            "Las bicicletas permanecerán sin animación. No se utilizarán trayectorias rectas de reemplazo."
        );

    } finally {

        rutasBicicletasCargando = false;

    }
}


// ÚNICA función de movimiento.
// Avanza por los puntos de las calles calculadas.
function moverBicicletasAnimadas() {

    if (!rutasBicicletas.length) return;

    const ahora = performance.now();

    bicicletasAnimadas.forEach(bicicleta => {

        const tiempoTranscurrido =
            (ahora - bicicleta.ultimaActualizacion) / 1000;

        bicicleta.ultimaActualizacion = ahora;

        bicicleta.distanciaRecorrida +=
            VELOCIDAD_BICICLETAS * tiempoTranscurrido;

        // Pasar al siguiente tramo cuando llega a destino.
        while (
            bicicleta.distanciaRecorrida >=
            rutasBicicletas[bicicleta.indiceRuta].distanciaTotal
        ) {

            bicicleta.distanciaRecorrida -=
                rutasBicicletas[bicicleta.indiceRuta].distanciaTotal;

            bicicleta.indiceRuta =
                (bicicleta.indiceRuta + 1) %
                rutasBicicletas.length;

            bicicleta.marcador.setPopupContent(`
            <strong>Bicicleta simulada</strong><br>
            Estado: En circulación
        `);
        }

        const rutaActual =
            rutasBicicletas[bicicleta.indiceRuta];

        const posicion = obtenerPosicionEnRuta(
            rutaActual,
            bicicleta.distanciaRecorrida
        );

        bicicleta.marcador.setLatLng(posicion);
    });
}


// ========================================
// ANIMACIONES DE SCROLL - P&L BIKE
// ========================================

document.addEventListener("DOMContentLoaded", () => {

    const reducirMovimiento = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    // ------------------------------------
    // 1. EXPANSIÓN SUTIL DE SECCIONES
    // ------------------------------------

    const seccionesExpandibles = document.querySelectorAll(
        ".seccion-expande"
    );

    // Si el usuario prefiere menos movimiento,
    // las secciones se muestran directamente.
    if (reducirMovimiento) {

        seccionesExpandibles.forEach(seccion => {
            seccion.classList.add("is-expanded");
        });

    } else {

        const observadorSecciones = new IntersectionObserver(
            entradas => {

                entradas.forEach(entrada => {

                    if (entrada.isIntersecting) {
                        entrada.target.classList.add("is-expanded");
                    } else {
                        entrada.target.classList.remove("is-expanded");
                    }

                });

            },
            {
                threshold: 0.15
            }
        );

        seccionesExpandibles.forEach(seccion => {
            observadorSecciones.observe(seccion);
        });

    }


    // ------------------------------------
    // 2. APARICIÓN PROGRESIVA DE CONTENIDO
    // ------------------------------------

    const elementosReveal = document.querySelectorAll(
        ".tarjeta-reveal, .texto-reveal"
    );

    if (reducirMovimiento) {

        elementosReveal.forEach(elemento => {
            elemento.classList.add("is-visible");
        });

    } else {

        // Asignar un retraso progresivo a las tarjetas
        // de cada sección, sin reiniciar la secuencia.
        const retrasosPorSeccion = new Map();

        elementosReveal.forEach(elemento => {

            if (!elemento.classList.contains("tarjeta-reveal")) {
                return;
            }

            const seccion = elemento.closest("section");

            if (!seccion) return;

            const indice = retrasosPorSeccion.get(seccion) || 0;

            elemento.style.setProperty(
                "--reveal-delay",
                `${indice * 110}ms`
            );

            retrasosPorSeccion.set(seccion, indice + 1);

        });

        const observadorReveal = new IntersectionObserver(
            entradas => {

                entradas.forEach(entrada => {

                    if (entrada.isIntersecting) {
                        entrada.target.classList.add("is-visible");
                    } else {
                        entrada.target.classList.remove("is-visible");
                    }

                });

            },
            {
                threshold: 0.18
            }
        );

        elementosReveal.forEach(elemento => {
            observadorReveal.observe(elemento);
        });

    }


    // ------------------------------------
    // 3. PARALLAX SUTIL DE FONDOS
    // ------------------------------------

    const seccionesParallax = document.querySelectorAll(
        ".scroll-parallax"
    );

    if (!reducirMovimiento && seccionesParallax.length > 0) {

        let animacionPendiente = false;

        function actualizarParallax() {

            const alturaVentana = window.innerHeight;

            seccionesParallax.forEach(seccion => {

                const posicion = seccion.getBoundingClientRect();

                // No calcular elementos fuera de pantalla.
                if (
                    posicion.bottom < -100 ||
                    posicion.top > alturaVentana + 100
                ) {
                    return;
                }

                const centroSeccion =
                    posicion.top + posicion.height / 2;

                const distancia =
                    alturaVentana / 2 - centroSeccion;

                const desplazamiento = Math.max(
                    -30,
                    Math.min(30, distancia * 0.10)
                );

                seccion.style.setProperty(
                    "--parallax-y",
                    `${desplazamiento}px`
                );

            });

            animacionPendiente = false;
        }

        function solicitarActualizacion() {

            if (!animacionPendiente) {
                animacionPendiente = true;
                requestAnimationFrame(actualizarParallax);
            }

        }

        window.addEventListener("scroll", solicitarActualizacion, {
            passive: true
        });

        window.addEventListener("resize", solicitarActualizacion);

        actualizarParallax();

    }

});



/* ========================================
   CONTADORES ANIMADOS - P&L BIKE
======================================== */

document.addEventListener("DOMContentLoaded", () => {

    const contadores = document.querySelectorAll(
        ".contador-estadistica"
    );

    if (!contadores.length) return;

    const reducirMovimiento = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    function animarContador(contador) {

        const objetivo = Number(contador.dataset.target);
        const prefijo = contador.dataset.prefix || "";
        const sufijo = contador.dataset.suffix || "";

        if (!Number.isFinite(objetivo)) return;

        if (reducirMovimiento) {
            contador.textContent =
                prefijo + objetivo.toLocaleString("es-AR") + sufijo;
            return;
        }

        const duracion = 1800;
        const inicio = performance.now();

        function actualizarContador(ahora) {

            const progreso = Math.min(
                (ahora - inicio) / duracion,
                1
            );

            // Curva de aceleración y desaceleración suave.
            const progresoSuave =
                1 - Math.pow(1 - progreso, 3);

            const valorActual = Math.floor(
                progresoSuave * objetivo
            );

            contador.textContent =
                prefijo +
                valorActual.toLocaleString("es-AR") +
                sufijo;

            if (progreso < 1) {
                requestAnimationFrame(actualizarContador);
            } else {
                contador.textContent =
                    prefijo +
                    objetivo.toLocaleString("es-AR") +
                    sufijo;
            }

        }

        contador.textContent = prefijo + "0" + sufijo;

        requestAnimationFrame(actualizarContador);
    }

    const observadorContadores = new IntersectionObserver(
        entradas => {

            entradas.forEach(entrada => {

                if (entrada.isIntersecting) {

                    animarContador(entrada.target);

                    // Se anima una sola vez por carga de página.
                    observadorContadores.unobserve(entrada.target);

                }

            });

        },
        {
            threshold: 0.5
        }
    );

    contadores.forEach(contador => {
        observadorContadores.observe(contador);
    });

});


 //======================================================
 // INICIALIZACIÓN
 //======================================================

document.addEventListener("DOMContentLoaded", async () => {

    // Identificar si estamos en la aplicación privada.
    const rutaActual = window.location.pathname;

    const esPaginaPrivada =
        rutaActual.endsWith("/index.html") ||
        rutaActual === "/" ||
        rutaActual.endsWith("/");

    // ============================================
    // PÁGINA PÚBLICA: app.html
    // ============================================

    if (!esPaginaPrivada) {

    try {
        await cargarEstacionesPublicasDesdeSupabase();
        renderMapaPublico();

    } catch (error) {
        console.error(
            "Error al cargar el mapa público:",
            error
        );
    }

    return;
    }

    // ============================================
    // APLICACIÓN PRIVADA: index.html
    // ============================================

    const sesionValida = await verificarSesion();

    if (!sesionValida) {
        return;
    }

    usuario = usuarioAutenticado;

    if (!usuario) {
        window.location.replace("login.html");
        return;
    }
    inicializarMapa();
    actualizarEstadoMembresiaHome();
    claveViajeActivo = null;
    viajeActivo = null;




    // Actualizar el estado de membresía al abrir el modal.
    const rentBikeModal = document.getElementById("rentBikeModal");

    rentBikeModal.addEventListener("show.bs.modal", () => {
    actualizarVistaMembresiaAlquiler();
    mostrarPasoAlquiler(1);
    });


    // Mostrar los datos del perfil.
    document.getElementById("nombreUsuario").textContent =
        usuario.nombre;

    document.getElementById("emailUsuario").textContent =
        usuario.email;

    document.getElementById("cantidadViajes").textContent =
        trips.length;

    

    const fechaRegistro = usuario.fechaRegistro
    ? new Date(usuario.fechaRegistro)
    : null;

    document.getElementById("fechaRegistro").textContent =
    fechaRegistro && !isNaN(fechaRegistro.getTime())
        ? fechaRegistro.toLocaleDateString("es-AR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            timeZone: "America/Argentina/Buenos_Aires"
        })
        : "-";

    // Eventos de alquiler.
    // La estación de origen se cargará dinámicamente desde Supabase.

    // Navegación entre los pasos del alquiler.
    
document
.getElementById("btnContinuarPaso")
.addEventListener("click", () => {

    const planesMembresia = document.getElementById("contenedorPlanesMembresia");
    const planesVisibles = !planesMembresia.classList.contains("d-none");

    // Si se están mostrando los planes, continuar hacia el pago.
    if (planesVisibles) {

        if (!tipoPlanSeleccionado) {
            mostrarModal(
                "Seleccioná una membresía",
                "Elegí un plan quincenal o mensual para continuar.",
                "warning"
            );
            return;
        }

        const paymentModal = bootstrap.Modal.getOrCreateInstance(
            document.getElementById("paymentModal")
        );

        paymentModal.show();
        return;
    }

    // Si hay una membresía activa, continuar con el alquiler.
    avanzarPasoAlquiler();
});


    document
        .getElementById("btnPasoAnterior")
        .addEventListener("click", retrocederPasoAlquiler);

    // Estado inicial del flujo.
    mostrarPasoAlquiler(1);

    try {
        await cargarEstacionesDesdeSupabase();
        renderEstaciones();
        actualizarSelectEstaciones();
        await cargarViajeActivoDesdeSupabase();
        await cargarHistorialDesdeSupabase();
        await actualizarTiempoDisponibleHoy();
        iniciarActualizacionTiempoDisponible();
        actualizarIndicadoresActividadHoy().catch(error => {
            console.error(
                "Error al actualizar los indicadores de actividad:",
                error
            );
        });

        } catch (error) {
        console.error("Error al cargar datos desde Supabase:", error);

        mostrarModal(
            "Error al cargar los datos",
            "No pudimos obtener la información de estaciones, bicicletas o historial. Revisá la conexión con Supabase y sus políticas de acceso.",
            "danger"
        );

        return;
    }

    // Consultar los cargos pendientes del usuario.
    await cargarCargosPendientesDesdeSupabase();

    // Consultar las encuestas de satisfacción pendientes.
    try {
        await cargarEncuestasPendientesDesdeSupabase();
    } catch (error) {
        console.error("Error al cargar las encuestas pendientes:", error);

        const lista = document.getElementById("listaEncuestasPendientes");

        if (lista) {
            lista.innerHTML = `
                <p class="text-danger mb-0">
                    No se pudieron consultar las encuestas pendientes.
                </p>
            `;
        }
    }

    // Búsqueda y ordenamiento del historial.
    document
        .getElementById("buscarViaje")
        .addEventListener("keyup", filtrarViajes);

    document
        .getElementById("ordenViajes")
        .addEventListener("change", ordenarViajes);

    document
    .getElementById("btnGeolocalizacion")
    .addEventListener("click", verificarUbicacion); 
    
    
    document.getElementById("origen").addEventListener("change", () => {

        ubicacionVerificada = false;
        document.getElementById("btnContinuarPaso").disabled = true;
        limpiarSeleccionBicicleta();

        const estado = document.getElementById("estadoGeolocalizacion");
        const boton = document.getElementById("btnGeolocalizacion");

        estado.textContent =
            "Necesitamos verificar tu ubicación para continuar.";

        estado.className = "alert alert-info mt-2 mb-0";

        boton.disabled = false;
        boton.textContent = "📍 Verificar mi ubicación";
        mostrarPasoAlquiler(1);
        });

    document.getElementById("btnEscanearQR")
    .addEventListener("click", escanearQR);
    document.getElementById("btnValidarQRModal")
    .addEventListener("click", validarQRPopup);


    // Renderizado de la aplicación.
    renderTrips();
    actualizarEstadisticas();
    mostrarViajeActivo();
    actualizarBotonAlquiler();
});
