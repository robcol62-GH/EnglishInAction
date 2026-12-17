
const btnMicrophone = document.getElementById("btnMicrophone");
const btnRepeat = document.getElementById("btnRepeat");
const btnNewConversation = document.getElementById("btnNewConversation");
const conversationMessages = document.getElementById("conversationMessages");
const statusText = document.getElementById("status");
const microphoneText = document.getElementById("microphoneText");

let conversationHistory = [];
let waiterHistory = [];
let lastReply = "";
let currentSpeaker = "waiter";

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition = null;
let isListening = false;
let isProcessing = false;
let turnSent = false;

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

    if (isListening || isProcessing) return;

    try {
        recognition.start();
    } catch (error) {
        console.error("Microphone error:", error);
    }
});

// QUANDO IL MICROFONO SI ATTIVA
let accumulatedTranscript = "";
let manualStopRequested = false;

// Pulsante START / STOP
btnMicrophone.addEventListener("click", () => {

    if (!recognition) {
        alert("Speech recognition is not supported. Please use Google Chrome.");
        return;
    }

    if (isProcessing) return;

    if (isListening) {
        manualStopRequested = true;
        statusText.textContent = "Finishing...";
        microphoneText.textContent = "Processing your words...";
        recognition.stop();
        return;
    }

    try {
        manualStopRequested = false;
        accumulatedTranscript = "";
        recognition.start();
    } catch (error) {
        console.error("Microphone error:", error);
    }
});

if (recognition) {

    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => {
        isListening = true;
        turnSent = false;

        btnMicrophone.classList.add("listening");
        btnMicrophone.textContent = "■";
        microphoneText.textContent = "LISTENING – PRESS TO STOP";
        statusText.textContent = "Listening...";    };

    recognition.onresult = (event) => {

        let interimTranscript = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {

            const text = event.results[i][0].transcript;

            if (event.results[i].isFinal) {
                accumulatedTranscript += text + " ";
            } else {
                interimTranscript += text;
            }
        }
    };

    recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        statusText.textContent = "Microphone error";
        microphoneText.textContent = "Please try again.";
    };

    recognition.onend = async () => {

        isListening = false;
        btnMicrophone.classList.remove("listening");
        btnMicrophone.textContent = "🎙";
        
        if (!manualStopRequested) {
            statusText.textContent = "Microphone paused";
            microphoneText.textContent = "Press START to continue speaking.";
            return;
        }

        manualStopRequested = false;

        const transcript = accumulatedTranscript.trim();

        if (!transcript || turnSent) {
            statusText.textContent = "Ready";
            microphoneText.textContent = "No speech detected. Press START to try again.";
            return;
        }

        turnSent = true;
        addMessage("YOU", transcript);
        isProcessing = true;
        btnMicrophone.disabled = true;

        statusText.textContent = "THINKING...";
        microphoneText.textContent = "The interlocutor is preparing an answer...";
        btnMicrophone.textContent = "…";

        try {
            await sendToGroq(transcript);
        } finally {
            isProcessing = false;
            btnMicrophone.disabled = false;
            btnMicrophone.textContent = "🎙";
            statusText.textContent = "Ready";
            microphoneText.textContent = "READY – Press to start speaking";
            accumulatedTranscript = "";
        }
    };
}
function addMessage(speaker, text) {

    const isStudent = speaker === "YOU";
    const isManager = speaker === "MANAGER";

    const message = document.createElement("div");

    message.className = isStudent
        ? "message student-message"
        : "message waiter-message";

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = isStudent ? "Y" : isManager ? "M" : "W";

    const content = document.createElement("div");
    content.className = "message-content";

    const label = document.createElement("span");
    label.className = "speaker";
    label.textContent = speaker;

    const paragraph = document.createElement("p");
    paragraph.textContent = text;

    content.appendChild(label);
    content.appendChild(paragraph);

    message.appendChild(avatar);
    message.appendChild(content);

    conversationMessages.appendChild(message);
    message.scrollIntoView({ behavior: "smooth", block: "nearest" });
}


