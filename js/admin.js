
// ========================================
// PANEL DE ADMINISTRACIÓN - P&L BIKE
// ========================================

// 1. PROTECCIÓN Y DATOS DEL ADMINISTRADOR
document.addEventListener("DOMContentLoaded", async () => {

    const accesoPermitido = await verificarSesion();

    if (!accesoPermitido) return;

    if (!usuarioAutenticado || usuarioAutenticado.rol !== "admin") {
        window.location.replace("index.html");
        return;
    }

    document.getElementById("nombreAdministrador").textContent =
        usuarioAutenticado.nombre;

        document.getElementById("adminContenido").style.display = "block";

        // Inicializar navegación del panel.
        inicializarNavegacionAdmin();
        
        // Cargar indicadores del panel.
        await cargarIndicadoresAdmin();

});

// ========================================
// 2. CARGAR INDICADORES ADMINISTRATIVOS
// ========================================

async function cargarIndicadoresAdmin() {

    try {

        // USUARIOS REGISTRADOS
        const { count: totalUsuarios, error: errorUsuarios } =
            await supabaseClient
                .from("profiles")
                .select("id", { count: "exact", head: true });

        if (errorUsuarios) throw errorUsuarios;


        // BICICLETAS
        const { count: totalBicicletas, error: errorBicicletas } =
            await supabaseClient
                .from("bicicletas")
                .select("id", { count: "exact", head: true });

        if (errorBicicletas) throw errorBicicletas;


       
        // ENCUESTAS RESPONDIDAS
        const { data: encuestas, count: totalEncuestas, error: errorEncuestas } =
        await supabaseClient
            .from("encuestas_satisfaccion")
            .select("calificacion_general", { count: "exact" })
            .eq("estado", "respondida");

        if (errorEncuestas) throw errorEncuestas;


        // ENCUESTAS PENDIENTES
        const { count: totalEncuestasPendientes, error: errorPendientes } =
        await supabaseClient
            .from("encuestas_satisfaccion")
            .select("id", { count: "exact", head: true })
            .eq("estado", "pendiente");

        if (errorPendientes) throw errorPendientes;

        
        // TOTAL DE ENCUESTAS RECIBIDAS
        const { count: totalEncuestasRecibidas, error: errorRecibidas } =
        await supabaseClient
            .from("encuestas_satisfaccion")
            .select("id", { count: "exact", head: true });

        if (errorRecibidas) throw errorRecibidas;



        // SATISFACCIÓN PROMEDIO
        const calificaciones = encuestas
            .map(encuesta => encuesta.calificacion_general)
            .filter(calificacion => calificacion !== null);

        let promedio = "—";

        if (calificaciones.length > 0) {

            const suma = calificaciones.reduce(
                (total, calificacion) => total + calificacion,
                0
            );

            promedio = (suma / calificaciones.length).toFixed(1);

        }
// ========================================
// INDICADORES DE USUARIOS Y MEMBRESÍAS
// ========================================
// ADMINISTRADORES
const { count: totalAdmins, error: errorAdmins } =
await supabaseClient
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("rol", "admin");

if (errorAdmins) throw errorAdmins;

// USUARIOS COMUNES
const { count: totalUsuariosComunes, error: errorUsuariosComunes } =
await supabaseClient
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("rol", "usuario");

if (errorUsuariosComunes) throw errorUsuariosComunes;

// MEMBRESÍAS ACTIVAS
const { count: totalMembresiasActivas, error: errorMembresias } =
await supabaseClient
    .from("suscripciones")
    .select("id", { count: "exact", head: true })
    .eq("estado", "activa");

if (errorMembresias) throw errorMembresias;

// ========================================
// INDICADORES DE BICICLETAS Y ESTACIONES
// ========================================
// BICICLETAS DISPONIBLES
const { count: bicicletasDisponibles, error: errorDisponibles } =
await supabaseClient
    .from("bicicletas")
    .select("id", { count: "exact", head: true })
    .eq("estado", "disponible");

if (errorDisponibles) throw errorDisponibles;

// BICICLETAS ALQUILADAS
const { count: bicicletasAlquiladas, error: errorAlquiladas } =
await supabaseClient
    .from("bicicletas")
    .select("id", { count: "exact", head: true })
    .eq("estado", "alquilada");

if (errorAlquiladas) throw errorAlquiladas;

// ESTACIONES ACTIVAS
const { count: totalEstaciones, error: errorEstaciones } =
await supabaseClient
    .from("estaciones")
    .select("id", { count: "exact", head: true })
    .eq("activa", true);

if (errorEstaciones) throw errorEstaciones;

   // MOSTRAR RESULTADOS

// USUARIOS REGISTRADOS
document.getElementById("totalUsuariosAdmin").textContent =
totalUsuarios ?? 0;

// BICICLETAS (30 reales + 5 simuladas)
const totalBicicletasSistema = (totalBicicletas ?? 0) + 5;
document.getElementById("totalBicicletasAdmin").textContent =
    totalBicicletasSistema;

// TOTAL DE ENCUESTAS RECIBIDAS
document.getElementById("totalEncuestasRecibidasAdmin").textContent =
totalEncuestasRecibidas ?? 0;

// ENCUESTAS RESPONDIDAS
document.getElementById("totalEncuestasRespondidasResumenAdmin").textContent =
totalEncuestas ?? 0;

// ENCUESTAS PENDIENTES
document.getElementById("totalEncuestasPendientesAdmin").textContent =
totalEncuestasPendientes ?? 0;

// SATISFACCIÓN PROMEDIO
document.getElementById("promedioSatisfaccionAdmin").textContent =
promedio;
// USUARIOS Y MEMBRESÍAS
document.getElementById("totalAdminsAdmin").textContent =
    totalAdmins ?? 0;
document.getElementById("totalUsuariosComunesAdmin").textContent =
    totalUsuariosComunes ?? 0;
document.getElementById("totalMembresiasActivasAdmin").textContent =
    totalMembresiasActivas ?? 0;
// BICICLETAS Y ESTACIONES
document.getElementById("totalBicicletasDetalleAdmin").textContent =
    totalBicicletasSistema;
document.getElementById("bicicletasDisponiblesAdmin").textContent =
    bicicletasDisponibles ?? 0;
document.getElementById("bicicletasAlquiladasAdmin").textContent =
    (bicicletasAlquiladas ?? 0) + 5;
    // ESTACIONES ACTIVAS
document.getElementById("totalEstacionesAdmin").textContent =
    totalEstaciones ?? 0;
// VERIFICACIÓN
console.log("Indicadores administrativos cargados:", {
totalUsuarios,
totalBicicletas,
totalEncuestasRecibidas,
totalEncuestasRespondidas: totalEncuestas,
totalEncuestasPendientes,
promedioSatisfaccion: promedio
});

    } catch (error) {

        console.error(
            "Error al cargar los indicadores administrativos:",
            error
        );

    }

}

// ========================================
// 3. NAVEGACIÓN DEL PANEL ADMINISTRATIVO
// ========================================

function inicializarNavegacionAdmin() {

    const botonesMenu = document.querySelectorAll("[data-admin-section]");
    const seccionesAdmin = document.querySelectorAll("[data-admin-view]");

    // Verificar que existan los elementos del menú.
    if (!botonesMenu.length || !seccionesAdmin.length) {

        console.error(
            "No se encontraron los botones o las secciones del menú administrativo."
        );

        return;
    }

    // Configurar navegación de cada botón.
    botonesMenu.forEach(boton => {

        boton.addEventListener("click", () => {

            const seccionDestino = boton.dataset.adminSection;

            mostrarSeccionAdmin(seccionDestino);

        });

    });

    // Mostrar el resumen general al ingresar.
    mostrarSeccionAdmin("resumen");

}

// ========================================
// 4. MOSTRAR SECCIÓN ADMINISTRATIVA
// ========================================

function mostrarSeccionAdmin(nombreSeccion) {

    const seccionesAdmin = document.querySelectorAll("[data-admin-view]");
    const botonesMenu = document.querySelectorAll("[data-admin-section]");

    // Buscar la sección solicitada.
    const seccionExiste = document.querySelector(
        `[data-admin-view="${nombreSeccion}"]`
    );

    if (!seccionExiste) {

        console.error(
            "No existe la sección administrativa:",
            nombreSeccion
        );

        return;
    }

    // Ocultar todas las secciones.
    seccionesAdmin.forEach(seccion => {

        seccion.classList.add("d-none");

    });

    // Mostrar únicamente la sección seleccionada.
    seccionExiste.classList.remove("d-none");

    // Actualizar el botón activo del menú.
    botonesMenu.forEach(boton => {

        const estaActivo =
            boton.dataset.adminSection === nombreSeccion;

        boton.classList.toggle("btn-success", estaActivo);
        boton.classList.toggle("text-white", estaActivo);
        boton.classList.toggle("btn-light", !estaActivo);

        if (estaActivo) {

            boton.setAttribute("aria-current", "page");

        } else {

            boton.removeAttribute("aria-current");

        }

    });

    // Volver al inicio de la página al cambiar de sección.
    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

    // Cargar reportes cuando se ingresa a esa sección.
    if (nombreSeccion === "reportes") {
    cargarReportesAdmin();
    }
    if (nombreSeccion === "encuestas") {
        inicializarEventosEncuestasAdmin();
        cargarEncuestasAdmin();
    }
    if (nombreSeccion === "usuarios") {
        inicializarEventosUsuariosAdmin();
        cargarUsuariosAdmin();
    }
    if (nombreSeccion === "membresias") {
        inicializarEventosMembresiasAdmin();
        cargarMembresiasAdmin();
    }
    if (nombreSeccion === "bicicletas") {
        inicializarEventosBicicletasAdmin();
        cargarBicicletasAdmin();
    }
    if (nombreSeccion === "estaciones") {
        inicializarEventosEstacionesAdmin();
        cargarEstacionesAdmin();
    }
    if (nombreSeccion === "viajes") {
        inicializarEventosViajesAdmin();
        cargarViajesAdmin();
    }
}

// ========================================
// 5. CARGAR REPORTES DE BICICLETAS
// ========================================

