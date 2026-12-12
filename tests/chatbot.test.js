
const fs = require("fs");
const path = require("path");
const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const { JSDOM } = require("jsdom");

const chatbotSource = fs.readFileSync(
    path.join(__dirname, "../js/chatbot.js"),
    "utf8"
);

const chatbotHTML = `
    <div id="chatbot-toggle"></div>
    <div id="chatbot-window" aria-hidden="true"></div>
    <button id="chatbot-close"></button>
    <div id="chatbot-messages"></div>
    <div id="chatbot-options"></div>
`;

describe("PILI - Chatbot P&L BIKE", () => {
    let dom;
    let window;
    let document;
    let errorSpy;

    async function iniciarChatbot(html = chatbotHTML) {
        const respuesta = {
            ok: true,
            text: jest.fn().mockResolvedValue(html)
        };

        window.fetch = jest.fn().mockResolvedValue(respuesta);

        window.eval(chatbotSource);

        document.dispatchEvent(
            new window.Event("DOMContentLoaded")
        );

        await new Promise(resolve => setTimeout(resolve, 0));

        return respuesta;
    }

    beforeEach(() => {
        dom = new JSDOM(
            `
                <!DOCTYPE html>
                <html>
                <body>
                    <script src="http://localhost/js/chatbot.js"></script>
                </body>
                </html>
            `,
            {
                url: "http://localhost/index.html",
                runScripts: "outside-only"
            }
        );

        window = dom.window;
        document = window.document;

        errorSpy = jest.spyOn(
            window.console,
            "error"
        ).mockImplementation(() => {});
    });

    afterEach(() => {
        errorSpy.mockRestore();
        window.close();
    });

    test("Debe cargar el componente HTML de Pili", async () => {
        await iniciarChatbot();

        expect(window.fetch).toHaveBeenCalledTimes(1);

        expect(
            document.getElementById("chatbot-toggle")
        ).not.toBeNull();

        expect(
            document.getElementById("chatbot-window")
        ).not.toBeNull();
    });

    test("Debe mostrar un error si no encuentra el script", async () => {
        document.querySelector("script").remove();

        await iniciarChatbot();

        expect(errorSpy).toHaveBeenCalledTimes(1);

        expect(errorSpy.mock.calls[0][0]).toBe(
            "Error al cargar Pili:"
        );

        expect(errorSpy.mock.calls[0][1].message).toBe(
            "No se encontró chatbot.js"
);
    });

    test("Debe manejar un error al cargar el HTML", async () => {
        window.fetch = jest.fn().mockResolvedValue({
            ok: false
        });

        window.eval(chatbotSource);

        document.dispatchEvent(
            new window.Event("DOMContentLoaded")
        );

        await new Promise(resolve => setTimeout(resolve, 0));

        expect(errorSpy).toHaveBeenCalled();
    });

    test("Debe mostrar las cuatro categorías principales", async () => {
        await iniciarChatbot();

        const opciones = document.getElementById(
            "chatbot-options"
        );

        const botones = opciones.querySelectorAll(
            ".chatbot-category-option"
        );

        expect(botones).toHaveLength(4);

        expect(botones[0].textContent).toContain(
            "Membresías y pagos"
        );

        expect(botones[1].textContent).toContain(
            "Alquileres y devoluciones"
        );

        expect(botones[2].textContent).toContain(
            "Estaciones y bicicletas"
        );

        expect(botones[3].textContent).toContain(
            "Problemas y consultas"
        );
    });

    test("Debe mostrar las preguntas de una categoría", async () => {
        await iniciarChatbot();

        const opciones = document.getElementById(
            "chatbot-options"
        );

        const categoria = opciones.querySelector(
            ".chatbot-category-option"
        );

        categoria.click();

        const preguntas = opciones.querySelectorAll(
            ".chatbot-question-option"
        );

        expect(preguntas).toHaveLength(2);

        expect(preguntas[0].textContent).toContain(
            "membresías"
        );

        expect(preguntas[1].textContent).toContain(
            "vence mi membresía"
        );
    });

    test("Debe mostrar la respuesta correspondiente a una pregunta", async () => {
        await iniciarChatbot();

        const opciones = document.getElementById(
            "chatbot-options"
        );

        opciones.querySelector(
            ".chatbot-category-option"
        ).click();

        opciones.querySelector(
            ".chatbot-question-option"
        ).click();

        const mensajes = document.getElementById(
            "chatbot-messages"
        );

        expect(mensajes.children).toHaveLength(2);

        expect(
            mensajes.children[0].textContent
        ).toContain("¿Qué membresías ofrece P&L BIKE?");

        expect(
            mensajes.children[1].textContent
        ).toContain("$13.000");

        expect(
            mensajes.children[1].textContent
        ).toContain("$20.000");

        expect(
            document.getElementById("chatbot-window")
                .classList.contains("chatbot-answer-mode")
        ).toBe(true);
    });

    test("Debe permitir volver al menú principal", async () => {
        await iniciarChatbot();

        const opciones = document.getElementById(
            "chatbot-options"
        );

        opciones.querySelector(
            ".chatbot-category-option"
        ).click();

        opciones.querySelector(
            ".chatbot-back-option"
        ).click();

        expect(
            opciones.querySelectorAll(
                ".chatbot-category-option"
            )
        ).toHaveLength(4);
    });

    test("Debe mostrar las acciones finales después de una respuesta", async () => {
        await iniciarChatbot();

        const opciones = document.getElementById(
            "chatbot-options"
        );

        opciones.querySelector(
            ".chatbot-category-option"
        ).click();

        opciones.querySelector(
            ".chatbot-question-option"
        ).click();

        expect(
            opciones.querySelector(
                ".chatbot-action-option"
            )
        ).not.toBeNull();

        expect(
            opciones.querySelector(
                ".chatbot-close-option"
            )
        ).not.toBeNull();
    });

    test("Debe limpiar la conversación al volver al menú", async () => {
        await iniciarChatbot();

        const opciones = document.getElementById(
            "chatbot-options"
        );

        opciones.querySelector(
            ".chatbot-category-option"
        ).click();

        opciones.querySelector(
            ".chatbot-question-option"
        ).click();

        opciones.querySelector(
            ".chatbot-action-option"
        ).click();

        expect(
            document.getElementById("chatbot-messages")
                .children
        ).toHaveLength(0);

        expect(
            opciones.querySelectorAll(
                ".chatbot-category-option"
            )
        ).toHaveLength(4);
    });

    test("Debe cerrar el chatbot y limpiar los mensajes", async () => {
        await iniciarChatbot();

        const toggle = document.getElementById(
            "chatbot-toggle"
        );

        const ventana = document.getElementById(
            "chatbot-window"
        );

        const opciones = document.getElementById(
            "chatbot-options"
        );

        toggle.click();

        opciones.querySelector(
            ".chatbot-category-option"
        ).click();

        opciones.querySelector(
            ".chatbot-question-option"
        ).click();

        opciones.querySelector(
            ".chatbot-close-option"
        ).click();

        expect(
            ventana.classList.contains("chatbot-open")
        ).toBe(false);

        expect(
            ventana.getAttribute("aria-hidden")
        ).toBe("true");

        expect(
            toggle.getAttribute("aria-expanded")
        ).toBe("false");

        expect(
            document.getElementById("chatbot-messages")
                .children
        ).toHaveLength(0);
    });

    test("Debe reiniciar la conversación al abrir nuevamente", async () => {
        await iniciarChatbot();

        const toggle = document.getElementById(
            "chatbot-toggle"
        );

        const opciones = document.getElementById(
            "chatbot-options"
        );

        toggle.click();

        opciones.querySelector(
            ".chatbot-category-option"
        ).click();

        toggle.click();

        expect(
            opciones.querySelectorAll(
                ".chatbot-category-option"
            )
        ).toHaveLength(4);

        expect(
            document.getElementById("chatbot-messages")
                .children
        ).toHaveLength(0);

        expect(
            toggle.getAttribute("aria-expanded")
        ).toBe("true");
    });

    test("No debe interpretar contenido de mensajes como HTML", async () => {
        await iniciarChatbot();

        const opciones = document.getElementById(
            "chatbot-options"
        );

        opciones.querySelector(
            ".chatbot-category-option"
        ).click();

        opciones.querySelector(
            ".chatbot-question-option"
        ).click();

        const mensajes = document.getElementById(
            "chatbot-messages"
        );

        expect(
            mensajes.querySelector("script")
        ).toBeNull();
    });
});
