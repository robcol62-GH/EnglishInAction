
const btnMicrophone = document.getElementById("btnMicrophone");
const btnRepeat = document.getElementById("btnRepeat");
const btnNewConversation = document.getElementById("btnNewConversation");

const studentMessage = document.getElementById("studentMessage");
const waiterReply = document.getElementById("waiterReply");
const replyContainer = document.getElementById("replyContainer");

const statusText = document.getElementById("status");
const microphoneText = document.getElementById("microphoneText");

let conversationHistory = [];
let lastReply = "";

const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition = null;
let isListening = false;

// CONFIGURAZIONE RICONOSCIMENTO VOCALE
if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = "en-GB";
    recognition.continuous = false;
    recognition.interimResults = false;
}

// AVVIO MICROFONO
btnMicrophone.addEventListener("click", () => {
    if (!recognition) {
        alert("Speech recognition is not supported by this browser. Please use Google Chrome.");
        return;
    }

    if (isListening) {
        recognition.stop();
        return;
    }

    try {
        recognition.start();
    } catch (error) {
        console.error("Microphone error:", error);
    }
});

// QUANDO IL MICROFONO SI ATTIVA
if (recognition) {
    recognition.onstart = () => {
        isListening = true;
        btnMicrophone.classList.add("listening");
        statusText.textContent = "Listening...";
        microphoneText.textContent = "I'm listening. Speak in English!";
    };

    // QUANDO VIENE RICONOSCIUTA LA VOCE
    recognition.onresult = async (event) => {
        const transcript = event.results[0][0].transcript.trim();

        studentMessage.textContent = transcript;
        statusText.textContent = "Thinking...";
        microphoneText.textContent = "The waiter is preparing an answer...";
        replyContainer.hidden = true;

        await sendToGemini(transcript);
    };

    recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        statusText.textContent = "Microphone error";
        microphoneText.textContent = "Please try again.";
    };

    recognition.onend = () => {
        isListening = false;
        btnMicrophone.classList.remove("listening");

        if (statusText.textContent === "Listening...") {
            statusText.textContent = "Ready";
            microphoneText.textContent = "Press the microphone and start speaking";
        }
    };
}

// INVIO DEL MESSAGGIO A GEMINI
async function sendToGemini(transcript) {
    conversationHistory.push({
        role: "user",
        parts: [{ text: transcript }]
    });

    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                messages: conversationHistory
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Server error");
        }

        lastReply = data.reply;

        conversationHistory.push({
            role: "model",
            parts: [{ text: lastReply }]
        });

        waiterReply.textContent = lastReply;
        replyContainer.hidden = false;

        statusText.textContent = "Ready";
        microphoneText.textContent = "Press the microphone to continue";

        speak(lastReply);

    } catch (error) {
        console.error("Conversation error:", error);

        statusText.textContent = "Connection error";
        microphoneText.textContent = "Please try again.";

        alert("Sorry! I cannot connect to the waiter right now.");
    }
}

// VOCE DEL BARISTA
function speak(text) {
    if (!("speechSynthesis" in window)) {
        return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-GB";
    utterance.rate = 0.9;
    utterance.pitch = 1;

    window.speechSynthesis.speak(utterance);
}

// RIPETI ULTIMA RISPOSTA
btnRepeat.addEventListener("click", () => {
    if (lastReply) {
        speak(lastReply);
    }
});

// NUOVA CONVERSAZIONE
btnNewConversation.addEventListener("click", () => {
    conversationHistory = [];
    lastReply = "";

    studentMessage.textContent = "Your words will appear here...";
    waiterReply.textContent = "";
    replyContainer.hidden = true;

    statusText.textContent = "Ready";
    microphoneText.textContent = "Press the microphone and start speaking";

    window.speechSynthesis.cancel();
});