async function cargarReportesAdmin() {

    const contenedor = document.getElementById("contenidoReportesAdmin");

    if (!contenedor) return;

    contenedor.innerHTML = `
        <div class="text-center py-4">
            <div class="spinner-border text-success" role="status"></div>
            <p class="text-muted mt-2">Cargando reportes...</p>
        </div>
    `;

    try {

        // 1. OBTENER REPORTES
        const { data: reportes, error: errorReportes } =
            await supabaseClient
                .from("reportes_bicicletas")
                .select("*")
                .order("fecha_reporte", { ascending: false });

        if (errorReportes) throw errorReportes;

        if (!reportes || reportes.length === 0) {

            contenedor.innerHTML = `
                <div class="alert alert-info">
                    <i class="bi bi-info-circle me-2"></i>
                    Todavía no hay reportes de bicicletas.
                </div>
            `;

            return;
        }


        // 2. OBTENER LOS IDS NECESARIOS
        const bicicletaIds = [
            ...new Set(reportes.map(r => r.bicicleta_id))
        ];

        const usuarioIds = [
            ...new Set(reportes.map(r => r.usuario_id))
        ];

        const viajeIds = [
            ...new Set(reportes.map(r => r.viaje_id))
        ];


        // 3. CONSULTAR BICICLETAS, USUARIOS Y VIAJES
        const [
            resultadoBicicletas,
            resultadoUsuarios,
            resultadoViajes
        ] = await Promise.all([

            supabaseClient
                .from("bicicletas")
                .select("id, codigo")
                .in("id", bicicletaIds),

            supabaseClient
                .from("profiles")
                .select("id, nombre")
                .in("id", usuarioIds),

            supabaseClient
                .from("viajes")
                .select("id, estacion_destino_id")
                .in("id", viajeIds)

        ]);

        if (resultadoBicicletas.error) throw resultadoBicicletas.error;
        if (resultadoUsuarios.error) throw resultadoUsuarios.error;
        if (resultadoViajes.error) throw resultadoViajes.error;


        // 4. OBTENER LAS ESTACIONES DE DEVOLUCIÓN
        const viajes = resultadoViajes.data ?? [];

        const estacionIds = [
            ...new Set(
                viajes
                    .map(v => v.estacion_destino_id)
                    .filter(id => id !== null)
            )
        ];

        let estaciones = [];

        if (estacionIds.length > 0) {

            const { data, error } = await supabaseClient
                .from("estaciones")
                .select("id, nombre")
                .in("id", estacionIds);

            if (error) throw error;

            estaciones = data ?? [];

        }


        // 5. CREAR MAPAS PARA RELACIONAR LOS DATOS
        const bicicletasPorId = new Map(
            (resultadoBicicletas.data ?? [])
                .map(b => [b.id, b])
        );

        const usuariosPorId = new Map(
            (resultadoUsuarios.data ?? [])
                .map(u => [u.id, u])
        );

        const viajesPorId = new Map(
            viajes.map(v => [v.id, v])
        );

        const estacionesPorId = new Map(
            estaciones.map(e => [e.id, e])
        );


        // 6. GUARDAR LOS REPORTES CON SUS DATOS RELACIONADOS
        const reportesCompletos = reportes.map(reporte => {

            const bicicleta = bicicletasPorId.get(reporte.bicicleta_id);
            const usuario = usuariosPorId.get(reporte.usuario_id);
            const viaje = viajesPorId.get(reporte.viaje_id);

            const estacion = viaje
                ? estacionesPorId.get(viaje.estacion_destino_id)
                : null;

            return {
                ...reporte,
                codigoBicicleta: bicicleta?.codigo ?? "No disponible",
                nombreUsuario: usuario?.nombre ?? "Usuario no disponible",
                nombreEstacion: estacion?.nombre ?? "No disponible"
            };

        });


        // 7. MOSTRAR LOS REPORTES
        mostrarListadoReportesAdmin(reportesCompletos);


    } catch (error) {

        console.error("Error al cargar los reportes:", error);

        contenedor.innerHTML = `
            <div class="alert alert-danger">
                <i class="bi bi-exclamation-triangle me-2"></i>
                No se pudieron cargar los reportes.
                Revisá la consola para conocer el error.
            </div>
        `;

    }

}


// ========================================
// 6. MOSTRAR LISTADO Y FILTRAR REPORTES
// ========================================

function mostrarListadoReportesAdmin(reportes) {

    const contenedor = document.getElementById("contenidoReportesAdmin");

    if (!contenedor) return;


    // Función para evitar insertar HTML no confiable.
    const escaparHTML = valor => {

        return String(valor ?? "").replace(/[&<>"']/g, caracter => {

            const caracteres = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return caracteres[caracter];

        });

    };


    const etiquetasEstado = {
        pendiente: "Pendiente",
        en_revision: "En revisión",
        resuelto: "Resuelto",
        descartado: "Descartado"
    };

    const clasesEstado = {
        pendiente: "bg-warning text-dark",
        en_revision: "bg-info text-dark",
        resuelto: "bg-success",
        descartado: "bg-secondary"
    };


    // ESTRUCTURA DEL FILTRO Y DEL LISTADO
    contenedor.innerHTML = `

    <div class="mx-auto" style="max-width: 1050px;">

        <div class="card shadow-sm mb-4">

            <div class="card-body p-4">

                <div class="row align-items-center g-3">

                    <div class="col-md-6">

                        <h5 class="fw-bold mb-1">
                            Reportes registrados
                        </h5>

                        <p class="text-muted small mb-0">
                            Total de reportes: ${reportes.length}
                        </p>

                    </div>

                    <div class="col-md-6">

                        <label
                            for="filtroEstadoReportes"
                            class="form-label fw-semibold">

                            Filtrar por estado

                        </label>

                        <select
                            id="filtroEstadoReportes"
                            class="form-select">

                            <option value="todos">Todos los estados</option>
                            <option value="pendiente">Pendientes</option>
                            <option value="en_revision">En revisión</option>
                            <option value="resuelto">Resueltos</option>
                            <option value="descartado">Descartados</option>

                        </select>

                    </div>

                </div>

            </div>

        </div>

        <div id="listaReportesAdmin" class="row g-3"></div>

    </div>

`;


    const lista = document.getElementById("listaReportesAdmin");
    const filtro = document.getElementById("filtroEstadoReportes");


    // ORDEN DE PRIORIDAD DE LOS ESTADOS
const prioridadEstados = {
    pendiente: 1,
    en_revision: 2,
    resuelto: 3,
    descartado: 4
};


// FUNCIÓN PARA DIBUJAR LAS TARJETAS
function renderizarReportes(estadoSeleccionado = "todos") {

    const reportesFiltrados = estadoSeleccionado === "todos"
        ? [...reportes]
        : reportes.filter(r => r.estado === estadoSeleccionado);

    // ORDENAR AUTOMÁTICAMENTE POR ESTADO
    reportesFiltrados.sort((a, b) => {

        return (prioridadEstados[a.estado] ?? 99) -
               (prioridadEstados[b.estado] ?? 99);

    });


        if (reportesFiltrados.length === 0) {

            lista.innerHTML = `
                <div class="col-12">

                    <div class="alert alert-info mb-0">
                        No hay reportes para el estado seleccionado.
                    </div>

                </div>
            `;

            return;

        }


        lista.innerHTML = reportesFiltrados.map(reporte => {

            const fecha = new Date(reporte.fecha_reporte);

            const fechaFormateada = isNaN(fecha.getTime())
                ? "Fecha no disponible"
                : fecha.toLocaleString("es-AR", {
                    dateStyle: "short",
                    timeStyle: "short"
                });

            const estadoTexto =
                etiquetasEstado[reporte.estado] ?? reporte.estado;

            const claseEstado =
                clasesEstado[reporte.estado] ?? "bg-secondary";



                return `

                <div class="col-12">
            
                    <div class="card shadow-sm border-0">
            
                        <div class="card-body p-4">
            
                            <div class="d-flex justify-content-between
                                align-items-start flex-wrap gap-2 mb-3">
            
                                <div>
            
                                    <h5 class="fw-bold mb-1">
            
                                        <i class="bi bi-bicycle me-2"></i>
            
                                        ${escaparHTML(reporte.codigoBicicleta)}
            
                                    </h5>
            
                                    <small class="text-muted">
                                        Reportado el ${escaparHTML(fechaFormateada)}
                                    </small>
            
                                </div>
            
                                <span class="badge ${claseEstado}">
                                    ${escaparHTML(estadoTexto)}
                                </span>
            
                            </div>
            
            
                            <div class="row g-3">
            
                                <div class="col-md-6">
            
                                    <p class="mb-2">
                                        <strong>Usuario:</strong>
                                        ${escaparHTML(reporte.nombreUsuario)}
                                    </p>
            
                                    <p class="mb-2">
                                        <strong>Problema:</strong>
                                        ${escaparHTML(reporte.tipo_problema)}
                                    </p>
            
                                    <p class="mb-0">
                                        <strong>Estación de devolución:</strong>
                                        ${escaparHTML(reporte.nombreEstacion)}
                                    </p>
            
                                </div>
            
            
                                <div class="col-md-6">
            
                                    <p class="fw-semibold mb-1">
                                        Descripción
                                    </p>
            
                                    <p class="text-muted mb-2">
                                        ${escaparHTML(reporte.descripcion || "Sin descripción")}
                                    </p>
            
                                    ${
                                        reporte.observaciones_admin
                                            ? `
                                                <p class="fw-semibold mb-1">
                                                    Observaciones administrativas
                                                </p>
            
                                                <p class="text-muted mb-0">
                                                    ${escaparHTML(reporte.observaciones_admin)}
                                                </p>
                                            `
                                            : ""
                                    }
            
                                </div>
            
                            </div>
            
            
                            ${
                                ["pendiente", "en_revision"].includes(reporte.estado)
                                    ? `
                                        <hr class="my-3">
            
                                        <div class="d-flex flex-wrap gap-2">
            
                                            ${
                                                reporte.estado === "pendiente"
                                                    ? `
                                                        <button
                                                            class="btn btn-outline-info btn-sm"
                                                            type="button"
                                                            data-gestionar-reporte
                                                            data-reporte-id="${Number(reporte.id)}"
                                                            data-nuevo-estado="en_revision">
            
                                                            <i class="bi bi-search me-1"></i>
                                                            Pasar a revisión
            
                                                        </button>
                                                    `
                                                    : ""
                                            }
            
                                            <button
                                                class="btn btn-success btn-sm"
                                                type="button"
                                                data-gestionar-reporte
                                                data-reporte-id="${Number(reporte.id)}"
                                                data-nuevo-estado="resuelto">
            
                                                <i class="bi bi-check-circle me-1"></i>
                                                Marcar como resuelto
            
                                            </button>
            
                                            <button
                                                class="btn btn-outline-secondary btn-sm"
                                                type="button"
                                                data-gestionar-reporte
                                                data-reporte-id="${Number(reporte.id)}"
                                                data-nuevo-estado="descartado">
            
                                                <i class="bi bi-x-circle me-1"></i>
                                                Descartar reporte
            
                                            </button>
            
                                        </div>
                                    `
                                    : `
                                        <hr class="my-3">
            
                                        <p class="text-muted small mb-0">
                                            <i class="bi bi-check-circle me-1"></i>
                                            Reporte finalizado.
                                        </p>
                                    `
                            }
            
                        </div>
            
                    </div>
            
                </div>
            
            `;
            

        }).join("");

    }


// CAMBIAR FILTRO
filtro.addEventListener("change", () => {

    renderizarReportes(filtro.value);

});


// ACCIONES DE GESTIÓN
lista.addEventListener("click", event => {

    const boton = event.target.closest("[data-gestionar-reporte]");

    if (!boton) return;

    const reporteId = Number(boton.dataset.reporteId);
    const nuevoEstado = boton.dataset.nuevoEstado;

    abrirGestionReporteAdmin(reporteId, nuevoEstado);

});


    // MOSTRAR TODOS AL INGRESAR
    renderizarReportes();

}



// ========================================
// 7. GESTIONAR REPORTES DESDE ADMINISTRACIÓN
// ========================================

let reporteGestionSeleccionadoAdmin = null;
let nuevoEstadoReporteAdmin = null;


