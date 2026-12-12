/**
 * ============================================================================
 * audio.js — Módulo de Síntesis de Voz (TTS), Reconocimiento de Voz (STT)
 *            y Efectos de Sonido Sintetizados (Web Audio API)
 * ----------------------------------------------------------------------------
 * - Configura window.speechSynthesis en español (es-ES / es-MX).
 * - Solicita el permiso de micrófono una sola vez mediante getUserMedia y
 *   reutiliza una única instancia de SpeechRecognition para evitar que el
 *   navegador pida permiso repetidamente en cada ronda.
 * ============================================================================
 */

class AudioEngine {
  constructor() {
    this.audioCtx = null;
    this.spanishVoice = null;
    this.chunkTimer = null;

    /** Instancia reutilizable de SpeechRecognition */
    this.recognition = null;
    this.isListening = false;
    this.micPermissionChecked = false;
    this.micPermissionGranted = false;

    this._initVoices();
  }

  _initVoices() {
    if (!("speechSynthesis" in window)) return;

    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return;

      const spanishVoices = voices.filter((v) =>
        v.lang.toLowerCase().startsWith("es")
      );
      if (spanishVoices.length === 0) {
        this.spanishVoice = null;
        return;
      }

      // Priorizar voces masculinas y naturales en español
      const scoreVoice = (v) => {
        const name = v.name.toLowerCase();
        const lang = v.lang.toLowerCase();
        let score = 0;
        if (/alonso|jorge|pablo|diego|raul|andres|carlos|tomas|mateo|male|hombre/.test(name)) score += 60;
        if (name.includes("natural")) score += 40;
        if (name.includes("online")) score += 30;
        if (name.includes("google")) score += 25;
        if (name.includes("microsoft")) score += 20;
        if (lang === "es-co" || lang === "es-mx" || lang === "es-es" || lang === "es-us") score += 10;
        if (!v.localService) score += 8;
        return score;
      };

      spanishVoices.sort((a, b) => scoreVoice(b) - scoreVoice(a));
      this.spanishVoice = spanishVoices[0];
    };

