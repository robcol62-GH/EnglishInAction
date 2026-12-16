(() => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const synth = window.speechSynthesis;

  const micButton = document.getElementById("micButton");
  const micLabel = document.getElementById("micLabel");
  const repeatButton = document.getElementById("repeatButton");
  const status = document.getElementById("status");
  const transcript = document.getElementById("transcript");
  const conversation = document.getElementById("conversation");

  let recognition = null;
  let listening = false;
  let lastWaiterLine = "Good morning! Welcome to our café. What would you like?";

  function addMessage(role, text) {
    const article = document.createElement("article");
    article.className = `message ${role}`;
    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = role === "assistant" ? "W" : "Y";
    const wrap = document.createElement("div");
    wrap.className = "bubble-wrap";
    const speaker = document.createElement("div");
    speaker.className = "speaker";
    speaker.textContent = role === "assistant" ? "WAITER" : "YOU";
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.textContent = text;
    wrap.append(speaker, bubble);
    article.append(avatar, wrap);
    conversation.append(article);
    conversation.scrollTop = conversation.scrollHeight;
  }

  function speak(text) {
    lastWaiterLine = text;
    if (!("speechSynthesis" in window)) {
      status.textContent = "Your browser cannot play speech. Please read the waiter's message.";
      return;
    }
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-GB";
    utterance.rate = 0.92;
    utterance.onstart = () => status.textContent = "The waiter is speaking…";
    utterance.onend = () => status.textContent = "Your turn. Press the microphone and speak.";
    synth.speak(utterance);
  }

  // This is intentionally a small, transparent rule-based prototype.
  // It reacts to the recognised transcript; it does not repair or correct it.
  function waiterReply(rawText) {
    const heard = rawText.toLowerCase();
    if (/\b(hello|hi|good morning|good afternoon)\b/.test(heard)) {
      return "Hello! It's lovely to see you. What can I get for you?";
    }
    if (/\b(cappuccino|coffee|espresso|latte|tea|water|juice|milk)\b/.test(heard)) {
      return "Certainly! I'll prepare that for you. Would you like anything to eat?";
    }
    if (/\b(sandwich|panini|toast|cake|croissant|cake|cookie|salad|pizza)\b/.test(heard)) {
      return "Of course! We have that today. Would you like something to drink as well?";
    }
    if (/\b(menu|list|what have|what do you have)\b/.test(heard)) {
      return "Today we have coffee, tea, cappuccino, fresh juice, sandwiches and cakes. What would you like?";
    }
    if (/\b(how much|price|cost|bill|pay|check)\b/.test(heard)) {
      return "Certainly. Would you like the bill now, or would you like anything else first?";
    }
    if (/\b(thank you|thanks)\b/.test(heard)) {
      return "You're very welcome! Have a lovely day.";
    }
    if (/\b(bye|goodbye|see you)\b/.test(heard)) {
      return "Goodbye! Thank you for coming. See you next time!";
    }
    if (/\b(no|nothing|that's all|that is all)\b/.test(heard)) {
      return "All right. Is there anything else I can help you with?";
    }
    return "I'm sorry, I didn't quite catch that. Could you say that again, please?";
  }

  function finishTurn(recognisedText) {
    const exactTranscript = recognisedText.trim();
    if (!exactTranscript) {
      status.textContent = "I didn't hear any words. Please try again.";
      return;
    }
    transcript.textContent = exactTranscript;
    addMessage("student", exactTranscript);
    const reply = waiterReply(exactTranscript);
    addMessage("assistant", reply);
    speak(reply);
  }

  function setListening(active) {
    listening = active;
    micButton.classList.toggle("listening", active);
    micLabel.textContent = active ? "LISTENING… CLICK TO STOP" : "TALK TO THE WAITER";
  }

  if (!SpeechRecognition) {
    micButton.disabled = true;
    micButton.style.opacity = ".55";
    status.textContent = "Speech recognition is not available in this browser. Please try the latest Google Chrome.";
    micLabel.textContent = "MICROPHONE NOT SUPPORTED";
  } else {
    recognition = new SpeechRecognition();
    recognition.lang = "en-GB";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    let finalText = "";
    recognition.onstart = () => {
      finalText = "";
      transcript.textContent = "Listening…";
      status.textContent = "I'm listening. Speak in English.";
      setListening(true);
    };
    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const part = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += part;
        else interim += part;
      }
      transcript.textContent = (finalText + " " + interim).trim() || "Listening…";
    };
    recognition.onerror = (event) => {
      const messages = {
        "not-allowed": "Microphone permission denied. Allow microphone access in your browser.",
        "no-speech": "No speech detected. Please try again.",
        "network": "The browser speech service is unavailable. Check your internet connection.",
        "audio-capture": "No microphone was found. Check your device."
      };
      status.textContent = messages[event.error] || `Speech recognition error: ${event.error}`;
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
      if (finalText.trim()) finishTurn(finalText);
      else if (status.textContent.includes("I'm listening")) status.textContent = "No words were recognised. Please try again.";
    };

    micButton.addEventListener("click", () => {
      if (listening) {
        recognition.stop();
        return;
      }
      try {
        synth.cancel();
        recognition.start();
      } catch (error) {
        status.textContent = "The microphone is busy. Wait a moment and try again.";
      }
    });
  }

  repeatButton.addEventListener("click", () => speak(lastWaiterLine));
})();