// ABRIR MODAL
async function abrirGestionReporteAdmin(reporteId, nuevoEstado) {

    const modalElemento = document.getElementById(
        "modalGestionReporteAdmin"
    );

    const grupoEstacion = document.getElementById(
        "grupoEstacionReporteAdmin"
    );

    const selectorEstacion = document.getElementById(
        "estacionDestinoReporteAdmin"
    );

    const mensaje = document.getElementById(
        "mensajeGestionReporteAdmin"
    );

    const observaciones = document.getElementById(
        "observacionesReporteAdmin"
    );

    const error = document.getElementById(
        "errorGestionReporteAdmin"
    );

    const botonConfirmar = document.getElementById(
        "btnConfirmarGestionReporteAdmin"
    );


    reporteGestionSeleccionadoAdmin = reporteId;
    nuevoEstadoReporteAdmin = nuevoEstado;

    observaciones.value = "";
    error.classList.add("d-none");

    botonConfirmar.disabled = false;


    const esRevision = nuevoEstado === "en_revision";

    grupoEstacion.classList.toggle("d-none", esRevision);


    const mensajes = {
        en_revision:
            "El reporte pasará a revisión. La bicicleta continuará en mantenimiento.",

        resuelto:
            "Confirmá que la bicicleta fue reparada. Volverá a estar disponible en la estación seleccionada.",

        descartado:
            "El reporte será descartado y la bicicleta volverá a estar disponible en la estación seleccionada."
    };

    mensaje.textContent = mensajes[nuevoEstado];


    const titulos = {
        en_revision: "Pasar reporte a revisión",
        resuelto: "Resolver reporte",
        descartado: "Descartar reporte"
    };

    document.getElementById(
        "tituloGestionReporteAdmin"
    ).textContent = titulos[nuevoEstado];


    // CARGAR ESTACIONES SOLO PARA ESTADOS FINALES
    if (!esRevision) {

        selectorEstacion.innerHTML = `
            <option value="">Cargando estaciones...</option>
        `;

        const { data: estaciones, error: errorEstaciones } =
            await supabaseClient
                .from("estaciones")
                .select("id, nombre, bicis_disponibles, capacidad_maxima")
                .eq("activa", true)
                .order("nombre");

        if (errorEstaciones) {

            console.error(errorEstaciones);

            mostrarErrorGestionReporte(
                "No se pudieron cargar las estaciones."
            );

            return;

        }


        const estacionesDisponibles = (estaciones ?? []).filter(estacion => {

            return estacion.capacidad_maxima !== null
                && Number(estacion.bicis_disponibles) <
                   Number(estacion.capacidad_maxima);

        });


        if (estacionesDisponibles.length === 0) {

            selectorEstacion.innerHTML = `
                <option value="">
                    No hay estaciones con capacidad disponible
                </option>
            `;

            mostrarErrorGestionReporte(
                "No hay estaciones activas con capacidad disponible. No se puede finalizar la gestión."
            );

            return;

        }


        selectorEstacion.innerHTML = `
            <option value="">Seleccioná una estación</option>

            ${estacionesDisponibles.map(estacion => `

                <option value="${Number(estacion.id)}">

                    ${escaparHTMLAdmin(estacion.nombre)}
                    (${estacion.bicis_disponibles}/${estacion.capacidad_maxima})

                </option>

            `).join("")}
        `;

    }


    bootstrap.Modal
        .getOrCreateInstance(modalElemento)
        .show();

}


// CONFIRMAR GESTIÓN
async function confirmarGestionReporteAdmin() {

    const boton = document.getElementById(
        "btnConfirmarGestionReporteAdmin"
    );

    const error = document.getElementById(
        "errorGestionReporteAdmin"
    );

    const esRevision = nuevoEstadoReporteAdmin === "en_revision";

    const estacionId = esRevision
        ? null
        : Number(
            document.getElementById(
                "estacionDestinoReporteAdmin"
            ).value
        );

    const observaciones = document.getElementById(
        "observacionesReporteAdmin"
    ).value.trim();


    error.classList.add("d-none");


    if (!reporteGestionSeleccionadoAdmin || !nuevoEstadoReporteAdmin) {

        mostrarErrorGestionReporte(
            "No se identificó el reporte que se desea gestionar."
        );

        return;

    }


    if (!esRevision && !estacionId) {

        mostrarErrorGestionReporte(
            "Seleccioná una estación de destino."
        );

        return;

    }


    boton.disabled = true;
    boton.textContent = "Procesando...";


    try {

        const { data, error: errorRPC } = await supabaseClient.rpc(
            "gestionar_reporte_bicicleta",
            {
                p_reporte_id: reporteGestionSeleccionadoAdmin,
                p_nuevo_estado: nuevoEstadoReporteAdmin,
                p_estacion_destino_id: estacionId,
                p_observaciones_admin: observaciones || null
            }
        );

        if (errorRPC) throw errorRPC;


        console.log(
            "Reporte gestionado correctamente:",
            data
        );


        const modalElemento = document.getElementById(
            "modalGestionReporteAdmin"
        );

        bootstrap.Modal
            .getOrCreateInstance(modalElemento)
            .hide();


        reporteGestionSeleccionadoAdmin = null;
        nuevoEstadoReporteAdmin = null;


        // ACTUALIZAR REPORTES E INDICADORES
        await cargarReportesAdmin();
        await cargarIndicadoresAdmin();


        mostrarResultadoGestionReporte(
            "Gestión realizada",
            "El reporte se actualizó correctamente."
        );


    } catch (error) {

        console.error(
            "Error al gestionar el reporte:",
            error
        );

        mostrarErrorGestionReporte(
            error.message || "No se pudo gestionar el reporte."
        );

    } finally {

        boton.disabled = false;
        boton.textContent = "Confirmar gestión";

    }

}


// MOSTRAR ERROR EN EL MODAL
function mostrarErrorGestionReporte(mensaje) {

    const error = document.getElementById(
        "errorGestionReporteAdmin"
    );

    error.textContent = mensaje;
    error.classList.remove("d-none");

}


// ESCAPAR TEXTO PARA EL SELECTOR DE ESTACIONES
function escaparHTMLAdmin(valor) {

    return String(valor ?? "").replace(/[&<>"']/g, caracter => {

        const caracteres = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return caracteres[caracter];

    });

}


// ========================================
// 8. MOSTRAR RESULTADO DE GESTIÓN
// ========================================

function mostrarResultadoGestionReporte(titulo, mensaje) {

    document.getElementById(
        "tituloResultadoGestionReporte"
    ).textContent = titulo;

    document.getElementById(
        "mensajeResultadoGestionReporte"
    ).textContent = mensaje;

    bootstrap.Modal
        .getOrCreateInstance(
            document.getElementById("modalResultadoGestionReporte")
        )
        .show();

}



// ============================================
// GESTIÓN DE ENCUESTAS - ADMINISTRADOR
// ============================================

let encuestasAdminCache = [];

function escaparTextoEncuestaAdmin(valor) {
    const elemento = document.createElement("span");
    elemento.textContent = valor ?? "";
    return elemento.innerHTML;
}

