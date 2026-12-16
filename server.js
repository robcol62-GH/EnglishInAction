
const express = require("express");
const dotenv = require("dotenv");
const { GoogleGenAI } = require("@google/genai");
const path = require("path");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

app.post("/api/chat", async (req, res) => {
    try {
        const { messages } = req.body;

        console.log("RICHIESTA RICEVUTA DAL BROWSER");

        let response;
        const maxAttempts = 3;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                console.log(`Tentativo Gemini ${attempt}/${maxAttempts}`);

                response = await ai.models.generateContent({
                    model: "gemini-3.8-flash",
                    contents: messages,
                    config: {
                        systemInstruction: `
You are a friendly waiter in a café in England.

You must:
- Speak only English.
- Respond naturally to the customer's requests.
- Remember the conversation and its context.
- Accept free-form requests, not only standard menu orders.
- Never correct the customer's grammar or pronunciation.
- Never rewrite or improve what the customer said.
- React only to the text you receive.
- If you do not understand, politely ask the customer to repeat.
- Keep your replies conversational and reasonably short.
`
                    }
                });

                break;

            } catch (error) {
                const status = error.status || error.code;

                console.error("Gemini error:", status, error.message);

                const temporaryError =
                    status === 503 ||
                    status === 429 ||
                    (status >= 500 && status <= 599);

                if (!temporaryError || attempt === maxAttempts) {
                    throw error;
                }

                const delay = 2000 * Math.pow(2, attempt - 1);

                console.log(`Nuovo tentativo tra ${delay / 1000} secondi...`);

                await wait(delay);
            }
        }

        res.json({
            reply: response.text
        });

    } catch (error) {
        console.error("ERRORE FINALE:", error);

        res.status(503).json({
            error: "The waiter is temporarily unavailable. Please try again."
        });
    }
});

app.listen(PORT, () => {
    console.log(`ENGLISH IN ACTION running at http://localhost:${PORT}`);
});
