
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

import { useEffect, useState } from "react";
import "./App.css";
import OceanVisualizer from "./OceanVisualizer";

function App() {
  // THEME STATE

  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem("safar-theme");
    return saved ? saved === "dark" : true;
  });

  useEffect(() => {
    localStorage.setItem("safar-theme", darkMode ? "dark" : "light");
  }, [darkMode]);
  useEffect(() => {
  fetchJourneyHistory();
}, []);

  // JOURNEY DETAILS

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [problem, setProblem] = useState("Delayed train");
  const [budget, setBudget] = useState("");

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
  const [voiceStatus, setVoiceStatus] = useState("idle");
  const [voiceError, setVoiceError] = useState("");
  const [voiceLanguage, setVoiceLanguage] = useState("en-IN");

  // CONVERSATION STATES

  const [conversation, setConversation] = useState([]);
  const [pendingField, setPendingField] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [conversationStarted, setConversationStarted] = useState(false);

  // -----------------------------
  // TEXT TO SPEECH
  // -----------------------------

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
    };

    speech.onerror = () => {
      setVoiceStatus("idle");
      setVoiceError("Unable to play the voice response.");
    };

    window.speechSynthesis.speak(speech);
  }

  // -----------------------------
  // CONVERSATION HELPERS
  // -----------------------------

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

  // -----------------------------
  // BUDGET PARSER
  // -----------------------------

  function parseBudget(text) {
    const value = text.toLowerCase().replace(/,/g, "");

    if (
      /any budget|no budget limit|कोई भी बजट|कोई सीमा नहीं/i.test(value)
    ) {
      return "Any budget";
    }

    if (
      /under|below|less than|within|upto|up to|कम|नीचे|से कम|के अंदर/i.test(value) &&
      (/\b500\b|five hundred|पांच सौ|पाँच सौ/i.test(value))
    ) {
      return "Under ₹500";
    }

    if (
      /500\s*(?:to|-|–)\s*1500|five hundred to fifteen hundred/i.test(value)
    ) {
      return "₹500–₹1500";
    }

    if (/1500\s*(?:to|-|–)\s*3000/i.test(value)) {
      return "₹1500–₹3000";
    }

    if (
      /above|over|more than|से ज्यादा|से अधिक/i.test(value) &&
      /\b3000\b|three thousand|तीन हजार/i.test(value)
    ) {
      return "Above ₹3000";
    }

    return "";
  }

  // -----------------------------
  // CITY EXTRACTION
  // -----------------------------

  function extractCities(text) {
    const cities = [
      { regex: /\bnew delhi\b|नई दिल्ली/gi, name: "New Delhi" },
      { regex: /\bdelhi\b|दिल्ली/gi, name: "New Delhi" },
      { regex: /\blucknow\b|लखनऊ/gi, name: "Lucknow" },
      { regex: /\bkanpur\b|कानपुर/gi, name: "Kanpur" },
      { regex: /\bagra\b|आगरा/gi, name: "Agra" },
      { regex: /\bjaipur\b|जयपुर/gi, name: "Jaipur" },
      { regex: /\bvaranasi\b|वाराणसी/gi, name: "Varanasi" },
      { regex: /\bpatna\b|पटना/gi, name: "Patna" },
      { regex: /\bchandigarh\b|चंडीगढ़/gi, name: "Chandigarh" },
      { regex: /\bmumbai\b|मुंबई/gi, name: "Mumbai" },
      { regex: /\bkolkata\b|कोलकाता/gi, name: "Kolkata" },
      { regex: /\bbengaluru\b|bangalore|बेंगलुरु/gi, name: "Bengaluru" },
      { regex: /\bhyderabad\b|हैदराबाद/gi, name: "Hyderabad" },
      { regex: /\bchennai\b|चेन्नई/gi, name: "Chennai" },
      { regex: /\bgoa\b|गोवा/gi, name: "Goa" },
      { regex: /\bdehradun\b|देहरादून/gi, name: "Dehradun" },
      { regex: /\bbhopal\b|भोपाल/gi, name: "Bhopal" },
      { regex: /\bindore\b|इंदौर/gi, name: "Indore" },
      { regex: /\bmeerut\b|मेरठ/gi, name: "Meerut" },
      { regex: /\bnoida\b|नोएडा/gi, name: "Noida" },
      { regex: /\bgurgaon\b|gurugram|गुरुग्राम/gi, name: "Gurugram" },
    ];

    const matches = [];

    cities.forEach((city) => {
      const regex = new RegExp(city.regex.source, "gi");
      let match;

      while ((match = regex.exec(text)) !== null) {
        matches.push({
          name: city.name,
          index: match.index,
          length: match[0].length,
        });
      }
    });

    matches.sort((a, b) => a.index - b.index || b.length - a.length);

    const unique = [];
    let lastEnd = -1;

    matches.forEach((city) => {
      if (city.index >= lastEnd) {
        unique.push(city);
        lastEnd = city.index + city.length;
      }
    });

    return unique;
  }

  // -----------------------------
  // PROCESS USER MESSAGE
  // -----------------------------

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

    const currentPending = pendingField;

    if (currentPending === "origin") {
      nextFrom = text;
    } else if (currentPending === "destination") {
      nextTo = text;
    } else if (currentPending === "budget") {
      const parsed = parseBudget(text);

      if (!parsed) {
        askQuestion(
          voiceLanguage === "hi-IN"
            ? "कृपया बजट बताएं, जैसे 500 रुपये से कम या कोई भी बजट।"
            : "Please tell me your budget, for example under 500 rupees or any budget."
        );
        return;
      }

      nextBudget = parsed;
    } else {
      const cities = extractCities(text);

      if (cities.length >= 2) {
        const reverse = /\b(reach|go to|travel to|head to)\b/i.test(text);

        nextFrom = reverse ? cities[1].name : cities[0].name;
        nextTo = reverse ? cities[0].name : cities[1].name;
      } else if (cities.length === 1) {
        if (/\b(from|starting|leaving)\b|से शुरू|से जाना/i.test(text)) {
          nextFrom = cities[0].name;
        } else if (
          /\b(to|reach|destination)\b|पहुंचना|जाना है/i.test(text)
        ) {
          nextTo = cities[0].name;
        } else {
          nextTo = cities[0].name;
        }
      }

      if (
        /missed connection|missed my train|train chhoot|ट्रेन छूट|कनेक्शन छूट/i.test(lower)
      ) {
        setProblem("Missed connection");
      } else if (/cancel|cancelled|canceled|रद्द|कैंसिल/i.test(lower)) {
        setProblem("Cancelled train");
      } else if (/delay|delayed|late|लेट|देरी|देर से/i.test(lower)) {
        setProblem("Delayed train");
      }

      const detectedBudget = parseBudget(text);

      if (detectedBudget) {
        nextBudget = detectedBudget;
      }
    }

    setFrom(nextFrom);
    setTo(nextTo);
    setBudget(nextBudget);

    if (!nextFrom) {
      setPendingField("origin");

      askQuestion(
        voiceLanguage === "hi-IN"
          ? "आप अभी किस शहर से यात्रा कर रहे हैं?"
          : "Which city are you travelling from?"
      );

      return;
    }

    if (!nextTo) {
      setPendingField("destination");

      askQuestion(
        voiceLanguage === "hi-IN"
          ? "आपको किस शहर पहुंचना है?"
          : "Which city do you need to reach?"
      );

      return;
    }

    if (!nextBudget) {
      setPendingField("budget");

      askQuestion(
        voiceLanguage === "hi-IN"
          ? "आपका अधिकतम बजट कितना है?"
          : "What is your maximum travel budget?"
      );

      return;
    }

    setPendingField("");

    askQuestion(
      voiceLanguage === "hi-IN"
        ? "बहुत अच्छा! आपकी जानकारी मिल गई है। अब यात्रा के विकल्प देखने के लिए Find My Alternatives दबाएं।"
        : "Great! I have your journey details. Press Find My Alternatives to explore your travel options."
    );
  }

  // -----------------------------
  // VOICE INPUT
  // -----------------------------

  function startVoiceInput() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceError(
        "Voice recognition is not supported. Please use Chrome."
      );
      return;
    }

    setVoiceError("");
    setVoiceText("");

    const recognition = new SpeechRecognition();

    recognition.lang = voiceLanguage;
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setVoiceStatus("listening");
    };

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      processUserMessage(transcript);
    };

    recognition.onerror = (event) => {
      setVoiceStatus("idle");

      if (event.error === "not-allowed") {
        setVoiceError("Please allow microphone access in Chrome.");
      } else if (event.error === "no-speech") {
        setVoiceError("No speech detected. Please try again.");
      } else {
        setVoiceError("Unable to capture your voice. Please try again.");
      }
    };

    recognition.onend = () => {
      setVoiceStatus((current) =>
        current === "listening" ? "idle" : current
      );
    };

    try {
      recognition.start();
    } catch {
      setVoiceStatus("idle");
      setVoiceError("Microphone could not start. Please try again.");
    }
  }

  // -----------------------------
  // SPOKEN RECOMMENDATION
  // -----------------------------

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
// -----------------------------
// FETCH JOURNEY HISTORY
// -----------------------------

