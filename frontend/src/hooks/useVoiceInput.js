import { useCallback, useEffect, useRef, useState } from "react";

function getSpeechRecognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported() {
  return Boolean(getSpeechRecognitionCtor());
}

function friendlySpeechError(code) {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. Allow microphone access in your browser settings or type your question instead.";
    case "no-speech":
      return "No speech detected. Try speaking clearly closer to your microphone, or type your question below.";
    case "audio-capture":
      return "No microphone was found on this device. You can still type your question below.";
    case "network":
      return "Speech recognition needs a network connection in this browser. Please type your question below.";
    case "aborted":
      return "";
    default:
      return "Could not capture voice input. Please try again or type your question below.";
  }
}

/**
 * Browser-native SpeechRecognition hook (zero external dependencies).
 *
 * - Never auto-submits recognized text; callers display the transcript
 *   inside the editable input so users confirm before sending.
 * - Handles permission denial, unsupported browsers, and clean unmount.
 */
export function useVoiceInput({ lang = "en-IN", onTranscript = () => {} } = {}) {
  const supported = isSpeechRecognitionSupported();
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState("");
  const recognitionRef = useRef(null);
  const onTranscriptRef = useRef(onTranscript);
  const committedTextRef = useRef("");

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const stop = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) {
      setIsListening(false);
      setInterimTranscript("");
      return;
    }
    try {
      rec.stop();
    } catch {
      // Ignore already-stopped errors
    }
    setIsListening(false);
    setInterimTranscript("");
  }, []);

  const start = useCallback(
    (existingText = "") => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setError(
          "Voice input is not supported in this browser. Please use Chrome, Edge, or Safari, or type your question below."
        );
        return false;
      }

      // Clean up any previous session
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onresult = null;
          recognitionRef.current.onerror = null;
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {
          // Ignore abort errors
        }
        recognitionRef.current = null;
      }

      setError("");
      setInterimTranscript("");
      committedTextRef.current = existingText ? `${existingText.trim()} ` : "";

      try {
        const recognition = new Ctor();
        recognition.lang = lang;
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          setIsListening(true);
          setError("");
        };

        recognition.onresult = (event) => {
          let finalChunk = "";
          let interimChunk = "";
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            const transcript = result?.[0]?.transcript || "";
            if (result.isFinal) {
              finalChunk += transcript;
            } else {
              interimChunk += transcript;
            }
          }

          if (finalChunk.trim()) {
            const combined = `${committedTextRef.current}${finalChunk.trim()}`.trim();
            committedTextRef.current = `${combined} `;
            onTranscriptRef.current(combined);
            setInterimTranscript("");
          } else if (interimChunk) {
            setInterimTranscript(interimChunk);
          }
        };

        recognition.onerror = (event) => {
          const message = friendlySpeechError(event?.error);
          if (message) setError(message);
          setIsListening(false);
          setInterimTranscript("");
        };

        recognition.onend = () => {
          setIsListening(false);
          setInterimTranscript("");
          recognitionRef.current = null;
        };

        recognitionRef.current = recognition;
        recognition.start();
        return true;
      } catch {
        setError(
          "Could not start voice recognition. Please check microphone permissions or type your question."
        );
        setIsListening(false);
        recognitionRef.current = null;
        return false;
      }
    },
    [lang]
  );

  const clearError = useCallback(() => {
    setError("");
  }, []);

  useEffect(() => {
    return () => {
      const rec = recognitionRef.current;
      if (rec) {
        try {
          rec.onresult = null;
          rec.onerror = null;
          rec.onend = null;
          rec.abort();
        } catch {
          // Ignore unmount abort errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  return {
    supported,
    isListening,
    interimTranscript,
    error,
    start,
    stop,
    clearError,
  };
}