// INVIO DEL MESSAGGIO A GROQ
async function sendToGroq(transcript) {

    const previousHistory = [...conversationHistory];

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
                messages: conversationHistory,
                speaker: currentSpeaker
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

        addMessage(currentSpeaker === "manager" ? "MANAGER" : "WAITER", lastReply);
        statusText.textContent = "Ready";

        // PASSAGGIO DAL WAITER AL MANAGER
        if (data.action === "call_manager" && currentSpeaker === "waiter") {

            microphoneText.textContent = "The waiter is calling the manager...";

            await speakAndWait(lastReply);
            waiterHistory = [...conversationHistory];

            await introduceManager();

        // RITORNO DAL MANAGER AL WAITER
        } else if (data.action === "return_waiter" && currentSpeaker === "manager") {

            microphoneText.textContent = "The manager is calling the waiter...";

            await speakAndWait(lastReply);

            currentSpeaker = "waiter";
            conversationHistory = [...waiterHistory];

            await introduceWaiter();

        } else {

            microphoneText.textContent =
                currentSpeaker === "waiter"
                    ? "The waiter is ready. Press the microphone to continue."
                    : "The manager is ready. Press the microphone to continue.";

            speak(lastReply);
        }

    } catch (error) {
        console.error("Conversation error:", error);

        conversationHistory = previousHistory;

        statusText.textContent = "Connection error";
        microphoneText.textContent = "Please try again.";

        alert("Sorry! I cannot connect right now.");
    }
}

// PRESENTAZIONE DEL DIRETTORE
async function introduceManager() {

    currentSpeaker = "manager";
    waiterHistory = [...conversationHistory];

    // Cronologia autonoma: il direttore non conosce
    // i dettagli della conversazione con il cameriere.
    conversationHistory = [{
        role: "user",
        parts: [{
            text: "A customer has asked to speak with you. Please greet them and ask how you can help."
        }]
    }];

    statusText.textContent = "The manager is here...";
    microphoneText.textContent = "The manager is arriving...";

    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                messages: conversationHistory,
                speaker: "manager"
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

        addMessage("MANAGER", lastReply);
        statusText.textContent = "Ready";
        microphoneText.textContent = "The manager is ready to help you.";

        speak(lastReply);

    } catch (error) {
        console.error("Manager introduction error:", error);

        statusText.textContent = "Connection error";
        microphoneText.textContent = "The manager could not be reached. Please try again.";
    }
}


// RITORNO DEL WAITER
async function introduceWaiter() {

    currentSpeaker = "waiter";
    conversationHistory = [...waiterHistory];

    conversationHistory.push({
        role: "user",
        parts: [{
            text: "The manager is returning the customer to you. Welcome the customer back briefly and continue helping them, remembering your previous conversation."
        }]
    });

    statusText.textContent = "The waiter is back...";
    microphoneText.textContent = "The waiter is returning...";

    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                messages: conversationHistory,
                speaker: "waiter"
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

        waiterHistory = [...conversationHistory];

        addMessage("WAITER", lastReply);

        statusText.textContent = "Ready";
        microphoneText.textContent = "The waiter is ready to help you.";

        speak(lastReply);

    } catch (error) {
        console.error("Waiter introduction error:", error);

        statusText.textContent = "Connection error";
        microphoneText.textContent = "The waiter could not return. Please try again.";
    }
}

 // SELEZIONE DELLA VOCE
function getSpeakerVoice() {
    const voices = window.speechSynthesis.getVoices();

    const voiceName = currentSpeaker === "manager"
        ? "Google UK English Female"
        : "Google UK English Male";

    return voices.find(voice => voice.name === voiceName)
        || voices.find(voice => voice.lang === "en-GB");
}

// SINTESI VOCALE
function speak(text) {
    if (!("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = getSpeakerVoice();
    utterance.lang = "en-GB";
    utterance.rate = 0.9;
    utterance.pitch = 1;

    window.speechSynthesis.speak(utterance);
}

// SINTESI VOCALE CON ATTESA DELLA FINE
function speakAndWait(text) {
    return new Promise((resolve) => {
        if (!("speechSynthesis" in window)) {
            resolve();
            return;
        }

        window.speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = getSpeakerVoice();
        utterance.lang = "en-GB";
        utterance.rate = 0.9;
        utterance.pitch = 1;

        utterance.onend = resolve;
        utterance.onerror = resolve;

        window.speechSynthesis.speak(utterance);
    });
}

// RIPETI ULTIMA RISPOSTA
btnRepeat.addEventListener("click", () => {
    if (lastReply) {
        speak(lastReply);
    }
});

// NUOVA CONVERSAZIONE
btnNewConversation.addEventListener("click", () => {

    window.speechSynthesis.cancel();

    conversationHistory = [];
    waiterHistory = [];
    lastReply = "";
    currentSpeaker = "waiter";
    accumulatedTranscript = "";
    manualStopRequested = false;
    turnSent = false;    
    conversationMessages.innerHTML = "";
    addMessage("WAITER", "Good morning! Welcome to our café. What can I get for you?");
    statusText.textContent = "Ready";
    microphoneText.textContent = "Press the microphone and start speaking";

    btnMicrophone.disabled = false;
});
