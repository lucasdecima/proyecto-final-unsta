/**
 * Pruebas estructurales de las páginas reales del proyecto.
 * Se leen los HTML del directorio raíz; no se copian ni modifican.
 */

const { TextEncoder, TextDecoder } = require("util");
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const root = process.cwd();

function cargarHTML(nombre) {
  const ruta = path.join(root, nombre);
  if (!fs.existsSync(ruta)) {
    throw new Error(`No se encontró ${nombre} en la raíz del proyecto.`);
  }
  return new JSDOM(fs.readFileSync(ruta, "utf8")).window.document;
}

describe("login.html", () => {
  let doc;
  beforeAll(() => { doc = cargarHTML("login.html"); });

  test("contiene email, contraseña y selector de tipo de acceso", () => {
    expect(doc.getElementById("loginEmail")).not.toBeNull();
    expect(doc.getElementById("loginPassword")).not.toBeNull();
    expect(doc.querySelector('input[name="tipoAcceso"][value="usuario"]')).not.toBeNull();
    expect(doc.querySelector('input[name="tipoAcceso"][value="admin"]')).not.toBeNull();
  });

  test("contiene enlaces de registro y recuperación", () => {
    expect(doc.querySelector('a[href="registro.html"]')).not.toBeNull();
    expect(doc.querySelector('a[href="recuperar-password.html"]')).not.toBeNull();
  });

  test("contiene los modales utilizados por auth.js", () => {
    expect(doc.getElementById("welcomeModal")).not.toBeNull();
    expect(doc.getElementById("welcomeName")).not.toBeNull();
    expect(doc.getElementById("messageModal")).not.toBeNull();
    expect(doc.getElementById("messageTitle")).not.toBeNull();
    expect(doc.getElementById("messageText")).not.toBeNull();
  });
});

describe("registro.html", () => {
  let doc;
  beforeAll(() => { doc = cargarHTML("registro.html"); });

  test("contiene los campos y validadores esperados", () => {
    [
      "nombre", "nombreLongitud", "nombreLetras",
      "email", "emailFormato", "emailExiste",
      "password", "passLongitud", "passMayuscula",
      "passMinuscula", "passNumero", "btnRegistrar"
    ].forEach(id => expect(doc.getElementById(id)).not.toBeNull());
  });

  test("el botón de registro comienza deshabilitado", () => {
    expect(doc.getElementById("btnRegistrar").disabled).toBe(true);
  });

  test("ofrece volver al login", () => {
    expect(doc.querySelector('a[href="login.html"]')).not.toBeNull();
  });
});

describe("recuperar-password.html", () => {
  let doc;
  beforeAll(() => { doc = cargarHTML("recuperar-password.html"); });

  test("contiene el campo y la acción de recuperación", () => {
    expect(doc.getElementById("emailRecuperacion")).not.toBeNull();
    expect(doc.querySelector('[onclick="solicitarRecuperacionPassword()"]')).not.toBeNull();
  });

  test("ofrece volver al login", () => {
    expect(doc.querySelector('a[href="login.html"]')).not.toBeNull();
  });
});

describe("index.html", () => {
  let doc;
  beforeAll(() => { doc = cargarHTML("index.html"); });

  test("contiene los principales módulos de cliente", () => {
    [
      "mapa", "btnAbrirAlquiler", "tripTable",
      "viajeActivoCard", "btnFinalizarViaje",
      "listaEncuestasPendientes", "listaCargosPendientes",
      "rentBikeModal", "paymentModal", "reporteDesperfectoModal"
    ].forEach(id => expect(doc.getElementById(id)).not.toBeNull());
  });

  test("documenta el ID duplicado nombreUsuario detectado en el HTML actual", () => {
    const coincidencias = [...doc.querySelectorAll('[id="nombreUsuario"]')];
    expect(coincidencias).toHaveLength(2);
  });

  test("incluye los scripts principales", () => {
    const scripts = [...doc.querySelectorAll("script[src]")].map(s => s.getAttribute("src"));
    expect(scripts).toContain("js/auth.js");
    expect(scripts).toContain("js/app.js");
  });
});

describe("admin.html", () => {
  let doc;
  beforeAll(() => { doc = cargarHTML("admin.html"); });

  test("el contenido administrativo inicia oculto", () => {
    expect(doc.getElementById("adminContenido")).not.toBeNull();
    expect(doc.getElementById("adminContenido").style.display).toBe("none");
  });

  test("incluye las siete secciones de administración", () => {
    const vistas = [...doc.querySelectorAll("[data-admin-view]")].map(x => x.dataset.adminView);
    expect(vistas).toEqual(expect.arrayContaining([
      "resumen", "reportes", "encuestas", "usuarios",
      "membresias", "bicicletas", "estaciones", "viajes"
    ]));
  });

  test("cada botón de menú apunta a una sección existente", () => {
    const vistas = new Set([...doc.querySelectorAll("[data-admin-view]")].map(x => x.dataset.adminView));
    const botones = [...doc.querySelectorAll("[data-admin-section]")];
    expect(botones.length).toBeGreaterThan(0);
    botones.forEach(boton => expect(vistas.has(boton.dataset.adminSection)).toBe(true));
  });

  test("carga auth.js y admin.js", () => {
    const scripts = [...doc.querySelectorAll("script[src]")].map(s => s.getAttribute("src"));
    expect(scripts).toContain("js/auth.js");
    expect(scripts.some(src => src.startsWith("js/admin.js"))).toBe(true);
  });

  test("registra los enlaces del footer que llaman showSection", () => {
    const llamadas = [...doc.querySelectorAll('footer [onclick*="showSection"]')]
      .map(a => a.getAttribute("onclick"));
    expect(llamadas.length).toBeGreaterThan(0);
    expect(llamadas.some(x => x.includes("'home'"))).toBe(true);
    expect(llamadas.some(x => x.includes("'perfil'"))).toBe(true);
  });
});