function formatearFechaEncuestaAdmin(fecha) {
    if (!fecha) return "No disponible";

    return new Date(fecha).toLocaleString("es-AR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

// ============================================
// CARGAR ENCUESTAS DESDE SUPABASE
// ============================================

async function cargarEncuestasAdmin() {
    const mensaje = document.getElementById("mensajeEncuestasAdmin");
    const tabla = document.getElementById("tablaEncuestasAdmin");

    if (!mensaje || !tabla) return;

    mensaje.textContent = "Cargando encuestas...";
    mensaje.classList.remove("d-none");
    tabla.classList.add("d-none");

    try {
        // 1. Obtener encuestas
        const { data: encuestas, error: errorEncuestas } = await supabaseClient
            .from("encuestas_satisfaccion")
            .select(`
                id,
                viaje_id,
                usuario_id,
                calificacion_general,
                estado_bicicleta,
                experiencia_estacion,
                comentario,
                estado,
                fecha_creacion,
                fecha_respuesta
            `)
            .order("fecha_creacion", { ascending: false });

        if (errorEncuestas) throw errorEncuestas;

        const registros = encuestas ?? [];

        // Si no existen encuestas, mostrar estado vacío
        if (registros.length === 0) {
            encuestasAdminCache = [];
            actualizarIndicadoresEncuestasAdmin([]);
            renderizarEncuestasAdmin();
            return;
        }

        // 2. Obtener identificadores únicos
        const usuarioIds = [
            ...new Set(registros.map(e => e.usuario_id).filter(Boolean))
        ];

        const viajeIds = [
            ...new Set(registros.map(e => e.viaje_id).filter(Boolean))
        ];

        // 3. Consultar usuarios y viajes
        const [resultadoUsuarios, resultadoViajes] = await Promise.all([
            supabaseClient
                .from("profiles")
                .select("id, nombre")
                .in("id", usuarioIds),

            supabaseClient
                .from("viajes")
                .select("id, bicicleta_id")
                .in("id", viajeIds)
        ]);

        if (resultadoUsuarios.error) throw resultadoUsuarios.error;
        if (resultadoViajes.error) throw resultadoViajes.error;

        const usuarios = resultadoUsuarios.data ?? [];
        const viajes = resultadoViajes.data ?? [];

        // 4. Obtener códigos de bicicletas
        const bicicletaIds = [
            ...new Set(viajes.map(v => v.bicicleta_id).filter(Boolean))
        ];

        let bicicletas = [];

        if (bicicletaIds.length > 0) {
            const { data, error } = await supabaseClient
                .from("bicicletas")
                .select("id, codigo")
                .in("id", bicicletaIds);

            if (error) throw error;

            bicicletas = data ?? [];
        }

        // 5. Crear mapas para relacionar los registros
        const usuariosMap = new Map(
            usuarios.map(u => [u.id, u.nombre])
        );

        const viajesMap = new Map(
            viajes.map(v => [v.id, v])
        );

        const bicicletasMap = new Map(
            bicicletas.map(b => [b.id, b.codigo])
        );

        // 6. Completar información de cada encuesta
        encuestasAdminCache = registros.map(encuesta => {
            const viaje = viajesMap.get(encuesta.viaje_id);

            return {
                ...encuesta,
                nombreUsuario:
                    usuariosMap.get(encuesta.usuario_id) || "No disponible",
                bicicleta:
                    bicicletasMap.get(viaje?.bicicleta_id) || "No disponible"
            };
        });

        // 7. Actualizar indicadores y listado
        actualizarIndicadoresEncuestasAdmin(encuestasAdminCache);
        renderizarEncuestasAdmin();

    } catch (error) {
        console.error("Error al cargar encuestas:", error);

        mensaje.textContent =
            "No se pudieron cargar las encuestas. Revisá la consola para más información.";

        mensaje.classList.remove("d-none");
        tabla.classList.add("d-none");
    }
}

// ============================================
// INDICADORES DE ENCUESTAS
// ============================================

function actualizarIndicadoresEncuestasAdmin(encuestas) {
    const total = encuestas.length;

    const respondidas = encuestas.filter(
        e => e.estado === "respondida"
    ).length;

    const pendientes = encuestas.filter(
        e => e.estado === "pendiente"
    ).length;

    const encuestasConCalificacion = encuestas.filter(
        e => e.estado === "respondida" &&
             e.calificacion_general !== null
    );

    const promedio = encuestasConCalificacion.length > 0
        ? encuestasConCalificacion.reduce(
            (suma, e) => suma + Number(e.calificacion_general), 0
        ) / encuestasConCalificacion.length
        : 0;

    const tasaRespuesta = total > 0
        ? (respondidas / total) * 100
        : 0;

    document.getElementById("totalEncuestasAdmin").textContent = total;

    document.getElementById("encuestasRespondidasAdmin").textContent =
        respondidas;

    document.getElementById("encuestasPendientesAdmin").textContent =
        pendientes;

    document.getElementById("promedioEncuestasAdmin").textContent =
        encuestasConCalificacion.length > 0
            ? `${promedio.toFixed(2).replace(".", ",")}/5`
            : "Sin datos";

    document.getElementById("tasaRespuestaEncuestasAdmin").textContent =
        `${tasaRespuesta.toFixed(2).replace(".", ",")}%`;
}

// ============================================
// RENDERIZAR LISTADO Y FILTROS
// ============================================

function renderizarEncuestasAdmin() {
    const cuerpo = document.getElementById("cuerpoEncuestasAdmin");
    const tabla = document.getElementById("tablaEncuestasAdmin");
    const mensaje = document.getElementById("mensajeEncuestasAdmin");
    const filtro = document.getElementById("filtroEstadoEncuestasAdmin");

    if (!cuerpo || !tabla || !mensaje || !filtro) return;

    const estadoSeleccionado = filtro.value;

    const encuestasFiltradas = encuestasAdminCache.filter(encuesta => {
        return estadoSeleccionado === "todas" ||
               encuesta.estado === estadoSeleccionado;
    });

    cuerpo.innerHTML = "";

    if (encuestasFiltradas.length === 0) {
        tabla.classList.add("d-none");
        mensaje.textContent = encuestasAdminCache.length === 0
            ? "Todavía no hay encuestas registradas."
            : "No hay encuestas para el filtro seleccionado.";

        mensaje.classList.remove("d-none");
        return;
    }

    encuestasFiltradas.forEach(encuesta => {
        const estadoHTML = encuesta.estado === "respondida"
            ? '<span class="badge bg-success">Respondida</span>'
            : '<span class="badge bg-warning text-dark">Pendiente</span>';

        const fila = document.createElement("tr");

        fila.innerHTML = `
            <td>${escaparTextoEncuestaAdmin(encuesta.nombreUsuario)}</td>
            <td>#${encuesta.viaje_id}</td>
            <td>${escaparTextoEncuestaAdmin(encuesta.bicicleta)}</td>
            <td>${formatearFechaEncuestaAdmin(encuesta.fecha_creacion)}</td>
            <td>${estadoHTML}</td>
            <td>
                <button
                    type="button"
                    class="btn btn-sm btn-outline-primary"
                    data-ver-encuesta="${encuesta.id}">
                    Ver detalle
                </button>
            </td>
        `;

        cuerpo.appendChild(fila);
    });

    mensaje.classList.add("d-none");
    tabla.classList.remove("d-none");
}

// ============================================
// VER DETALLE DE ENCUESTA
// ============================================

function mostrarDetalleEncuestaAdmin(encuestaId) {
    const encuesta = encuestasAdminCache.find(
        e => e.id === Number(encuestaId)
    );

    if (!encuesta) return;

    const contenido = document.getElementById(
        "contenidoDetalleEncuestaAdmin"
    );

    if (!contenido) return;

    const esRespondida = encuesta.estado === "respondida";

    const mostrarCalificacion = (valor) => {
        return valor !== null && valor !== undefined
            ? `${valor}/5`
            : "Sin respuesta";
    };

    contenido.innerHTML = `
        <div class="mb-3">
            <p class="text-muted mb-1">Usuario</p>
            <strong>${escaparTextoEncuestaAdmin(encuesta.nombreUsuario)}</strong>
        </div>

        <div class="row g-3 mb-3">
            <div class="col-md-6">
                <p class="text-muted mb-1">Viaje</p>
                <strong>#${encuesta.viaje_id}</strong>
            </div>

            <div class="col-md-6">
                <p class="text-muted mb-1">Bicicleta</p>
                <strong>${escaparTextoEncuestaAdmin(encuesta.bicicleta)}</strong>
            </div>

            <div class="col-md-6">
                <p class="text-muted mb-1">Fecha de creación</p>
                <strong>${formatearFechaEncuestaAdmin(encuesta.fecha_creacion)}</strong>
            </div>

            <div class="col-md-6">
                <p class="text-muted mb-1">Fecha de respuesta</p>
                <strong>${formatearFechaEncuestaAdmin(encuesta.fecha_respuesta)}</strong>
            </div>
        </div>

        <hr>

        <div class="mb-3">
            <p class="text-muted mb-1">Estado</p>
            ${
                esRespondida
                    ? '<span class="badge bg-success">Respondida</span>'
                    : '<span class="badge bg-warning text-dark">Pendiente</span>'
            }
        </div>

        ${
            esRespondida
                ? `
                    <div class="row g-3 mb-3">
                        <div class="col-md-4">
                            <div class="border rounded p-3 h-100">
                                <p class="text-muted mb-1">Calificación general</p>
                                <h4 class="mb-0">
                                    ${mostrarCalificacion(encuesta.calificacion_general)}
                                </h4>
                            </div>
                        </div>

                        <div class="col-md-4">
                            <div class="border rounded p-3 h-100">
                                <p class="text-muted mb-1">Estado de bicicleta</p>
                                <h4 class="mb-0">
                                    ${mostrarCalificacion(encuesta.estado_bicicleta)}
                                </h4>
                            </div>
                        </div>

                        <div class="col-md-4">
                            <div class="border rounded p-3 h-100">
                                <p class="text-muted mb-1">Experiencia en estación</p>
                                <h4 class="mb-0">
                                    ${mostrarCalificacion(encuesta.experiencia_estacion)}
                                </h4>
                            </div>
                        </div>
                    </div>

                    <div class="mb-2">
                        <p class="text-muted mb-1">Comentario del usuario</p>
                        <div class="border rounded p-3">
                            ${
                                encuesta.comentario
                                    ? escaparTextoEncuestaAdmin(encuesta.comentario)
                                    : "Sin comentario"
                            }
                        </div>
                    </div>
                `
                : `
                    <div class="alert alert-warning mb-0">
                        Esta encuesta todavía no fue respondida.
                    </div>
                `
        }
    `;

    const modalElemento = document.getElementById(
        "modalDetalleEncuestaAdmin"
    );

    bootstrap.Modal.getOrCreateInstance(modalElemento).show();
}

// ============================================
// EVENTOS DE LA SECCIÓN ENCUESTAS
// ============================================

function inicializarEventosEncuestasAdmin() {
    const filtro = document.getElementById("filtroEstadoEncuestasAdmin");
    const cuerpo = document.getElementById("cuerpoEncuestasAdmin");

    if (filtro && !filtro.dataset.eventoInicializado) {
        filtro.addEventListener("change", renderizarEncuestasAdmin);
        filtro.dataset.eventoInicializado = "true";
    }

    if (cuerpo && !cuerpo.dataset.eventoInicializado) {
        cuerpo.addEventListener("click", event => {
            const boton = event.target.closest("[data-ver-encuesta]");

            if (!boton) return;

            mostrarDetalleEncuestaAdmin(
                boton.dataset.verEncuesta
            );
        });

        cuerpo.dataset.eventoInicializado = "true";
    }
}



// ============================================
// GESTIÓN DE USUARIOS - ADMINISTRADOR
// ============================================

let usuariosAdminCache = [];


// FORMATEAR FECHA
function formatearFechaUsuarioAdmin(fecha) {

    if (!fecha) return "No disponible";

    return new Date(fecha).toLocaleString("es-AR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });

}


// ESCAPAR TEXTO
function escaparTextoUsuarioAdmin(valor) {

    const elemento = document.createElement("span");
    elemento.textContent = valor ?? "";

    return elemento.innerHTML;

}


// ============================================
// CARGAR USUARIOS DESDE SUPABASE
// ============================================


async function cargarUsuariosAdmin() {
    const mensaje = document.getElementById("mensajeUsuariosAdmin");
    const tabla = document.getElementById("tablaUsuariosAdmin");

    if (!mensaje || !tabla) return;

    mensaje.textContent = "Cargando usuarios...";
    mensaje.classList.remove("d-none");
    tabla.classList.add("d-none");

    try {
        // Consultar perfiles
        const { data: usuarios, error: errorUsuarios } = await supabaseClient
            .from("profiles")
            .select("id, nombre, rol, fecha_registro")
            .order("fecha_registro", { ascending: false });

        if (errorUsuarios) throw errorUsuarios;

        // Consultar estado de membresía mediante RPC
        const { data: membresias, error: errorMembresias } =
            await supabaseClient.rpc("obtener_membresias_usuarios_admin");

        if (errorMembresias) throw errorMembresias;

        // Relacionar cada perfil con su estado de membresía
        const membresiasPorUsuario = new Map(
            (membresias ?? []).map(membresia => [
                membresia.usuario_id,
                membresia.membresia_activa
            ])
        );

        usuariosAdminCache = (usuarios ?? []).map(usuario => ({
            ...usuario,
            membresiaActiva: membresiasPorUsuario.get(usuario.id) ?? false
        }));

        actualizarIndicadoresUsuariosAdmin();
        renderizarUsuariosAdmin();

    } catch (error) {
        console.error("Error al cargar usuarios:", error);

        mensaje.textContent =
            "No se pudieron cargar los usuarios. Revisá la consola para más información.";

        mensaje.classList.remove("d-none");
        tabla.classList.add("d-none");
    }
}


// ============================================
// ACTUALIZAR INDICADORES
// ============================================

function actualizarIndicadoresUsuariosAdmin() {

    const total = usuariosAdminCache.length;

    const administradores = usuariosAdminCache.filter(
        usuario => usuario.rol === "admin"
    ).length;

    const usuariosComunes = usuariosAdminCache.filter(
        usuario => usuario.rol === "usuario"
    ).length;

    document.getElementById("totalPerfilesAdmin").textContent = total;

    document.getElementById("totalAdministradoresUsuariosAdmin").textContent =
        administradores;

    document.getElementById("totalUsuariosComunesListadoAdmin").textContent =
        usuariosComunes;

}


// ============================================
// RENDERIZAR TABLA Y APLICAR FILTRO
// ============================================

function renderizarUsuariosAdmin() {

    const cuerpo = document.getElementById("cuerpoUsuariosAdmin");
    const tabla = document.getElementById("tablaUsuariosAdmin");
    const mensaje = document.getElementById("mensajeUsuariosAdmin");
    const filtro = document.getElementById("filtroRolUsuariosAdmin");

    if (!cuerpo || !tabla || !mensaje || !filtro) return;

    const rolSeleccionado = filtro.value;

    const usuariosFiltrados = usuariosAdminCache.filter(usuario => {

        return rolSeleccionado === "todos" ||
               usuario.rol === rolSeleccionado;

    });

    cuerpo.innerHTML = "";

    if (usuariosFiltrados.length === 0) {

        tabla.classList.add("d-none");

        mensaje.textContent = usuariosAdminCache.length === 0
            ? "Todavía no hay usuarios registrados."
            : "No hay usuarios para el filtro seleccionado.";

        mensaje.classList.remove("d-none");

        return;

    }

    usuariosFiltrados.forEach(usuario => {

        const fila = document.createElement("tr");

        const rolHTML = usuario.rol === "admin"
            ? '<span class="badge bg-primary">Administrador</span>'
            : '<span class="badge bg-secondary">Usuario</span>';

        
        const membresiaHTML = usuario.membresiaActiva
        ? '<span class="badge bg-success">Activa</span>'
        : '<span class="badge bg-secondary">Inactiva</span>';

        fila.innerHTML = `
        <td>${escaparTextoUsuarioAdmin(usuario.nombre)}</td>
        <td>${rolHTML}</td>
        <td>${membresiaHTML}</td>
        <td>${formatearFechaUsuarioAdmin(usuario.fecha_registro)}</td>
        <td>
            <button type="button"
                class="btn btn-sm btn-outline-primary"
                data-ver-usuario="${escaparTextoUsuarioAdmin(usuario.id)}">
                Ver detalle
            </button>
        </td>
        `;


        cuerpo.appendChild(fila);

    });

    mensaje.classList.add("d-none");
    tabla.classList.remove("d-none");

}


// ============================================
// MOSTRAR DETALLE DEL USUARIO
// ============================================

function mostrarDetalleUsuarioAdmin(usuarioId) {

    const usuario = usuariosAdminCache.find(
        u => u.id === usuarioId
    );

    if (!usuario) return;

    const contenido = document.getElementById(
        "contenidoDetalleUsuarioAdmin"
    );

    if (!contenido) return;

    const rolTexto = usuario.rol === "admin"
        ? "Administrador"
        : "Usuario";

    contenido.innerHTML = `

        <div class="mb-3">
            <p class="text-muted mb-1">Nombre</p>
            <strong>${escaparTextoUsuarioAdmin(usuario.nombre)}</strong>
        </div>

        <div class="mb-3">
            <p class="text-muted mb-1">Rol</p>
            <strong>${rolTexto}</strong>
        </div>

        <div class="mb-3">
            <p class="text-muted mb-1">Membresía</p>
            <strong>${usuario.membresiaActiva ? "Activa" : "Inactiva"}</strong>
        </div>
        <div>
            <p class="text-muted mb-1">Fecha de registro</p>
            <strong>
                ${formatearFechaUsuarioAdmin(usuario.fecha_registro)}
            </strong>
        </div>

    `;

    bootstrap.Modal
        .getOrCreateInstance(
            document.getElementById("modalDetalleUsuarioAdmin")
        )
        .show();

}


// ============================================
// EVENTOS DE LA SECCIÓN USUARIOS
// ============================================

function inicializarEventosUsuariosAdmin() {

    const filtro = document.getElementById("filtroRolUsuariosAdmin");
    const cuerpo = document.getElementById("cuerpoUsuariosAdmin");

    if (filtro && !filtro.dataset.eventoInicializado) {

        filtro.addEventListener("change", renderizarUsuariosAdmin);

        filtro.dataset.eventoInicializado = "true";

    }

    if (cuerpo && !cuerpo.dataset.eventoInicializado) {

        cuerpo.addEventListener("click", event => {

            const boton = event.target.closest("[data-ver-usuario]");

            if (!boton) return;

            mostrarDetalleUsuarioAdmin(boton.dataset.verUsuario);

        });

        cuerpo.dataset.eventoInicializado = "true";

    }

}

// ============================================
// GESTIÓN DE MEMBRESÍAS - ADMINISTRADOR
// ============================================

let membresiasAdminCache = [];

// Formatear fechas
function formatearFechaMembresiaAdmin(fecha) {
    if (!fecha) return "No disponible";

    return new Date(fecha).toLocaleString("es-AR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

// Escapar texto para HTML
function escaparTextoMembresiaAdmin(valor) {
    const elemento = document.createElement("span");
    elemento.textContent = valor ?? "";
    return elemento.innerHTML;
}

// Cargar membresías
async function cargarMembresiasAdmin() {
    const mensaje = document.getElementById("mensajeMembresiasAdmin");
    const tabla = document.getElementById("tablaMembresiasAdmin");

    if (!mensaje || !tabla) return;

    mensaje.textContent = "Cargando membresías...";
    mensaje.classList.remove("d-none");
    tabla.classList.add("d-none");

    try {
        // Consultar suscripciones
        const { data: suscripciones, error: errorSuscripciones } =
            await supabaseClient
                .from("suscripciones")
                .select("id, usuario_id, fecha_inicio, fecha_fin, estado, creado_en, tipo_plan")
                .order("creado_en", { ascending: false });

        if (errorSuscripciones) throw errorSuscripciones;

        // Obtener usuarios relacionados
        const usuarioIds = [
            ...new Set((suscripciones ?? []).map(s => s.usuario_id))
        ];

        let usuarios = [];

        if (usuarioIds.length > 0) {
            const { data, error } = await supabaseClient
                .from("profiles")
                .select("id, nombre")
                .in("id", usuarioIds);

            if (error) throw error;
            usuarios = data ?? [];
        }

        // Crear mapa de usuarios
        const usuariosPorId = new Map(
            usuarios.map(usuario => [usuario.id, usuario.nombre])
        );

        // Enriquecer suscripciones
        const ahora = new Date();

        membresiasAdminCache = (suscripciones ?? []).map(suscripcion => {
            const fechaInicio = suscripcion.fecha_inicio
                ? new Date(suscripcion.fecha_inicio)
                : null;

            const fechaFin = suscripcion.fecha_fin
                ? new Date(suscripcion.fecha_fin)
                : null;

            const vigentePorFechas =
                fechaInicio !== null &&
                fechaFin !== null &&
                fechaInicio <= ahora &&
                fechaFin > ahora;

            return {
                ...suscripcion,
                nombreUsuario: usuariosPorId.get(suscripcion.usuario_id)
                    ?? "Usuario no disponible",
                vigentePorFechas:
                    suscripcion.estado === "activa" && vigentePorFechas
            };
        });

        actualizarIndicadoresMembresiasAdmin();
        renderizarMembresiasAdmin();

    } catch (error) {
        console.error("Error al cargar membresías:", error);

        mensaje.textContent =
            "No se pudieron cargar las membresías. Revisá la consola para más información.";

        mensaje.classList.remove("d-none");
        tabla.classList.add("d-none");
    }
}

// Actualizar indicadores
function actualizarIndicadoresMembresiasAdmin() {
    const total = membresiasAdminCache.length;

    const activas = membresiasAdminCache.filter(
        m => m.estado === "activa"
    ).length;

    const pendientes = membresiasAdminCache.filter(
        m => m.estado === "pendiente"
    ).length;

    const vencidas = membresiasAdminCache.filter(
        m => m.estado === "vencida"
    ).length;

    const canceladas = membresiasAdminCache.filter(
        m => m.estado === "cancelada"
    ).length;

    document.getElementById("totalMembresiasAdmin").textContent = total;
    document.getElementById("membresiasActivasAdmin").textContent = activas;
    document.getElementById("membresiasPendientesAdmin").textContent = pendientes;
    document.getElementById("membresiasVencidasAdmin").textContent = vencidas;
    document.getElementById("membresiasCanceladasAdmin").textContent = canceladas;
}

// Renderizar tabla
function renderizarMembresiasAdmin() {
    const cuerpo = document.getElementById("cuerpoMembresiasAdmin");
    const tabla = document.getElementById("tablaMembresiasAdmin");
    const mensaje = document.getElementById("mensajeMembresiasAdmin");

    const filtroEstado = document.getElementById("filtroEstadoMembresiasAdmin");
    const filtroPlan = document.getElementById("filtroPlanMembresiasAdmin");

    if (!cuerpo || !tabla || !mensaje || !filtroEstado || !filtroPlan) return;

    const estadoSeleccionado = filtroEstado.value;
    const planSeleccionado = filtroPlan.value;

    const membresiasFiltradas = membresiasAdminCache.filter(membresia => {
        const coincideEstado =
            estadoSeleccionado === "todos" ||
            membresia.estado === estadoSeleccionado;

        const coincidePlan =
            planSeleccionado === "todos" ||
            membresia.tipo_plan === planSeleccionado;

        return coincideEstado && coincidePlan;
    });

    cuerpo.innerHTML = "";

    if (membresiasFiltradas.length === 0) {
        tabla.classList.add("d-none");

        mensaje.textContent = membresiasAdminCache.length === 0
            ? "Todavía no hay membresías registradas."
            : "No hay membresías para los filtros seleccionados.";

        mensaje.classList.remove("d-none");
        return;
    }

    membresiasFiltradas.forEach(membresia => {
        const fila = document.createElement("tr");

        const estados = {
            activa: {
                texto: "Activa",
                clase: "bg-success"
            },
            pendiente: {
                texto: "Pendiente",
                clase: "bg-warning text-dark"
            },
            vencida: {
                texto: "Vencida",
                clase: "bg-secondary"
            },
            cancelada: {
                texto: "Cancelada",
                clase: "bg-danger"
            }
        };

        const estado = estados[membresia.estado] ?? {
            texto: membresia.estado,
            clase: "bg-secondary"
        };

        const planTexto = membresia.tipo_plan
            ? membresia.tipo_plan.charAt(0).toUpperCase() +
              membresia.tipo_plan.slice(1)
            : "No disponible";

        const vigenciaHTML = membresia.vigentePorFechas
            ? '<span class="badge bg-success">Vigente</span>'
            : '<span class="badge bg-secondary">No vigente</span>';

        fila.innerHTML = `
            <td>${escaparTextoMembresiaAdmin(membresia.nombreUsuario)}</td>
            <td>${escaparTextoMembresiaAdmin(planTexto)}</td>
            <td>
                <span class="badge ${estado.clase}">
                    ${escaparTextoMembresiaAdmin(estado.texto)}
                </span>
            </td>
            <td>${formatearFechaMembresiaAdmin(membresia.fecha_inicio)}</td>
            <td>${formatearFechaMembresiaAdmin(membresia.fecha_fin)}</td>
            <td>${vigenciaHTML}</td>
            <td>
                <button
                    type="button"
                    class="btn btn-sm btn-outline-primary"
                    data-ver-membresia="${membresia.id}">
                    Ver detalle
                </button>
            </td>
        `;

        cuerpo.appendChild(fila);
    });

    mensaje.classList.add("d-none");
    tabla.classList.remove("d-none");
}

// Mostrar detalle de membresía
function mostrarDetalleMembresiaAdmin(membresiaId) {
    const membresia = membresiasAdminCache.find(
        m => String(m.id) === String(membresiaId)
    );

    if (!membresia) return;

    const contenido = document.getElementById(
        "contenidoDetalleMembresiaAdmin"
    );

    if (!contenido) return;

    const estados = {
        activa: "Activa",
        pendiente: "Pendiente",
        vencida: "Vencida",
        cancelada: "Cancelada"
    };

    const planTexto = membresia.tipo_plan
        ? membresia.tipo_plan.charAt(0).toUpperCase() +
          membresia.tipo_plan.slice(1)
        : "No disponible";

    const estadoTexto = estados[membresia.estado] ?? membresia.estado;

    const duracion = membresia.tipo_plan === "quincenal"
        ? "15 días"
        : membresia.tipo_plan === "mensual"
            ? "30 días"
            : "No disponible";

    contenido.innerHTML = `
        <div class="mb-3">
            <p class="text-muted mb-1">Usuario</p>
            <strong>${escaparTextoMembresiaAdmin(membresia.nombreUsuario)}</strong>
        </div>

        <div class="mb-3">
            <p class="text-muted mb-1">Tipo de plan</p>
            <strong>${escaparTextoMembresiaAdmin(planTexto)}</strong>
        </div>

        <div class="mb-3">
            <p class="text-muted mb-1">Estado</p>
            <strong>${escaparTextoMembresiaAdmin(estadoTexto)}</strong>
        </div>

        <div class="mb-3">
            <p class="text-muted mb-1">Duración</p>
            <strong>${duracion}</strong>
        </div>

        <div class="mb-3">
            <p class="text-muted mb-1">Fecha de creación</p>
            <strong>${formatearFechaMembresiaAdmin(membresia.creado_en)}</strong>
        </div>

        <div class="mb-3">
            <p class="text-muted mb-1">Fecha de inicio</p>
            <strong>${formatearFechaMembresiaAdmin(membresia.fecha_inicio)}</strong>
        </div>

        <div>
            <p class="text-muted mb-1">Fecha de vencimiento</p>
            <strong>${formatearFechaMembresiaAdmin(membresia.fecha_fin)}</strong>
        </div>
    `;

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("modalDetalleMembresiaAdmin")
    ).show();
}

// Inicializar eventos
function inicializarEventosMembresiasAdmin() {
    const filtroEstado = document.getElementById("filtroEstadoMembresiasAdmin");
    const filtroPlan = document.getElementById("filtroPlanMembresiasAdmin");
    const cuerpo = document.getElementById("cuerpoMembresiasAdmin");

    if (filtroEstado && !filtroEstado.dataset.eventoInicializado) {
        filtroEstado.addEventListener("change", renderizarMembresiasAdmin);
        filtroEstado.dataset.eventoInicializado = "true";
    }

    if (filtroPlan && !filtroPlan.dataset.eventoInicializado) {
        filtroPlan.addEventListener("change", renderizarMembresiasAdmin);
        filtroPlan.dataset.eventoInicializado = "true";
    }

    if (cuerpo && !cuerpo.dataset.eventoInicializado) {
        cuerpo.addEventListener("click", event => {
            const boton = event.target.closest("[data-ver-membresia]");

            if (!boton) return;

            mostrarDetalleMembresiaAdmin(
                boton.dataset.verMembresia
            );
        });

        cuerpo.dataset.eventoInicializado = "true";
    }
}

// ============================================
// GESTIÓN DE BICICLETAS - ADMINISTRADOR
// ============================================

let bicicletasAdminCache = [];
let estacionesBicicletasAdminCache = [];

// Escapar texto para HTML
function escaparTextoBicicletaAdmin(valor) {
    const elemento = document.createElement("span");
    elemento.textContent = valor ?? "";
    return elemento.innerHTML;
}

// Cargar bicicletas y estaciones
async function cargarBicicletasAdmin() {
    const mensaje = document.getElementById("mensajeBicicletasAdmin");
    const tabla = document.getElementById("tablaBicicletasAdmin");

    if (!mensaje || !tabla) return;

    mensaje.textContent = "Cargando bicicletas...";
    mensaje.classList.remove("d-none");
    tabla.classList.add("d-none");

    try {
        const [
            { data: bicicletas, error: errorBicicletas },
            { data: estaciones, error: errorEstaciones }
        ] = await Promise.all([
            supabaseClient
                .from("bicicletas")
                .select("id, codigo, estado, estacion_id, qr_codigo")
                .order("codigo", { ascending: true }),

            supabaseClient
                .from("estaciones")
                .select("id, nombre")
                .order("nombre", { ascending: true })
        ]);

        if (errorBicicletas) throw errorBicicletas;
        if (errorEstaciones) throw errorEstaciones;

        estacionesBicicletasAdminCache = estaciones ?? [];

        const estacionesPorId = new Map(
            estacionesBicicletasAdminCache.map(estacion => [
                String(estacion.id),
                estacion.nombre
            ])
        );

        bicicletasAdminCache = (bicicletas ?? []).map(bicicleta => ({
            ...bicicleta,
            nombreEstacion: bicicleta.estacion_id !== null
                ? estacionesPorId.get(String(bicicleta.estacion_id))
                    ?? "Estación no disponible"
                : bicicleta.estado === "alquilada"
                    ? "En circulación"
                    : "Sin estación asignada"
        }));

        cargarFiltroEstacionesBicicletasAdmin();
        actualizarIndicadoresBicicletasAdmin();
        renderizarBicicletasAdmin();

    } catch (error) {
        console.error("Error al cargar bicicletas:", error);

        mensaje.textContent =
            "No se pudieron cargar las bicicletas. Revisá la consola para más información.";

        mensaje.classList.remove("d-none");
        tabla.classList.add("d-none");
    }
}

// Cargar opciones del filtro de estaciones
function cargarFiltroEstacionesBicicletasAdmin() {
    const filtro = document.getElementById(
        "filtroEstacionBicicletasAdmin"
    );

    if (!filtro) return;

    const valorAnterior = filtro.value;

    filtro.innerHTML = `
        <option value="todas">Todas las estaciones</option>
    `;

    estacionesBicicletasAdminCache.forEach(estacion => {
        const opcion = document.createElement("option");
        opcion.value = String(estacion.id);
        opcion.textContent = estacion.nombre;
        filtro.appendChild(opcion);
    });

    if (
        valorAnterior === "todas" ||
        estacionesBicicletasAdminCache.some(
            estacion => String(estacion.id) === valorAnterior
        )
    ) {
        filtro.value = valorAnterior;
    } else {
        filtro.value = "todas";
    }
}

// Actualizar indicadores
function actualizarIndicadoresBicicletasAdmin() {
    const total = bicicletasAdminCache.length;

    const disponibles = bicicletasAdminCache.filter(
        bicicleta => bicicleta.estado === "disponible"
    ).length;

    const alquiladas = bicicletasAdminCache.filter(
        bicicleta => bicicleta.estado === "alquilada"
    ).length;

    const mantenimiento = bicicletasAdminCache.filter(
        bicicleta => bicicleta.estado === "mantenimiento"
    ).length;

    document.getElementById(
        "totalBicicletasListadoAdmin"
    ).textContent = total;

    document.getElementById(
        "bicicletasDisponiblesListadoAdmin"
    ).textContent = disponibles;

    document.getElementById(
        "bicicletasAlquiladasListadoAdmin"
    ).textContent = alquiladas;

    document.getElementById(
        "bicicletasMantenimientoListadoAdmin"
    ).textContent = mantenimiento;
}

// Renderizar tabla
function renderizarBicicletasAdmin() {
    const cuerpo = document.getElementById("cuerpoBicicletasAdmin");
    const tabla = document.getElementById("tablaBicicletasAdmin");
    const mensaje = document.getElementById("mensajeBicicletasAdmin");
    const cantidad = document.getElementById(
        "cantidadBicicletasListadoAdmin"
    );

    const filtroEstado = document.getElementById(
        "filtroEstadoBicicletasAdmin"
    );

    const filtroEstacion = document.getElementById(
        "filtroEstacionBicicletasAdmin"
    );

    if (
        !cuerpo || !tabla || !mensaje || !cantidad ||
        !filtroEstado || !filtroEstacion
    ) return;

    const estadoSeleccionado = filtroEstado.value;
    const estacionSeleccionada = filtroEstacion.value;

    const bicicletasFiltradas = bicicletasAdminCache.filter(bicicleta => {
        const coincideEstado =
            estadoSeleccionado === "todos" ||
            bicicleta.estado === estadoSeleccionado;

        const coincideEstacion =
            estacionSeleccionada === "todas" ||
            String(bicicleta.estacion_id) === estacionSeleccionada;

        return coincideEstado && coincideEstacion;
    });

    cuerpo.innerHTML = "";

    cantidad.textContent =
        `${bicicletasFiltradas.length} registros`;

    if (bicicletasFiltradas.length === 0) {
        tabla.classList.add("d-none");

        mensaje.textContent = bicicletasAdminCache.length === 0
            ? "Todavía no hay bicicletas registradas."
            : "No hay bicicletas para los filtros seleccionados.";

        mensaje.classList.remove("d-none");
        return;
    }

    const estados = {
        disponible: {
            texto: "Disponible",
            clase: "bg-success"
        },
        alquilada: {
            texto: "Alquilada",
            clase: "bg-info text-dark"
        },
        mantenimiento: {
            texto: "En mantenimiento",
            clase: "bg-warning text-dark"
        }
    };

    bicicletasFiltradas.forEach(bicicleta => {
        const estado = estados[bicicleta.estado] ?? {
            texto: bicicleta.estado,
            clase: "bg-secondary"
        };

        const fila = document.createElement("tr");

        fila.innerHTML = `
            <td>
                <strong>${escaparTextoBicicletaAdmin(bicicleta.codigo)}</strong>
            </td>

            <td>
                <span class="badge ${estado.clase}">
                    ${escaparTextoBicicletaAdmin(estado.texto)}
                </span>
            </td>

            <td>
                ${escaparTextoBicicletaAdmin(bicicleta.nombreEstacion)}
            </td>

            <td class="text-center">
                <button
                    type="button"
                    class="btn btn-sm btn-outline-primary"
                    data-ver-bicicleta="${bicicleta.id}">
                    Ver detalle
                </button>
            </td>
        `;

        cuerpo.appendChild(fila);
    });

    mensaje.classList.add("d-none");
    tabla.classList.remove("d-none");
}

// Mostrar detalle de bicicleta
function mostrarDetalleBicicletaAdmin(bicicletaId) {
    const bicicleta = bicicletasAdminCache.find(
        b => String(b.id) === String(bicicletaId)
    );

    if (!bicicleta) return;

    const contenido = document.getElementById(
        "contenidoDetalleBicicletaAdmin"
    );

    if (!contenido) return;

    const estados = {
        disponible: "Disponible",
        alquilada: "Alquilada",
        mantenimiento: "En mantenimiento"
    };

    const estadoTexto = estados[bicicleta.estado]
        ?? bicicleta.estado;

    contenido.innerHTML = `
        <div class="mb-3">
            <p class="text-muted mb-1">Código</p>
            <strong>${escaparTextoBicicletaAdmin(bicicleta.codigo)}</strong>
        </div>

        <div class="mb-3">
            <p class="text-muted mb-1">Estado</p>
            <strong>${escaparTextoBicicletaAdmin(estadoTexto)}</strong>
        </div>

        <div class="mb-3">
            <p class="text-muted mb-1">Estación asignada</p>
            <strong>${escaparTextoBicicletaAdmin(bicicleta.nombreEstacion)}</strong>
        </div>

        <div>
            <p class="text-muted mb-1">Identificador QR</p>
            <code class="text-break">
                ${escaparTextoBicicletaAdmin(
                    bicicleta.qr_codigo ?? "No disponible"
                )}
            </code>
        </div>
    `;

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("modalDetalleBicicletaAdmin")
    ).show();
}

// Inicializar eventos
function inicializarEventosBicicletasAdmin() {
    const filtroEstado = document.getElementById(
        "filtroEstadoBicicletasAdmin"
    );

    const filtroEstacion = document.getElementById(
        "filtroEstacionBicicletasAdmin"
    );

    const cuerpo = document.getElementById(
        "cuerpoBicicletasAdmin"
    );

    if (filtroEstado && !filtroEstado.dataset.eventoInicializado) {
        filtroEstado.addEventListener(
            "change",
            renderizarBicicletasAdmin
        );

        filtroEstado.dataset.eventoInicializado = "true";
    }

    if (filtroEstacion && !filtroEstacion.dataset.eventoInicializado) {
        filtroEstacion.addEventListener(
            "change",
            renderizarBicicletasAdmin
        );

        filtroEstacion.dataset.eventoInicializado = "true";
    }

    if (cuerpo && !cuerpo.dataset.eventoInicializado) {
        cuerpo.addEventListener("click", event => {
            const boton = event.target.closest("[data-ver-bicicleta]");

            if (!boton) return;

            mostrarDetalleBicicletaAdmin(
                boton.dataset.verBicicleta
            );
        });

        cuerpo.dataset.eventoInicializado = "true";
    }
}


// =====================================================
// GESTIÓN DE ESTACIONES - PANEL ADMINISTRATIVO
// =====================================================

let estacionesAdminCache = [];
let bicicletasEstacionesAdminCache = [];
let eventosEstacionesAdminInicializados = false;


// ESCAPAR TEXTO PARA HTML
function escaparTextoEstacionAdmin(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caracter]);
}


// CARGAR ESTACIONES DESDE SUPABASE
async function cargarEstacionesAdmin() {

    const mensaje = document.getElementById("mensajeEstacionesAdmin");
    const tabla = document.getElementById("tablaEstacionesAdmin");

    mensaje.classList.remove("d-none", "alert-danger");
    mensaje.classList.add("alert-info");
    mensaje.textContent = "Cargando estaciones...";

    tabla.classList.add("d-none");

    try {

        const [resultadoEstaciones, resultadoBicicletas] = await Promise.all([

            supabaseClient
                .from("estaciones")
                .select(`
                    id,
                    nombre,
                    activa,
                    bicis_disponibles,
                    capacidad_maxima,
                    latitud,
                    longitud
                `)
                .order("nombre", { ascending: true }),

            supabaseClient
                .from("bicicletas")
                .select("id, estacion_id, estado")

        ]);

        if (resultadoEstaciones.error) {
            throw resultadoEstaciones.error;
        }

        if (resultadoBicicletas.error) {
            throw resultadoBicicletas.error;
        }

        estacionesAdminCache = resultadoEstaciones.data ?? [];
        bicicletasEstacionesAdminCache = resultadoBicicletas.data ?? [];

        actualizarIndicadoresEstacionesAdmin();

        mensaje.classList.add("d-none");
        
        renderizarEstacionesAdmin();

    } catch (error) {

        console.error("Error al cargar estaciones:", error);

        mensaje.classList.remove("d-none", "alert-info");
        mensaje.classList.add("alert-danger");
        mensaje.textContent = "No se pudieron cargar las estaciones.";

    }
}


// ACTUALIZAR INDICADORES
function actualizarIndicadoresEstacionesAdmin() {

    const total = estacionesAdminCache.length;

    const activas = estacionesAdminCache.filter(
        estacion => estacion.activa === true
    ).length;

    const disponibles = estacionesAdminCache.reduce(
        (total, estacion) => total + Number(estacion.bicis_disponibles ?? 0),
        0
    );

    const capacidad = estacionesAdminCache.reduce(
        (total, estacion) => total + Number(estacion.capacidad_maxima ?? 0),
        0
    );

    document.getElementById("totalEstacionesListadoAdmin").textContent = total;

    document.getElementById("estacionesActivasListadoAdmin").textContent = activas;

    document.getElementById("bicicletasDisponiblesEstacionesAdmin").textContent = disponibles;

    document.getElementById("capacidadTotalEstacionesAdmin").textContent = capacidad;

}


// CALCULAR BICICLETAS ASIGNADAS A UNA ESTACIÓN
function contarBicicletasAsignadasEstacionAdmin(estacionId) {

    return bicicletasEstacionesAdminCache.filter(
        bicicleta => Number(bicicleta.estacion_id) === Number(estacionId)
    ).length;

}


// RENDERIZAR LISTADO
function renderizarEstacionesAdmin() {

    const cuerpo = document.getElementById("cuerpoEstacionesAdmin");
    const tabla = document.getElementById("tablaEstacionesAdmin");
    const mensaje = document.getElementById("mensajeEstacionesAdmin");
    const cantidad = document.getElementById("cantidadEstacionesListadoAdmin");

    const filtro = document.getElementById("filtroEstadoEstacionesAdmin").value;

    let estacionesFiltradas = [...estacionesAdminCache];

    if (filtro === "activas") {
        estacionesFiltradas = estacionesFiltradas.filter(
            estacion => estacion.activa === true
        );
    }

    if (filtro === "inactivas") {
        estacionesFiltradas = estacionesFiltradas.filter(
            estacion => estacion.activa === false
        );
    }

    cantidad.textContent = `${estacionesFiltradas.length} registros`;

    if (estacionesFiltradas.length === 0) {

        tabla.classList.add("d-none");

        mensaje.classList.remove("d-none", "alert-danger");
        mensaje.classList.add("alert-info");
        mensaje.textContent = "No hay estaciones para el filtro seleccionado.";

        return;
    }

    mensaje.classList.add("d-none");

    cuerpo.innerHTML = estacionesFiltradas.map(estacion => {

        const bicicletasAsignadas =
            contarBicicletasAsignadasEstacionAdmin(estacion.id);

        const capacidad = Number(estacion.capacidad_maxima ?? 0);

        const disponibles = Number(estacion.bicis_disponibles ?? 0);

        const ocupacion = capacidad > 0
            ? (bicicletasAsignadas / capacidad) * 100
            : 0;

        const estado = estacion.activa === true;

        return `
            <tr>

                <td>
                    <strong>${escaparTextoEstacionAdmin(estacion.nombre)}</strong>
                </td>

                <td>
                    <span class="badge ${estado ? "bg-success" : "bg-secondary"}">
                        ${estado ? "Activa" : "Inactiva"}
                    </span>
                </td>

                <td>${disponibles}</td>

                <td>${capacidad}</td>

                <td>
                    <div class="d-flex align-items-center gap-2">
                        <div class="progress flex-grow-1" style="height: 8px;">
                            <div
                                class="progress-bar"
                                role="progressbar"
                                style="width: ${Math.min(ocupacion, 100)}%;"
                                aria-valuenow="${ocupacion.toFixed(1)}"
                                aria-valuemin="0"
                                aria-valuemax="100">
                            </div>
                        </div>

                        <small class="text-muted">
                            ${ocupacion.toFixed(1)}%
                        </small>
                    </div>
                </td>

                <td class="text-center">
                    <button
                        type="button"
                        class="btn btn-sm btn-outline-primary"
                        data-ver-estacion-admin="${estacion.id}">

                        <i class="bi bi-eye me-1"></i>
                        Ver detalle

                    </button>
                </td>

            </tr>
        `;

    }).join("");

    tabla.classList.remove("d-none");

}


// MOSTRAR DETALLE DE ESTACIÓN
function mostrarDetalleEstacionAdmin(estacionId) {

    const estacion = estacionesAdminCache.find(
        item => Number(item.id) === Number(estacionId)
    );

    if (!estacion) {
        return;
    }

    const bicicletasAsignadas =
        contarBicicletasAsignadasEstacionAdmin(estacion.id);

    const capacidad = Number(estacion.capacidad_maxima ?? 0);

    const disponibles = Number(estacion.bicis_disponibles ?? 0);

    const ocupacion = capacidad > 0
        ? (bicicletasAsignadas / capacidad) * 100
        : 0;

    const estado = estacion.activa === true;

    const contenido = document.getElementById(
        "contenidoDetalleEstacionAdmin"
    );

    contenido.innerHTML = `

        <div class="mb-3">
            <small class="text-muted">Nombre de la estación</small>
            <p class="fw-bold mb-0">
                ${escaparTextoEstacionAdmin(estacion.nombre)}
            </p>
        </div>

        <div class="mb-3">
            <small class="text-muted">Estado</small>
            <p class="mb-0">
                <span class="badge ${estado ? "bg-success" : "bg-secondary"}">
                    ${estado ? "Activa" : "Inactiva"}
                </span>
            </p>
        </div>

        <div class="mb-3">
            <small class="text-muted">Bicicletas disponibles</small>
            <p class="fw-semibold mb-0">${disponibles}</p>
        </div>

        <div class="mb-3">
            <small class="text-muted">Bicicletas asignadas (incluye mantenimiento)</small>
            <p class="fw-semibold mb-0">${bicicletasAsignadas}</p>
        </div>

        <div class="mb-3">
            <small class="text-muted">Capacidad máxima</small>
            <p class="fw-semibold mb-0">${capacidad}</p>
        </div>

        <div class="mb-3">
            <small class="text-muted">Ocupación</small>
            <p class="fw-semibold mb-0">${ocupacion.toFixed(1)}%</p>
        </div>

        <hr>

        <div class="mb-3">
            <small class="text-muted">Latitud</small>
            <p class="mb-0">${escaparTextoEstacionAdmin(estacion.latitud)}</p>
        </div>

        <div>
            <small class="text-muted">Longitud</small>
            <p class="mb-0">${escaparTextoEstacionAdmin(estacion.longitud)}</p>
        </div>

    `;

    const modal = bootstrap.Modal.getOrCreateInstance(
        document.getElementById("modalDetalleEstacionAdmin")
    );

    modal.show();

}


// INICIALIZAR EVENTOS
function inicializarEventosEstacionesAdmin() {

    if (eventosEstacionesAdminInicializados) {
        return;
    }

    const filtro = document.getElementById("filtroEstadoEstacionesAdmin");

    filtro.addEventListener("change", renderizarEstacionesAdmin);

    const cuerpo = document.getElementById("cuerpoEstacionesAdmin");

    cuerpo.addEventListener("click", function (event) {

        const boton = event.target.closest("[data-ver-estacion-admin]");

        if (!boton) {
            return;
        }

        const estacionId = boton.dataset.verEstacionAdmin;

        mostrarDetalleEstacionAdmin(estacionId);

    });

    eventosEstacionesAdminInicializados = true;

}


// ==========================================
// HISTORIAL DE VIAJES - PANEL ADMINISTRADOR
// ==========================================

let viajesAdminCache = [];
let eventosViajesAdminInicializados = false;

function escaparHTMLViajesAdmin(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => {
        const entidades = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entidades[caracter];
    });
}

