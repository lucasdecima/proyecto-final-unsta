/**
 * Pruebas unitarias de las validaciones exportadas por js/auth.js.
 * No se conecta a Supabase ni modifica datos.
 */

 
const {
  nombreValido,
  emailValido,
  passwordValida
} = require("../js/auth.js");

describe("Validación de nombre", () => {
  test.each([
    ["Ana", true],
    ["Paula Barrionuevo", true],
    ["José María", true],
    ["Al", false],
    ["A".repeat(30), true],
    ["A".repeat(31), false],
    ["Paula123", false],
    ["Paula-Barrionuevo", false],
    ["", false]
  ])("nombre %p => %p", (nombre, esperado) => {
    expect(nombreValido(nombre)).toBe(esperado);
  });
});

describe("Validación de email", () => {
  test.each([
    ["persona@dominio.com", true],
    ["nombre.apellido@empresa.com.ar", true],
    ["persona@dominio", false],
    ["@dominio.com", false],
    ["persona dominio.com", false],
    ["", false]
  ])("email %p => %p", (email, esperado) => {
    expect(emailValido(email)).toBe(esperado);
  });
});

describe("Validación de contraseña", () => {
  test.each([
    ["Abcdefg1", true],
    ["ClaveSegura2026", true],
    ["abcdefg1", false],
    ["ABCDEFG1", false],
    ["Abcdefgh", false],
    ["Ab1", false],
    ["", false]
  ])("contraseña %p => %p", (password, esperado) => {
    expect(passwordValida(password)).toBe(esperado);
  });
});