async function fetchJourneyHistory() {
  setHistoryLoading(true);
  setHistoryError("");

  try {
    const response = await fetch(
      "http://127.0.0.1:8000/api/journeys"
    );

    if (!response.ok) {
      throw new Error("Unable to fetch journey history.");
    }

    const data = await response.json();
    setJourneyHistory(data.journeys || []);
  } catch (err) {
    console.error("History API Error:", err);
    setHistoryError("Unable to load your journey history.");
  } finally {
    setHistoryLoading(false);
  }
}
  // -----------------------------
  // BACKEND API CONNECTION
  // -----------------------------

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
        "http://127.0.0.1:8000/api/recommendations",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            origin: from,
            destination: to,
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
      setResults(recommendations);
      setMessage(data.message || "");

      if (recommendations.length > 0) {
        speakRecommendation(recommendations[0], recommendations.length);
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

  // -----------------------------
  // MAIN UI
  // -----------------------------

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
            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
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
        {/* HERO SECTION */}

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
                disabled={voiceStatus === "listening"}
              >
                <option value="en-IN">English</option>
                <option value="hi-IN">हिन्दी</option>
              </select>

              <button
                type="button"
                className="voice-button"
                onClick={startVoiceInput}
                disabled={voiceStatus === "listening"}
              >
                <Mic size={20} />

                {voiceStatus === "listening"
                  ? "Listening... Speak now"
                  : "Tell SafarSaathi what happened"}
              </button>

              {voiceText && (
                <p className="voice-transcript">
                  <strong>You said:</strong> {voiceText}
                </p>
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

            {/* JOURNEY FORM */}

            <div className="form-grid">
              <div className="field">
                <label>
                  <MapPin size={16} /> FROM
                </label>

                <input
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  placeholder="Enter starting city"
                  required
                />
              </div>

              <div className="field">
                <label>
                  <MapPin size={16} /> TO
                </label>

                <input
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  placeholder="Enter destination city"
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
                  <option>Any budget</option>
                  <option>Under ₹500</option>
                  <option>₹500–₹1500</option>
                  <option>₹1500–₹3000</option>
                  <option>Above ₹3000</option>
                </select>
              </div>
            </div>

            {/* SEARCH BUTTON */}

            <button
              className="search-button"
              type="submit"
              disabled={loading}
            >
              {loading ? "Finding alternatives..." : "Find My Alternatives"}

              <ArrowRight size={19} />
            </button>
          </form>

          {/* ERROR MESSAGE */}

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
    <p>Your previously searched journeys, saved securely.</p>
  </div>

  <div className="history-container">
    <div className="history-header">
      <strong>Journey History</strong>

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
      <p>No saved journeys yet. Search for a journey to get started.</p>
    ) : (
      <div className="history-list">
        {journeyHistory.map((journey) => (
          <article className="history-card" key={journey._id}>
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
              {new Date(journey.created_at).toLocaleString("en-IN")}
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