    pickVoice();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = pickVoice;
    }
  }

  _getAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.audioCtx) {
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  stopSpeaking() {
    if (this.chunkTimer) {
      clearInterval(this.chunkTimer);
      this.chunkTimer = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  speak(text, onEnd = null) {
    this.stopSpeaking();

    if (!("speechSynthesis" in window) || !text) {
      if (onEnd) onEnd();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = this.spanishVoice ? this.spanishVoice.lang : "es-ES";
    if (this.spanishVoice) {
      utterance.voice = this.spanishVoice;
    }
    utterance.rate = 0.94;
    utterance.pitch = 0.92;
    utterance.volume = 1.0;

    let finished = false;
    let safetyTimer = null;
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      if (safetyTimer) clearTimeout(safetyTimer);
      if (onEnd) onEnd();
    };

    // Temporizador de seguridad por si el navegador no dispara onend
    const maxWaitMs = Math.max(2500, text.length * 130 + 1500);
    safetyTimer = setTimeout(finishOnce, maxWaitMs);

    utterance.onend = finishOnce;
    utterance.onerror = finishOnce;
    window.speechSynthesis.speak(utterance);
  }

  speakWithSync(text, chunks, onHighlight, onEnd = null) {
    this.stopSpeaking();

    const totalChunks = Array.isArray(chunks) ? chunks.length : 0;
    if (totalChunks === 0) {
      this.speak(text, onEnd);
      return;
    }

    let currentIndex = 0;
    onHighlight(0);
    const intervalMs = Math.max(420, Math.min(780, (text.length * 68) / totalChunks));

    this.chunkTimer = setInterval(() => {
      currentIndex += 1;
      if (currentIndex < totalChunks) {
        onHighlight(currentIndex);
      } else {
        clearInterval(this.chunkTimer);
        this.chunkTimer = null;
      }
    }, intervalMs);

    this.speak(text, () => {
      if (this.chunkTimer) {
        clearInterval(this.chunkTimer);
        this.chunkTimer = null;
      }
      onHighlight(-1);
      if (onEnd) onEnd();
    });
  }

  // ==========================================================================
  // EFECTOS DE SONIDO (WEB AUDIO API)
  // ==========================================================================

  playClick() {
    const ctx = this._getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playSuccess() {
    const ctx = this._getAudioContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.075;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  playGentleError() {
    const ctx = this._getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.linearRampToValueAtTime(250, now + 0.22);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  playVictory() {
    const ctx = this._getAudioContext();
    if (!ctx) return;

    const melody = [
      { freq: 523.25, time: 0.0, dur: 0.14 },
      { freq: 659.25, time: 0.13, dur: 0.14 },
      { freq: 783.99, time: 0.26, dur: 0.14 },
      { freq: 1046.5, time: 0.4, dur: 0.45 },
    ];
    const now = ctx.currentTime;
    melody.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + n.time;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.2, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + n.dur + 0.02);
    });
  }

  // ==========================================================================
  // PERMISO ÚNICO Y RECONOCIMIENTO DE VOZ (STT)
  // ==========================================================================

  isSpeechRecognitionSupported() {
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  isFileProtocol() {
    return window.location.protocol === "file:";
  }

  /**
   * Solicita o verifica el permiso de micrófono una sola vez para que el
   * navegador lo recuerde y no pregunte en cada ronda.
   * @returns {Promise<boolean>}
   */
  async ensureMicPermission() {
    if (this.micPermissionGranted) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return this.isSpeechRecognitionSupported();
    }

    try {
      // Consultar primero si ya está concedido sin disparar prompt
      if (navigator.permissions && navigator.permissions.query) {
        try {
          const status = await navigator.permissions.query({ name: "microphone" });
          if (status.state === "granted") {
            this.micPermissionGranted = true;
            this.micPermissionChecked = true;
            return true;
          }
          if (status.state === "denied") {
            this.micPermissionChecked = true;
            return false;
          }
        } catch (_) {
          // Algunos navegadores no soportan query('microphone')
        }
      }

      if (this.micPermissionChecked) {
        return this.micPermissionGranted;
      }

      this.micPermissionChecked = true;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Liberar el stream inmediatamente; el permiso ya quedó autorizado
      stream.getTracks().forEach((track) => track.stop());
      this.micPermissionGranted = true;
      return true;
    } catch (_) {
      this.micPermissionGranted = false;
      return false;
    }
  }

  /**
   * Obtiene o crea la instancia única reutilizable de SpeechRecognition.
   */
  _getRecognitionInstance() {
    if (this.recognition) return this.recognition;

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return null;

    const rec = new SpeechRec();
    rec.lang = "es-ES";
    rec.interimResults = false;
    rec.maxAlternatives = 3;
    rec.continuous = false;
    this.recognition = rec;
    return rec;
  }

  stopListening() {
    if (this.recognition && this.isListening) {
      try {
        this.recognition.abort();
      } catch (_) {}
      this.isListening = false;
    }
  }

  /**
   * Escucha la voz del niño reutilizando la misma instancia de reconocimiento
   * y asegurando el permiso previo una única vez.
   */
  async listen({ onStart, onResult, onError, onEnd }) {
    this.stopSpeaking();
    this.stopListening();

    const rec = this._getRecognitionInstance();
    if (!rec) {
      if (onError) onError("not-supported");
      return;
    }

    const permitted = await this.ensureMicPermission();
    if (!permitted) {
      if (onError) onError("not-allowed");
      return;
    }

    rec.onstart = () => {
      this.isListening = true;
      if (onStart) onStart();
    };

    rec.onresult = (event) => {
      const alternatives = [];
      for (let i = 0; i < event.results[0].length; i++) {
        alternatives.push(event.results[0][i].transcript);
      }
      if (onResult) onResult(alternatives);
    };

    rec.onerror = (event) => {
      this.isListening = false;
      if (onError) onError(event.error || "unknown");
    };

    rec.onend = () => {
      this.isListening = false;
      if (onEnd) onEnd();
    };

    try {
      rec.start();
    } catch (_) {
      if (onError) onError("start-failed");
    }
  }

  normalizeText(text) {
    return (text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[¡!¿?.,;:\-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  comparePhoneticMatch(spokenAlternatives, target, variants = []) {
    const normTarget = this.normalizeText(target);
    const normVariants = variants.map((v) => this.normalizeText(v));
    const allAccepted = [normTarget, ...normVariants];

    for (const rawSpoken of spokenAlternatives) {
      const spoken = this.normalizeText(rawSpoken);
      if (!spoken) continue;

      if (
        allAccepted.some(
          (acc) =>
            spoken === acc ||
            spoken.includes(acc) ||
            (acc.includes(spoken) && spoken.length >= 2)
        )
      ) {
        return true;
      }

      const simplify = (s) =>
        s
          .replace(/h/g, "")
          .replace(/v/g, "b")
          .replace(/z/g, "s")
          .replace(/ll/g, "y");

      const simpSpoken = simplify(spoken);
      if (allAccepted.some((acc) => simpSpoken === simplify(acc))) {
        return true;
      }

      const targetWords = normTarget.split(" ").filter((w) => w.length > 0);
      if (targetWords.length >= 3) {
        const spokenWords = spoken.split(" ");
        const matches = targetWords.filter((tw) =>
          spokenWords.some((sw) => simplify(sw) === simplify(tw))
        );
        if (matches.length / targetWords.length >= 0.65) {
          return true;
        }
      }
    }

    return false;
  }
}

window.audioEngine = new AudioEngine();