function formatearFechaViajeAdmin(fecha) {
    if (!fecha) return "No disponible";

    const fechaObjeto = new Date(fecha);

    if (Number.isNaN(fechaObjeto.getTime())) {
        return "No disponible";
    }

    return fechaObjeto.toLocaleString("es-AR", {
        dateStyle: "short",
        timeStyle: "short"
    });
}

function formatearDuracionViajeAdmin(segundos) {
    const totalSegundos = Number(segundos);

    if (!Number.isFinite(totalSegundos) || totalSegundos < 0) {
        return "No disponible";
    }

    const horas = Math.floor(totalSegundos / 3600);
    const minutos = Math.floor((totalSegundos % 3600) / 60);
    const segundosRestantes = totalSegundos % 60;

    if (horas > 0) {
        return `${horas} h ${minutos} min`;
    }

    if (minutos > 0) {
        return `${minutos} min`;
    }

    return `${segundosRestantes} seg`;
}

function obtenerFechaLocalViajeAdmin(fecha) {
    if (!fecha) return "";

    const fechaObjeto = new Date(fecha);

    if (Number.isNaN(fechaObjeto.getTime())) {
        return "";
    }

    const anio = fechaObjeto.getFullYear();
    const mes = String(fechaObjeto.getMonth() + 1).padStart(2, "0");
    const dia = String(fechaObjeto.getDate()).padStart(2, "0");

    return `${anio}-${mes}-${dia}`;
}

