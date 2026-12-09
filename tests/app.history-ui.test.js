
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

const appJsSource = fs.readFileSync(
    path.resolve(__dirname, "../js/app.js"),
    "utf8"
);

describe("Historial visual y estadísticas - app.js", () => {

    let dom;
    let window;
    let document;

    const viajesPrueba = [
        {
            id: 101,
            fecha: "01/12/2026, 10:00:00",
            inicio: "2026-12-01T09:00:00",
            fin: "2026-12-01T10:00:00",
            origen: "Plaza Independencia",
            destino: "Parque 9 de Julio",
            bicicletaCodigo: "PB-001",
            km: 2.5
        },
        {
            id: 102,
            fecha: "02/12/2026, 12:00:00",
            inicio: "2026-12-02T11:00:00",
            fin: "2026-12-02T12:00:00",
            origen: "Terminal de Ómnibus",
            destino: "Plaza Urquiza",
            bicicletaCodigo: "PB-002",
            km: 4.2
        },
        {
            id: 103,
            fecha: "03/12/2026, 15:00:00",
            inicio: "2026-12-03T14:00:00",
            fin: "2026-12-03T15:00:00",
            origen: "Plaza Independencia",
            destino: "Plaza Yrigoyen",
            bicicletaCodigo: "PB-003",
            km: 1.3
        }
    ];

    function prepararEntorno(viajes = viajesPrueba) {

        dom = new JSDOM(`
            <!DOCTYPE html>
            <html>
            <body>

                <input id="buscarViaje" type="text">

                <select id="ordenViajes">
                    <option value="recientes">Más recientes</option>
                    <option value="antiguos">Más antiguos</option>
                    <option value="kmMayor">Mayor distancia</option>
                    <option value="kmMenor">Menor distancia</option>
                </select>

                <table>
                    <tbody id="tripTable"></tbody>
                </table>

                <span id="cantidadViajes"></span>
                <span id="kmTotales"></span>
                <span id="ultimoViaje"></span>
                <span id="estacionFavorita"></span>
                <span id="viajeMasLargo"></span>
                <span id="promedioKm"></span>
                <span id="estacionesUsadas"></span>

            </body>
            </html>
        `, {
            url: "http://localhost/index.html",
            runScripts: "outside-only"
        });

        window = dom.window;
        document = window.document;

        window.supabaseClient = {};

        // Evitar ejecutar la inicialización real de la aplicación.
        const agregarListenerOriginal =
            document.addEventListener.bind(document);

        document.addEventListener = function(tipo, listener, opciones) {

            if (tipo === "DOMContentLoaded") {
                return;
            }

            return agregarListenerOriginal(
                tipo,
                listener,
                opciones
            );
        };

        // Evaluar app.js una sola vez en esta ventana.
        // Los accesos de prueba quedan dentro del mismo contexto
        // léxico donde se declara trips.
        window.eval(`
            ${appJsSource}

            trips = ${JSON.stringify(viajes)};

            window.__setTripsForTest = (datos) => {
                trips = datos;
            };

            window.__getTripsForTest = () => trips;

            window.__renderTripsForTest = () => renderTrips();

            window.__filtrarViajesForTest = () => filtrarViajes();

            window.__ordenarViajesForTest = () => ordenarViajes();

            window.__actualizarEstadisticasForTest = () => {
                actualizarEstadisticas();
            };
        `);
    }

    afterEach(() => {
        if (dom) {
            dom.window.close();
        }
    });

    function obtenerFilas() {
        return Array.from(
            document.querySelectorAll("#tripTable tr")
        );
    }

    function obtenerIdsRenderizados() {
        return obtenerFilas().map(fila =>
            fila.cells[0].textContent
        );
    }

    // ============================================
    // RENDERIZADO DEL HISTORIAL
    // ============================================

    test("HUI-01: muestra todos los viajes registrados", () => {

        prepararEntorno();

        window.__renderTripsForTest();

        expect(obtenerFilas()).toHaveLength(3);
        expect(obtenerIdsRenderizados()).toEqual([
            "103",
            "102",
            "101"
        ]);
    });

    test("HUI-02: muestra correctamente las columnas del historial", () => {

        prepararEntorno();

        window.__renderTripsForTest();

        const primeraFila = obtenerFilas()[0];

        expect(primeraFila.cells).toHaveLength(5);

        expect(
            Array.from(primeraFila.cells).map(celda => celda.textContent)
        ).toEqual([
            "103",
            viajesPrueba[2].fecha,
            "Plaza Independencia",
            "Plaza Yrigoyen",
            "1.3 km"
        ]);
    });

    test("HUI-03: muestra un mensaje cuando no existen viajes", () => {

        prepararEntorno([]);

        window.__renderTripsForTest();

        expect(obtenerFilas()).toHaveLength(1);

        expect(obtenerFilas()[0].cells[0].textContent).toBe(
            "No hay viajes registrados."
        );

        expect(obtenerFilas()[0].cells[0].colSpan).toBe(5);
    });

    test("HUI-04: no falla si no encuentra la tabla del historial", () => {

        prepararEntorno();

        document.getElementById("tripTable").remove();

        expect(() => {
            window.__renderTripsForTest();
        }).not.toThrow();
    });

    test("HUI-05: muestra No disponible cuando los kilómetros no son numéricos", () => {

        const viajes = [
            {
                ...viajesPrueba[0],
                km: "dato inválido"
            }
        ];

        prepararEntorno(viajes);

        window.__renderTripsForTest();

        expect(obtenerFilas()[0].cells[4].textContent).toBe(
            "No disponible"
        );
    });

    // ============================================
    // BÚSQUEDA Y FILTRADO
    // ============================================

    test("HUI-06: filtra viajes por estación de origen", () => {

        prepararEntorno();

        document.getElementById("buscarViaje").value =
            "Plaza Independencia";

        window.__filtrarViajesForTest();

        expect(obtenerIdsRenderizados()).toEqual([
            "103",
            "101"
        ]);
    });

    test("HUI-07: filtra viajes por estación de destino", () => {

        prepararEntorno();

        document.getElementById("buscarViaje").value =
            "Plaza Urquiza";

        window.__filtrarViajesForTest();

        expect(obtenerIdsRenderizados()).toEqual(["102"]);
    });

    test("HUI-08: permite buscar sin distinguir mayúsculas y minúsculas", () => {

        prepararEntorno();

        document.getElementById("buscarViaje").value =
            "terminal de ómnibus";

        window.__filtrarViajesForTest();

        expect(obtenerIdsRenderizados()).toEqual(["102"]);
    });

    test("HUI-09: permite buscar por código de bicicleta", () => {

        prepararEntorno();

        document.getElementById("buscarViaje").value = "PB-003";

        window.__filtrarViajesForTest();

        expect(obtenerIdsRenderizados()).toEqual(["103"]);
    });

    test("HUI-10: permite buscar por identificador de viaje", () => {

        prepararEntorno();

        document.getElementById("buscarViaje").value = "102";

        window.__filtrarViajesForTest();

        expect(obtenerIdsRenderizados()).toEqual(["102"]);
    });

    test("HUI-11: muestra un mensaje cuando la búsqueda no encuentra resultados", () => {

        prepararEntorno();

        document.getElementById("buscarViaje").value =
            "Estación inexistente";

        window.__filtrarViajesForTest();

        expect(obtenerFilas()).toHaveLength(1);

        expect(obtenerFilas()[0].cells[0].textContent).toBe(
            "No hay viajes registrados."
        );
    });

    test("HUI-12: elimina espacios al principio y al final de la búsqueda", () => {

        prepararEntorno();

        document.getElementById("buscarViaje").value =
            "  PB-001  ";

        window.__filtrarViajesForTest();

        expect(obtenerIdsRenderizados()).toEqual(["101"]);
    });

    // ============================================
    // ORDENAMIENTO
    // ============================================

    test("HUI-13: ordena los viajes del más reciente al más antiguo", () => {

        prepararEntorno();

        document.getElementById("ordenViajes").value = "recientes";

        window.__ordenarViajesForTest();

        expect(obtenerIdsRenderizados()).toEqual([
            "103",
            "102",
            "101"
        ]);
    });

    test("HUI-14: ordena los viajes del más antiguo al más reciente", () => {

        prepararEntorno();

        document.getElementById("ordenViajes").value = "antiguos";

        window.__ordenarViajesForTest();

        expect(obtenerIdsRenderizados()).toEqual([
            "101",
            "102",
            "103"
        ]);
    });

    test("HUI-15: ordena los viajes por mayor distancia", () => {

        prepararEntorno();

        document.getElementById("ordenViajes").value = "kmMayor";

        window.__ordenarViajesForTest();

        expect(obtenerIdsRenderizados()).toEqual([
            "102",
            "101",
            "103"
        ]);
    });

    test("HUI-16: ordena los viajes por menor distancia", () => {

        prepararEntorno();

        document.getElementById("ordenViajes").value = "kmMenor";

        window.__ordenarViajesForTest();

        expect(obtenerIdsRenderizados()).toEqual([
            "103",
            "101",
            "102"
        ]);
    });

    test("HUI-17: no modifica el orden original del historial al ordenar", () => {

        prepararEntorno();

        document.getElementById("ordenViajes").value = "kmMayor";

        window.__ordenarViajesForTest();

        expect(
            window.__getTripsForTest().map(viaje => viaje.id)
        ).toEqual([101, 102, 103]);
    });

    // ============================================
    // ESTADÍSTICAS DEL PERFIL
    // ============================================

    test("HUI-18: calcula la cantidad total de viajes", () => {

        prepararEntorno();

        window.__actualizarEstadisticasForTest();

        expect(document.getElementById("cantidadViajes").textContent)
            .toBe("3");
    });

    test("HUI-19: calcula correctamente los kilómetros totales", () => {

        prepararEntorno();

        window.__actualizarEstadisticasForTest();

        expect(document.getElementById("kmTotales").textContent)
            .toBe("8.0");
    });

    test("HUI-20: calcula el viaje de mayor distancia", () => {

        prepararEntorno();

        window.__actualizarEstadisticasForTest();

        expect(document.getElementById("viajeMasLargo").textContent)
            .toBe("4.2");
    });

    test("HUI-21: calcula el promedio de kilómetros por viaje", () => {

        prepararEntorno();

        window.__actualizarEstadisticasForTest();

        expect(document.getElementById("promedioKm").textContent)
            .toBe("2.7");
    });

    test("HUI-22: cuenta las estaciones distintas utilizadas", () => {

        prepararEntorno();

        window.__actualizarEstadisticasForTest();

        expect(document.getElementById("estacionesUsadas").textContent)
            .toBe("5");
    });

    test("HUI-23: identifica el último viaje por fecha de finalización", () => {

        prepararEntorno();

        window.__actualizarEstadisticasForTest();

        expect(document.getElementById("ultimoViaje").textContent)
            .toBe(viajesPrueba[2].fecha);
    });

    test("HUI-24: identifica la estación de origen más utilizada", () => {

        prepararEntorno();

        window.__actualizarEstadisticasForTest();

        expect(document.getElementById("estacionFavorita").textContent)
            .toBe("Plaza Independencia");
    });

    test("HUI-25: muestra valores iniciales cuando no existen viajes", () => {

        prepararEntorno([]);

        window.__actualizarEstadisticasForTest();

        expect(document.getElementById("cantidadViajes").textContent)
            .toBe("0");

        expect(document.getElementById("kmTotales").textContent)
            .toBe("0.0");

        expect(document.getElementById("viajeMasLargo").textContent)
            .toBe("0.0");

        expect(document.getElementById("promedioKm").textContent)
            .toBe("0");

        expect(document.getElementById("estacionesUsadas").textContent)
            .toBe("0");

        expect(document.getElementById("ultimoViaje").textContent)
            .toBe("Sin viajes");

        expect(document.getElementById("estacionFavorita").textContent)
            .toBe("-");
    });

});
