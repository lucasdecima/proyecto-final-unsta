
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");

describe("ADMIN - Filtros e indicadores del historial de viajes", () => {
    let dom;
    let window;
    let document;
    let admin;

    const viajesPrueba = [
        {
            id: 101,
            usuario_id: "user-1",
            nombreUsuario: "Ana",
            estado: "finalizado",
            tipo_plan: "mensual",
            inicio: "2026-12-10T12:00:00",
            fin: "2026-12-10T13:00:00",
            km: 2.5,
            duracion_segundos: 3600,
            codigoBicicleta: "PB-001",
            nombreEstacionOrigen: "Plaza Independencia",
            nombreEstacionDestino: "Parque 9 de Julio"
        },
        {
            id: 102,
            usuario_id: "user-2",
            nombreUsuario: "Carlos",
            estado: "en_curso",
            tipo_plan: "quincenal",
            inicio: "2026-12-09T12:00:00",
            fin: null,
            km: 1.2,
            duracion_segundos: 1800,
            codigoBicicleta: "PB-002",
            nombreEstacionOrigen: "Terminal",
            nombreEstacionDestino: "No disponible"
        },
        {
            id: 103,
            usuario_id: "user-1",
            nombreUsuario: "Ana",
            estado: "finalizado",
            tipo_plan: "quincenal",
            inicio: "2026-12-08T12:00:00",
            fin: "2026-12-08T12:45:00",
            km: 3.4,
            duracion_segundos: 2700,
            codigoBicicleta: "PB-003",
            nombreEstacionOrigen: "Plaza Urquiza",
            nombreEstacionDestino: "Plaza Yrigoyen"
        },
        {
            id: 104,
            usuario_id: "user-3",
            nombreUsuario: "Lucía",
            estado: "cancelado",
            tipo_plan: "mensual",
            inicio: "2026-12-07T12:00:00",
            fin: null,
            km: null,
            duracion_segundos: null,
            codigoBicicleta: "PB-004",
            nombreEstacionOrigen: "Parque Avellaneda",
            nombreEstacionDestino: "No disponible"
        }
    ];

    function crearHTML() {
        return `
            <!DOCTYPE html>
            <html>
                <body>
                    <div id="mensajeViajesAdmin"></div>

                    <span id="totalViajesAdmin"></span>
                    <span id="viajesFinalizadosAdmin"></span>
                    <span id="kilometrosViajesAdmin"></span>
                    <span id="duracionTotalViajesAdmin"></span>

                    <select id="filtroUsuarioViajesAdmin">
                        <option value="todos">Todos</option>
                    </select>

                    <select id="filtroEstadoViajesAdmin">
                        <option value="todos">Todos</option>
                    </select>

                    <select id="filtroPlanViajesAdmin">
                        <option value="todos">Todos</option>
                        <option value="mensual">Mensual</option>
                        <option value="quincenal">Quincenal</option>
                    </select>

                    <input
                        type="date"
                        id="fechaDesdeViajesAdmin"
                    >

                    <input
                        type="date"
                        id="fechaHastaViajesAdmin"
                    >

                    <button
                        id="btnLimpiarFiltrosViajesAdmin"
                        type="button">
                        Limpiar
                    </button>

                    <table id="tablaViajesAdmin" class="d-none">
                        <tbody id="cuerpoViajesAdmin"></tbody>
                    </table>

                    <span id="cantidadViajesAdmin"></span>

                    <div id="contenidoDetalleViajeAdmin"></div>
                    <div id="modalDetalleViajeAdmin"></div>
                </body>
            </html>
        `;
    }

    beforeEach(() => {
        const rutaAdmin = path.join(
            __dirname,
            "../js/admin.js"
        );

        const codigoAdmin = fs.readFileSync(rutaAdmin, "utf8");

        dom = new JSDOM(crearHTML(), {
            runScripts: "outside-only",
            url: "http://localhost"
        });

        window = dom.window;
        document = window.document;

        // Evitar ejecutar la inicialización del panel.
        const agregarListenerOriginal =
            document.addEventListener.bind(document);

        document.addEventListener = (
            tipo,
            listener,
            opciones
        ) => {
            if (tipo === "DOMContentLoaded") return;

            return agregarListenerOriginal(
                tipo,
                listener,
                opciones
            );
        };

        window.eval(`
            ${codigoAdmin}

            window.__adminTestApi = {
                establecerViajes: (datos) => {
                viajesAdminCache = datos;

                cargarUsuariosFiltroViajesAdmin();
                cargarEstadosFiltroViajesAdmin();
                },

                obtenerCache: () => viajesAdminCache,

                filtrar: obtenerViajesFiltradosAdmin,

                actualizarIndicadores:
                    actualizarIndicadoresViajesAdmin,

                cargarUsuarios:
                    cargarUsuariosFiltroViajesAdmin,

                cargarEstados:
                    cargarEstadosFiltroViajesAdmin,

                inicializarEventos:
                    inicializarEventosViajesAdmin,

                renderizar: renderizarViajesAdmin
            };
        `);

        document.addEventListener = agregarListenerOriginal;

        admin = window.__adminTestApi;

        admin.establecerViajes(viajesPrueba);
    });

    afterEach(() => {
        if (dom) {
            dom.window.close();
        }
    });

    // -----------------------------------------
    // FILTRO POR USUARIO
    // -----------------------------------------

    describe("Filtro por usuario", () => {
        test("muestra todos los viajes cuando el usuario es todos", () => {
            expect(admin.filtrar()).toHaveLength(4);
        });

        test("filtra los viajes de un usuario específico", () => {
            document.getElementById(
                "filtroUsuarioViajesAdmin"
            ).value = "user-1";

            const resultado = admin.filtrar();

            expect(resultado).toHaveLength(2);

            expect(
                resultado.every(v => v.usuario_id === "user-1")
            ).toBe(true);
        });

        test("no devuelve viajes de un usuario inexistente", () => {
        const filtro = document.getElementById("filtroUsuarioViajesAdmin");

        const opcion = document.createElement("option");
        opcion.value = "user-99";
        opcion.textContent = "Usuario inexistente";

        filtro.add(opcion);
        filtro.value = "user-99";

        expect(admin.filtrar()).toHaveLength(0);
    });

        test("compara correctamente identificadores numéricos y texto", () => {
            admin.establecerViajes([
                {
                    ...viajesPrueba[0],
                    usuario_id: 123
                }
            ]);

            document.getElementById(
                "filtroUsuarioViajesAdmin"
            ).value = "123";

            expect(admin.filtrar()).toHaveLength(1);
        });
    });

    // -----------------------------------------
    // FILTRO POR ESTADO
    // -----------------------------------------

    describe("Filtro por estado", () => {
        test("filtra los viajes finalizados", () => {
            document.getElementById(
                "filtroEstadoViajesAdmin"
            ).value = "finalizado";

            const resultado = admin.filtrar();

            expect(resultado).toHaveLength(2);

            expect(
                resultado.every(v => v.estado === "finalizado")
            ).toBe(true);
        });

        test("filtra los viajes en curso", () => {
            document.getElementById(
                "filtroEstadoViajesAdmin"
            ).value = "en_curso";

            expect(admin.filtrar()).toHaveLength(1);
        });

        test("filtra los viajes cancelados", () => {
            document.getElementById(
                "filtroEstadoViajesAdmin"
            ).value = "cancelado";

            expect(admin.filtrar()).toHaveLength(1);
        });

        test("devuelve vacío cuando no existe el estado", () => {
        const filtro = document.getElementById("filtroEstadoViajesAdmin");

        const opcion = document.createElement("option");
        opcion.value = "pendiente";
        opcion.textContent = "Pendiente";

        filtro.add(opcion);
        filtro.value = "pendiente";

        expect(admin.filtrar()).toHaveLength(0);
    });
    });

    // -----------------------------------------
    // FILTRO POR PLAN
    // -----------------------------------------

    describe("Filtro por plan", () => {
        test("filtra las membresías mensuales", () => {
            document.getElementById(
                "filtroPlanViajesAdmin"
            ).value = "mensual";

            expect(admin.filtrar()).toHaveLength(2);
        });

        test("filtra las membresías quincenales", () => {
            document.getElementById(
                "filtroPlanViajesAdmin"
            ).value = "quincenal";

            expect(admin.filtrar()).toHaveLength(2);
        });

       test("no devuelve viajes de un plan inexistente", () => {
        const filtro = document.getElementById("filtroPlanViajesAdmin");

        const opcion = document.createElement("option");
        opcion.value = "por_km";
        opcion.textContent = "Por kilómetro";

        filtro.add(opcion);
        filtro.value = "por_km";

        expect(admin.filtrar()).toHaveLength(0);
    });
    });

    // -----------------------------------------
    // FILTROS POR FECHA
    // -----------------------------------------

    describe("Filtros por fecha", () => {
        test("filtra desde una fecha determinada", () => {
            document.getElementById(
                "fechaDesdeViajesAdmin"
            ).value = "2026-12-09";

            const resultado = admin.filtrar();

            expect(resultado).toHaveLength(2);

            expect(
                resultado.every(v => v.inicio >= "2026-12-09")
            ).toBe(true);
        });

        test("filtra hasta una fecha determinada", () => {
            document.getElementById(
                "fechaHastaViajesAdmin"
            ).value = "2026-12-08";

            expect(admin.filtrar()).toHaveLength(2);
        });

        test("incluye los viajes del día inicial", () => {
            document.getElementById(
                "fechaDesdeViajesAdmin"
            ).value = "2026-12-10";

            expect(admin.filtrar()).toHaveLength(1);
        });

        test("incluye los viajes del día final", () => {
            document.getElementById(
                "fechaHastaViajesAdmin"
            ).value = "2026-12-07";

            expect(admin.filtrar()).toHaveLength(1);
        });

        test("devuelve vacío cuando el rango no contiene viajes", () => {
            document.getElementById(
                "fechaDesdeViajesAdmin"
            ).value = "2026-12-11";

            document.getElementById(
                "fechaHastaViajesAdmin"
            ).value = "2026-12-12";

            expect(admin.filtrar()).toHaveLength(0);
        });
    });

    // -----------------------------------------
    // COMBINACIÓN DE FILTROS
    // -----------------------------------------

    describe("Combinación de filtros", () => {
        test("combina usuario y estado", () => {
            document.getElementById(
                "filtroUsuarioViajesAdmin"
            ).value = "user-1";

            document.getElementById(
                "filtroEstadoViajesAdmin"
            ).value = "finalizado";

            expect(admin.filtrar()).toHaveLength(2);
        });

        test("combina usuario, estado y plan", () => {
            document.getElementById(
                "filtroUsuarioViajesAdmin"
            ).value = "user-1";

            document.getElementById(
                "filtroEstadoViajesAdmin"
            ).value = "finalizado";

            document.getElementById(
                "filtroPlanViajesAdmin"
            ).value = "mensual";

            const resultado = admin.filtrar();

            expect(resultado).toHaveLength(1);
            expect(resultado[0].id).toBe(101);
        });

        test("combina usuario, estado, plan y fechas", () => {
            document.getElementById(
                "filtroUsuarioViajesAdmin"
            ).value = "user-1";

            document.getElementById(
                "filtroEstadoViajesAdmin"
            ).value = "finalizado";

            document.getElementById(
                "filtroPlanViajesAdmin"
            ).value = "quincenal";

            document.getElementById(
                "fechaDesdeViajesAdmin"
            ).value = "2026-12-08";

            document.getElementById(
                "fechaHastaViajesAdmin"
            ).value = "2026-12-08";

            const resultado = admin.filtrar();

            expect(resultado).toHaveLength(1);
            expect(resultado[0].id).toBe(103);
        });

        test("no modifica el cache original al filtrar", () => {
            const cacheOriginal = [...admin.obtenerCache()];

            document.getElementById(
                "filtroEstadoViajesAdmin"
            ).value = "finalizado";

            admin.filtrar();

            expect(admin.obtenerCache()).toEqual(cacheOriginal);
            expect(admin.obtenerCache()).toHaveLength(4);
        });
    });

    // -----------------------------------------
    // CARGA DE OPCIONES DE USUARIOS
    // -----------------------------------------

    describe("cargarUsuariosFiltroViajesAdmin", () => {
        test("carga todos los usuarios existentes", () => {
            admin.cargarUsuarios();

            const opciones = [
                ...document.getElementById(
                    "filtroUsuarioViajesAdmin"
                ).options
            ];

            expect(opciones).toHaveLength(4);
        });

        test("evita duplicar usuarios", () => {
            admin.cargarUsuarios();

            const opciones = [
                ...document.getElementById(
                    "filtroUsuarioViajesAdmin"
                ).options
            ];

            const valores = opciones.map(o => o.value);

            expect(new Set(valores).size).toBe(valores.length);
        });

        test("ordena los usuarios alfabéticamente", () => {
            admin.cargarUsuarios();

            const opciones = [
                ...document.getElementById(
                    "filtroUsuarioViajesAdmin"
                ).options
            ];

            const nombres = opciones
                .slice(1)
                .map(o => o.textContent);

            expect(nombres).toEqual([
                "Ana",
                "Carlos",
                "Lucía"
            ]);
        });

        test("conserva la selección si el usuario sigue existiendo", () => {
            const filtro = document.getElementById(
                "filtroUsuarioViajesAdmin"
            );

            admin.cargarUsuarios();

            filtro.value = "user-2";

            admin.cargarUsuarios();

            expect(filtro.value).toBe("user-2");
        });

        test("vuelve a todos si el usuario seleccionado ya no existe", () => {
            const filtro = document.getElementById(
                "filtroUsuarioViajesAdmin"
            );

            admin.cargarUsuarios();

            filtro.value = "user-2";

            admin.establecerViajes([viajesPrueba[0]]);

            admin.cargarUsuarios();

            expect(filtro.value).toBe("todos");
        });
    });

    // -----------------------------------------
    // CARGA DE OPCIONES DE ESTADOS
    // -----------------------------------------

    describe("cargarEstadosFiltroViajesAdmin", () => {
        test("carga los estados existentes sin duplicarlos", () => {
            admin.cargarEstados();

            const opciones = [
                ...document.getElementById(
                    "filtroEstadoViajesAdmin"
                ).options
            ];

            expect(opciones).toHaveLength(4);

            const valores = opciones.map(o => o.value);

            expect(new Set(valores).size).toBe(valores.length);
        });

        test("conserva el estado seleccionado si sigue existiendo", () => {
            const filtro = document.getElementById(
                "filtroEstadoViajesAdmin"
            );

            admin.cargarEstados();

            filtro.value = "finalizado";

            admin.cargarEstados();

            expect(filtro.value).toBe("finalizado");
        });

        test("no agrega estados vacíos", () => {
            admin.establecerViajes([
                ...viajesPrueba,
                {
                    ...viajesPrueba[0],
                    id: 105,
                    estado: null
                }
            ]);

            admin.cargarEstados();

            const opciones = [
                ...document.getElementById(
                    "filtroEstadoViajesAdmin"
                ).options
            ];

            expect(
                opciones.some(o => o.value === "")
            ).toBe(false);
        });
    });

    // -----------------------------------------
    // INDICADORES
    // -----------------------------------------

    describe("actualizarIndicadoresViajesAdmin", () => {
        test("calcula el total de viajes", () => {
            admin.actualizarIndicadores();

            expect(
                document.getElementById(
                    "totalViajesAdmin"
                ).textContent
            ).toBe("4");
        });

        test("calcula la cantidad de viajes finalizados", () => {
            admin.actualizarIndicadores();

            expect(
                document.getElementById(
                    "viajesFinalizadosAdmin"
                ).textContent
            ).toBe("2");
        });

        test("suma los kilómetros de los viajes", () => {
            admin.actualizarIndicadores();

            expect(
                document.getElementById(
                    "kilometrosViajesAdmin"
                ).textContent
            ).toBe("7,10 km");
        });

        test("suma la duración total en horas y minutos", () => {
            admin.actualizarIndicadores();

            expect(
                document.getElementById(
                    "duracionTotalViajesAdmin"
                ).textContent
            ).toBe("2 h 15 min");
        });

        test("muestra indicadores en cero cuando no hay viajes", () => {
            admin.establecerViajes([]);

            admin.actualizarIndicadores();

            expect(
                document.getElementById(
                    "totalViajesAdmin"
                ).textContent
            ).toBe("0");

            expect(
                document.getElementById(
                    "viajesFinalizadosAdmin"
                ).textContent
            ).toBe("0");

            expect(
                document.getElementById(
                    "kilometrosViajesAdmin"
                ).textContent
            ).toBe("0,00 km");

            expect(
                document.getElementById(
                    "duracionTotalViajesAdmin"
                ).textContent
            ).toBe("0 h 0 min");
        });
    });

    // -----------------------------------------
    // RENDERIZADO
    // -----------------------------------------

    describe("renderizarViajesAdmin", () => {
        test("muestra todos los registros inicialmente", () => {
            admin.renderizar();

            expect(
                document.getElementById(
                    "cantidadViajesAdmin"
                ).textContent
            ).toBe("4 registros");

            expect(
                document.querySelectorAll(
                    "#cuerpoViajesAdmin tr"
                )
            ).toHaveLength(4);
        });

        test("muestra un único registro cuando el filtro coincide", () => {
            document.getElementById(
                "filtroUsuarioViajesAdmin"
            ).value = "user-1";

            document.getElementById(
                "filtroPlanViajesAdmin"
            ).value = "mensual";

            admin.renderizar();

            expect(
                document.getElementById(
                    "cantidadViajesAdmin"
                ).textContent
            ).toBe("1 registro");

            expect(
                document.querySelectorAll(
                    "#cuerpoViajesAdmin tr"
                )
            ).toHaveLength(1);
        });

      test("oculta la tabla cuando no hay resultados", () => {
        const filtro = document.getElementById("filtroUsuarioViajesAdmin");

        const opcion = document.createElement("option");
        opcion.value = "user-99";
        opcion.textContent = "Usuario inexistente";

        filtro.add(opcion);
        filtro.value = "user-99";

        admin.renderizar();

        expect(
            document.getElementById("tablaViajesAdmin")
                .classList.contains("d-none")
        ).toBe(true);

        expect(
            document.getElementById("cantidadViajesAdmin").textContent
        ).toBe("0 registros");
    });

        test("muestra el mensaje correcto cuando no hay viajes registrados", () => {
            admin.establecerViajes([]);

            admin.renderizar();

            expect(
                document.getElementById(
                    "mensajeViajesAdmin"
                ).textContent
            ).toContain("Todavía no hay viajes registrados.");
        });

        test("muestra el mensaje correcto cuando los filtros no encuentran viajes", () => {
        const filtro = document.getElementById("filtroUsuarioViajesAdmin");

        const opcion = document.createElement("option");
        opcion.value = "user-99";
        opcion.textContent = "Usuario inexistente";

        filtro.add(opcion);
        filtro.value = "user-99";

        admin.renderizar();

        expect(
            document.getElementById("mensajeViajesAdmin").textContent
        ).toContain(
            "No se encontraron viajes con los filtros seleccionados."
        );
    });

        test("muestra la tabla cuando existen resultados", () => {
            admin.renderizar();

            expect(
                document.getElementById(
                    "tablaViajesAdmin"
                ).classList.contains("d-none")
            ).toBe(false);
        });
    });

    // -----------------------------------------
    // INICIALIZACIÓN DE EVENTOS
    // -----------------------------------------

    describe("inicializarEventosViajesAdmin", () => {
        test("registra los eventos de los filtros", () => {
            const filtros = [
                "filtroUsuarioViajesAdmin",
                "filtroEstadoViajesAdmin",
                "filtroPlanViajesAdmin",
                "fechaDesdeViajesAdmin",
                "fechaHastaViajesAdmin"
            ];

            const espias = filtros.map(id => {
                const elemento = document.getElementById(id);

                const espia = jest.spyOn(
                    elemento,
                    "addEventListener"
                );

                return { espia };
            });

            admin.inicializarEventos();

            espias.forEach(({ espia }) => {
                expect(espia).toHaveBeenCalledWith(
                    "change",
                    expect.any(Function)
                );
            });
        });

        test("registra el evento del botón limpiar", () => {
            const boton = document.getElementById(
                "btnLimpiarFiltrosViajesAdmin"
            );

            const espia = jest.spyOn(
                boton,
                "addEventListener"
            );

            admin.inicializarEventos();

            expect(espia).toHaveBeenCalledWith(
                "click",
                expect.any(Function)
            );
        });

        test("limpia todos los filtros al presionar el botón", () => {
            admin.inicializarEventos();

            document.getElementById(
                "filtroUsuarioViajesAdmin"
            ).value = "user-1";

            document.getElementById(
                "filtroEstadoViajesAdmin"
            ).value = "finalizado";

            document.getElementById(
                "filtroPlanViajesAdmin"
            ).value = "mensual";

            document.getElementById(
                "fechaDesdeViajesAdmin"
            ).value = "2026-12-09";

            document.getElementById(
                "fechaHastaViajesAdmin"
            ).value = "2026-12-10";

            document.getElementById(
                "btnLimpiarFiltrosViajesAdmin"
            ).click();

            expect(
                document.getElementById(
                    "filtroUsuarioViajesAdmin"
                ).value
            ).toBe("todos");

            expect(
                document.getElementById(
                    "filtroEstadoViajesAdmin"
                ).value
            ).toBe("todos");

            expect(
                document.getElementById(
                    "filtroPlanViajesAdmin"
                ).value
            ).toBe("todos");

            expect(
                document.getElementById(
                    "fechaDesdeViajesAdmin"
                ).value
            ).toBe("");

            expect(
                document.getElementById(
                    "fechaHastaViajesAdmin"
                ).value
            ).toBe("");

            expect(
                document.querySelectorAll(
                    "#cuerpoViajesAdmin tr"
                )
            ).toHaveLength(4);
        });

        test("no registra eventos duplicados al inicializar dos veces", () => {
            const filtro = document.getElementById(
                "filtroUsuarioViajesAdmin"
            );

            const espia = jest.spyOn(
                filtro,
                "addEventListener"
            );

            admin.inicializarEventos();
            admin.inicializarEventos();

            expect(espia).toHaveBeenCalledTimes(1);
        });
    });
});

