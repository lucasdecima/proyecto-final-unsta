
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

describe("P&L BIKE - Consulta de distancias", () => {
  let dom;
  let window;
  let document;

  beforeEach(() => {
    dom = new JSDOM(`
      <!DOCTYPE html>
      <html>
        <body>
          <select id="origen">
            <option value="1">Plaza Independencia</option>
            <option value="2">Parque 9 de Julio</option>
          </select>

          <select id="destino">
            <option value="1">Plaza Independencia</option>
            <option value="2">Parque 9 de Julio</option>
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
    `);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    dom.window.close();
  });

  test("DIS-01: existe la función obtenerDistancia", () => {
    expect(typeof window.obtenerDistancia).toBe("function");
  });

  test("DIS-02: existe la función actualizarDistancia", () => {
    expect(typeof window.actualizarDistancia).toBe("function");
  });

  test("DIS-03: la consulta de distancias no está conectada a distancias_estaciones", () => {
    expect(appJsSource).not.toContain("from(\"distancias_estaciones\")");
  });

  test("DIS-04: actualizarDistancia actualmente rechaza estaciones iguales", () => {
    document.getElementById("origen").value = "1";
    document.getElementById("destino").value = "1";

    window.actualizarDistancia();

    expect(
      document.getElementById("distanceInfo").textContent
    ).toContain("Elegí dos estaciones distintas");
  });

  test("DIS-05: finalizarViaje utiliza los kilómetros devueltos por Supabase", () => {
    expect(appJsSource).toContain("resultado.km");
  });
});
