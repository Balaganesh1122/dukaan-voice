export const VOICE_LANGUAGES = {
  Telugu: "te-IN",
  Hindi: "hi-IN",
  English: "en-IN"
};

export function getSpeechRecognition() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function speak(text, language = "en-IN") {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language;
  utterance.rate = 0.94;
  window.speechSynthesis.speak(utterance);
}

export function listenOnce(language, onText, onError, onEnd) {
  const Recognition = getSpeechRecognition();
  if (!Recognition) {
    onError("Speech recognition is not available in this browser. You can type the transaction instead.");
    return null;
  }

  const recognition = new Recognition();
  recognition.lang = language;
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    let finalText = "";
    let interimText = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const part = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalText += part;
      else interimText += part;
    }
    onText(finalText || interimText, Boolean(finalText));
  };
  recognition.onerror = (event) => {
    const messages = {
      "not-allowed": "Microphone permission was blocked. Allow microphone access in your browser.",
      "no-speech": "I could not hear anything. Please try again a little closer to the microphone.",
      "audio-capture": "No microphone was found. Check your microphone connection.",
      "network": "Speech recognition needs a network connection in this browser. Try again or type the transaction."
    };
    onError(messages[event.error] || "I couldn't understand that. Please try again or type the transaction.");
  };
  recognition.onend = () => onEnd?.();
  try {
    recognition.start();
    return recognition;
  } catch {
    onError("The microphone could not start. Please try again.");
    return null;
  }
}