function obtenerEtiquetaEstadoViajeAdmin(estado) {
    const etiquetas = {
        finalizado: "Finalizado",
        en_curso: "En curso",
        activo: "En curso",
        pendiente: "Pendiente",
        cancelado: "Cancelado"
    };

    return etiquetas[estado] ||
        String(estado || "Sin estado")
            .replaceAll("_", " ")
            .replace(/^./, letra => letra.toUpperCase());
}

function obtenerClaseEstadoViajeAdmin(estado) {
    const clases = {
        finalizado: "bg-success",
        en_curso: "bg-info text-dark",
        activo: "bg-info text-dark",
        pendiente: "bg-warning text-dark",
        cancelado: "bg-secondary"
    };

    return clases[estado] || "bg-secondary";
}

function mostrarMensajeViajesAdmin(mensaje, tipo = "info") {
    const elemento = document.getElementById("mensajeViajesAdmin");

    if (!elemento) return;

    elemento.textContent = mensaje;
    elemento.className = `alert alert-${tipo}`;
}

function ocultarMensajeViajesAdmin() {
    const elemento = document.getElementById("mensajeViajesAdmin");

    if (!elemento) return;

    elemento.classList.add("d-none");
}

async function cargarViajesAdmin() {
    const tabla = document.getElementById("tablaViajesAdmin");
    const cuerpo = document.getElementById("cuerpoViajesAdmin");

    if (!tabla || !cuerpo) return;

    tabla.classList.add("d-none");
    cuerpo.innerHTML = "";

    mostrarMensajeViajesAdmin("Cargando historial de viajes...");

    try {
        const [
            respuestaViajes,
            respuestaUsuarios,
            respuestaBicicletas,
            respuestaEstaciones
        ] = await Promise.all([
            supabaseClient
                .from("viajes")
                .select("*")
                .order("inicio", { ascending: false }),

            supabaseClient
                .from("profiles")
                .select("id,nombre"),

            supabaseClient
                .from("bicicletas")
                .select("id,codigo"),

            supabaseClient
                .from("estaciones")
                .select("id,nombre")
        ]);

        if (respuestaViajes.error) throw respuestaViajes.error;
        if (respuestaUsuarios.error) throw respuestaUsuarios.error;
        if (respuestaBicicletas.error) throw respuestaBicicletas.error;
        if (respuestaEstaciones.error) throw respuestaEstaciones.error;

        const usuariosPorId = new Map(
            (respuestaUsuarios.data || []).map(usuario => [
                String(usuario.id),
                usuario.nombre
            ])
        );

        const bicicletasPorId = new Map(
            (respuestaBicicletas.data || []).map(bicicleta => [
                String(bicicleta.id),
                bicicleta.codigo
            ])
        );

        const estacionesPorId = new Map(
            (respuestaEstaciones.data || []).map(estacion => [
                String(estacion.id),
                estacion.nombre
            ])
        );

        viajesAdminCache = (respuestaViajes.data || []).map(viaje => ({
            ...viaje,
            nombreUsuario:
                usuariosPorId.get(String(viaje.usuario_id)) ||
                "Usuario no disponible",

            codigoBicicleta:
                bicicletasPorId.get(String(viaje.bicicleta_id)) ||
                "No disponible",

            nombreEstacionOrigen:
                estacionesPorId.get(String(viaje.estacion_origen_id)) ||
                "No disponible",

            nombreEstacionDestino:
                estacionesPorId.get(String(viaje.estacion_destino_id)) ||
                "No disponible"
        }));

        actualizarIndicadoresViajesAdmin();
        cargarUsuariosFiltroViajesAdmin();
        cargarEstadosFiltroViajesAdmin();
        inicializarEventosViajesAdmin();
        renderizarViajesAdmin();

    } catch (error) {
        console.error("Error al cargar el historial de viajes:", error);

        mostrarMensajeViajesAdmin(
            "No fue posible cargar el historial de viajes. Verificá la conexión y los permisos de consulta.",
            "danger"
        );
    }
}

