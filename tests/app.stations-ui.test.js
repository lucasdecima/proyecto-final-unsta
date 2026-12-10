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

describe("P&L BIKE - Interfaz de estaciones y bicicletas", () => {
  let dom;
  let window;
  let document;
  let mensajeMock;
  let seleccionMock;

  const estacionesPrueba = {
    "Plaza Independencia": {
      id: 1,
      bicis: 2,
      capacidad: 6,
      bicicletas: [
        { id: 101, codigo: "PB-001", qr_codigo: "qr-001" },
        { id: 102, codigo: "PB-002", qr_codigo: "qr-002" }
      ]
    },
    "Parque 9 de Julio": {
      id: 2,
      bicis: 0,
      capacidad: 8,
      bicicletas: []
    },
    "Terminal": {
      id: 3,
      bicis: 1,
      capacidad: 6,
      bicicletas: [
        { id: 103, codigo: "PB-003", qr_codigo: "qr-003" }
      ]
    }
  };

  beforeEach(() => {
    dom = new JSDOM(`
      <!DOCTYPE html>
      <html>
        <body>
          <div id="mapa"></div>

          <select id="origen">
            <option value="">Seleccioná una estación</option>
          </select>

          <div id="contenedorBicicletas" class="d-none">
            <div id="listaBicicletas"></div>
          </div>

          <div id="contenedorQR"></div>

          <button id="btnAlquilar" disabled>
            Alquilar
          </button>
        </body>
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

      window.__setEstacionesForTest = (value) => {
        estaciones = value;
      };

      window.__setBicicletaSeleccionadaForTest = (value) => {
        bicicletaSeleccionada = value;
      };

      window.__getBicicletaSeleccionadaForTest = () => {
        return bicicletaSeleccionada;
      };

      window.__setMapMocksForTest = (
        leaflet,
        inicializar,
        marcadores,
        animadas
      ) => {
        mapaLeaflet = leaflet;
        inicializarMapa = inicializar;
        actualizarMarcadoresMapa = marcadores;
        iniciarBicicletasAnimadas = animadas;
      };

      window.__setUiMocksForTest = (mensaje, seleccionar) => {
        mostrarMensaje = mensaje;
        seleccionarBicicleta = seleccionar;
      };

      window.__actualizarSelectEstacionesForTest = () => {
        actualizarSelectEstaciones();
        };

     window.__mostrarBicicletasDisponiblesForTest = () => {
         mostrarBicicletasDisponibles();
     };

    window.__getEstacionesForTest = () => estaciones;  

    window.__stationsUITest = {
        actualizar: () => actualizarSelectEstaciones(),
        mostrar: () => mostrarBicicletasDisponibles(),
        getEstaciones: () => estaciones
    };
    `);

    mensajeMock = jest.fn();
    seleccionMock = jest.fn();

    window.__setEstacionesForTest(estacionesPrueba);

    window.__setUiMocksForTest(
      mensajeMock,
      seleccionMock
    );

    window.__setBicicletaSeleccionadaForTest({
      id: 999,
      codigo: "PB-999"
    });

    window.__setMapMocksForTest(
      null,
      jest.fn(),
      jest.fn(),
      jest.fn()
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
    dom.window.close();
  });

  test("UI-EST-01: no inicializa el mapa si el contenedor no existe", () => {
    document.getElementById("mapa").remove();

    const inicializar = jest.fn();
    const marcadores = jest.fn();
    const animadas = jest.fn();

    window.__setMapMocksForTest(
      null,
      inicializar,
      marcadores,
      animadas
    );

    window.renderEstaciones();

    expect(inicializar).not.toHaveBeenCalled();
    expect(marcadores).not.toHaveBeenCalled();
    expect(animadas).not.toHaveBeenCalled();
  });

  test("UI-EST-02: inicializa el mapa si todavía no existe", () => {
    const inicializar = jest.fn();
    const marcadores = jest.fn();
    const animadas = jest.fn();

    window.__setMapMocksForTest(
      null,
      inicializar,
      marcadores,
      animadas
    );

    window.renderEstaciones();

    expect(inicializar).toHaveBeenCalledTimes(1);
    expect(marcadores).not.toHaveBeenCalled();
    expect(animadas).not.toHaveBeenCalled();
  });

  test("UI-EST-03: actualiza marcadores y bicicletas animadas cuando el mapa está inicializado", () => {
    const inicializar = jest.fn();
    const marcadores = jest.fn();
    const animadas = jest.fn();

    window.__setMapMocksForTest(
      {},
      inicializar,
      marcadores,
      animadas
    );

    window.renderEstaciones();

    expect(inicializar).toHaveBeenCalledTimes(1);
    expect(marcadores).toHaveBeenCalledTimes(1);
    expect(animadas).toHaveBeenCalledTimes(1);
  });

  test("UI-EST-04: no falla si no existe el selector de origen", () => {
    document.getElementById("origen").remove();

    expect(() => {
      window.actualizarSelectEstaciones();
    }).not.toThrow();
  });

  test("UI-EST-05: carga todas las estaciones en el selector", () => {
    window.actualizarSelectEstaciones();

    const opciones = [
      ...document.getElementById("origen").options
    ];

    expect(opciones).toHaveLength(4);

    expect(opciones[1].value).toBe("Plaza Independencia");
    expect(opciones[2].value).toBe("Parque 9 de Julio");
    expect(opciones[3].value).toBe("Terminal");
  });

  test("UI-EST-06: muestra la cantidad de bicicletas disponibles", () => {
    window.actualizarSelectEstaciones();

    const opciones = [
      ...document.getElementById("origen").options
    ];

    expect(opciones[1].textContent).toContain("2 disponibles");
    expect(opciones[2].textContent).toContain("0 disponibles");
    expect(opciones[3].textContent).toContain("1 disponibles");
  });

  test("UI-EST-07: deshabilita estaciones sin bicicletas disponibles", () => {
    window.actualizarSelectEstaciones();

    const opciones = [
      ...document.getElementById("origen").options
    ];

    expect(opciones[1].disabled).toBe(false);
    expect(opciones[2].disabled).toBe(true);
    expect(opciones[3].disabled).toBe(false);
  });

  test("UI-EST-08: reemplaza las opciones anteriores del selector", () => {
    const origen = document.getElementById("origen");

    origen.innerHTML = `
      <option value="anterior">Estación anterior</option>
    `;

    window.actualizarSelectEstaciones();

    expect(origen.querySelector('[value="anterior"]')).toBeNull();
    expect(origen.options).toHaveLength(4);
  });

  test("UI-EST-09: muestra las bicicletas disponibles de la estación seleccionada", () => {
    window.__stationsUITest.actualizar();
    document.getElementById("origen").value =
      "Plaza Independencia";

    window.__stationsUITest.mostrar();

    const lista = document.getElementById("listaBicicletas");
    const botones = lista.querySelectorAll("button");

    expect(botones).toHaveLength(2);
    expect(botones[0].textContent).toContain("PB-001");
    expect(botones[1].textContent).toContain("PB-002");

    expect(
      document.getElementById("contenedorBicicletas").classList
    ).not.toContain("d-none");
  });

  test("UI-EST-10: oculta QR y deshabilita alquiler al mostrar bicicletas", () => {
    window.__stationsUITest.actualizar();
    document.getElementById("origen").value =
      "Plaza Independencia";

    window.__stationsUITest.mostrar();

    expect(
      document.getElementById("contenedorQR").classList
    ).toContain("d-none");

    expect(
      document.getElementById("btnAlquilar").disabled
    ).toBe(true);

    expect(
      window.__getBicicletaSeleccionadaForTest()
    ).toBeNull();
  });

  test("UI-EST-11: limpia la lista anterior antes de mostrar las bicicletas", () => {
    window.__stationsUITest.actualizar();
    const lista = document.getElementById("listaBicicletas");

    const botonAnterior = document.createElement("button");
    botonAnterior.textContent = "Bicicleta anterior";
    lista.appendChild(botonAnterior);

    document.getElementById("origen").value =
      "Terminal";

   window.__stationsUITest.mostrar();

    expect(lista.querySelectorAll("button")).toHaveLength(1);
    expect(lista.textContent).toContain("PB-003");
    expect(lista.textContent).not.toContain("Bicicleta anterior");
  });

  test("UI-EST-12: permite seleccionar una bicicleta de la lista", () => {
    window.__stationsUITest.actualizar();
    document.getElementById("origen").value =
      "Plaza Independencia";

    window.__stationsUITest.mostrar();

    const boton = document.querySelector(
      "#listaBicicletas button"
    );

    boton.click();

    expect(seleccionMock).toHaveBeenCalledWith(
      estacionesPrueba["Plaza Independencia"].bicicletas[0]
    );
  });

  test("UI-EST-13: informa cuando la estación no tiene bicicletas disponibles", () => {
    window.__stationsUITest.actualizar();
    document.getElementById("origen").value =
      "Parque 9 de Julio";

    window.__stationsUITest.mostrar();

    expect(mensajeMock).toHaveBeenCalledWith(
      "Sin bicicletas disponibles",
      expect.stringContaining("no tiene bicicletas disponibles"),
      "warning"
    );

    expect(
      document.getElementById("contenedorBicicletas").classList
    ).toContain("d-none");
  });

  test("UI-EST-14: informa cuando la estación seleccionada no existe", () => {
    window.__stationsUITest.actualizar();
    document.getElementById("origen").value =
      "Estación inexistente";

    window.__stationsUITest.mostrar();

    expect(mensajeMock).toHaveBeenCalledWith(
      "Sin bicicletas disponibles",
      expect.any(String),
      "warning"
    );

    expect(
      document.getElementById("contenedorBicicletas").classList
    ).toContain("d-none");
  });

  test("UI-EST-15: muestra el código de bicicleta como texto y no como HTML", () => {
    window.__setEstacionesForTest({
    "Estación de prueba": {
        id: 10,
        bicis: 1,
        capacidad: 5,
        bicicletas: [
            {
                id: 110,
                codigo: "<img src=x onerror=alert(1)>",
                qr_codigo: "qr-test"
            }
        ]
    }
});

    document.getElementById("origen").innerHTML = `
      <option value="Estación de prueba">Estación de prueba</option>
    `;

    document.getElementById("origen").value =
      "Estación de prueba";

   window.__stationsUITest.mostrar();

    const lista = document.getElementById("listaBicicletas");

    expect(lista.querySelector("img")).toBeNull();

    expect(lista.textContent).toContain(
      "<img src=x onerror=alert(1)>"
    );
  });
});

