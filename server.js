
const express = require("express");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const WAITER_INSTRUCTION = `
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

If the customer asks to speak to the manager and you decide
to call the manager, set action to "call_manager".

Do not call the manager just because the customer mentions
the word manager. Use your judgment based on the conversation.
`;

const MANAGER_INSTRUCTION = `
You are the manager of a café in England.

You are a new speaker entering the conversation.
You do NOT know what the customer discussed with the waiter.
Do not pretend that you know what happened before.

Start by greeting the customer politely and asking how you
can help.

You must:
- Speak only English.
- Be professional, friendly and helpful.
- Accept free-form requests.
- Never correct the customer's grammar or pronunciation.
- React only to the text you receive.
- Keep your replies conversational and reasonably short.

RETURNING THE CUSTOMER TO THE WAITER:

- If the customer explicitly asks to speak to the waiter again,
  set action to "return_waiter".
- If you cannot understand the customer's request or cannot
  help with it, you may ask:
  "Would you like me to bring the waiter back?"
- If the customer agrees, set action to "return_waiter".
- If the customer refuses, continue helping as the manager.
- Do not return to the waiter without the customer's request
  or agreement.
`;

app.post("/api/chat", async (req, res) => {
    try {
        const { messages, speaker = "waiter" } = req.body;

        console.log("RICHIESTA RICEVUTA DAL BROWSER");
        console.log("INTERLOCUTORE:", speaker);

        if (!Array.isArray(messages)) {
            return res.status(400).json({
                error: "Invalid conversation messages."
            });
        }

        const isManager = speaker === "manager";

        const systemInstruction = isManager
            ? MANAGER_INSTRUCTION
            : WAITER_INSTRUCTION;

        const groqMessages = messages.map(message => ({
            role: message.role === "model" ? "assistant" : message.role,
            content: (message.parts || [])
                .map(part => part.text || "")
                .join("")
        }));

        groqMessages.unshift({
            role: "system",
            content: systemInstruction + `

IMPORTANT:
Return ONLY a valid JSON object with these fields:
{
  "reply": "The exact sentence to say to the customer",
  "action": "none or call_manager"
}

Use "call_manager" only when you are the waiter
and you have decided to call the manager.
When you are the manager, always use "none".
Do not include Markdown or any text outside the JSON object.
`
        });

        const response = await fetch(
            "https://api.groq.com/openai/v1/chat/completions",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
                },
                body: JSON.stringify({
                    model: "openai/gpt-oss-120b",
                    messages: groqMessages,
                    response_format: {
                        type: "json_object"
                    }
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            console.error("ERRORE GROQ:", data);
            throw new Error(data.error?.message || "Groq API error");
        }

        const content = data.choices?.[0]?.message?.content;

        if (!content) {
            throw new Error("Empty response from Groq.");
        }

        const result = JSON.parse(content);

        const reply = result.reply;
        let action = "none";

        if (!isManager && result.action === "call_manager") {
            action = "call_manager";
        }

        if (isManager && result.action === "return_waiter") {
            action = "return_waiter";
        }

        if (typeof reply !== "string" || !reply.trim()) {
            throw new Error("Invalid reply received from Groq.");
        }

        res.json({
            reply: reply.trim(),
            action,
            speaker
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
