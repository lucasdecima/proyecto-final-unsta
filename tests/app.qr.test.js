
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

describe("P&L BIKE - Bloque QR", () => {
  let dom;
  let window;
  let document;
  let modalQR;
  let modalInstance;
  let bicicleta;
  let mockAvanzarPaso;
  let mockMostrarBicicletas;

  beforeEach(() => {
    jest.useFakeTimers();

    dom = new JSDOM(`
      <!DOCTYPE html>
      <html>
        <body>
          <select id="origen">
            <option value="">Seleccionar estación</option>
            <option value="Plaza Independencia">Plaza Independencia</option>
          </select>

          <button id="btnContinuarPaso" disabled>Continuar</button>
          <button id="btnEscanearQR">Escanear QR</button>
          <button id="btnAlquilar" disabled>Alquilar</button>

          <div id="contenedorBicicletas">
            <div id="listaBicicletas">
              <button class="bicicleta-item">Bicicleta 1</button>
            </div>
          </div>

          <div id="codigoBicicletaSeleccionada"></div>
          <div id="contenedorQR" class="d-none"></div>
          <div id="resultadoQR" class="alert d-none"></div>
          <div id="intentosQR"></div>

          <div id="pasoAlquiler2"></div>

          <div id="qrScannerModal" class="modal">
            <div id="codigoBicicletaQRModal"></div>
            <div id="resultadoQRModal" class="alert d-none"></div>
            <div id="qrImagenContainer" style="display:none"></div>
            <button id="btnValidarQRModal">Validar QR</button>
          </div>
        </body>
      </html>
    `, {
      runScripts: "outside-only",
      url: "http://localhost/index.html",
      pretendToBeVisual: true
    });

    window = dom.window;
    document = window.document;

    // Simular métodos del navegador que JSDOM no implementa.
    window.HTMLElement.prototype.scrollIntoView = jest.fn();

    window.requestAnimationFrame = (callback) => {
      callback();
      return 1;
    };

    // Mantener los temporizadores bajo control de Jest.
    window.setTimeout = global.setTimeout;
    window.clearTimeout = global.clearTimeout;

    modalQR = document.getElementById("qrScannerModal");

    modalInstance = {
      show: jest.fn(),
      hide: jest.fn()
    };

    window.bootstrap = {
      Modal: {
        getOrCreateInstance: jest.fn(() => modalInstance),
        getInstance: jest.fn(() => modalInstance)
      }
    };

    // Evitar que se ejecute la inicialización completa de la aplicación.
    const originalAddEventListener =
      document.addEventListener.bind(document);

    jest.spyOn(document, "addEventListener").mockImplementation(
      (event, callback, options) => {
        if (event === "DOMContentLoaded") return;

        return originalAddEventListener(event, callback, options);
      }
    );

    bicicleta = {
      id: 1,
      codigo: "PB-001",
      qr_codigo: "uuid-qr-prueba-001"
    };

    mockAvanzarPaso = jest.fn();
    mockMostrarBicicletas = jest.fn();

    window.eval(`
      ${appJsSource}

      window.__setQRState = (state = {}) => {
        if ("bicicletaSeleccionada" in state) {
          bicicletaSeleccionada = state.bicicletaSeleccionada;
        }

        if ("qrVerificado" in state) {
          qrVerificado = state.qrVerificado;
        }

        if ("intentosQRPorBicicleta" in state) {
          intentosQRPorBicicleta = state.intentosQRPorBicicleta;
        }
      };

      window.__getQRState = () => ({
        bicicletaSeleccionada,
        qrVerificado,
        intentosQRPorBicicleta: { ...intentosQRPorBicicleta }
      });

      window.__setQRMocks = (avanzar, mostrarBicicletas) => {
        avanzarPasoAlquiler = avanzar;
        mostrarBicicletasDisponibles = mostrarBicicletas;
      };
    `);

    // Aislar el bloque QR del resto del flujo de alquiler.
    window.__setQRMocks(
      mockAvanzarPaso,
      mockMostrarBicicletas
    );
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
    dom.window.close();
  });

  test("QR-01: seleccionar una bicicleta establece la selección y reinicia la verificación", () => {
    window.__setQRState({
      qrVerificado: true
    });

    window.seleccionarBicicleta(bicicleta);

    const state = window.__getQRState();

    expect(state.bicicletaSeleccionada).toEqual(bicicleta);
    expect(state.qrVerificado).toBe(false);
    expect(document.getElementById("btnAlquilar").disabled).toBe(true);
    expect(document.getElementById("contenedorQR").classList)
    .not.toContain("d-none");
  });

  test("QR-02: la primera selección inicializa el contador de intentos", () => {
    window.seleccionarBicicleta(bicicleta);

    const state = window.__getQRState();

    expect(state.intentosQRPorBicicleta["1"]).toBe(0);

    expect(document.getElementById("intentosQR").textContent)
      .toContain("Intentos disponibles: 3");
  });

  test("QR-03: volver a seleccionar la misma bicicleta conserva sus intentos", () => {
    window.__setQRState({
      intentosQRPorBicicleta: {
        "1": 2
      }
    });

    window.seleccionarBicicleta(bicicleta);

    const state = window.__getQRState();

    expect(state.intentosQRPorBicicleta["1"]).toBe(2);

    expect(document.getElementById("intentosQR").textContent)
      .toContain("Intentos disponibles: 1");
  });

  test("QR-04: actualizarIntentosQR muestra los intentos restantes", () => {
    window.__setQRState({
      bicicletaSeleccionada: bicicleta,
      intentosQRPorBicicleta: {
        "1": 1
      }
    });

    window.actualizarIntentosQR();

    expect(document.getElementById("intentosQR").textContent)
      .toContain("Intentos disponibles: 2");
  });

  test("QR-05: escanearQR no abre el modal si no hay bicicleta seleccionada", () => {
    window.__setQRState({
      bicicletaSeleccionada: null
    });

    window.escanearQR();

    expect(window.bootstrap.Modal.getOrCreateInstance)
      .not.toHaveBeenCalled();

    expect(modalInstance.show).not.toHaveBeenCalled();
  });

  test("QR-06: escanearQR abre el modal con el código de la bicicleta", () => {
    window.__setQRState({
      bicicletaSeleccionada: bicicleta,
      qrVerificado: false,
      intentosQRPorBicicleta: {
        "1": 0
      }
    });

    window.escanearQR();

    expect(
      document.getElementById("codigoBicicletaQRModal").textContent
    ).toContain("PB-001");

    expect(window.bootstrap.Modal.getOrCreateInstance)
      .toHaveBeenCalledWith(modalQR);

    expect(modalInstance.show).toHaveBeenCalled();
  });

  test("QR-07: escanearQR no permite volver a escanear un QR ya verificado", () => {
    window.__setQRState({
      bicicletaSeleccionada: bicicleta,
      qrVerificado: true,
      intentosQRPorBicicleta: {
        "1": 1
      }
    });

    window.escanearQR();

    expect(modalInstance.show).not.toHaveBeenCalled();
  });

  test("QR-08: escanearQR no abre el modal cuando se agotaron los tres intentos", () => {
    window.__setQRState({
      bicicletaSeleccionada: bicicleta,
      qrVerificado: false,
      intentosQRPorBicicleta: {
        "1": 3
      }
    });

    window.escanearQR();

    expect(modalInstance.show).not.toHaveBeenCalled();
  });

  test("QR-09: validarQRPopup acredita el QR cuando la lectura simulada es exitosa", () => {
    window.__setQRState({
      bicicletaSeleccionada: bicicleta,
      qrVerificado: false,
      intentosQRPorBicicleta: {
        "1": 0
      }
    });

    jest.spyOn(window.Math, "random").mockReturnValue(0.5);

    window.validarQRPopup();

    expect(
      document.getElementById("btnValidarQRModal").disabled
    ).toBe(true);

    jest.advanceTimersByTime(5000);

    let state = window.__getQRState();

    expect(state.qrVerificado).toBe(true);
    expect(state.intentosQRPorBicicleta["1"]).toBe(1);

    jest.advanceTimersByTime(1200);

    expect(
      document.getElementById("btnContinuarPaso").disabled
    ).toBe(false);

    expect(modalInstance.hide).toHaveBeenCalled();
    expect(mockAvanzarPaso).toHaveBeenCalled();
  });

  test("QR-10: validarQRPopup registra un intento cuando la lectura falla", () => {
    window.__setQRState({
      bicicletaSeleccionada: bicicleta,
      qrVerificado: false,
      intentosQRPorBicicleta: {
        "1": 0
      }
    });

    jest.spyOn(window.Math, "random").mockReturnValue(0.9);

    window.validarQRPopup();

    jest.advanceTimersByTime(5000);

    const state = window.__getQRState();

    expect(state.qrVerificado).toBe(false);
    expect(state.intentosQRPorBicicleta["1"]).toBe(1);

    expect(
      document.getElementById("btnValidarQRModal").disabled
    ).toBe(false);
  });

  test("QR-11: validarQRPopup no supera el límite de tres intentos", () => {
    window.__setQRState({
      bicicletaSeleccionada: bicicleta,
      qrVerificado: false,
      intentosQRPorBicicleta: {
        "1": 2
      }
    });

    jest.spyOn(window.Math, "random").mockReturnValue(0.9);

    window.validarQRPopup();

    jest.advanceTimersByTime(5000);

    let state = window.__getQRState();

    expect(state.intentosQRPorBicicleta["1"]).toBe(3);
    expect(state.qrVerificado).toBe(false);

    // La aplicación cierra el modal y luego libera la selección.
    jest.advanceTimersByTime(1800);

    state = window.__getQRState();

    expect(state.intentosQRPorBicicleta["1"]).toBe(3);
    expect(state.bicicletaSeleccionada).toBeNull();

    expect(mockMostrarBicicletas).toHaveBeenCalled();
  });

  test("QR-12: validarQRPopup no ejecuta la validación sin bicicleta seleccionada", () => {
    window.__setQRState({
      bicicletaSeleccionada: null,
      qrVerificado: false
    });

    const randomSpy = jest.spyOn(window.Math, "random");

    window.validarQRPopup();

    expect(randomSpy).not.toHaveBeenCalled();

    const state = window.__getQRState();

    expect(state.bicicletaSeleccionada).toBeNull();
    expect(state.qrVerificado).toBe(false);
  });

  test("QR-13: limpiarSeleccionBicicleta elimina la selección y reinicia el estado del QR", () => {
    window.__setQRState({
      bicicletaSeleccionada: bicicleta,
      qrVerificado: true,
      intentosQRPorBicicleta: {
        "1": 2
      }
    });

    window.limpiarSeleccionBicicleta();

    const state = window.__getQRState();

    expect(state.bicicletaSeleccionada).toBeNull();
    expect(state.qrVerificado).toBe(false);

    expect(document.getElementById("btnAlquilar").disabled)
      .toBe(true);

      expect(document.getElementById("contenedorQR").classList)
      .toContain("d-none");

    expect(document.getElementById("resultadoQR").textContent)
      .toBe("");
  });
});
