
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

describe("P&L BIKE - Cálculo de distancias", () => {
  let dom;
  let window;
  let document;

  beforeEach(() => {
    dom = new JSDOM(`
      <!DOCTYPE html>
      <html>
        <body>
          <select id="origen">
            <option value="">Seleccionar origen</option>
            <option value="Plaza Independencia">Plaza Independencia</option>
            <option value="Parque 9 de Julio">Parque 9 de Julio</option>
            <option value="Terminal">Terminal</option>
            <option value="Estación inexistente">Estación inexistente</option>
          </select>

          <select id="destino">
            <option value="">Seleccionar destino</option>
            <option value="Plaza Independencia">Plaza Independencia</option>
            <option value="Parque 9 de Julio">Parque 9 de Julio</option>
            <option value="Terminal">Terminal</option>
            <option value="Destino inexistente">Destino inexistente</option>
          </select>

          <div id="distanceInfo"></div>
        </body>
      </html>
    `, {
      runScripts: "outside-only",
      url: "http://localhost/index.html"
    });

    window = dom.window;
    document = window.document;

    // Evitar ejecutar la inicialización completa de la aplicación.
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

      // Acceso de lectura a la matriz original para las pruebas.
      window.__getDistancesForTest = () => distancias;
    `);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    dom.window.close();
  });

  function seleccionarEstaciones(origen, destino) {
    document.getElementById("origen").value = origen;
    document.getElementById("destino").value = destino;
  }

  test("DIS-01: la matriz de distancias está definida", () => {
    const matriz = window.__getDistancesForTest();

    expect(matriz).toBeDefined();
    expect(typeof matriz).toBe("object");
    expect(Object.keys(matriz).length).toBeGreaterThan(0);
  });

  test("DIS-02: obtenerDistancia devuelve cero cuando origen y destino son iguales", () => {
    const resultado = window.obtenerDistancia(
      "Plaza Independencia",
      "Plaza Independencia"
    );

    expect(resultado).toBe(0);
  });

  test("DIS-03: obtenerDistancia devuelve los valores configurados en la matriz", () => {
    const matriz = window.__getDistancesForTest();

    let paresVerificados = 0;

    Object.entries(matriz).forEach(([origen, destinos]) => {
      Object.entries(destinos).forEach(([destino, distancia]) => {
        const resultado = window.obtenerDistancia(origen, destino);

        expect(resultado).toBe(distancia);

        paresVerificados++;
      });
    });

    expect(paresVerificados).toBeGreaterThan(0);
  });

  test("DIS-04: obtenerDistancia devuelve null para un origen inexistente", () => {
    const resultado = window.obtenerDistancia(
      "Origen inexistente",
      "Plaza Independencia"
    );

    expect(resultado).toBeNull();
  });

  test("DIS-05: obtenerDistancia devuelve null para un destino no configurado", () => {
    const resultado = window.obtenerDistancia(
      "Plaza Independencia",
      "Destino inexistente"
    );

    expect(resultado).toBeNull();
  });

  test("DIS-06: actualizarDistancia informa cuando origen y destino son iguales", () => {
    seleccionarEstaciones(
      "Plaza Independencia",
      "Plaza Independencia"
    );

    window.actualizarDistancia();

    const mensaje = document.getElementById("distanceInfo").textContent;

    expect(mensaje).toContain("Elegí dos estaciones distintas");
  });

  test("DIS-07: actualizarDistancia muestra la distancia estimada de una ruta configurada", () => {
    const matriz = window.__getDistancesForTest();

    const origen = Object.keys(matriz)[0];
    const destino = Object.keys(matriz[origen])[0];
    const distancia = matriz[origen][destino];

    seleccionarEstaciones(origen, destino);

    window.actualizarDistancia();

    const mensaje = document.getElementById("distanceInfo").textContent;

    expect(mensaje).toContain("Distancia estimada");
    expect(mensaje).toContain(`${distancia}`);
    expect(mensaje).toContain("km");
  });

  test("DIS-08: actualizarDistancia informa cuando una ruta no está configurada", () => {
    seleccionarEstaciones(
      "Estación inexistente",
      "Destino inexistente"
    );

    window.actualizarDistancia();

    const mensaje = document.getElementById("distanceInfo").textContent;

    expect(mensaje).toContain("Distancia no disponible para esta ruta");
  });
});