function actualizarIndicadoresViajesAdmin() {
    const total = viajesAdminCache.length;

    const finalizados = viajesAdminCache.filter(
        viaje => viaje.estado === "finalizado"
    ).length;

    const kilometros = viajesAdminCache.reduce(
        (total, viaje) => total + (Number(viaje.km) || 0),
        0
    );

    const segundos = viajesAdminCache.reduce(
        (total, viaje) => total + (Number(viaje.duracion_segundos) || 0),
        0
    );

    const elementoTotal = document.getElementById("totalViajesAdmin");
    const elementoFinalizados = document.getElementById("viajesFinalizadosAdmin");
    const elementoKilometros = document.getElementById("kilometrosViajesAdmin");
    const elementoDuracion = document.getElementById("duracionTotalViajesAdmin");

    if (elementoTotal) elementoTotal.textContent = total;
    if (elementoFinalizados) elementoFinalizados.textContent = finalizados;

    if (elementoKilometros) {
        elementoKilometros.textContent =
            `${kilometros.toLocaleString("es-AR", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            })} km`;
    }

    if (elementoDuracion) {
        const horas = Math.floor(segundos / 3600);
        const minutos = Math.floor((segundos % 3600) / 60);

        elementoDuracion.textContent = `${horas} h ${minutos} min`;
    }
}

