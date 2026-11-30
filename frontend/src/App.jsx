
import {
  AlertCircle,
  ArrowRight,
  Bus,
  CheckCircle2,
  Clock,
  MapPin,
  Menu,
  Mic,
  Moon,
  Navigation,
  ShieldCheck,
  Sun,
  Train,
  Volume2,
  Wallet,
} from "lucide-react";

import { useEffect, useRef, useState } from "react";
import "./App.css";
import OceanVisualizer from "./OceanVisualizer";

const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const MAX_HISTORY = 5;

function App() {
  // THEME

  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem("safar-theme");
    return saved ? saved === "dark" : true;
  });

  useEffect(() => {
    localStorage.setItem("safar-theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  // JOURNEY DETAILS

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [problem, setProblem] = useState("Delayed train");
  const [budget, setBudget] = useState("");

  // SUPPORTED CITIES

  const [supportedCities, setSupportedCities] = useState([]);
  const [citiesLoading, setCitiesLoading] = useState(false);

  // API STATES

  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // JOURNEY HISTORY

  const [journeyHistory, setJourneyHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  // VOICE STATES

  const [voiceText, setVoiceText] = useState("");
  const [voiceInterim, setVoiceInterim] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("idle");
  const [voiceError, setVoiceError] = useState("");
  const [voiceLanguage, setVoiceLanguage] = useState("en-IN");

  // CONVERSATION

  const [conversation, setConversation] = useState([]);
  const [pendingField, setPendingField] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [conversationStarted, setConversationStarted] = useState(false);

  // AUTOMATIC VOICE

  const [autoVoiceActive, setAutoVoiceActive] = useState(false);

  const autoListenRef = useRef(false);
  const pendingFieldRef = useRef("");

  // AUDIO RECORDING REFERENCES

  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);

  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const animationFrameRef = useRef(null);

  const speechDetectedRef = useRef(false);
  const lastAudioTimeRef = useRef(0);
  const recordingCancelledRef = useRef(false);

  const recordingGenerationRef = useRef(0);
  const startInProgressRef = useRef(false);

  // INITIAL DATA

  useEffect(() => {
    fetchJourneyHistory();
    fetchSupportedCities();

    return () => {
      autoListenRef.current = false;
      recordingCancelledRef.current = true;
      recordingGenerationRef.current++;

      cleanupAudioMonitor();
      stopMicrophoneTracks();

      const recorder = mediaRecorderRef.current;

      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // Recorder may already have stopped.
        }
      }

      window.speechSynthesis?.cancel();
    };
  }, []);

  // FETCH CITIES

  async function fetchSupportedCities() {
    setCitiesLoading(true);

    try {
      const response = await fetch(`${API_BASE}/api/cities`);

      if (!response.ok) {
        throw new Error("Unable to load supported cities.");
      }

      const data = await response.json();

      setSupportedCities(
        Array.isArray(data.cities) ? data.cities : []
      );
    } catch (err) {
      console.error("City API Error:", err);
    } finally {
      setCitiesLoading(false);
    }
  }

  // CLEANUP AUDIO MONITOR

  function cleanupAudioMonitor() {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    if (audioContextRef.current) {
      const context = audioContextRef.current;

      audioContextRef.current = null;
      analyserRef.current = null;

      if (context.state !== "closed") {
        context.close().catch(() => {});
      }
    }
  }

  // STOP MICROPHONE

  function stopMicrophoneTracks() {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        track.stop();
      });

      mediaStreamRef.current = null;
    }
  }

  // TEXT TO SPEECH

  function speakText(text) {
    if (!("speechSynthesis" in window)) {
      setVoiceError("Speech output is not supported in this browser.");
      return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(text);

    speech.lang = voiceLanguage;
    speech.rate = 0.95;
    speech.pitch = 1;

    speech.onstart = () => {
      setVoiceStatus("speaking");
    };

    speech.onend = () => {
      setVoiceStatus("idle");

      if (autoListenRef.current && pendingFieldRef.current) {
        window.setTimeout(() => {
          if (
            autoListenRef.current &&
            pendingFieldRef.current &&
            !mediaRecorderRef.current &&
            !startInProgressRef.current
          ) {
            startVoiceInput();
          }
        }, 500);
      }
    };

    speech.onerror = () => {
      setVoiceStatus("idle");
      setVoiceError("Unable to play the voice response.");
    };

    window.speechSynthesis.speak(speech);
  }

  // CONVERSATION HELPERS

  function addMessage(role, text) {
    setConversation((previous) => [
      ...previous,
      {
        role,
        text,
        id: Date.now() + Math.random(),
      },
    ]);
  }

  function askQuestion(question) {
    addMessage("assistant", question);
    speakText(question);
  }

  // BUDGET PARSER

  function parseBudget(text) {
    const value = text
      .toLowerCase()
      .replace(/,/g, "")
      .replace(/\s+/g, " ")
      .trim();

    if (
      /any budget|no budget|doesn't matter|does not matter|whatever budget|कोई भी बजट|कोई सीमा नहीं|बजट की चिंता नहीं/i.test(
        value
      )
    ) {
      return "Any budget";
    }

    const numberWords = {
      "one thousand five hundred": 1500,
      "one thousand and five hundred": 1500,
      "fifteen hundred": 1500,
      "two thousand five hundred": 2500,
      "two thousand and five hundred": 2500,
      "three thousand five hundred": 3500,
      "five thousand five hundred": 5500,
      "one thousand": 1000,
      "two thousand": 2000,
      "three thousand": 3000,
      "four thousand": 4000,
      "five thousand": 5000,
      "six thousand": 6000,
      "seven thousand": 7000,
      "eight thousand": 8000,
      "nine thousand": 9000,
      "ten thousand": 10000,
      "five hundred": 500,
      "six hundred": 600,
      "seven hundred": 700,
      "eight hundred": 800,
      "nine hundred": 900,
      "one hundred": 100,
      "दो हजार": 2000,
      "तीन हजार": 3000,
      "चार हजार": 4000,
      "पांच हजार": 5000,
      "पाँच हजार": 5000,
      "एक हजार पांच सौ": 1500,
      "एक हजार पाँच सौ": 1500,
      "पंद्रह सौ": 1500,
      "पन्द्रह सौ": 1500,
      "एक हजार": 1000,
      "पांच सौ": 500,
      "पाँच सौ": 500,
      "छह सौ": 600,
      "सात सौ": 700,
      "आठ सौ": 800,
      "नौ सौ": 900,
      "एक सौ": 100,
      "ढाई हजार": 2500,
      "डेढ़ हजार": 1500,
      "डेढ हजार": 1500,
    };

    let normalized = value;

    const phrases = Object.keys(numberWords).sort(
      (a, b) => b.length - a.length
    );

    for (const phrase of phrases) {
      const escaped = phrase.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const boundaryPattern = /^[a-z]/i.test(phrase)
        ? `\\b${escaped}\\b`
        : escaped;

      normalized = normalized.replace(
        new RegExp(boundaryPattern, "gi"),
        String(numberWords[phrase])
      );
    }

    normalized = normalized.replace(
      /(\d+(?:\.\d+)?)\s*k\b/gi,
      (_, number) => String(Number(number) * 1000)
    );

    normalized = normalized.replace(
      /(\d+(?:\.\d+)?)\s*(?:thousand|हजार|हज़ार)/gi,
      (_, number) => String(Number(number) * 1000)
    );

    normalized = normalized.replace(
      /(\d+(?:\.\d+)?)\s*(?:hundred|सौ)/gi,
      (_, number) => String(Number(number) * 100)
    );

    const matches = [
      ...normalized.matchAll(
        /(?:₹|rs\.?\s*|rupees?\s*)?(\d+(?:\.\d+)?)/gi
      ),
    ];

    const amounts = matches
      .map((match) => Number(match[1]))
      .filter(
        (amount) =>
          Number.isFinite(amount) &&
          amount >= 50 &&
          amount <= 1000000
      );

    if (!amounts.length) return "";

    if (amounts.length >= 2) {
      const low = Math.min(...amounts);
      const high = Math.max(...amounts);

      return `₹${low}–₹${high}`;
    }

    const amount = amounts[0];

    const isUnder =
      /under|below|less than|within|upto|up to|maximum|max|not more than|कम|के अंदर|तक|तक का/i.test(
        value
      );

    const isAbove =
      /above|over|more than|greater than|minimum|min|at least|से ज्यादा|से अधिक|ऊपर/i.test(
        value
      );

    if (isUnder) return `Under ₹${amount}`;
    if (isAbove) return `Above ₹${amount}`;

    return `Under ₹${amount}`;
  }

  // CITY EXTRACTION

  function extractCities(text) {
    const cleanPlace = (place) =>
      place
        .replace(
          /\b(my train|the train|train|bus|journey|trip|travel|please|i need|i want|i have|and then|because|budget|under|below|within|less than|up to|upto|for|by|मेरा बजट|मुझे|और|क्योंकि)\b/gi,
          ""
        )
        .replace(/\s+/g, " ")
        .replace(/^[\s,.-]+|[\s,.-]+$/g, "")
        .trim();

    const stopWords =
      String.raw`(?:my project|my budget|my train|i need|i want|i have|and then|because|budget|under|below|within|less than|up to|upto|for|by|please|मेरा बजट|मुझे|और|क्योंकि)`;

    const patterns = [
      {
        regex: new RegExp(
          String.raw`\b(?:reach|go to|travel to|head to|पहुंचना है|जाना है)\s+(.+?)\s+\bfrom\b\s+(.+?)(?=\s+${stopWords}\b|[,.!?]|$)`,
          "i"
        ),
        reverse: true,
      },
      {
        regex: new RegExp(
          String.raw`\b(?:from|starting from|leaving from)\s+(.+?)\s+\b(?:to|towards)\b\s+(.+?)(?=\s+${stopWords}\b|[,.!?]|$)`,
          "i"
        ),
        reverse: false,
      },
      {
        regex: new RegExp(
          String.raw`^\s*(.+?)\s+(?:to|->|→)\s+(.+?)(?=\s+${stopWords}\b|[,.!?]|$)`,
          "i"
        ),
        reverse: false,
      },
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern.regex);

      if (!match) continue;

      const first = cleanPlace(match[1]);
      const second = cleanPlace(match[2]);

      if (
        first &&
        second &&
        first.length <= 50 &&
        second.length <= 50
      ) {
        return pattern.reverse
          ? [{ name: second }, { name: first }]
          : [{ name: first }, { name: second }];
      }
    }

    const fromMatch = text.match(
      new RegExp(
        String.raw`\bfrom\s+(.+?)(?=\s+(?:to|towards|${stopWords})\b|[,.!?]|$)`,
        "i"
      )
    );

    const toMatch = text.match(
      new RegExp(
        String.raw`\b(?:to|towards|reach)\s+(.+?)(?=\s+(?:from|${stopWords})\b|[,.!?]|$)`,
        "i"
      )
    );

    const result = [];

    if (fromMatch) {
      result.push({
        name: cleanPlace(fromMatch[1]),
        endpoint: "origin",
      });
    }

    if (toMatch) {
      result.push({
        name: cleanPlace(toMatch[1]),
        endpoint: "destination",
      });
    }

    return result.filter((item) => item.name);
  }

  // UPDATE PENDING FIELD

  function updatePendingField(field) {
    pendingFieldRef.current = field;
    setPendingField(field);
  }

  // PROCESS USER MESSAGE

  function processUserMessage(rawText) {
    const text = rawText.trim();
    const lower = text.toLowerCase();

    if (!text) return;

    addMessage("user", text);
    setVoiceText(text);
    setConversationStarted(true);
    setError("");

    let nextFrom = from;
    let nextTo = to;
    let nextBudget = budget;
    let nextProblem = problem;

    // Extract information from the complete message first.
    // This prevents a full sentence from being treated only as a budget answer.

    const cities = extractCities(text);

    if (cities.length >= 2) {
      nextFrom = cities[0].name;
      nextTo = cities[1].name;
    } else if (cities.length === 1) {
      if (cities[0].endpoint === "origin") {
        nextFrom = cities[0].name;
      } else if (cities[0].endpoint === "destination") {
        nextTo = cities[0].name;
      } else {
        nextTo = cities[0].name;
      }
    }

    // Detect disruption

    if (
      /missed connection|missed my train|train chhoot|ट्रेन छूट|कनेक्शन छूट/i.test(
        lower
      )
    ) {
      nextProblem = "Missed connection";
    } else if (
      /cancel|cancelled|canceled|रद्द|कैंसिल/i.test(lower)
    ) {
      nextProblem = "Cancelled train";
    } else if (
      /delay|delayed|late|लेट|देरी|देर से/i.test(lower)
    ) {
      nextProblem = "Delayed train";
    }

    // Detect budget

    const detectedBudget = parseBudget(text);

    if (detectedBudget) {
      nextBudget = detectedBudget;
    }

    // Use pending field only when the message did not provide that detail.

    const currentPending = pendingFieldRef.current;

    if (currentPending === "origin" && cities.length === 0) {
      nextFrom = text;
    }

    if (currentPending === "destination" && cities.length === 0) {
      nextTo = text;
    }

    if (
      currentPending === "budget" &&
      !detectedBudget &&
      cities.length === 0
    ) {
      const parsed = parseBudget(text);

      if (!parsed) {
        askQuestion(
          voiceLanguage === "hi-IN"
            ? "कृपया अपना बजट बताएं, जैसे 500 रुपये से कम या 2000 रुपये।"
            : "Please tell me your budget, for example under 500 rupees, 1500 rupees or 2000 rupees."
        );

        return;
      }

      nextBudget = parsed;
    }

    setFrom(nextFrom);
    setTo(nextTo);
    setBudget(nextBudget);
    setProblem(nextProblem);

    if (!nextFrom) {
      updatePendingField("origin");

      askQuestion(
        voiceLanguage === "hi-IN"
          ? "आप अभी किस शहर से यात्रा कर रहे हैं?"
          : "Which city are you travelling from?"
      );

      return;
    }

    if (!nextTo) {
      updatePendingField("destination");

      askQuestion(
        voiceLanguage === "hi-IN"
          ? "आपको किस शहर पहुंचना है?"
          : "Which city do you need to reach?"
      );

      return;
    }

    if (!nextBudget) {
      updatePendingField("budget");

      askQuestion(
        voiceLanguage === "hi-IN"
          ? "आपका अधिकतम बजट कितना है?"
          : "What is your maximum travel budget?"
      );

      return;
    }

    updatePendingField("");

    autoListenRef.current = false;
    setAutoVoiceActive(false);

    askQuestion(
      voiceLanguage === "hi-IN"
        ? "बहुत अच्छा! आपकी जानकारी मिल गई है। अब यात्रा के विकल्प देखने के लिए Find My Alternatives दबाएं।"
        : "Great! I have your journey details. Press Find My Alternatives to explore your travel options."
    );
  }

  // AUTOMATIC SILENCE DETECTION

  async function monitorSilence(stream, generation) {
    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioContextClass) {
        throw new Error("Audio monitoring is not supported.");
      }

      const audioContext = new AudioContextClass();

      audioContextRef.current = audioContext;

      await audioContext.resume();

      if (
        !autoListenRef.current ||
        generation !== recordingGenerationRef.current
      ) {
        await audioContext.close();
        return;
      }

      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();

      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.25;

      source.connect(analyser);

      analyserRef.current = analyser;

      const data = new Uint8Array(analyser.fftSize);

      speechDetectedRef.current = false;
      lastAudioTimeRef.current = Date.now();

      function checkAudio() {
        if (
          !autoListenRef.current ||
          generation !== recordingGenerationRef.current ||
          !mediaRecorderRef.current ||
          mediaRecorderRef.current.state !== "recording"
        ) {
          return;
        }

        analyser.getByteTimeDomainData(data);

        let sum = 0;

        for (let i = 0; i < data.length; i++) {
          const normalized = (data[i] - 128) / 128;
          sum += normalized * normalized;
        }

        const rms = Math.sqrt(sum / data.length);

        if (rms > 0.025) {
          speechDetectedRef.current = true;
          lastAudioTimeRef.current = Date.now();
        }

        const silenceDuration =
          Date.now() - lastAudioTimeRef.current;

        if (
          speechDetectedRef.current &&
          silenceDuration >= 1500
        ) {
          finishVoiceRecording();
          return;
        }

        if (
          !speechDetectedRef.current &&
          Date.now() - lastAudioTimeRef.current > 15000
        ) {
          setVoiceError(
            "I couldn't hear anything. Please speak closer to your microphone."
          );

          stopVoiceConversation();
          return;
        }

        animationFrameRef.current =
          requestAnimationFrame(checkAudio);
      }

      animationFrameRef.current =
        requestAnimationFrame(checkAudio);

    } catch (err) {
      console.error("Audio Monitor Error:", err);

      setVoiceError(
        "Unable to monitor microphone audio. Please try again."
      );

      stopVoiceConversation();
    }
  }

  // UPLOAD AUDIO TO GROQ BACKEND

  async function uploadRecording(blob, mimeType) {
    if (!blob || blob.size === 0) {
      setVoiceStatus("idle");
      setVoiceError("No audio was recorded. Please try again.");

      if (autoListenRef.current && pendingFieldRef.current) {
        setTimeout(() => {
          if (autoListenRef.current) startVoiceInput();
        }, 1000);
      }

      return;
    }

    setVoiceStatus("transcribing");
    setVoiceError("");
    setVoiceInterim("");

    try {
      const formData = new FormData();

      let extension = "webm";

      if (mimeType.includes("mp4")) {
        extension = "mp4";
      } else if (mimeType.includes("ogg")) {
        extension = "ogg";
      } else if (mimeType.includes("wav")) {
        extension = "wav";
      }

      formData.append(
        "audio",
        blob,
        `safarsaathi-recording.${extension}`
      );

      const response = await fetch(`${API_BASE}/api/transcribe`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Speech recognition failed."
        );
      }

      const recognisedText = data.text?.trim();

      if (!recognisedText) {
        throw new Error("No speech could be recognised.");
      }

      setVoiceText(recognisedText);
      setVoiceStatus("idle");

      processUserMessage(recognisedText);

    } catch (err) {
      console.error("Transcription Error:", err);

      setVoiceStatus("idle");
      setVoiceError(
        err.message ||
          "Unable to recognise your speech. Please try again."
      );

      autoListenRef.current = false;
      setAutoVoiceActive(false);
    }
  }

  // START RECORDING

  async function startVoiceInput() {
    if (
      startInProgressRef.current ||
      mediaRecorderRef.current
    ) {
      return;
    }

    if (!autoListenRef.current) return;

    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError(
        "Microphone access is unavailable. Use Chrome on localhost or a secure HTTPS website."
      );

      autoListenRef.current = false;
      setAutoVoiceActive(false);
      return;
    }

    if (!window.MediaRecorder) {
      setVoiceError(
        "Audio recording is not supported. Please update Chrome."
      );

      autoListenRef.current = false;
      setAutoVoiceActive(false);
      return;
    }

    startInProgressRef.current = true;

    setVoiceError("");
    setVoiceText("");
    setVoiceInterim("");

    recordingCancelledRef.current = false;

    const generation = ++recordingGenerationRef.current;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (
        !autoListenRef.current ||
        generation !== recordingGenerationRef.current
      ) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      let options = {};

      if (
        MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ) {
        options = {
          mimeType: "audio/webm;codecs=opus",
        };
      } else if (MediaRecorder.isTypeSupported("audio/webm")) {
        options = {
          mimeType: "audio/webm",
        };
      }

      const recorder = new MediaRecorder(stream, options);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstart = () => {
        setVoiceStatus("listening");
      };

      recorder.onerror = (event) => {
        console.error("MediaRecorder Error:", event.error);

        recordingGenerationRef.current++;
        recordingCancelledRef.current = true;

        setVoiceError("Microphone recording failed. Please try again.");

        autoListenRef.current = false;
        setAutoVoiceActive(false);
        setVoiceStatus("idle");

        cleanupAudioMonitor();
        stopMicrophoneTracks();

        mediaRecorderRef.current = null;
      };

      recorder.onstop = async () => {
        const chunks = audioChunksRef.current;
        const mimeType = recorder.mimeType || "audio/webm";

        audioChunksRef.current = [];
        mediaRecorderRef.current = null;

        cleanupAudioMonitor();
        stopMicrophoneTracks();

        if (
          recordingCancelledRef.current ||
          !autoListenRef.current
        ) {
          setVoiceStatus("idle");
          return;
        }

        const audioBlob = new Blob(chunks, {
          type: mimeType,
        });

        await uploadRecording(audioBlob, mimeType);
      };

      recorder.start();

      startInProgressRef.current = false;

      monitorSilence(stream, generation);

    } catch (err) {
      console.error("Microphone Error:", err);

      cleanupAudioMonitor();
      stopMicrophoneTracks();

      mediaRecorderRef.current = null;

      setVoiceStatus("idle");

      autoListenRef.current = false;
      setAutoVoiceActive(false);

      if (err.name === "NotAllowedError") {
        setVoiceError(
          "Microphone permission denied. Allow microphone access in Chrome site settings."
        );
      } else if (err.name === "NotFoundError") {
        setVoiceError("No microphone was found on this device.");
      } else {
        setVoiceError(
          "Unable to start recording. Please check your microphone."
        );
      }

    } finally {
      startInProgressRef.current = false;
    }
  }

  // AUTOMATICALLY FINISH RECORDING

  function finishVoiceRecording() {
    const recorder = mediaRecorderRef.current;

    if (!recorder || recorder.state === "inactive") {
      return;
    }

    cleanupAudioMonitor();

    try {
      recorder.stop();
    } catch (err) {
      console.error("Recording Stop Error:", err);
      setVoiceError("Unable to finish recording.");
      stopVoiceConversation();
    }
  }

  // STOP VOICE CONVERSATION

  function stopVoiceConversation() {
    autoListenRef.current = false;
    recordingCancelledRef.current = true;

    setAutoVoiceActive(false);

    window.speechSynthesis?.cancel();

    recordingGenerationRef.current++;

    cleanupAudioMonitor();

    const recorder = mediaRecorderRef.current;

    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // Already stopped.
      }
    }

    stopMicrophoneTracks();

    mediaRecorderRef.current = null;

    setVoiceStatus("idle");
    setVoiceInterim("");
  }

  // SPOKEN RECOMMENDATION

  function speakRecommendation(item, total) {
    const hours = Math.floor(item.duration / 60);
    const minutes = item.duration % 60;

    let response;

    if (voiceLanguage === "hi-IN") {
      response = `
        हमें आपके सफर के लिए ${total} विकल्प मिले हैं।
        हमारा विकल्प है ${item.name}।
        यह ${item.mode === "Bus" ? "बस" : "ट्रेन"} है।
        रवाना होने का समय ${item.departure} है।
        पहुंचने का समय ${item.arrival} है।
        अनुमानित किराया ${item.fare} रुपये है।
        सफर में ${hours} घंटे और ${minutes} मिनट लगेंगे।
        ${
          item.budget_match
            ? "यह विकल्प आपके बजट के अंदर है।"
            : "यह विकल्प आपके चुने हुए बजट से बाहर है।"
        }
      `;
    } else {
      response = `
        I found ${total} travel alternatives.
        Your option is ${item.name}.
        It is a ${item.mode}.
        Departure is at ${item.departure}.
        Arrival is at ${item.arrival}.
        Estimated fare is ${item.fare} rupees.
        Journey duration is ${hours} hours and ${minutes} minutes.
        ${
          item.budget_match
            ? "This option is within your budget."
            : "This option is outside your selected budget."
        }
      `;
    }

    speakText(response);
  }

  // FETCH JOURNEY HISTORY — MAXIMUM 5

  async function fetchJourneyHistory() {
    setHistoryLoading(true);
    setHistoryError("");

    try {
      const response = await fetch(`${API_BASE}/api/journeys`);

      if (!response.ok) {
        throw new Error("Unable to fetch journey history.");
      }

      const data = await response.json();

      const journeys = Array.isArray(data.journeys)
        ? data.journeys
        : [];

      const recentJourneys = [...journeys]
        .sort((a, b) => {
          const dateA = new Date(a.created_at || 0).getTime();
          const dateB = new Date(b.created_at || 0).getTime();

          return dateB - dateA;
        })
        .slice(0, MAX_HISTORY);

      setJourneyHistory(recentJourneys);

    } catch (err) {
      console.error("History API Error:", err);
      setHistoryError("Unable to load your journey history.");

    } finally {
      setHistoryLoading(false);
    }
  }

  // RECOMMENDATION API

  async function handleSearch(e) {
    e.preventDefault();

    if (!from.trim() || !to.trim() || !budget) {
      setError(
        "Please provide your starting city, destination and budget."
      );
      return;
    }

    if (from.trim().toLowerCase() === to.trim().toLowerCase()) {
      setError("Starting city and destination cannot be the same.");
      return;
    }

    setLoading(true);
    setError("");
    setResults([]);
    setMessage("");

    try {
      const response = await fetch(
        `${API_BASE}/api/recommendations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            origin: from.trim(),
            destination: to.trim(),
            problem,
            budget,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail?.[0]?.msg ||
            data.detail ||
            "Recommendation request failed."
        );
      }

      const recommendations = data.recommendations || [];

      setResults(recommendations);
      setMessage(data.message || "");

      await fetchJourneyHistory();

      if (recommendations.length > 0) {
        speakRecommendation(
          recommendations[0],
          recommendations.length
        );
      }

    } catch (err) {
      console.error("API Error:", err);

      setError(
        "Unable to connect to SafarSaathi. Please check that the backend is running."
      );

    } finally {
      setLoading(false);
    }
  }

  // MAIN UI

  return (
    <div className={`app ${darkMode ? "dark-mode" : "light-mode"}`}>

      {/* NAVIGATION */}

      <nav className="navbar">
        <div className="brand">
          <div className="brand-icon">
            <Train size={23} />
          </div>

          <span>
            Safar<span className="brand-highlight">Saathi</span>
          </span>
        </div>

        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#assistant">Travel Assistant</a>
          <a href="#about">About</a>
        </div>

        <div className="navbar-actions">
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setDarkMode((previous) => !previous)}
            aria-label={
              darkMode ? "Switch to light mode" : "Switch to dark mode"
            }
            title={
              darkMode ? "Switch to light mode" : "Switch to dark mode"
            }
          >
            {darkMode ? <Sun size={19} /> : <Moon size={19} />}
            <span>{darkMode ? "Light mode" : "Dark mode"}</span>
          </button>

          <a className="nav-button" href="#assistant">
            Get Assistance <ArrowRight size={16} />
          </a>
        </div>

        <Menu className="mobile-menu" />
      </nav>

      <main id="home">

        {/* HERO */}

        <section className="hero">
          <div className="hero-content">
            <div className="eyebrow">
              <span className="live-dot"></span>
              YOUR JOURNEY, OUR PRIORITY
            </div>

            <h1>
              When plans change,
              <br />
              <span>we find your way.</span>
            </h1>

            <p className="hero-description">
              Train delayed? Journey disrupted? Don't panic.
              Tell us what's happening, and we'll help you find
              the best way forward.
            </p>

            <div className="hero-features">
              <span>
                <ShieldCheck size={17} />
                Smart travel support
              </span>

              <span>
                <Mic size={17} />
                Voice-first assistance
              </span>
            </div>
          </div>

          <div className="hero-visual">
            <div className="visual-circle"></div>

            <div className="visual-card">
              <div className="visual-top">
                <span>YOUR JOURNEY</span>
                <Navigation size={18} />
              </div>

              <div className="route">
                <div className="route-point">
                  <span className="point"></span>

                  <div>
                    <small>FROM</small>
                    <strong>New Delhi</strong>
                  </div>
                </div>

                <div className="route-line"></div>

                <div className="route-point">
                  <span className="point destination"></span>

                  <div>
                    <small>TO</small>
                    <strong>Lucknow</strong>
                  </div>
                </div>
              </div>

              <div className="visual-footer">
                <Clock size={17} />
                <span>We're here when plans change.</span>
              </div>
            </div>

            <div className="floating-icon">
              <Train size={27} />
            </div>
          </div>
        </section>

        {/* TRAVEL ASSISTANT */}

        <section className="assistant-section" id="assistant">
          <div className="section-heading">
            <span>TRAVEL RECOVERY ASSISTANT</span>

            <h2>Let's get you moving again.</h2>

            <p>
              Share your journey details and we'll help explore alternatives.
            </p>
          </div>

          <form className="travel-form" onSubmit={handleSearch}>

            {/* VOICE INPUT */}

            <div className="voice-input-area">
              <OceanVisualizer status={voiceStatus} />

              <select
                className="voice-language"
                value={voiceLanguage}
                onChange={(e) => setVoiceLanguage(e.target.value)}
                disabled={
                  voiceStatus === "listening" ||
                  voiceStatus === "transcribing" ||
                  voiceStatus === "speaking"
                }
              >
                <option value="en-IN">English</option>
                <option value="hi-IN">हिन्दी</option>
              </select>

              <button
                type="button"
                className="voice-button"
                onClick={() => {
                  if (autoVoiceActive) {
                    stopVoiceConversation();
                  } else {
                    autoListenRef.current = true;
                    recordingCancelledRef.current = false;

                    setAutoVoiceActive(true);
                    setVoiceError("");

                    startVoiceInput();
                  }
                }}
              >
                <Mic size={20} />

                {autoVoiceActive
                  ? "Stop voice conversation"
                  : "Start voice conversation"}
              </button>

              {autoVoiceActive && (
                <p className="voice-status-text">
                  {voiceStatus === "listening"
                    ? "Listening... Speak naturally."
                    : voiceStatus === "transcribing"
                      ? "Understanding your speech..."
                      : voiceStatus === "speaking"
                        ? "SafarSaathi is speaking..."
                        : "Voice conversation is active."}
                </p>
              )}

              {(voiceText || voiceInterim) && (
                <div className="voice-transcript">
                  <strong>What I heard:</strong>

                  <p>
                    {voiceText}
                    {voiceInterim ? ` ${voiceInterim}` : ""}
                  </p>
                </div>
              )}

              {voiceError && (
                <p className="voice-error">{voiceError}</p>
              )}
            </div>

            {/* CONVERSATION PANEL */}

            {conversationStarted && (
              <div className="conversation-panel">
                <div className="conversation-header">
                  <div>
                    <strong>SafarSaathi Assistant</strong>
                    <p>Your travel conversation</p>
                  </div>

                  <span className="live-dot"></span>
                </div>

                <div className="conversation-messages">
                  {conversation.map((item) => (
                    <div
                      key={item.id}
                      className={`chat-message ${item.role}`}
                    >
                      <span>
                        {item.role === "assistant" ? "SafarSaathi" : "You"}
                      </span>

                      <p>{item.text}</p>
                    </div>
                  ))}
                </div>

                <div className="chat-input-area">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type your answer..."
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();

                        if (chatInput.trim()) {
                          processUserMessage(chatInput);
                          setChatInput("");
                        }
                      }
                    }}
                  />

                  <button
                    type="button"
                    disabled={!chatInput.trim()}
                    onClick={() => {
                      if (chatInput.trim()) {
                        processUserMessage(chatInput);
                        setChatInput("");
                      }
                    }}
                  >
                    <ArrowRight size={18} />
                  </button>
                </div>
              </div>
            )}

            {/* CITY SUGGESTIONS */}

            <datalist id="supported-cities">
              {supportedCities.map((city) => (
                <option key={city} value={city} />
              ))}
            </datalist>

            {/* JOURNEY FORM */}

            <div className="form-grid">
              <div className="field">
                <label>
                  <MapPin size={16} /> FROM
                </label>

                <input
                  list="supported-cities"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  placeholder="Enter starting city"
                  autoComplete="off"
                  required
                />

                {citiesLoading && (
                  <small>Loading city suggestions...</small>
                )}
              </div>

              <div className="field">
                <label>
                  <MapPin size={16} /> TO
                </label>

                <input
                  list="supported-cities"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  placeholder="Enter destination city"
                  autoComplete="off"
                  required
                />
              </div>

              <div className="field">
                <label>
                  <Train size={16} /> WHAT HAPPENED?
                </label>

                <select
                  value={problem}
                  onChange={(e) => setProblem(e.target.value)}
                >
                  <option>Delayed train</option>
                  <option>Cancelled train</option>
                  <option>Missed connection</option>
                  <option>Other travel disruption</option>
                </select>
              </div>

              <div className="field">
                <label>
                  <Wallet size={16} /> BUDGET
                </label>

                <select
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                >
                  <option value="">Select your budget</option>

                  {budget &&
                    ![
                      "Any budget",
                      "Under ₹500",
                      "₹500–₹1500",
                      "₹1500–₹3000",
                      "Above ₹3000",
                    ].includes(budget) && (
                      <option value={budget}>{budget}</option>
                    )}

                  <option value="Any budget">Any budget</option>
                  <option value="Under ₹500">Under ₹500</option>
                  <option value="₹500–₹1500">₹500–₹1500</option>
                  <option value="₹1500–₹3000">₹1500–₹3000</option>
                  <option value="Above ₹3000">Above ₹3000</option>
                </select>
              </div>
            </div>

            {/* SEARCH */}

            <button
              className="search-button"
              type="submit"
              disabled={loading}
            >
              {loading
                ? "Finding alternatives..."
                : "Find My Alternatives"}

              <ArrowRight size={19} />
            </button>
          </form>

          {/* ERROR */}

          {error && (
            <div className="status-message error">
              <AlertCircle size={19} />
              <span>{error}</span>
            </div>
          )}

          {/* RESULTS */}

          {message && (
            <div className="results-section">
              <div className="results-heading">
                <div>
                  <span>YOUR TRAVEL OPTIONS</span>
                  <h2>Here are your alternatives.</h2>
                </div>

                <CheckCircle2 size={25} />
              </div>

              <p className="result-message">{message}</p>

              <div className="demo-notice">
                <AlertCircle size={16} />
                Demo mode: All routes, timings and fares are simulated.
                They are not live travel availability or prices.
              </div>

              {results.length === 0 ? (
                <div className="no-results">
                  <MapPin size={25} />
                  <h3>No alternatives available yet</h3>
                  <p>
                    We haven't added demo route data for this journey.
                    Try New Delhi to Lucknow.
                  </p>
                </div>
              ) : (
                <div className="results-grid">
                  {results.map((item, index) => (
                    <article
                      className="result-card"
                      key={`${item.name}-${index}`}
                    >
                      <div className="result-card-top">
                        <span className="transport-type">
                          {item.mode === "Bus" ? (
                            <Bus size={15} />
                          ) : (
                            <Train size={15} />
                          )}

                          {item.mode}
                        </span>

                        <span className="recommendation-number">
                          OPTION {index + 1}
                        </span>
                      </div>

                      <h3>{item.name}</h3>

                      <div className="result-route">
                        <div>
                          <small>DEPARTURE</small>
                          <strong>{item.departure}</strong>
                        </div>

                        <ArrowRight size={18} />

                        <div>
                          <small>ARRIVAL</small>
                          <strong>{item.arrival}</strong>
                        </div>
                      </div>

                      <div className="result-metrics">
                        <div>
                          <small>ESTIMATED FARE</small>
                          <strong>₹{item.fare}</strong>
                        </div>

                        <div>
                          <small>DURATION</small>
                          <strong>
                            {Math.floor(item.duration / 60)}h{" "}
                            {item.duration % 60}m
                          </strong>
                        </div>

                        <div>
                          <small>SCORE</small>
                          <strong>{item.score}</strong>
                        </div>
                      </div>

                      <div className="explanation">
                        <small>WHY THIS OPTION?</small>

                        <ul>
                          {(item.explanation || []).map((reason, i) => (
                            <li key={i}>{reason}</li>
                          ))}
                        </ul>
                      </div>

                      <div
                        className={
                          item.budget_match
                            ? "budget-status within-budget"
                            : "budget-status over-budget"
                        }
                      >
                        {item.budget_match ? (
                          <CheckCircle2 size={16} />
                        ) : (
                          <AlertCircle size={16} />
                        )}

                        {item.budget_match
                          ? "Within your budget"
                          : "Outside your selected budget"}
                      </div>

                      <button
                        type="button"
                        className="listen-button"
                        onClick={() =>
                          speakRecommendation(item, results.length)
                        }
                      >
                        <Volume2 size={18} />
                        Listen to this option
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* JOURNEY HISTORY */}

        <section className="history-section" id="history">
          <div className="section-heading">
            <span>YOUR TRAVEL ACTIVITY</span>
            <h2>Recent Journeys</h2>
            <p>
              Showing your 5 most recent searched journeys.
            </p>
          </div>

          <div className="history-container">
            <div className="history-header">
              <strong>
                Journey History ({journeyHistory.length}/{MAX_HISTORY})
              </strong>

              <button
                type="button"
                onClick={fetchJourneyHistory}
                disabled={historyLoading}
              >
                {historyLoading ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {historyError && (
              <p className="history-error">{historyError}</p>
            )}

            {historyLoading && journeyHistory.length === 0 ? (
              <p>Loading your journeys...</p>
            ) : journeyHistory.length === 0 ? (
              <p>
                No saved journeys yet. Search for a journey to get started.
              </p>
            ) : (
              <div className="history-list">
                {journeyHistory.slice(0, MAX_HISTORY).map((journey) => (
                  <article
                    className="history-card"
                    key={journey._id}
                  >
                    <div className="history-route">
                      <MapPin size={17} />
                      <strong>{journey.origin}</strong>
                      <ArrowRight size={16} />
                      <strong>{journey.destination}</strong>
                    </div>

                    <p>
                      <strong>Problem:</strong> {journey.problem}
                    </p>

                    <p>
                      <strong>Budget:</strong> {journey.budget}
                    </p>

                    <small>
                      {journey.created_at
                        ? new Date(journey.created_at).toLocaleString("en-IN")
                        : "Date unavailable"}
                    </small>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* VOICE SECTION */}

        <section className="voice-section">
          <div className="voice-icon">
            <Mic size={25} />
          </div>

          <div>
            <h3>Your journey, your voice.</h3>
            <p>
              Speak naturally. Get travel alternatives and listen to
              recommendations.
            </p>
          </div>

          <span className="coming-soon">VOICE ENABLED</span>
        </section>
      </main>

      {/* FOOTER */}

      <footer id="about">
        <div className="brand">
          <div className="brand-icon">
            <Train size={20} />
          </div>

          <span>
            Safar<span className="brand-highlight">Saathi</span>
          </span>
        </div>

        <p>Making disrupted journeys easier to navigate.</p>

        <small>Prototype · Built for a better travel experience</small>
      </footer>
    </div>
  );
}

export default App;
