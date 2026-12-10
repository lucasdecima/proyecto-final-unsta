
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

describe("P&L BIKE - Carga de estaciones y bicicletas", () => {
  let dom;
  let window;
  let document;

  const estacionesPrueba = [
    {
      id: 1,
      nombre: "Plaza Independencia",
      direccion: "Centro",
      latitud: "-26.8304",
      longitud: "-65.2038",
      capacidad_maxima: 6,
      activa: true
    },
    {
      id: 2,
      nombre: "Parque 9 de Julio",
      direccion: "Parque",
      latitud: "-26.8245",
      longitud: "-65.1878",
      capacidad_maxima: 8,
      activa: true
    }
  ];

  const bicicletasPrueba = [
    {
      id: 101,
      codigo: "PB-001",
      estacion_id: 1,
      estado: "disponible",
      qr_codigo: "qr-001"
    },
    {
      id: 102,
      codigo: "PB-002",
      estacion_id: 1,
      estado: "disponible",
      qr_codigo: "qr-002"
    },
    {
      id: 103,
      codigo: "PB-003",
      estacion_id: 2,
      estado: "alquilada",
      qr_codigo: "qr-003"
    },
    {
      id: 104,
      codigo: "PB-004",
      estacion_id: null,
      estado: "alquilada",
      qr_codigo: "qr-004"
    },
    {
      id: 105,
      codigo: "PB-005",
      estacion_id: 999,
      estado: "disponible",
      qr_codigo: "qr-005"
    },
    {
      id: 106,
      codigo: "PB-006",
      estacion_id: 2,
      estado: "disponible",
      qr_codigo: "qr-006"
    }
  ];

  let consultaEstaciones;
  let consultaBicicletas;
  let fromMock;

  function configurarSupabase({
    estaciones = estacionesPrueba,
    bicicletas = bicicletasPrueba,
    errorEstaciones = null,
    errorBicicletas = null
  } = {}) {
    consultaEstaciones = {
      select: jest.fn(),
      eq: jest.fn(),
      order: jest.fn()
    };

    consultaBicicletas = {
      select: jest.fn()
    };

    consultaEstaciones.select.mockReturnValue(consultaEstaciones);
    consultaEstaciones.eq.mockReturnValue(consultaEstaciones);
    consultaEstaciones.order.mockResolvedValue({
      data: estaciones,
      error: errorEstaciones
    });

    consultaBicicletas.select.mockResolvedValue({
      data: bicicletas,
      error: errorBicicletas
    });

    fromMock = jest.fn((tabla) => {
      if (tabla === "estaciones") return consultaEstaciones;
      if (tabla === "bicicletas") return consultaBicicletas;

      throw new Error(`Tabla inesperada: ${tabla}`);
    });

    window.__setSupabaseForTest({
      from: fromMock
    });
  }

  beforeEach(() => {
    dom = new JSDOM(`
      <!DOCTYPE html>
      <html>
        <body></body>
      </html>
    `, {
      runScripts: "outside-only",
      url: "http://localhost/index.html"
    });

    window = dom.window;
    document = window.document;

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

      window.__setSupabaseForTest = (value) => {
        supabaseClient = value;
      };

      window.__getEstacionesForTest = () => estaciones;
      window.__getCoordenadasForTest = () => coordenadasEstaciones;
    `);

    configurarSupabase();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    dom.window.close();
  });

  test("EST-01: consulta las estaciones activas ordenadas por ID", async () => {
    await window.cargarEstacionesDesdeSupabase();

    expect(fromMock).toHaveBeenCalledWith("estaciones");

    expect(consultaEstaciones.select).toHaveBeenCalledWith(
      "id, nombre, direccion, latitud, longitud, capacidad_maxima, activa"
    );

    expect(consultaEstaciones.eq).toHaveBeenCalledWith(
      "activa",
      true
    );

    expect(consultaEstaciones.order).toHaveBeenCalledWith("id");
  });

  test("EST-02: consulta las bicicletas y sus datos necesarios", async () => {
    await window.cargarEstacionesDesdeSupabase();

    expect(fromMock).toHaveBeenCalledWith("bicicletas");

    expect(consultaBicicletas.select).toHaveBeenCalledWith(
      "id, codigo, estacion_id, estado, qr_codigo"
    );
  });

  test("EST-03: carga todas las estaciones activas aunque no tengan bicicletas", async () => {
    configurarSupabase({
      estaciones: [
        ...estacionesPrueba,
        {
          id: 3,
          nombre: "Terminal",
          direccion: "Terminal de Ómnibus",
          latitud: "-26.8359",
          longitud: "-65.1941",
          capacidad_maxima: 6,
          activa: true
        }
      ],
      bicicletas: []
    });

    const resultado = await window.cargarEstacionesDesdeSupabase();

    expect(Object.keys(resultado)).toHaveLength(3);
    expect(resultado.Terminal.bicis).toBe(0);
    expect(resultado.Terminal.bicicletas).toEqual([]);
  });

  test("EST-04: asocia solamente bicicletas disponibles a sus estaciones", async () => {
    const resultado = await window.cargarEstacionesDesdeSupabase();

    expect(resultado["Plaza Independencia"].bicicletas).toEqual([
      {
        id: 101,
        codigo: "PB-001",
        qr_codigo: "qr-001"
      },
      {
        id: 102,
        codigo: "PB-002",
        qr_codigo: "qr-002"
      }
    ]);

    expect(resultado["Parque 9 de Julio"].bicicletas).toEqual([
      {
        id: 106,
        codigo: "PB-006",
        qr_codigo: "qr-006"
      }
    ]);
  });

  test("EST-05: excluye bicicletas alquiladas o sin estación asignada", async () => {
    const resultado = await window.cargarEstacionesDesdeSupabase();

    const todasLasBicicletas = Object.values(resultado)
      .flatMap(estacion => estacion.bicicletas);

    expect(
      todasLasBicicletas.some(bicicleta => bicicleta.id === 103)
    ).toBe(false);

    expect(
      todasLasBicicletas.some(bicicleta => bicicleta.id === 104)
    ).toBe(false);
  });

  test("EST-06: ignora bicicletas asignadas a estaciones inexistentes", async () => {
    const resultado = await window.cargarEstacionesDesdeSupabase();

    const todasLasBicicletas = Object.values(resultado)
      .flatMap(estacion => estacion.bicicletas);

    expect(
      todasLasBicicletas.some(bicicleta => bicicleta.id === 105)
    ).toBe(false);
  });

  test("EST-07: actualiza correctamente el contador de bicicletas", async () => {
    const resultado = await window.cargarEstacionesDesdeSupabase();

    expect(resultado["Plaza Independencia"].bicis).toBe(2);
    expect(resultado["Parque 9 de Julio"].bicis).toBe(1);
  });

  test("EST-08: convierte las coordenadas a valores numéricos", async () => {
    const resultado = await window.cargarEstacionesDesdeSupabase();

    expect(resultado["Plaza Independencia"].latitud).toBe(-26.8304);
    expect(resultado["Plaza Independencia"].longitud).toBe(-65.2038);

    expect(
      window.__getCoordenadasForTest()["Plaza Independencia"]
    ).toEqual([-26.8304, -65.2038]);
  });

  test("EST-09: actualiza las variables globales de estaciones y coordenadas", async () => {
    const resultado = await window.cargarEstacionesDesdeSupabase();

    expect(window.__getEstacionesForTest()).toEqual(resultado);

    expect(
      window.__getCoordenadasForTest()
    ).toHaveProperty("Parque 9 de Julio");
  });

  test("EST-10: propaga los errores de la consulta de estaciones", async () => {
    const error = { message: "Error al consultar estaciones" };

    configurarSupabase({
      errorEstaciones: error
    });

    await expect(
      window.cargarEstacionesDesdeSupabase()
    ).rejects.toMatchObject(error);

    expect(fromMock).toHaveBeenCalledTimes(1);
  });

  test("EST-11: propaga los errores de la consulta de bicicletas", async () => {
    const error = { message: "Error al consultar bicicletas" };

    configurarSupabase({
      errorBicicletas: error
    });

    await expect(
      window.cargarEstacionesDesdeSupabase()
    ).rejects.toMatchObject(error);
  });

  test("EST-12: informa si Supabase no está inicializado", async () => {
    window.__setSupabaseForTest(null);

    await expect(
      window.cargarEstacionesDesdeSupabase()
    ).rejects.toThrow(
      "El cliente de Supabase no está inicializado."
    );
  });

  test("EST-13: maneja correctamente las consultas sin registros", async () => {
    configurarSupabase({
      estaciones: [],
      bicicletas: []
    });

    const resultado = await window.cargarEstacionesDesdeSupabase();

    expect(resultado).toEqual({});
    expect(window.__getEstacionesForTest()).toEqual({});
    expect(window.__getCoordenadasForTest()).toEqual({});
  });
});
