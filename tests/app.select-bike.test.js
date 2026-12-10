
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

describe("P&L BIKE - Selección de bicicleta", () => {
  let dom;
  let window;
  let document;
  let actualizarIntentosMock;

  const bicicletaPrueba = {
    id: 101,
    codigo: "PB-001",
    qr_codigo: "qr-001"
  };

  beforeEach(() => {
    dom = new JSDOM(`
      <!DOCTYPE html>
      <html>
        <body>
          <div id="listaBicicletas">
            <button class="bicicleta-item btn-outline-success">
              🚲 PB-001
            </button>
            <button class="bicicleta-item btn-outline-success">
              🚲 PB-002
            </button>
          </div>

          <button id="btnContinuarPaso" disabled>
            Continuar
          </button>

          <button id="btnEscanearQR" disabled>
            Otro texto
          </button>

          <div id="codigoBicicletaSeleccionada"></div>

          <div id="contenedorQR" class="d-none"></div>

          <div id="resultadoQR" class="alert alert-success">
            Resultado anterior
          </div>

          <button id="btnAlquilar">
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

    // Evita ejecutar animaciones o desplazamientos reales.
    window.requestAnimationFrame = jest.fn(callback => {
      callback(0);
      return 1;
    });

    window.HTMLElement.prototype.scrollIntoView = jest.fn();

    window.eval(`
      ${appJsSource}

      window.__selectBikeTest = {
        seleccionar: (bicicleta) => seleccionarBicicleta(bicicleta),

        setQRVerificado: (valor) => {
          qrVerificado = valor;
        },

        getQRVerificado: () => qrVerificado,

        getBicicletaSeleccionada: () => bicicletaSeleccionada,

        setIntentos: (id, cantidad) => {
          intentosQRPorBicicleta[id] = cantidad;
        },

        getIntentos: (id) => intentosQRPorBicicleta[id],

        setActualizarIntentos: (fn) => {
          actualizarIntentosQR = fn;
        }
      };
    `);

    actualizarIntentosMock = jest.fn();

    window.__selectBikeTest.setActualizarIntentos(
      actualizarIntentosMock
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
    dom.window.close();
  });

  test("SB-01: guarda la bicicleta seleccionada", () => {
    window.__selectBikeTest.seleccionar(bicicletaPrueba);

    expect(
      window.__selectBikeTest.getBicicletaSeleccionada()
    ).toEqual(bicicletaPrueba);
  });

  test("SB-02: reinicia qrVerificado", () => {
    window.__selectBikeTest.setQRVerificado(true);

    window.__selectBikeTest.seleccionar(bicicletaPrueba);

    expect(
      window.__selectBikeTest.getQRVerificado()
    ).toBe(false);
  });

  test("SB-03: deshabilita el botón continuar", () => {
    const boton = document.getElementById("btnContinuarPaso");
    boton.disabled = false;

    window.__selectBikeTest.seleccionar(bicicletaPrueba);

    expect(boton.disabled).toBe(true);
  });

  test("SB-04: habilita el botón de escanear QR", () => {
    const boton = document.getElementById("btnEscanearQR");
    boton.disabled = true;

    window.__selectBikeTest.seleccionar(bicicletaPrueba);

    expect(boton.disabled).toBe(false);
  });

  test("SB-05: restaura el texto del botón QR", () => {
    const boton = document.getElementById("btnEscanearQR");
    boton.innerHTML = "Texto anterior";

    window.__selectBikeTest.seleccionar(bicicletaPrueba);

    expect(boton.innerHTML).toBe("Escanear código QR");
  });

  test("SB-06: inicializa el contador de intentos en cero", () => {
    window.__selectBikeTest.seleccionar(bicicletaPrueba);

    expect(
      window.__selectBikeTest.getIntentos(bicicletaPrueba.id)
    ).toBe(0);
  });

  test("SB-07: conserva los intentos anteriores de la bicicleta", () => {
    window.__selectBikeTest.setIntentos(bicicletaPrueba.id, 2);

    window.__selectBikeTest.seleccionar(bicicletaPrueba);

    expect(
      window.__selectBikeTest.getIntentos(bicicletaPrueba.id)
    ).toBe(2);
  });

    test("SB-08: restablece las clases visuales de las demás bicicletas", () => {
        const botones = document.querySelectorAll(
        "#listaBicicletas .bicicleta-item"
        );

        botones[0].classList.add(
        "active",
        "border-success",
        "text-white"
        );

        botones[1].classList.add(
        "active",
        "border-success",
        "text-white"
        );

        window.__selectBikeTest.seleccionar(bicicletaPrueba);

        // La bicicleta seleccionada vuelve a marcarse.
        expect(botones[0].classList.contains("active")).toBe(true);
        expect(botones[0].classList.contains("border-success")).toBe(true);

        // La otra bicicleta queda desmarcada.
        expect(botones[1].classList.contains("active")).toBe(false);
        expect(botones[1].classList.contains("border-success")).toBe(false);
        expect(botones[1].classList.contains("text-white")).toBe(false);
        expect(botones[1].classList.contains("btn-outline-success")).toBe(true);
    });

  test("SB-09: marca visualmente la bicicleta seleccionada", () => {
    const boton = document.querySelector(
      "#listaBicicletas button"
    );

    window.__selectBikeTest.seleccionar(bicicletaPrueba);

    expect(boton.classList.contains("active")).toBe(true);
    expect(boton.classList.contains("border-success")).toBe(true);
  });

  test("SB-10: muestra el código de la bicicleta", () => {
    window.__selectBikeTest.seleccionar(bicicletaPrueba);

    expect(
      document.getElementById("codigoBicicletaSeleccionada").textContent
    ).toBe("PB-001");
  });

  test("SB-11: muestra el contenedor QR", () => {
    const contenedor = document.getElementById("contenedorQR");

    window.__selectBikeTest.seleccionar(bicicletaPrueba);

    expect(contenedor.classList.contains("d-none")).toBe(false);
  });

  test("SB-12: reinicia el resultado visual del QR", () => {
    const resultado = document.getElementById("resultadoQR");

    window.__selectBikeTest.seleccionar(bicicletaPrueba);

    expect(resultado.className).toBe("alert d-none mt-2");
    expect(resultado.textContent).toBe("");
  });

  test("SB-13: actualiza intentos, bloquea alquiler y desplaza al QR", () => {
    const botonAlquilar = document.getElementById("btnAlquilar");
    const contenedorQR = document.getElementById("contenedorQR");

    botonAlquilar.disabled = false;

    window.__selectBikeTest.seleccionar(bicicletaPrueba);

    expect(actualizarIntentosMock).toHaveBeenCalledTimes(1);
    expect(botonAlquilar.disabled).toBe(true);
    expect(window.requestAnimationFrame).toHaveBeenCalledTimes(1);
    expect(contenedorQR.scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start"
    });
  });
});