function cargarUsuariosFiltroViajesAdmin() {
    const filtro = document.getElementById("filtroUsuarioViajesAdmin");

    if (!filtro) return;

    const seleccionActual = filtro.value;

    const usuarios = new Map();

    viajesAdminCache.forEach(viaje => {
        if (viaje.usuario_id) {
            usuarios.set(String(viaje.usuario_id), viaje.nombreUsuario);
        }
    });

    const usuariosOrdenados = Array.from(usuarios.entries())
        .sort((a, b) => a[1].localeCompare(b[1], "es"));

    filtro.innerHTML = '<option value="todos">Todos los usuarios</option>';

    usuariosOrdenados.forEach(([id, nombre]) => {
        const opcion = document.createElement("option");
        opcion.value = id;
        opcion.textContent = nombre;
        filtro.appendChild(opcion);
    });

    if (usuarios.has(seleccionActual)) {
        filtro.value = seleccionActual;
    }
}

function cargarEstadosFiltroViajesAdmin() {
    const filtro = document.getElementById("filtroEstadoViajesAdmin");

    if (!filtro) return;

    const seleccionActual = filtro.value;

    const estados = [...new Set(
        viajesAdminCache
            .map(viaje => viaje.estado)
            .filter(Boolean)
    )].sort();

    filtro.innerHTML = '<option value="todos">Todos los estados</option>';

    estados.forEach(estado => {
        const opcion = document.createElement("option");
        opcion.value = estado;
        opcion.textContent = obtenerEtiquetaEstadoViajeAdmin(estado);
        filtro.appendChild(opcion);
    });

    if (estados.includes(seleccionActual)) {
        filtro.value = seleccionActual;
    }
}

function inicializarEventosViajesAdmin() {
    if (eventosViajesAdminInicializados) return;

    const filtros = [
        "filtroUsuarioViajesAdmin",
        "filtroEstadoViajesAdmin",
        "filtroPlanViajesAdmin",
        "fechaDesdeViajesAdmin",
        "fechaHastaViajesAdmin"
    ];

    filtros.forEach(id => {
        const elemento = document.getElementById(id);

        if (elemento) {
            elemento.addEventListener("change", renderizarViajesAdmin);
        }
    });

    const botonLimpiar = document.getElementById(
        "btnLimpiarFiltrosViajesAdmin"
    );

    if (botonLimpiar) {
        botonLimpiar.addEventListener("click", () => {
            filtros.forEach(id => {
                const elemento = document.getElementById(id);

                if (elemento) {
                    elemento.value = "todos";
                }
            });

            const fechaDesde = document.getElementById("fechaDesdeViajesAdmin");
            const fechaHasta = document.getElementById("fechaHastaViajesAdmin");

            if (fechaDesde) fechaDesde.value = "";
            if (fechaHasta) fechaHasta.value = "";

            renderizarViajesAdmin();
        });
    }

    const cuerpo = document.getElementById("cuerpoViajesAdmin");

    if (cuerpo) {
        cuerpo.addEventListener("click", evento => {
            const boton = evento.target.closest("[data-ver-detalle-viaje]");

            if (!boton) return;

            mostrarDetalleViajeAdmin(boton.dataset.verDetalleViaje);
        });
    }

    eventosViajesAdminInicializados = true;
}

function obtenerViajesFiltradosAdmin() {
    const usuario = document.getElementById("filtroUsuarioViajesAdmin")?.value || "todos";
    const estado = document.getElementById("filtroEstadoViajesAdmin")?.value || "todos";
    const plan = document.getElementById("filtroPlanViajesAdmin")?.value || "todos";
    const fechaDesde = document.getElementById("fechaDesdeViajesAdmin")?.value || "";
    const fechaHasta = document.getElementById("fechaHastaViajesAdmin")?.value || "";

    return viajesAdminCache.filter(viaje => {
        if (usuario !== "todos" && String(viaje.usuario_id) !== usuario) {
            return false;
        }

        if (estado !== "todos" && viaje.estado !== estado) {
            return false;
        }

        if (plan !== "todos" && viaje.tipo_plan !== plan) {
            return false;
        }

        const fechaViaje = obtenerFechaLocalViajeAdmin(viaje.inicio);

        if (fechaDesde && (!fechaViaje || fechaViaje < fechaDesde)) {
            return false;
        }

        if (fechaHasta && (!fechaViaje || fechaViaje > fechaHasta)) {
            return false;
        }

        return true;
    });
}

function renderizarViajesAdmin() {
    const tabla = document.getElementById("tablaViajesAdmin");
    const cuerpo = document.getElementById("cuerpoViajesAdmin");
    const cantidad = document.getElementById("cantidadViajesAdmin");

    if (!tabla || !cuerpo || !cantidad) return;

    const viajesFiltrados = obtenerViajesFiltradosAdmin();

    cantidad.textContent =
        `${viajesFiltrados.length} ${viajesFiltrados.length === 1 ? "registro" : "registros"}`;

    if (viajesFiltrados.length === 0) {
        cuerpo.innerHTML = "";
        tabla.classList.add("d-none");

        mostrarMensajeViajesAdmin(
            viajesAdminCache.length === 0
                ? "Todavía no hay viajes registrados."
                : "No se encontraron viajes con los filtros seleccionados."
        );

        return;
    }

    ocultarMensajeViajesAdmin();

    cuerpo.innerHTML = viajesFiltrados.map(viaje => {
        const estado = escaparHTMLViajesAdmin(viaje.estado || "");
        const plan = escaparHTMLViajesAdmin(viaje.tipo_plan || "No disponible");

        const kilometros = Number(viaje.km);

        return `
            <tr>
                <td>${viaje.id}</td>
                <td>${escaparHTMLViajesAdmin(viaje.nombreUsuario)}</td>
                <td>${escaparHTMLViajesAdmin(viaje.codigoBicicleta)}</td>
                <td>${escaparHTMLViajesAdmin(viaje.nombreEstacionOrigen)}</td>
                <td>${escaparHTMLViajesAdmin(viaje.nombreEstacionDestino)}</td>
                <td>${escaparHTMLViajesAdmin(formatearFechaViajeAdmin(viaje.inicio))}</td>
                <td>${escaparHTMLViajesAdmin(formatearDuracionViajeAdmin(viaje.duracion_segundos))}</td>
                <td>${Number.isFinite(kilometros)
                    ? `${kilometros.toLocaleString("es-AR", { maximumFractionDigits: 2 })} km`
                    : "No disponible"}</td>
                <td>${plan.charAt(0).toUpperCase() + plan.slice(1)}</td>
                <td class="text-center">
                    <button
                        type="button"
                        class="btn btn-sm btn-outline-primary"
                        data-ver-detalle-viaje="${viaje.id}"
                        aria-label="Ver detalle del viaje ${viaje.id}">
                        <i class="bi bi-eye"></i>
                        Ver
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    tabla.classList.remove("d-none");
}

function mostrarDetalleViajeAdmin(idViaje) {
    const viaje = viajesAdminCache.find(
        item => String(item.id) === String(idViaje)
    );

    if (!viaje) return;

    const contenido = document.getElementById("contenidoDetalleViajeAdmin");

    if (!contenido) return;

    const estado = escaparHTMLViajesAdmin(
        obtenerEtiquetaEstadoViajeAdmin(viaje.estado)
    );

    const claseEstado = obtenerClaseEstadoViajeAdmin(viaje.estado);

    const kilometros = Number(viaje.km);

    contenido.innerHTML = `
        <div class="mb-4">
            <span class="badge ${claseEstado}">${estado}</span>
            <span class="text-muted ms-2">Viaje #${viaje.id}</span>
        </div>

        <div class="row g-3">

            <div class="col-md-6">
                <div class="border rounded p-3 h-100">
                    <small class="text-muted">Usuario</small>
                    <p class="fw-semibold mb-0">
                        ${escaparHTMLViajesAdmin(viaje.nombreUsuario)}
                    </p>
                </div>
            </div>

            <div class="col-md-6">
                <div class="border rounded p-3 h-100">
                    <small class="text-muted">Bicicleta</small>
                    <p class="fw-semibold mb-0">
                        ${escaparHTMLViajesAdmin(viaje.codigoBicicleta)}
                    </p>
                </div>
            </div>

            <div class="col-md-6">
                <div class="border rounded p-3 h-100">
                    <small class="text-muted">Estación de origen</small>
                    <p class="fw-semibold mb-0">
                        ${escaparHTMLViajesAdmin(viaje.nombreEstacionOrigen)}
                    </p>
                </div>
            </div>

            <div class="col-md-6">
                <div class="border rounded p-3 h-100">
                    <small class="text-muted">Estación de destino</small>
                    <p class="fw-semibold mb-0">
                        ${escaparHTMLViajesAdmin(viaje.nombreEstacionDestino)}
                    </p>
                </div>
            </div>

            <div class="col-md-6">
                <div class="border rounded p-3 h-100">
                    <small class="text-muted">Fecha de inicio</small>
                    <p class="fw-semibold mb-0">
                        ${escaparHTMLViajesAdmin(formatearFechaViajeAdmin(viaje.inicio))}
                    </p>
                </div>
            </div>

            <div class="col-md-6">
                <div class="border rounded p-3 h-100">
                    <small class="text-muted">Fecha de finalización</small>
                    <p class="fw-semibold mb-0">
                        ${escaparHTMLViajesAdmin(formatearFechaViajeAdmin(viaje.fin))}
                    </p>
                </div>
            </div>

            <div class="col-md-6">
                <div class="border rounded p-3 h-100">
                    <small class="text-muted">Duración</small>
                    <p class="fw-semibold mb-0">
                        ${escaparHTMLViajesAdmin(formatearDuracionViajeAdmin(viaje.duracion_segundos))}
                    </p>
                </div>
            </div>

            <div class="col-md-6">
                <div class="border rounded p-3 h-100">
                    <small class="text-muted">Distancia recorrida</small>
                    <p class="fw-semibold mb-0">
                        ${Number.isFinite(kilometros)
                            ? `${kilometros.toLocaleString("es-AR", { maximumFractionDigits: 2 })} km`
                            : "No disponible"}
                    </p>
                </div>
            </div>

            <div class="col-md-6">
                <div class="border rounded p-3 h-100">
                    <small class="text-muted">Plan contratado</small>
                    <p class="fw-semibold mb-0">
                        ${escaparHTMLViajesAdmin(viaje.tipo_plan || "No disponible")}
                    </p>
                </div>
            </div>

        </div>
    `;

    const modal = document.getElementById("modalDetalleViajeAdmin");

    bootstrap.Modal.getOrCreateInstance(modal).show();
}
