
const { TextEncoder, TextDecoder } = require("util");
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const appJsSource = fs.readFileSync(
  path.join(__dirname, "../js/app.js"),
  "utf8"
);

describe("P&L BIKE - Indicadores de actividad", () => {
  let dom;
  let window;
  let document;
  let queryMock;

  const periodoPrueba = {
    inicioDia: "2026-12-09T03:00:00.000Z",
    inicioManana: "2026-12-10T03:00:00.000Z"
  };

  function configurarConsultaSupabase(respuesta) {
    queryMock = {
      select: jest.fn(),
      gte: jest.fn(),
      lt: jest.fn(),
      in: jest.fn()
    };

    queryMock.select.mockReturnValue(queryMock);
    queryMock.gte.mockReturnValue(queryMock);
    queryMock.lt.mockReturnValue(queryMock);
    queryMock.in.mockResolvedValue(respuesta);

    window.supabaseClient = {
      from: jest.fn().mockReturnValue(queryMock)
    };
  }

  beforeEach(() => {
    dom = new JSDOM(`
      <!DOCTYPE html>
      <html>
        <body>
          <span id="alquileresFinalizadosHoy"></span>
          <span id="alquileresEnCurso"></span>
          <span id="bicicletasAlquiladasHoy"></span>
        </body>
      </html>
    `, {
      runScripts: "outside-only",
      url: "http://localhost/index.html"
    });

    window = dom.window;
    document = window.document;

    configurarConsultaSupabase({
      count: 0,
      error: null
    });

    const originalAddEventListener =
      document.addEventListener.bind(document);

    jest.spyOn(document, "addEventListener").mockImplementation(
      (event, callback, options) => {
        if (event === "DOMContentLoaded") return;

        return originalAddEventListener(event, callback, options);
      }
    );

    window.eval(`
      ${appJsSource}

      // Dependencias controladas exclusivamente por los tests.
      window.__setTripsForTest = (value) => {
        trips = value;
      };

      window.__setViajeActivoForTest = (value) => {
        viajeActivo = value;
      };

      window.__setPeriodoForTest = (value) => {
        obtenerPeriodoServidorHoy = async () => value;
      };

      window.__setPeriodoForTest({
        inicioDia: "${periodoPrueba.inicioDia}",
        inicioManana: "${periodoPrueba.inicioManana}"
      });

      window.__setTripsForTest([]);
      window.__setViajeActivoForTest(null);
    `);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    dom.window.close();
  });

  test("ACT-01: cuenta los viajes finalizados dentro del día", async () => {
    window.__setTripsForTest([
      { id: 1, fin: "2026-12-09T04:00:00.000Z" },
      { id: 2, fin: "2026-12-09T12:00:00.000Z" },
      { id: 3, fin: "2026-12-09T20:00:00.000Z" }
    ]);

    await window.actualizarIndicadoresActividadHoy();

    expect(
      document.getElementById("alquileresFinalizadosHoy").textContent
    ).toBe("3");
  });

  test("ACT-02: excluye viajes finalizados antes del inicio del día", async () => {
    window.__setTripsForTest([
      { id: 1, fin: "2026-12-09T02:59:59.000Z" },
      { id: 2, fin: "2026-12-09T03:00:00.000Z" }
    ]);

    await window.actualizarIndicadoresActividadHoy();

    expect(
      document.getElementById("alquileresFinalizadosHoy").textContent
    ).toBe("1");
  });

  test("ACT-03: excluye viajes finalizados al inicio del día siguiente", async () => {
    window.__setTripsForTest([
      { id: 1, fin: "2026-12-10T02:59:59.000Z" },
      { id: 2, fin: "2026-12-10T03:00:00.000Z" }
    ]);

    await window.actualizarIndicadoresActividadHoy();

    expect(
      document.getElementById("alquileresFinalizadosHoy").textContent
    ).toBe("1");
  });

  test("ACT-04: excluye viajes sin fecha de finalización o con fecha inválida", async () => {
    window.__setTripsForTest([
      { id: 1, fin: null },
      { id: 2, fin: "fecha-invalida" },
      { id: 3, fin: "2026-12-09T10:00:00.000Z" }
    ]);

    await window.actualizarIndicadoresActividadHoy();

    expect(
      document.getElementById("alquileresFinalizadosHoy").textContent
    ).toBe("1");
  });

  test("ACT-05: muestra cero viajes finalizados cuando el historial está vacío", async () => {
    window.__setTripsForTest([]);

    await window.actualizarIndicadoresActividadHoy();

    expect(
      document.getElementById("alquileresFinalizadosHoy").textContent
    ).toBe("0");
  });

  test("ACT-06: muestra un viaje en curso cuando existe viajeActivo", async () => {
    window.__setViajeActivoForTest({ id: 25 });

    await window.actualizarIndicadoresActividadHoy();

    expect(
      document.getElementById("alquileresEnCurso").textContent
    ).toBe("1");
  });

  test("ACT-07: muestra cero viajes en curso cuando no existe viajeActivo", async () => {
    window.__setViajeActivoForTest(null);

    await window.actualizarIndicadoresActividadHoy();

    expect(
      document.getElementById("alquileresEnCurso").textContent
    ).toBe("0");
  });

  test("ACT-08: rechaza límites de día inválidos", async () => {
    window.__setPeriodoForTest({
      inicioDia: "fecha-invalida",
      inicioManana: periodoPrueba.inicioManana
    });

    await expect(
      window.actualizarIndicadoresActividadHoy()
    ).rejects.toThrow(
      "Los límites del día devueltos por el servidor son inválidos."
    );
  });

  test("ACT-09: consulta los viajes iniciados dentro del día en Supabase", async () => {
    configurarConsultaSupabase({
      count: 5,
      error: null
    });

    await window.actualizarBicicletasAlquiladasHoy();

    expect(window.supabaseClient.from).toHaveBeenCalledWith("viajes");

    expect(queryMock.select).toHaveBeenCalledWith(
      "id",
      { count: "exact", head: true }
    );

    expect(queryMock.gte).toHaveBeenCalledWith(
      "inicio",
      periodoPrueba.inicioDia
    );

    expect(queryMock.lt).toHaveBeenCalledWith(
      "inicio",
      periodoPrueba.inicioManana
    );

    expect(queryMock.in).toHaveBeenCalledWith(
      "estado",
      ["finalizado", "en_curso"]
    );

    expect(
      document.getElementById("bicicletasAlquiladasHoy").textContent
    ).toBe("5");
  });

  test("ACT-10: muestra cero cuando Supabase devuelve count null", async () => {
    configurarConsultaSupabase({
      count: null,
      error: null
    });

    await window.actualizarBicicletasAlquiladasHoy();

    expect(
      document.getElementById("bicicletasAlquiladasHoy").textContent
    ).toBe("0");
  });

  test("ACT-11: propaga los errores de la consulta a Supabase", async () => {
    configurarConsultaSupabase({
      count: null,
      error: { message: "Error al consultar viajes" }
    });

    await expect(
      window.actualizarBicicletasAlquiladasHoy()
    ).rejects.toMatchObject({
      message: "Error al consultar viajes"
    });
  });

  test("ACT-12: no falla si los elementos visuales no existen", async () => {
    document.getElementById("alquileresFinalizadosHoy").remove();
    document.getElementById("alquileresEnCurso").remove();
    document.getElementById("bicicletasAlquiladasHoy").remove();

    await expect(
      window.actualizarIndicadoresActividadHoy()
    ).resolves.toBeUndefined();

    await expect(
      window.actualizarBicicletasAlquiladasHoy()
    ).resolves.toBeUndefined();
  });
});
