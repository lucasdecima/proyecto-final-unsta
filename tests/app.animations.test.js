
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

const appJsSource = fs.readFileSync(
    path.join(__dirname, "../js/app.js"),
    "utf8"
);

describe("Animaciones y accesibilidad de app.js", () => {
    let dom;
    let window;
    let document;
    let callbacksDOMContentLoaded;
    let observadores;
    let solicitudesRAF;
    let listenersWindow;
    let reducirMovimiento;

    class IntersectionObserverMock {
        constructor(callback, opciones) {
            this.callback = callback;
            this.opciones = opciones;
            this.elementosObservados = [];
            this.elementosDejadosDeObservar = [];
            observadores.push(this);
        }

        observe(elemento) {
            this.elementosObservados.push(elemento);
        }

        unobserve(elemento) {
            this.elementosDejadosDeObservar.push(elemento);
        }

        disconnect() {}

        simular(entradas) {
            this.callback(entradas, this);
        }
    }

    function crearElemento(clases, atributos = {}) {
        const elemento = document.createElement("div");

        if (clases) {
            elemento.className = clases;
        }

        Object.entries(atributos).forEach(([clave, valor]) => {
            elemento.setAttribute(clave, valor);
        });

        document.body.appendChild(elemento);

        return elemento;
    }

    function prepararEntorno(opciones = {}) {
        reducirMovimiento =
            opciones.reducirMovimiento || false;

        callbacksDOMContentLoaded = [];
        observadores = [];
        solicitudesRAF = [];
        listenersWindow = {};

        dom = new JSDOM(
            "<!DOCTYPE html><html><body></body></html>",
            {
                url: "http://localhost/index.html",
                runScripts: "outside-only"
            }
        );

        window = dom.window;
        document = window.document;

        const documentAddEventListener =
            document.addEventListener.bind(document);

        jest.spyOn(
            document,
            "addEventListener"
        ).mockImplementation((tipo, callback, opciones) => {
            if (tipo === "DOMContentLoaded") {
                callbacksDOMContentLoaded.push(callback);
                return;
            }

            documentAddEventListener(tipo, callback, opciones);
        });

        window.matchMedia = jest.fn(() => ({
            matches: reducirMovimiento,
            media: "(prefers-reduced-motion: reduce)",
            onchange: null,
            addListener: jest.fn(),
            removeListener: jest.fn(),
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            dispatchEvent: jest.fn()
        }));

        window.IntersectionObserver =
            IntersectionObserverMock;

        window.requestAnimationFrame = jest.fn(callback => {
            solicitudesRAF.push(callback);
            return solicitudesRAF.length;
        });

        window.addEventListener = jest.fn(
            (tipo, callback, opciones) => {
                if (!listenersWindow[tipo]) {
                    listenersWindow[tipo] = [];
                }

                listenersWindow[tipo].push({
                    callback,
                    opciones
                });
            }
        );

        window.innerHeight = 800;

        window.eval(appJsSource);

        return window;
    }

    function ejecutarDOMContentLoaded() {
    callbacksDOMContentLoaded
        .slice(0, 2)
        .forEach(callback => {
            callback.call(document, {
                type: "DOMContentLoaded"
            });
        });
    }

    function dispararInterseccion(
        observador,
        elemento,
        intersectando
    ) {
        observador.simular([
            {
                target: elemento,
                isIntersecting: intersectando
            }
        ]);
    }

    function ejecutarRAF(indice, tiempo) {
        const callback = solicitudesRAF[indice];

        if (!callback) {
            throw new Error(
                `No existe una solicitud RAF en el índice ${indice}`
            );
        }

        callback(tiempo);
    }

    afterEach(() => {
        if (dom) {
            dom.window.close();
            dom = null;
        }

        jest.restoreAllMocks();
    });

   test("ANI-01: registra los tres listeners DOMContentLoaded", () => {
    prepararEntorno();

    expect(callbacksDOMContentLoaded).toHaveLength(3);
    });

    test("ANI-02: observa las secciones expandibles con threshold 0.15", () => {
        prepararEntorno();

        const seccion1 = crearElemento("seccion-expande");
        const seccion2 = crearElemento("seccion-expande");

        ejecutarDOMContentLoaded();

        const observador = observadores[0];

        expect(observador.opciones).toEqual({
            threshold: 0.15
        });

        expect(observador.elementosObservados).toEqual([
            seccion1,
            seccion2
        ]);
    });

    test("ANI-03: agrega is-expanded cuando una sección entra en pantalla", () => {
        prepararEntorno();

        const seccion = crearElemento("seccion-expande");

        ejecutarDOMContentLoaded();

        dispararInterseccion(
            observadores[0],
            seccion,
            true
        );

        expect(
            seccion.classList.contains("is-expanded")
        ).toBe(true);
    });

    test("ANI-04: quita is-expanded cuando una sección sale de pantalla", () => {
        prepararEntorno();

        const seccion = crearElemento(
            "seccion-expande is-expanded"
        );

        ejecutarDOMContentLoaded();

        dispararInterseccion(
            observadores[0],
            seccion,
            false
        );

        expect(
            seccion.classList.contains("is-expanded")
        ).toBe(false);
    });

    test("ANI-05: muestra directamente las secciones cuando se reduce el movimiento", () => {
        prepararEntorno({
            reducirMovimiento: true
        });

        const seccion1 = crearElemento("seccion-expande");
        const seccion2 = crearElemento("seccion-expande");

        ejecutarDOMContentLoaded();

        expect(
            seccion1.classList.contains("is-expanded")
        ).toBe(true);

        expect(
            seccion2.classList.contains("is-expanded")
        ).toBe(true);
    });

    test("ANI-06: observa los elementos reveal con threshold 0.18", () => {
        prepararEntorno();

        const tarjeta = crearElemento("tarjeta-reveal");
        const texto = crearElemento("texto-reveal");

        ejecutarDOMContentLoaded();

        const observadorReveal = observadores[1];

        expect(observadorReveal.opciones).toEqual({
            threshold: 0.18
        });

        expect(
            observadorReveal.elementosObservados
        ).toEqual([tarjeta, texto]);
    });

    test("ANI-07: agrega y quita is-visible según la intersección", () => {
        prepararEntorno();

        const tarjeta = crearElemento("tarjeta-reveal");

        ejecutarDOMContentLoaded();

        const observadorReveal = observadores[1];

        dispararInterseccion(
            observadorReveal,
            tarjeta,
            true
        );

        expect(
            tarjeta.classList.contains("is-visible")
        ).toBe(true);

        dispararInterseccion(
            observadorReveal,
            tarjeta,
            false
        );

        expect(
            tarjeta.classList.contains("is-visible")
        ).toBe(false);
    });

    test("ANI-08: asigna retrasos progresivos por sección", () => {
        prepararEntorno();

        const seccion1 = document.createElement("section");
        const tarjeta1 = document.createElement("div");
        const tarjeta2 = document.createElement("div");
        const texto1 = document.createElement("div");

        tarjeta1.className = "tarjeta-reveal";
        tarjeta2.className = "tarjeta-reveal";
        texto1.className = "texto-reveal";

        seccion1.append(tarjeta1, tarjeta2, texto1);

        const seccion2 = document.createElement("section");
        const tarjeta3 = document.createElement("div");

        tarjeta3.className = "tarjeta-reveal";

        seccion2.appendChild(tarjeta3);

        document.body.append(seccion1, seccion2);

        ejecutarDOMContentLoaded();

        expect(
            tarjeta1.style.getPropertyValue("--reveal-delay")
        ).toBe("0ms");

        expect(
            tarjeta2.style.getPropertyValue("--reveal-delay")
        ).toBe("110ms");

        expect(
            tarjeta3.style.getPropertyValue("--reveal-delay")
        ).toBe("0ms");

        expect(
            texto1.style.getPropertyValue("--reveal-delay")
        ).toBe("");
    });

    test("ANI-09: muestra directamente los elementos reveal con movimiento reducido", () => {
        prepararEntorno({
            reducirMovimiento: true
        });

        const tarjeta = crearElemento("tarjeta-reveal");
        const texto = crearElemento("texto-reveal");

        ejecutarDOMContentLoaded();

        expect(
            tarjeta.classList.contains("is-visible")
        ).toBe(true);

        expect(
            texto.classList.contains("is-visible")
        ).toBe(true);
    });

    test("ANI-10: no configura parallax cuando el movimiento está reducido", () => {
        prepararEntorno({
            reducirMovimiento: true
        });

        crearElemento("scroll-parallax");

        ejecutarDOMContentLoaded();

        expect(listenersWindow.scroll).toBeUndefined();
        expect(listenersWindow.resize).toBeUndefined();
    });

    test("ANI-11: configura los eventos scroll y resize para parallax", () => {
        prepararEntorno();

        crearElemento("scroll-parallax");

        ejecutarDOMContentLoaded();

        expect(listenersWindow.scroll).toHaveLength(1);
        expect(listenersWindow.resize).toHaveLength(1);

        expect(
            listenersWindow.scroll[0].opciones
        ).toEqual({
            passive: true
        });
    });

    test("ANI-12: limita el desplazamiento parallax entre -30px y 30px", () => {
        prepararEntorno();

        const seccionSuperior = crearElemento("scroll-parallax");
        const seccionInferior = crearElemento("scroll-parallax");

        seccionSuperior.getBoundingClientRect = jest.fn(() => ({
            top: -50,
            bottom: 150,
            height: 200
        }));

        seccionInferior.getBoundingClientRect = jest.fn(() => ({
            top: 650,
            bottom: 850,
            height: 200
        }));

        ejecutarDOMContentLoaded();

        expect(
            seccionSuperior.style.getPropertyValue("--parallax-y")
        ).toBe("30px");

        expect(
            seccionInferior.style.getPropertyValue("--parallax-y")
        ).toBe("-30px");
    });

    test("ANI-13: no calcula parallax para secciones fuera de pantalla", () => {
        prepararEntorno();

        const seccion = crearElemento("scroll-parallax");

        seccion.style.setProperty("--parallax-y", "10px");

        seccion.getBoundingClientRect = jest.fn(() => ({
            top: 2000,
            bottom: 2200,
            height: 200
        }));

        ejecutarDOMContentLoaded();

        expect(
            seccion.style.getPropertyValue("--parallax-y")
        ).toBe("10px");
    });

    test("ANI-14: evita solicitar múltiples RAF por eventos scroll consecutivos", () => {
        prepararEntorno();

        crearElemento("scroll-parallax");

        ejecutarDOMContentLoaded();

        // Se limpia la solicitud inicial del parallax.
        solicitudesRAF = [];

        const scroll = listenersWindow.scroll[0].callback;

        scroll();
        scroll();
        scroll();

        expect(
            window.requestAnimationFrame
        ).toHaveBeenCalledTimes(1);

        expect(solicitudesRAF).toHaveLength(1);
    });

    test("ANI-15: vuelve a permitir RAF después de completar la actualización", () => {
        prepararEntorno();

        crearElemento("scroll-parallax");

        ejecutarDOMContentLoaded();

        solicitudesRAF = [];

        const scroll = listenersWindow.scroll[0].callback;

        scroll();

        ejecutarRAF(0, 1000);

        scroll();

        expect(
            window.requestAnimationFrame
        ).toHaveBeenCalledTimes(2);
    });

    test("ANI-16: observa los contadores con threshold 0.5", () => {
        prepararEntorno();

        const contador = crearElemento(
            "contador-estadistica",
            {
                "data-target": "1000"
            }
        );

        ejecutarDOMContentLoaded();

        const observadorContadores = observadores[2];

        expect(
            observadorContadores.opciones
        ).toEqual({
            threshold: 0.5
        });

        expect(
            observadorContadores.elementosObservados
        ).toContain(contador);
    });

    test("ANI-17: inicia el contador desde cero y solicita una animación", () => {
        prepararEntorno();

        const contador = crearElemento(
            "contador-estadistica",
            {
                "data-target": "1000",
                "data-prefix": "$",
                "data-suffix": " ARS"
            }
        );

        ejecutarDOMContentLoaded();

        dispararInterseccion(
            observadores[2],
            contador,
            true
        );

        expect(contador.textContent).toBe("$0 ARS");

        expect(
            window.requestAnimationFrame
        ).toHaveBeenCalledTimes(1);
    });

    test("ANI-18: calcula un valor intermedio durante la animación del contador", () => {
        prepararEntorno();

        const contador = crearElemento(
            "contador-estadistica",
            {
                "data-target": "1000"
            }
        );

        jest.spyOn(
            window.performance,
            "now"
        ).mockReturnValue(100);

        ejecutarDOMContentLoaded();

        dispararInterseccion(
            observadores[2],
            contador,
            true
        );

        ejecutarRAF(0, 1000);

        expect(contador.textContent).toBe("875");

        expect(solicitudesRAF).toHaveLength(2);
    });

    test("ANI-19: muestra el valor final y deja de solicitar animaciones", () => {
        prepararEntorno();

        const contador = crearElemento(
            "contador-estadistica",
            {
                "data-target": "1500"
            }
        );

        jest.spyOn(
            window.performance,
            "now"
        ).mockReturnValue(100);

        ejecutarDOMContentLoaded();

        dispararInterseccion(
            observadores[2],
            contador,
            true
        );

        ejecutarRAF(0, 1900);

        expect(contador.textContent).toBe("1.500");

        expect(solicitudesRAF).toHaveLength(1);
    });

test("ANI-20: utiliza prefijo, sufijo y formato argentino", () => {
    prepararEntorno({
        reducirMovimiento: true
    });

    const contador = crearElemento(
        "contador-estadistica",
        {
            "data-target": "25000",
            "data-prefix": "$",
            "data-suffix": " ARS"
        }
    );

    ejecutarDOMContentLoaded();

    dispararInterseccion(
        observadores[0],
        contador,
        true
    );

    expect(contador.textContent).toBe("$25.000 ARS");
});



test("ANI-21: con movimiento reducido muestra el valor final sin solicitar RAF", () => {
    prepararEntorno({
        reducirMovimiento: true
    });

    const contador = crearElemento(
        "contador-estadistica",
        {
            "data-target": "500"
        }
    );

    ejecutarDOMContentLoaded();

    dispararInterseccion(
        observadores[0],
        contador,
        true
    );

    expect(contador.textContent).toBe("500");

    expect(
        window.requestAnimationFrame
    ).not.toHaveBeenCalled();
});


    test("ANI-22: ignora contadores con valores no numéricos", () => {
        prepararEntorno();

        const contador = crearElemento(
            "contador-estadistica",
            {
                "data-target": "invalido"
            }
        );

        ejecutarDOMContentLoaded();

        dispararInterseccion(
            observadores[2],
            contador,
            true
        );

        expect(contador.textContent).toBe("");

        expect(
            window.requestAnimationFrame
        ).not.toHaveBeenCalled();
    });

    test("ANI-23: deja de observar un contador después de activarlo", () => {
        prepararEntorno();

        const contador = crearElemento(
            "contador-estadistica",
            {
                "data-target": "100"
            }
        );

        ejecutarDOMContentLoaded();

        const observador = observadores[2];

        dispararInterseccion(
            observador,
            contador,
            true
        );

        expect(
            observador.elementosDejadosDeObservar
        ).toContain(contador);
    });

    test("ANI-24: no crea observador de contadores cuando no hay contadores", () => {
        prepararEntorno();

        ejecutarDOMContentLoaded();

        // Se crean los observadores de secciones y reveal,
        // pero no el observador de contadores.
        expect(observadores).toHaveLength(2);
    });
});
