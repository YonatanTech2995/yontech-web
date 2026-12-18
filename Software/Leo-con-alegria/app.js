/**
 * ============================================================================
 * app.js — Controlador Principal del Juego "LeoConAlegría" (para ${this._childName()})
 * ----------------------------------------------------------------------------
 * Coordina:
 *   - Saludo inicial personalizado para ${this._childName()} con reconocimiento de voz único.
 *   - Navegación entre pantallas y mapa de 11 niveles secuenciales.
 *   - Fase A: Lección interactiva con resaltado sincronizado de sílabas.
 *   - Fase B: 3 Minijuegos aleatorios (sin micrófono):
 *       1) Completa la palabra (opciones)
 *       2) Escucha y atrapa (burbujas)
 *       3) Escribe con el teclado (teclado visual + teclado físico)
 *   - Bloqueo de opciones mientras la voz da la retroalimentación.
 *   - Examen final de vocales (Nivel 6) con exigencia de 100% perfecto.
 * ============================================================================
 */

class LeoConAlegriaApp {
  constructor() {
    this.levels = window.PEDAGOGICAL_DATA.levels;
    this.prompts = window.PEDAGOGICAL_DATA.prompts;

    this.audio = window.audioEngine;
    this.ai = window.aiEngine;

    this.currentScreen = "screen-home";
    this.activeLevel = null;
    this.lessonItems = [];
    this.lessonIndex = 0;

    /** Estado del minijuego */
    this.gameRounds = [];
    this.roundIndex = 0;
    this.firstTryCorrectCount = 0;
    this.roundHadError = false;
    this.roundStartTime = 0;
    this.roundLocked = false;
    this.currentRepeatText = "";
    this.activeKeyHandler = null;

    this.gateExpectedAnswer = 12;

    this._cacheDOM();
    this._bindEvents();
    this._updateStarsDisplay();
  }

  _cacheDOM() {
    this.screens = document.querySelectorAll(".screen");
    this.btnHomeNav = document.getElementById("btn-home-nav");
    this.totalStarsEl = document.getElementById("total-stars");
    this.confettiContainer = document.getElementById("confetti-container");

    // Inicio
    this.btnStartPlay = document.getElementById("btn-start-play");
    this.btnHomeListen = document.getElementById("btn-home-listen");
    this.homeMascot = document.getElementById("home-mascot");
    this.btnHomeMic = document.getElementById("btn-home-mic");
    this.homeMicStatus = document.getElementById("home-mic-status");
    this.homeTitle = document.getElementById("home-title");
    this.childNameInput = document.getElementById("child-name-input");
    this.btnSaveName = document.getElementById("btn-save-name");
    this.btnUploadProgressHome = document.getElementById("btn-upload-progress-home");
    this.progressFileInput = document.getElementById("progress-file-input");
    this.mapTitle = document.getElementById("map-title");
    this.progressTitle = document.getElementById("progress-title");

    // Mapa
    this.levelsGrid = document.getElementById("levels-grid");
    this.btnMapListen = document.getElementById("btn-map-listen");

    // Lección
    this.lessonLevelTitle = document.getElementById("lesson-level-title");
    this.lessonDots = document.getElementById("lesson-dots");
    this.lessonVisual = document.getElementById("lesson-visual");
    this.lessonTextDisplay = document.getElementById("lesson-text-display");
    this.lessonSubtext = document.getElementById("lesson-subtext");
    this.btnLessonRepeat = document.getElementById("btn-lesson-repeat");
    this.btnLessonPrev = document.getElementById("btn-lesson-prev");
    this.btnLessonNext = document.getElementById("btn-lesson-next");

    // Minijuego
    this.gameModeTitle = document.getElementById("game-mode-title");
    this.gameProgressFill = document.getElementById("game-progress-fill");
    this.gameRoundCounter = document.getElementById("game-round-counter");
    this.gameStage = document.getElementById("game-stage");
    this.btnGameRepeat = document.getElementById("btn-game-repeat");
    this.gameFeedback = document.getElementById("game-feedback");

    // Victoria / Resultado
    this.victoryEmoji = document.getElementById("victory-emoji");
    this.victoryTitle = document.getElementById("victory-title");
    this.victoryMessage = document.getElementById("victory-message");
    this.victoryStars = document.getElementById("victory-stars");
    this.btnVictoryMap = document.getElementById("btn-victory-map");
    this.btnVictoryReplay = document.getElementById("btn-victory-replay");

    // Panel de padres y puerta parental
    this.btnParentPanel = document.getElementById("btn-parent-panel");
    this.btnCloseProgress = document.getElementById("btn-close-progress");
    this.btnResetProgress = document.getElementById("btn-reset-progress");
    this.btnDownloadProgress = document.getElementById("btn-download-progress");
    this.btnUploadProgressPanel = document.getElementById("btn-upload-progress-panel");
    this.progressSummary = document.getElementById("progress-summary");
    this.progressDetails = document.getElementById("progress-details");

    this.parentGateModal = document.getElementById("parent-gate-modal");
    this.gateQuestion = document.getElementById("gate-question");
    this.gateAnswer = document.getElementById("gate-answer");
    this.gateError = document.getElementById("gate-error");
    this.btnGateCancel = document.getElementById("btn-gate-cancel");
    this.btnGateSubmit = document.getElementById("btn-gate-submit");
  }

  _bindEvents() {
    this.btnHomeNav.addEventListener("click", () => {
      this.audio.playClick();
      this.audio.stopListening();
      this.showMapScreen();
    });

    // Pantalla Inicio
    this.btnStartPlay.addEventListener("click", () => {
      this.audio.playClick();
      this.showMapScreen();
    });

    this.btnHomeListen.addEventListener("click", () => {
      this.audio.playClick();
      this.audio.speak(this.prompts.welcome);
    });

    this.homeMascot.addEventListener("click", () => {
      this.audio.playClick();
      this.audio.speak(this.prompts.welcome);
    });

    // Único micrófono del juego: ${this._childName()} dice su nombre al inicio
    this.btnHomeMic.addEventListener("click", () => this._handleHomeMic());

    // Mapa
    this.btnMapListen.addEventListener("click", () => {
      this.audio.playClick();
      this.audio.speak(this.prompts.map);
    });

    // Lección (Fase A)
    const repeatLessonItem = () => {
      this.audio.playClick();
      this._speakCurrentLessonItem();
    };
    this.btnLessonRepeat.addEventListener("click", repeatLessonItem);
    this.lessonVisual.addEventListener("click", repeatLessonItem);
    this.lessonTextDisplay.addEventListener("click", repeatLessonItem);

    this.btnLessonPrev.addEventListener("click", () => {
      if (this.lessonIndex > 0) {
        this.audio.playClick();
        this.lessonIndex -= 1;
        this._renderLessonItem();
      }
    });

    this.btnLessonNext.addEventListener("click", () => {
      this.audio.playClick();
      if (this.lessonIndex < this.lessonItems.length - 1) {
        this.lessonIndex += 1;
        this._renderLessonItem();
      } else {
        this.startMinigameSession();
      }
    });

    // Minijuego (Fase B)
    this.btnGameRepeat.addEventListener("click", () => {
      this.audio.playClick();
      if (this.currentRepeatText) {
        this.audio.speak(this.currentRepeatText);
      }
    });

    // Victoria
    this.btnVictoryMap.addEventListener("click", () => {
      this.audio.playClick();
      this.showMapScreen();
    });

    this.btnVictoryReplay.addEventListener("click", () => {
      this.audio.playClick();
      if (this.activeLevel) {
        this.startLevelLesson(this.activeLevel.id);
      }
    });

    // Panel de Padres
    this.btnParentPanel.addEventListener("click", () => {
      this.audio.playClick();
      this._openParentGate();
    });

    this.btnGateCancel.addEventListener("click", () => {
      this.parentGateModal.classList.add("hidden");
    });

    this.btnGateSubmit.addEventListener("click", () => this._verifyParentGate());
    this.gateAnswer.addEventListener("keydown", (e) => {
      if (e.key === "Enter") this._verifyParentGate();
    });

    this.btnCloseProgress.addEventListener("click", () => {
      this.audio.playClick();
      this.showMapScreen();
    });

    this.btnResetProgress.addEventListener("click", () => {
      const name = this._childName("el estudiante");
      if (
        window.confirm(
          `¿Seguro que deseas reiniciar todo el progreso de ${name}?`
        )
      ) {
        this.ai.resetAllProgress();
        this._updateStarsDisplay();
        this._renderProgressPanel();
      }
    });

    if (this.btnSaveName && this.childNameInput) {
      const saveTypedName = () => {
        const val = this.childNameInput.value.trim();
        if (!val) return;
        this.ai.setChildName(val);
        this._syncNameUI();
        this.audio.playSuccess();
        this.audio.speak(`¡Hola ${val}! Qué alegría verte. Toca jugar para empezar.`);
      };
      this.btnSaveName.addEventListener("click", saveTypedName);
      this.childNameInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") saveTypedName();
      });
    }

    if (this.btnDownloadProgress) {
      this.btnDownloadProgress.addEventListener("click", () => this._downloadProgressFile());
    }
    if (this.btnUploadProgressHome && this.progressFileInput) {
      this.btnUploadProgressHome.addEventListener("click", () => this.progressFileInput.click());
    }
    if (this.btnUploadProgressPanel && this.progressFileInput) {
      this.btnUploadProgressPanel.addEventListener("click", () => this.progressFileInput.click());
    }
    if (this.progressFileInput) {
      this.progressFileInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) this._handleFileUpload(file);
        e.target.value = "";
      });
    }

    this._syncNameUI();
  }

  _childName(fallback = "campeón") {
    return this.ai.getChildName() || fallback;
  }

  _commaName() {
    const n = this.ai.getChildName();
    return n ? `, ${n}` : "";
  }

  _syncNameUI() {
    const name = this.ai.getChildName();
    if (this.childNameInput && name) {
      this.childNameInput.value = name;
    }
    if (this.homeTitle) {
      this.homeTitle.textContent = name ? `¡Hola, ${name}!` : "¡Hola! ¿Cómo te llamas?";
    }
    if (this.mapTitle) {
      this.mapTitle.textContent = name ? `Elige un nivel, ${name}` : "Elige un nivel";
    }
    if (this.progressTitle) {
      this.progressTitle.textContent = name ? `Progreso de ${name}` : "Progreso del estudiante";
    }
  }

  _downloadProgressFile() {
    const json = this.ai.exportProgress();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const slug = (this.ai.getChildName() || "estudiante")
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, "-");
    const a = document.createElement("a");
    a.href = url;
    a.download = `progreso-leo-con-alegria-${slug}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  _handleFileUpload(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        this.ai.importProgress(String(reader.result || ""));
        this._syncNameUI();
        this._updateStarsDisplay();
        if (this.progressSummary) this._renderProgressPanel();
        this.audio.playSuccess();
        const name = this._childName("");
        this.homeMicStatus.innerHTML = name
          ? `¡Progreso cargado! Bienvenido de nuevo, <strong>${name}</strong>.`
          : "¡Progreso cargado correctamente! Toca Jugar para continuar.";
      } catch (_) {
        window.alert("No se pudo leer el archivo de progreso. Verifica que sea un archivo .json válido.");
      }
    };
    reader.readAsText(file);
  }

  /**
   * Maneja el único uso del micrófono en la pantalla de inicio para que
   * ${this._childName()} diga su nombre.
   */
  _handleHomeMic() {
    if (!this.audio.isSpeechRecognitionSupported()) {
      this.homeMicStatus.textContent =
        "Tu navegador no tiene micrófono. ¡Escribe tu nombre o toca Jugar!";
      return;
    }

    this.audio.playClick();
    this.audio.listen({
      onStart: () => {
        this.btnHomeMic.classList.add("listening");
        this.homeMicStatus.textContent = "Escuchando... ¡Di tu nombre!";
      },
      onResult: (alternatives) => {
        this.btnHomeMic.classList.remove("listening");
        const raw = (alternatives && alternatives[0] ? alternatives[0] : "").trim();
        const cleaned = raw
          .replace(/^(hola|soy|me llamo|mi nombre es)\s+/i, "")
          .trim();
        const finalName = cleaned
          ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
          : "";

        if (finalName) {
          this.ai.setChildName(finalName);
          this._syncNameUI();
          this.audio.playSuccess();
          this.homeMicStatus.innerHTML = `¡Hola, <strong>${finalName}</strong>! Listo para aprender.`;
          this.audio.speak(`¡Hola ${finalName}! Listo para empezar. Toca jugar.`);
        } else {
          this.audio.playGentleError();
          this.homeMicStatus.textContent = "No pude entender tu nombre. Escríbelo arriba o toca Jugar.";
        }
      },
      onError: () => {
        this.btnHomeMic.classList.remove("listening");
        this.homeMicStatus.textContent =
          "No pude escucharte. ¡Escribe tu nombre arriba o toca Jugar!";
      },
      onEnd: () => {
        this.btnHomeMic.classList.remove("listening");
      },
    });
  }

  /**
   * Limpia cualquier listener de teclado físico activo del minijuego de escribir.
   */
  _clearPhysicalKeyboard() {
    if (this.activeKeyHandler) {
      document.removeEventListener("keydown", this.activeKeyHandler);
      this.activeKeyHandler = null;
    }
  }

  _showScreen(screenId) {
    this.audio.stopSpeaking();
    this.audio.stopListening();
    this._clearPhysicalKeyboard();
    this.currentScreen = screenId;

    this.screens.forEach((sec) => {
      sec.classList.toggle("active", sec.id === screenId);
    });

    const showBack = ["screen-lesson", "screen-game", "screen-victory"].includes(
      screenId
    );
    this.btnHomeNav.classList.toggle("hidden", !showBack);
  }

  _updateStarsDisplay() {
    this.totalStarsEl.textContent = String(this.ai.getTotalStars());
  }

  // ==========================================================================
  // PANTALLA 2: MAPA DE NIVELES
  // ==========================================================================

  showMapScreen() {
    this._showScreen("screen-map");
    this._updateStarsDisplay();
    this.levelsGrid.innerHTML = "";

    this.levels.forEach((level) => {
      const unlocked = this.ai.isLevelUnlocked(level.id);
      const stars = this.ai.getLevelStars(level.id);

      const card = document.createElement("button");
      card.type = "button";
      card.className = `level-card ${unlocked ? "" : "locked"}`;
      card.setAttribute("aria-label", level.title);

      const starsHtml = [1, 2, 3]
        .map((n) => (n <= stars ? "⭐" : "☆"))
        .join("");

      card.innerHTML = `
        <span class="lock-badge" aria-hidden="true">${unlocked ? "" : "🔒"}</span>
        <span class="level-num">Nivel ${level.id}</span>
        <div class="level-icon" aria-hidden="true">${level.icon}</div>
        <h3 class="level-name">${level.shortTitle}</h3>
        <div class="level-stars" aria-label="${stars} de 3 estrellas">${starsHtml}</div>
      `;

      card.addEventListener("click", () => {
        if (!unlocked) {
          this.audio.playGentleError();
          const prevLevel = this.levels.find((l) => l.id === level.id - 1);
          const msg =
            prevLevel && prevLevel.requiresPerfect
              ? `Para abrir este nivel, primero saca calificación perfecta en el examen de vocales.`
              : `El nivel ${level.id} está cerrado. Completa el nivel anterior para abrirlo.`;
          this.audio.speak(msg);
          return;
        }
        this.audio.playClick();
        this.startLevelLesson(level.id);
      });

      this.levelsGrid.appendChild(card);
    });

    this.audio.speak(this.prompts.map);
  }

  // ==========================================================================
  // FASE A: LECCIÓN INTERACTIVA
  // ==========================================================================

  startLevelLesson(levelId) {
    this.activeLevel = this.levels.find((l) => l.id === levelId);
    if (!this.activeLevel) return;

    this.lessonItems = this.ai.getLessonItems(
      this.activeLevel.items,
      this.activeLevel.lessonLimit
    );
    this.lessonIndex = 0;

    this.lessonLevelTitle.textContent = this.activeLevel.title;
    this._showScreen("screen-lesson");
    this._renderLessonItem();
  }

  _renderLessonItem() {
    const item = this.lessonItems[this.lessonIndex];
    if (!item) return;

    this.lessonDots.innerHTML = "";
    this.lessonItems.forEach((_, idx) => {
      const dot = document.createElement("span");
      dot.className = "progress-dot";
      if (idx < this.lessonIndex) dot.classList.add("done");
      if (idx === this.lessonIndex) dot.classList.add("active");
      this.lessonDots.appendChild(dot);
    });

    this.lessonVisual.textContent = item.emoji;
    this.lessonSubtext.textContent = item.subtext;
    this.lessonTextDisplay.classList.toggle(
      "phrase-mode",
      Boolean(this.activeLevel.isPhraseLevel)
    );

    this.lessonTextDisplay.innerHTML = "";
    const chunks = item.chunks && item.chunks.length > 0 ? item.chunks : [item.display];
    const separator = this.activeLevel.isPhraseLevel
      ? " "
      : this.activeLevel.id <= 6
      ? " "
      : this.activeLevel.id === 9
      ? "-"
      : "";

    chunks.forEach((chunk, idx) => {
      const span = document.createElement("span");
      span.className = "syllable-chunk";
      span.textContent = chunk;
      span.dataset.chunkIndex = String(idx);
      this.lessonTextDisplay.appendChild(span);

      if (idx < chunks.length - 1 && separator) {
        this.lessonTextDisplay.appendChild(document.createTextNode(separator));
      }
    });

    this.btnLessonPrev.disabled = this.lessonIndex === 0;
    const isLast = this.lessonIndex === this.lessonItems.length - 1;
    this.btnLessonNext.textContent = isLast ? "¡A Jugar! 🎮" : "Siguiente ➡️";

    this._speakCurrentLessonItem();
  }

  _speakCurrentLessonItem() {
    const item = this.lessonItems[this.lessonIndex];
    if (!item) return;

    const chunkEls = this.lessonTextDisplay.querySelectorAll(".syllable-chunk");
    this.audio.speakWithSync(
      item.ttsText,
      item.chunks || [item.display],
      (activeIdx) => {
        chunkEls.forEach((el, idx) => {
          el.classList.toggle("highlighted", idx === activeIdx);
        });
      }
    );
  }

  // ==========================================================================
  // FASE B: 3 MINIJUEGOS ALEATORIOS (OPCIONES, BURBUJAS Y TECLADO)
  // ==========================================================================

  startMinigameSession() {
    if (!this.activeLevel) return;

    if (this.activeLevel.gameMode === "rhyme") {
      this.gameRounds = this.activeLevel.items.map((item) => ({
        item,
        type: "rhyme",
      }));
    } else if (this.activeLevel.gameMode === "memory") {
      this.gameRounds = [{ item: this.activeLevel.items[0], type: "memory" }];
    } else {
      // 10 juegos diferentes sin repetir en TODOS los niveles
      const allTenGames = [
        "puzzle_start",
        "puzzle_middle",
        "type_keyboard",
        "draw_upper",
        "draw_lower",
        "catch_bubble",
        "mini_wordsearch",
        "hidden_find",
        "cards_build",
        "odd_one_out",
      ];

      const totalRounds = allTenGames.length; // 10 juegos distintos
      const selectedItems = this.ai.selectAdaptiveItems(
        this.activeLevel.items,
        totalRounds
      );

      const shuffledTypes = this._shuffleArray(allTenGames);

      this.gameRounds = selectedItems.map((item, idx) => ({
        item,
        type: shuffledTypes[idx],
      }));
    }

    this.roundIndex = 0;
    this.firstTryCorrectCount = 0;
    this._showScreen("screen-game");
    this._renderCurrentRound();
  }

  /**
   * Bloquea todas las interacciones del minijuego mientras la voz está
   * dando la retroalimentación, y ejecuta `onDone` cuando termina de hablar.
   * @param {string} feedbackSpeech
   * @param {Function} onDone
   */
  _speakFeedbackLocked(feedbackSpeech, onDone) {
    this.roundLocked = true;
    this.gameStage.classList.add("is-speaking-lock");

    this.audio.speak(feedbackSpeech, () => {
      this.gameStage.classList.remove("is-speaking-lock");
      if (onDone) onDone();
    });
  }

  _renderCurrentRound() {
    this._clearPhysicalKeyboard();
    const total = this.gameRounds.length;
    if (this.roundIndex >= total) {
      this._finishMinigameSession();
      return;
    }

    const round = this.gameRounds[this.roundIndex];
    this.roundHadError = false;
    this.roundLocked = false;
    this.roundStartTime = Date.now();
    this.gameStage.classList.remove("is-speaking-lock");
    this.gameFeedback.textContent = "";
    this.gameFeedback.className = "game-feedback";

    const pct = Math.round((this.roundIndex / total) * 100);
    this.gameProgressFill.style.width = `${pct}%`;
    this.gameRoundCounter.textContent = `${this.roundIndex + 1} / ${total}`;

    this.gameStage.innerHTML = "";

    switch (round.type) {
      case "puzzle_start":
        this._renderPuzzleGame(round.item, "start");
        break;
      case "puzzle_middle":
        this._renderPuzzleGame(round.item, "middle");
        break;
      case "type_keyboard":
        this._renderTypeGame(round.item);
        break;
      case "draw_upper":
        this._renderDrawGame(round.item, "upper");
        break;
      case "draw_lower":
        this._renderDrawGame(round.item, "lower");
        break;
      case "catch_bubble":
        this._renderCatchGame(round.item);
        break;
      case "mini_wordsearch":
        if (round.item.wordSearch) {
          this._renderWordSearchGame(round.item);
        } else {
          this._renderMiniLetterSearchGame(round.item);
        }
        break;
      case "hidden_find":
        this._renderHiddenFindGame(round.item);
        break;
      case "cards_build":
        this._renderCardsGame(round.item);
        break;
      case "odd_one_out":
        this._renderOddOneOutGame(round.item);
        break;
      case "rhyme":
        this._renderRhymeGame(round.item);
        break;
      case "memory":
        this._renderMemoryGame();
        break;
      default:
        this._renderPuzzleGame(round.item, "start");
    }
  }

  /**
   * Construye un objeto puzzle seguro para cualquier ítem (incluidos Nivel 10 y 11)
   * y permite generar huecos al inicio ("start") o en medio/final ("middle").
   */
  _buildPuzzleData(item, position = "start") {
    const baseWord = item.wordSearch
      ? item.wordSearch.words[0].word.toLowerCase()
      : item.puzzle
      ? item.puzzle.fullWord
      : item.cleanText;

    if (position === "middle" && !this.activeLevel.isPhraseLevel && baseWord.length >= 3) {
      // Buscar una vocal dentro o al final de la palabra (índice >= 1)
      const chars = baseWord.split("");
      const vowelIndices = [];
      for (let i = 1; i < chars.length; i++) {
        if ("aeiouáéíóú".includes(chars[i].toLowerCase())) {
          vowelIndices.push(i);
        }
      }
      if (vowelIndices.length > 0) {
        const chosenIdx = vowelIndices[Math.floor(vowelIndices.length / 2)];
        const missing = chars[chosenIdx];
        const prefix = chars.slice(0, chosenIdx).join("");
        const suffix = chars.slice(chosenIdx + 1).join("");
        const allVowels = ["a", "e", "i", "o", "u"];
        const normMissing = this.audio.normalizeText(missing);
        const distractors = this._shuffleArray(
          allVowels.filter((v) => v !== normMissing)
        ).slice(0, 2);
        return {
          prompt: `¿Qué vocal falta en medio de "${baseWord}"?`,
          prefix,
          missing,
          suffix,
          options: [missing, ...distractors],
          fullWord: baseWord,
        };
      }
    }

    if (item.puzzle) return item.puzzle;

    // Fallback para ítems de Cartas o Sopa de Letras
    const firstChar = baseWord.charAt(0);
    const allVowels = ["a", "e", "i", "o", "u"];
    const distractors = this._shuffleArray(
      allVowels.filter((v) => v !== firstChar.toLowerCase())
    ).slice(0, 2);

    return {
      prompt: `¿Con qué letra empieza "${baseWord}"?`,
      prefix: "",
      missing: firstChar,
      suffix: baseWord.slice(1),
      options: [firstChar, ...distractors],
      fullWord: baseWord,
    };
  }

  /**
   * MINIJUEGO 1 y 2: Completa la palabra al inicio o en medio (3 opciones).
   */
  _renderPuzzleGame(item, position = "start") {
    this.gameModeTitle.textContent =
      position === "middle" ? "🔤 Completa en medio" : "🧩 Completa al inicio";
    const puzzle = this._buildPuzzleData(item, position);
    const isPhrase = Boolean(this.activeLevel.isPhraseLevel);

    this.currentRepeatText = `${puzzle.prompt}. ${puzzle.fullWord}`;

    const title = document.createElement("p");
    title.className = "game-prompt-title";
    title.textContent = puzzle.prompt;

    const emojiEl = document.createElement("div");
    emojiEl.className = "game-emoji-big";
    emojiEl.textContent = item.emoji;

    const wordBox = document.createElement("div");
    wordBox.className = `word-puzzle ${isPhrase ? "phrase-puzzle" : ""}`;
    wordBox.innerHTML = `${puzzle.prefix}<span id="puzzle-blank" class="blank-slot">__</span>${puzzle.suffix}`;

    const optionsRow = document.createElement("div");
    optionsRow.className = "options-row";

    const shuffledOpts = this._shuffleArray([...puzzle.options]);
    shuffledOpts.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `btn-option-giant ${isPhrase ? "phrase-option" : ""}`;
      btn.textContent = opt;

      btn.addEventListener("click", () => {
        if (this.roundLocked) return;
        const elapsed = Date.now() - this.roundStartTime;
        const isCorrect =
          this.audio.normalizeText(opt) ===
          this.audio.normalizeText(puzzle.missing);

        if (isCorrect) {
          btn.classList.add("is-correct");
          const blankEl = document.getElementById("puzzle-blank");
          if (blankEl) blankEl.textContent = puzzle.missing;

          this.ai.recordAttempt(item.id, !this.roundHadError, elapsed);
          if (!this.roundHadError) this.firstTryCorrectCount += 1;

          this.audio.playSuccess();
          this.gameFeedback.textContent = `¡Muy bien${this._commaName()}! ${puzzle.fullWord}`;
          this.gameFeedback.className = "game-feedback feedback-ok";

          this._speakFeedbackLocked(`¡Excelente! ${puzzle.fullWord}`, () => {
            this._advanceRound();
          });
        } else {
          this.roundHadError = true;
          btn.classList.add("is-wrong");
          btn.disabled = true;
          this.ai.recordAttempt(item.id, false, elapsed);

          this.audio.playGentleError();
          this.gameFeedback.textContent = `Esa suena "${opt}". ¡Escucha e intenta otra vez!`;
          this.gameFeedback.className = "game-feedback feedback-hint";

          this._speakFeedbackLocked(
            `Esa dice ${opt}. Escucha bien: ${puzzle.fullWord}`,
            () => {
              this.roundLocked = false;
            }
          );
        }
      });

      optionsRow.appendChild(btn);
    });

    this.gameStage.append(title, emojiEl, wordBox, optionsRow);
    this.audio.speak(this.currentRepeatText);
  }

  /**
   * MINIJUEGO 2: Escucha y atrapa la burbuja correcta.
   */
  _renderCatchGame(item) {
    this.gameModeTitle.textContent = "🫧 Escucha y atrapa";
    const isPhrase = Boolean(this.activeLevel.isPhraseLevel);

    const targetWord = item.wordSearch
      ? item.wordSearch.words[0].word.toLowerCase()
      : item.cleanText;
    const bubbleText =
      this.activeLevel.id <= 5 ? targetWord : item.display;
    this.currentRepeatText = `Toca donde dice: ${targetWord}`;

    const title = document.createElement("p");
    title.className = "game-prompt-title";
    title.textContent = "Escucha con atención y toca la burbuja correcta:";

    const distractors = this._shuffleArray(
      this.activeLevel.items.filter((other) => other.id !== item.id)
    ).slice(0, 3);

    const choices = this._shuffleArray([item, ...distractors]);

    const arena = document.createElement("div");
    arena.className = "bubbles-arena";

    choices.forEach((choice) => {
      const choiceText = choice.wordSearch
        ? choice.wordSearch.words[0].word.toLowerCase()
        : choice.cleanText;
      const bubble = document.createElement("button");
      bubble.type = "button";
      bubble.className = `bubble-btn ${isPhrase ? "phrase-bubble" : ""}`;
      bubble.textContent =
        this.activeLevel.id <= 5 || choice.wordSearch
          ? choiceText
          : choice.display;

      bubble.addEventListener("click", () => {
        if (this.roundLocked) return;
        const elapsed = Date.now() - this.roundStartTime;
        const isCorrect = choice.id === item.id;

        if (isCorrect) {
          bubble.classList.add("is-correct");

          this.ai.recordAttempt(item.id, !this.roundHadError, elapsed);
          if (!this.roundHadError) this.firstTryCorrectCount += 1;

          this.audio.playSuccess();
          this.gameFeedback.textContent = `¡Atrapaste "${targetWord}"!`;
          this.gameFeedback.className = "game-feedback feedback-ok";

          this._speakFeedbackLocked(`¡Muy bien! ${targetWord}`, () => {
            this._advanceRound();
          });
        } else {
          this.roundHadError = true;
          bubble.classList.add("is-wrong");
          bubble.disabled = true;
          this.ai.recordAttempt(item.id, false, elapsed);

          this.audio.playGentleError();
          this.gameFeedback.textContent = `Esa dice "${choiceText}". Busca "${targetWord}".`;
          this.gameFeedback.className = "game-feedback feedback-hint";

          this._speakFeedbackLocked(
            `Esa dice ${choiceText}. Busca ${targetWord}`,
            () => {
              this.roundLocked = false;
            }
          );
        }
      });

      arena.appendChild(bubble);
    });

    this.gameStage.append(title, arena);
    this.audio.speak(this.currentRepeatText);
  }

  /**
   * MINIJUEGO 3: Escribe con el teclado (teclado visual en pantalla + físico).
   */
  _renderTypeGame(item) {
    this.gameModeTitle.textContent = "⌨️ Completa con el teclado";
    const puzzle = this._buildPuzzleData(item, Math.random() < 0.4 ? "middle" : "start");
    const isPhrase = Boolean(this.activeLevel.isPhraseLevel);
    const targetMissing = puzzle.missing;
    const normTarget = this.audio.normalizeText(targetMissing);

    this.currentRepeatText = `Escribe lo que falta para completar: ${puzzle.fullWord}`;

    const title = document.createElement("p");
    title.className = "game-prompt-title";
    title.textContent = `Escribe con el teclado para completar "${puzzle.fullWord}":`;

    const emojiEl = document.createElement("div");
    emojiEl.className = "game-emoji-big";
    emojiEl.textContent = item.emoji;

    const wordBox = document.createElement("div");
    wordBox.className = `word-puzzle ${isPhrase ? "phrase-puzzle" : ""}`;
    wordBox.innerHTML = `${puzzle.prefix}<span id="type-blank" class="blank-slot">__</span>${puzzle.suffix}`;

    let typedText = "";
    const updateBlankDisplay = () => {
      const blankEl = document.getElementById("type-blank");
      if (blankEl) {
        blankEl.textContent = typedText.length > 0 ? typedText : "__";
      }
    };

    const submitTypedAnswer = () => {
      if (this.roundLocked || typedText.length === 0) return;
      const elapsed = Date.now() - this.roundStartTime;
      const isCorrect = this.audio.normalizeText(typedText) === normTarget;

      if (isCorrect) {
        this.ai.recordAttempt(item.id, !this.roundHadError, elapsed);
        if (!this.roundHadError) this.firstTryCorrectCount += 1;

        this.audio.playSuccess();
        this.gameFeedback.textContent = `¡Escribiste perfecto "${puzzle.fullWord}"!`;
        this.gameFeedback.className = "game-feedback feedback-ok";

        this._speakFeedbackLocked(`¡Excelente${this._commaName()}! ${puzzle.fullWord}`, () => {
          this._advanceRound();
        });
      } else {
        this.roundHadError = true;
        this.ai.recordAttempt(item.id, false, elapsed);

        this.audio.playGentleError();
        this.gameFeedback.textContent = `Escribiste "${typedText}". ¡Escucha bien e intenta otra vez!`;
        this.gameFeedback.className = "game-feedback feedback-hint";

        typedText = "";
        updateBlankDisplay();

        this._speakFeedbackLocked(
          `Eso no completa ${puzzle.fullWord}. Intenta de nuevo.`,
          () => {
            this.roundLocked = false;
          }
        );
      }
    };

    // Construir teclas disponibles: letras necesarias + vocales/consonantes de apoyo
    const neededChars = Array.from(new Set(normTarget.split("")));
    const basePool = ["a", "e", "i", "o", "u", "m", "p", "s", "l", "t", "n", "d"];
    const keySet = new Set(neededChars);
    for (const ch of this._shuffleArray(basePool)) {
      if (keySet.size >= Math.max(7, neededChars.length + 4)) break;
      keySet.add(ch);
    }
    const keysList = Array.from(keySet).sort();

    const keyboardEl = document.createElement("div");
    keyboardEl.className = "keyboard-grid";

    const isUpperTarget = targetMissing === targetMissing.toUpperCase();

    keysList.forEach((ch) => {
      const keyBtn = document.createElement("button");
      keyBtn.type = "button";
      keyBtn.className = "key-btn";
      const displayChar = isUpperTarget ? ch.toUpperCase() : ch.toLowerCase();
      keyBtn.textContent = displayChar;

      keyBtn.addEventListener("click", () => {
        if (this.roundLocked) return;
        this.audio.playClick();
        if (typedText.length < normTarget.length + 2) {
          typedText += displayChar;
          updateBlankDisplay();
        }
      });

      keyboardEl.appendChild(keyBtn);
    });

    // Tecla Borrar
    const backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.className = "key-btn key-btn-backspace";
    backBtn.textContent = "⌫";
    backBtn.setAttribute("aria-label", "Borrar letra");
    backBtn.addEventListener("click", () => {
      if (this.roundLocked) return;
      this.audio.playClick();
      typedText = typedText.slice(0, -1);
      updateBlankDisplay();
    });
    keyboardEl.appendChild(backBtn);

    // Tecla Comprobar
    const okBtn = document.createElement("button");
    okBtn.type = "button";
    okBtn.className = "key-btn key-btn-submit";
    okBtn.textContent = "✅ Listo";
    okBtn.addEventListener("click", submitTypedAnswer);
    keyboardEl.appendChild(okBtn);

    const hintNote = document.createElement("p");
    hintNote.className = "typing-hint";
    hintNote.textContent = "Puedes tocar las letras o usar el teclado de tu computador.";

    // Soporte para teclado físico del computador
    this.activeKeyHandler = (e) => {
      if (this.roundLocked || this.currentScreen !== "screen-game") return;
      if (e.key === "Backspace") {
        e.preventDefault();
        typedText = typedText.slice(0, -1);
        updateBlankDisplay();
      } else if (e.key === "Enter") {
        e.preventDefault();
        submitTypedAnswer();
      } else if (/^[a-zA-ZáéíóúÁÉÍÓÚñÑ]$/.test(e.key)) {
        if (typedText.length < normTarget.length + 2) {
          const charToAdd = isUpperTarget ? e.key.toUpperCase() : e.key.toLowerCase();
          typedText += charToAdd;
          updateBlankDisplay();
        }
      }
    };
    document.addEventListener("keydown", this.activeKeyHandler);

    this.gameStage.append(title, emojiEl, wordBox, keyboardEl, hintNote);
    this.audio.speak(this.currentRepeatText);
  }

  /**
   * MINIJUEGO 4 (NIVEL 10): Cartas para armar palabras.
   * ${this._childName()} toca las cartas desordenadas en orden para formar la palabra.
   */
  _renderCardsGame(item) {
    this.gameModeTitle.textContent = "🃏 Arma la palabra";
    const targetWord = item.wordSearch
      ? item.wordSearch.words[0].word.toLowerCase()
      : item.cleanText;
    const parts =
      item.cardParts || targetWord.toUpperCase().split("");
    this.currentRepeatText = `Ordena las cartas para formar la palabra: ${targetWord}`;

    const title = document.createElement("p");
    title.className = "game-prompt-title";
    title.textContent = `Toca las cartas en orden para formar "${targetWord}":`;

    const emojiEl = document.createElement("div");
    emojiEl.className = "game-emoji-big";
    emojiEl.textContent = item.emoji;

    const slotsRow = document.createElement("div");
    slotsRow.className = "cards-slots-row";

    const handRow = document.createElement("div");
    handRow.className = "cards-hand-row";

    // Estado de las cartas: cada carta tiene un id único
    const handCards = this._shuffleArray(
      parts.map((letter, idx) => ({ id: idx, letter, used: false }))
    );
    const placedSlots = new Array(parts.length).fill(null);

    const renderBoard = () => {
      slotsRow.innerHTML = "";
      handRow.innerHTML = "";

      placedSlots.forEach((cardObj, slotIdx) => {
        const slotEl = document.createElement("button");
        slotEl.type = "button";
        slotEl.className = `card-slot ${cardObj ? "filled" : ""}`;
        slotEl.textContent = cardObj ? cardObj.letter : "";
        slotEl.setAttribute("aria-label", cardObj ? `Quitar ${cardObj.letter}` : "Casilla vacía");

        slotEl.addEventListener("click", () => {
          if (this.roundLocked || !cardObj) return;
          this.audio.playClick();
          cardObj.used = false;
          placedSlots[slotIdx] = null;
          renderBoard();
        });
        slotsRow.appendChild(slotEl);
      });

      handCards.forEach((cardObj) => {
        const cardBtn = document.createElement("button");
        cardBtn.type = "button";
        cardBtn.className = `letter-card-btn ${cardObj.used ? "used" : ""}`;
        cardBtn.textContent = cardObj.letter;
        cardBtn.disabled = cardObj.used;

        cardBtn.addEventListener("click", () => {
          if (this.roundLocked || cardObj.used) return;
          this.audio.playClick();

          const nextEmpty = placedSlots.findIndex((s) => s === null);
          if (nextEmpty === -1) return;

          cardObj.used = true;
          placedSlots[nextEmpty] = cardObj;
          renderBoard();

          // Si ya se llenaron todas las casillas, validar la palabra armada
          if (placedSlots.every((s) => s !== null)) {
            const formed = placedSlots.map((s) => s.letter).join("");
            const elapsed = Date.now() - this.roundStartTime;
            const isCorrect =
              this.audio.normalizeText(formed) ===
              this.audio.normalizeText(targetWord);

            if (isCorrect) {
              slotsRow
                .querySelectorAll(".card-slot")
                .forEach((el) => el.classList.add("slot-correct"));

              this.ai.recordAttempt(item.id, !this.roundHadError, elapsed);
              if (!this.roundHadError) this.firstTryCorrectCount += 1;

              this.audio.playSuccess();
              this.gameFeedback.textContent = `¡Muy bien${this._commaName()}! Armaste "${targetWord}"`;
              this.gameFeedback.className = "game-feedback feedback-ok";

              this._speakFeedbackLocked(
                `¡Excelente${this._commaName()}! Formaste ${targetWord}`,
                () => this._advanceRound()
              );
            } else {
              this.roundHadError = true;
              this.ai.recordAttempt(item.id, false, elapsed);

              slotsRow
                .querySelectorAll(".card-slot")
                .forEach((el) => el.classList.add("slot-wrong"));

              this.audio.playGentleError();
              this.gameFeedback.textContent = `Eso dice "${formed.toLowerCase()}". ¡Intenta ordenarlas otra vez!`;
              this.gameFeedback.className = "game-feedback feedback-hint";

              this._speakFeedbackLocked(
                `Eso dice ${formed.toLowerCase()}. Escucha: ${targetWord}. Intenta otra vez.`,
                () => {
                  // Devolver cartas para intentar de nuevo
                  handCards.forEach((c) => (c.used = false));
                  placedSlots.fill(null);
                  renderBoard();
                  this.roundLocked = false;
                }
              );
            }
          }
        });

        handRow.appendChild(cardBtn);
      });
    };

    renderBoard();
    this.gameStage.append(title, emojiEl, slotsRow, handRow);
    this.audio.speak(this.currentRepeatText);
  }

  /**
   * MINIJUEGO 5 (NIVEL 11): Sopa de letras sencilla.
   * ${this._childName()} toca las letras en orden (horizontal o vertical) para encontrar
   * cada palabra ilustrada.
   */
  _renderWordSearchGame(item) {
    this.gameModeTitle.textContent = "🔍 Sopa de Letras";
    const ws = item.wordSearch;
    this.currentRepeatText = item.ttsText;

    const title = document.createElement("p");
    title.className = "game-prompt-title";
    title.textContent = "Toca las letras en orden para encontrar cada palabra:";

    // Lista de palabras objetivo
    const targetsRow = document.createElement("div");
    targetsRow.className = "ws-targets-row";

    const foundWords = new Set();
    const foundCells = new Set(); // "r,c"
    let selectedCells = []; // [{ r, c, letter }]

    const renderTargets = () => {
      targetsRow.innerHTML = "";
      ws.words.forEach((w) => {
        const pill = document.createElement("div");
        pill.className = `ws-target-pill ${foundWords.has(w.word) ? "found" : ""}`;
        pill.innerHTML = `<span>${w.emoji}</span><span>${w.word}</span>`;
        targetsRow.appendChild(pill);
      });
    };

    const gridEl = document.createElement("div");
    gridEl.className = "ws-grid";
    gridEl.style.gridTemplateColumns = `repeat(${ws.size}, auto)`;

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "btn-skip-mic";
    clearBtn.textContent = "🔄 Limpiar letras";
    clearBtn.addEventListener("click", () => {
      if (this.roundLocked) return;
      this.audio.playClick();
      selectedCells = [];
      renderGrid();
    });

    const isStraightAdjacent = (cells) => {
      if (cells.length <= 1) return true;
      const dr = cells[1].r - cells[0].r;
      const dc = cells[1].c - cells[0].c;
      // Solo horizontal (0,1) o vertical (1,0) para niños pequeños
      if (!((dr === 0 && dc === 1) || (dr === 1 && dc === 0))) return false;
      for (let i = 1; i < cells.length; i++) {
        if (
          cells[i].r - cells[i - 1].r !== dr ||
          cells[i].c - cells[i - 1].c !== dc
        ) {
          return false;
        }
      }
      return true;
    };

    const renderGrid = () => {
      gridEl.innerHTML = "";
      ws.grid.forEach((rowArr, r) => {
        rowArr.forEach((letter, c) => {
          const key = `${r},${c}`;
          const cellBtn = document.createElement("button");
          cellBtn.type = "button";
          cellBtn.className = "ws-cell";
          cellBtn.textContent = letter;

          if (foundCells.has(key)) cellBtn.classList.add("found");
          if (selectedCells.some((s) => s.r === r && s.c === c)) {
            cellBtn.classList.add("selected");
          }

          cellBtn.addEventListener("click", () => {
            if (this.roundLocked) return;
            this.audio.playClick();

            const existingIdx = selectedCells.findIndex(
              (s) => s.r === r && s.c === c
            );
            if (existingIdx !== -1) {
              // Permitir desmarcar si toca la última seleccionada
              if (existingIdx === selectedCells.length - 1) {
                selectedCells.pop();
                renderGrid();
              }
              return;
            }

            const nextSelection = [...selectedCells, { r, c, letter }];
            if (!isStraightAdjacent(nextSelection)) {
              // Si tocó lejos, empezar nueva selección desde esta celda
              selectedCells = [{ r, c, letter }];
              renderGrid();
              return;
            }

            selectedCells = nextSelection;
            const formedWord = selectedCells.map((s) => s.letter).join("");

            // Verificar si coincide con alguna palabra pendiente
            const matchedTarget = ws.words.find(
              (w) => !foundWords.has(w.word) && w.word === formedWord
            );

            if (matchedTarget) {
              foundWords.add(matchedTarget.word);
              selectedCells.forEach((s) => foundCells.add(`${s.r},${s.c}`));
              selectedCells = [];
              renderTargets();
              renderGrid();

              this.audio.playSuccess();
              this.gameFeedback.textContent = `¡Encontraste "${matchedTarget.word}"!`;
              this.gameFeedback.className = "game-feedback feedback-ok";

              if (foundWords.size === ws.words.length) {
                const elapsed = Date.now() - this.roundStartTime;
                this.ai.recordAttempt(item.id, !this.roundHadError, elapsed);
                if (!this.roundHadError) this.firstTryCorrectCount += 1;

                this._speakFeedbackLocked(
                  `¡Encontraste ${matchedTarget.word}! ¡Completaste la sopa de letras!`,
                  () => this._advanceRound()
                );
              } else {
                this._speakFeedbackLocked(
                  `¡Encontraste ${matchedTarget.word}!`,
                  () => {
                    this.roundLocked = false;
                  }
                );
              }
            } else {
              // Si ya excede el largo de todas las palabras pendientes, limpiar suavemente
              const maxPendingLen = Math.max(
                ...ws.words
                  .filter((w) => !foundWords.has(w.word))
                  .map((w) => w.word.length)
              );
              if (formedWord.length > maxPendingLen) {
                selectedCells = [{ r, c, letter }];
              }
              renderGrid();
            }
          });

          gridEl.appendChild(cellBtn);
        });
      });
    };

    renderTargets();
    renderGrid();
    this.gameStage.append(title, targetsRow, gridEl, clearBtn);
    this.audio.speak(this.currentRepeatText);
  }

  /**
   * MINIJUEGO 4 y 5: Dibuja en MAYÚSCULA ("upper") o en minúscula ("lower").
   */
  _renderDrawGame(item, caseMode = "upper") {
    this.gameModeTitle.textContent =
      caseMode === "upper"
        ? "✏️ Dibuja en MAYÚSCULA"
        : "✏️ Dibuja en minúscula";

    // Determinar el texto claro a trazar según el nivel y el modo mayúscula/minúscula
    let drawTarget = item.cleanText;
    if (this.activeLevel.id <= 6) {
      drawTarget = item.puzzle
        ? item.puzzle.missing
        : item.display.charAt(0);
    } else if (this.activeLevel.id === 11 && item.wordSearch) {
      drawTarget = item.wordSearch.words[0].word;
    } else if (this.activeLevel.isPhraseLevel && item.puzzle) {
      drawTarget = item.puzzle.missing;
    }

    drawTarget = drawTarget
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    drawTarget =
      caseMode === "upper"
        ? drawTarget.toUpperCase()
        : drawTarget.toLowerCase();

    const caseWord = caseMode === "upper" ? "mayúscula" : "minúscula";
    this.currentRepeatText = `Dibuja en ${caseWord} siguiendo las líneas grises: ${drawTarget}`;

    const title = document.createElement("p");
    title.className = "game-prompt-title";
    title.textContent = `Dibuja "${drawTarget}" (${caseWord}) siguiendo la guía:`;

    const wrapper = document.createElement("div");
    wrapper.className = "draw-wrapper";

    const width = 420;
    const height = 220;

    // Canvas visible donde dibuja ${this._childName()}
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.className = "draw-canvas";
    const ctx = canvas.getContext("2d");

    // Canvas separado solo para los trazos del usuario (facilita validar y borrar)
    const userCanvas = document.createElement("canvas");
    userCanvas.width = width;
    userCanvas.height = height;
    const userCtx = userCanvas.getContext("2d");

    // Canvas oculto con la máscara de la guía para validar cobertura
    const guideCanvas = document.createElement("canvas");
    guideCanvas.width = width;
    guideCanvas.height = height;
    const guideCtx = guideCanvas.getContext("2d");

    const fontSize =
      drawTarget.length <= 2
        ? 148
        : drawTarget.length <= 5
        ? 96
        : 72;
    const fontStr = `800 ${fontSize}px Poppins, sans-serif`;

    // Preparar máscara guía
    guideCtx.font = fontStr;
    guideCtx.textAlign = "center";
    guideCtx.textBaseline = "middle";
    guideCtx.lineWidth = 22;
    guideCtx.strokeStyle = "#000000";
    guideCtx.fillStyle = "#000000";
    guideCtx.fillText(drawTarget, width / 2, height / 2 + 6);
    guideCtx.strokeText(drawTarget, width / 2, height / 2 + 6);

    const redrawVisibleCanvas = () => {
      ctx.clearRect(0, 0, width, height);

      // Dibujar guía suave en Poppins
      ctx.save();
      ctx.font = fontStr;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#E2E8F0";
      ctx.fillText(drawTarget, width / 2, height / 2 + 6);
      ctx.setLineDash([7, 7]);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#94A3B8";
      ctx.strokeText(drawTarget, width / 2, height / 2 + 6);
      ctx.restore();

      // Superponer los trazos de ${this._childName()}
      ctx.drawImage(userCanvas, 0, 0);
    };

    redrawVisibleCanvas();

    let activeColor = "#3B82F6";
    let isDrawing = false;
    let hasDrawn = false;

    const getPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = width / rect.width;
      const scaleY = height / rect.height;
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      };
    };

    const startDraw = (e) => {
      if (this.roundLocked) return;
      isDrawing = true;
      hasDrawn = true;
      const pos = getPos(e);
      userCtx.beginPath();
      userCtx.moveTo(pos.x, pos.y);
      userCtx.lineCap = "round";
      userCtx.lineJoin = "round";
      userCtx.lineWidth = 16;
      userCtx.strokeStyle = activeColor;
      // Dibujar punto inicial
      userCtx.lineTo(pos.x + 0.1, pos.y + 0.1);
      userCtx.stroke();
      redrawVisibleCanvas();
    };

    const moveDraw = (e) => {
      if (!isDrawing || this.roundLocked) return;
      const pos = getPos(e);
      userCtx.lineTo(pos.x, pos.y);
      userCtx.stroke();
      redrawVisibleCanvas();
    };

    const endDraw = () => {
      isDrawing = false;
    };

    canvas.addEventListener("pointerdown", startDraw);
    canvas.addEventListener("pointermove", moveDraw);
    canvas.addEventListener("pointerup", endDraw);
    canvas.addEventListener("pointercancel", endDraw);
    canvas.addEventListener("pointerleave", endDraw);

    // Barra de colores + Borrar + Listo
    const toolbar = document.createElement("div");
    toolbar.className = "draw-toolbar";

    const colors = ["#3B82F6", "#EF4444", "#38B26E", "#8B5CF6"];
    colors.forEach((col, idx) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = `color-dot-btn ${idx === 0 ? "active" : ""}`;
      dot.style.backgroundColor = col;
      dot.setAttribute("aria-label", "Cambiar color de lápiz");
      dot.addEventListener("click", () => {
        if (this.roundLocked) return;
        this.audio.playClick();
        activeColor = col;
        toolbar
          .querySelectorAll(".color-dot-btn")
          .forEach((b) => b.classList.remove("active"));
        dot.classList.add("active");
      });
      toolbar.appendChild(dot);
    });

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "btn-step btn-step-gray";
    clearBtn.textContent = "🧽 Borrar";
    clearBtn.addEventListener("click", () => {
      if (this.roundLocked) return;
      this.audio.playClick();
      userCtx.clearRect(0, 0, width, height);
      hasDrawn = false;
      redrawVisibleCanvas();
    });

    const checkBtn = document.createElement("button");
    checkBtn.type = "button";
    checkBtn.className = "btn-step btn-step-green";
    checkBtn.textContent = "✅ ¡Listo!";
    checkBtn.addEventListener("click", () => {
      if (this.roundLocked) return;
      const elapsed = Date.now() - this.roundStartTime;

      if (!hasDrawn) {
        this.audio.playGentleError();
        this._speakFeedbackLocked(
          `Primero dibuja ${drawTarget} con el mouse sobre las líneas grises.`,
          () => {
            this.roundLocked = false;
          }
        );
        return;
      }

      // Validar cobertura aproximada del trazo sobre la guía
      const userData = userCtx.getImageData(0, 0, width, height).data;
      const guideData = guideCtx.getImageData(0, 0, width, height).data;

      let guidePixels = 0;
      let hitPixels = 0;
      let userPixels = 0;

      // Muestreo cada 4 píxeles para máxima velocidad
      for (let i = 3; i < userData.length; i += 16) {
        const inGuide = guideData[i] > 40;
        const inUser = userData[i] > 40;
        if (inGuide) guidePixels += 1;
        if (inUser) userPixels += 1;
        if (inGuide && inUser) hitPixels += 1;
      }

      const coverage = guidePixels > 0 ? hitPixels / guidePixels : 0;
      const onTargetRatio = userPixels > 0 ? hitPixels / userPixels : 0;

      // Umbral amigable para niños de 5 a 7 años
      const isGoodTrace = coverage >= 0.22 && onTargetRatio >= 0.25;

      if (isGoodTrace) {
        this.ai.recordAttempt(item.id, !this.roundHadError, elapsed);
        if (!this.roundHadError) this.firstTryCorrectCount += 1;

        this.audio.playSuccess();
        this.gameFeedback.textContent = `¡Qué lindo dibujaste "${drawTarget}"${this._commaName()}!`;
        this.gameFeedback.className = "game-feedback feedback-ok";

        this._speakFeedbackLocked(
          `¡Hermoso dibujo${this._commaName()}! Hiciste ${drawTarget}.`,
          () => this._advanceRound()
        );
      } else {
        this.roundHadError = true;
        this.ai.recordAttempt(item.id, false, elapsed);

        this.audio.playGentleError();
        this.gameFeedback.textContent = `¡Casi! Intenta seguir las líneas grises de "${drawTarget}".`;
        this.gameFeedback.className = "game-feedback feedback-hint";

        this._speakFeedbackLocked(
          `¡Casi! Intenta pasar el lápiz por encima de las líneas grises de ${drawTarget}.`,
          () => {
            this.roundLocked = false;
          }
        );
      }
    });

    toolbar.append(clearBtn, checkBtn);
    wrapper.append(canvas, toolbar);
    this.gameStage.append(title, wrapper);
    this.audio.speak(this.currentRepeatText);
  }

  /**
   * Obtiene la letra o vocal clave de un ítem para los juegos de búsqueda y ocultos.
   */
  _getTargetLetter(item) {
    if (this.activeLevel.id <= 6 && item.puzzle) {
      return this.audio.normalizeText(item.puzzle.missing).toLowerCase();
    }
    const base = item.wordSearch
      ? item.wordSearch.words[0].word
      : item.puzzle
      ? item.puzzle.missing
      : item.cleanText;
    return this.audio.normalizeText(base).charAt(0).toLowerCase() || "a";
  }

  /**
   * MINIJUEGO 7: Mini Sopa de Letras (4x4) para encontrar la vocal/letra dada
   * repetida 3 veces entre otras letras.
   */
  _renderMiniLetterSearchGame(item) {
    this.gameModeTitle.textContent = "🔎 Mini Sopa de Letras";
    const targetChar = this._getTargetLetter(item);
    const totalToFind = 3;
    this.currentRepeatText = `Busca y toca las 3 letras ${targetChar} escondidas en la mini sopa de letras.`;

    const title = document.createElement("p");
    title.className = "game-prompt-title";
    title.textContent = `Encuentra las ${totalToFind} letras "${targetChar}" (o "${targetChar.toUpperCase()}"):`;

    const counterEl = document.createElement("div");
    counterEl.className = "ws-target-pill";
    counterEl.textContent = `Encontradas: 0 / ${totalToFind}`;

    // Construir cuadrícula 4x4 con 3 objetivos y 13 distractores
    const pool = ["a", "e", "i", "o", "u", "m", "p", "s", "l", "t"].filter(
      (c) => c !== targetChar
    );
    const cells = [];
    for (let i = 0; i < totalToFind; i++) {
      cells.push({
        char: i === 0 ? targetChar.toUpperCase() : targetChar,
        isTarget: true,
        found: false,
      });
    }
    for (let i = totalToFind; i < 16; i++) {
      const randChar = pool[Math.floor(Math.random() * pool.length)];
      cells.push({ char: randChar, isTarget: false, found: false });
    }
    const shuffledCells = this._shuffleArray(cells);

    const gridEl = document.createElement("div");
    gridEl.className = "ws-grid";
    gridEl.style.gridTemplateColumns = "repeat(4, auto)";

    let foundCount = 0;

    shuffledCells.forEach((cell) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ws-cell";
      btn.textContent = cell.char;

      btn.addEventListener("click", () => {
        if (this.roundLocked || cell.found) return;
        const elapsed = Date.now() - this.roundStartTime;

        if (cell.isTarget) {
          cell.found = true;
          foundCount += 1;
          btn.classList.add("found");
          counterEl.textContent = `Encontradas: ${foundCount} / ${totalToFind}`;
          this.audio.playSuccess();

          if (foundCount === totalToFind) {
            this.ai.recordAttempt(item.id, !this.roundHadError, elapsed);
            if (!this.roundHadError) this.firstTryCorrectCount += 1;
            this.gameFeedback.textContent = `¡Encontraste todas las "${targetChar}"${this._commaName()}!`;
            this.gameFeedback.className = "game-feedback feedback-ok";

            this._speakFeedbackLocked(
              `¡Excelente${this._commaName()}! Encontraste todas las ${targetChar}.`,
              () => this._advanceRound()
            );
          }
        } else {
          this.roundHadError = true;
          btn.classList.add("is-wrong");
          btn.disabled = true;
          this.ai.recordAttempt(item.id, false, elapsed);
          this.audio.playGentleError();
          this.gameFeedback.textContent = `Esa es "${cell.char}". Busca la "${targetChar}".`;
          this.gameFeedback.className = "game-feedback feedback-hint";

          this._speakFeedbackLocked(
            `Esa es ${cell.char}. Sigue buscando la ${targetChar}.`,
            () => {
              this.roundLocked = false;
            }
          );
        }
      });

      gridEl.appendChild(btn);
    });

    this.gameStage.append(title, counterEl, gridEl);
    this.audio.speak(this.currentRepeatText);
  }

  /**
   * MINIJUEGO 8: Encuentra la vocal o letra escondida en cajas sorpresa.
   */
  _renderHiddenFindGame(item) {
    this.gameModeTitle.textContent = "🎁 Encuentra la escondida";
    const targetChar = this._getTargetLetter(item);
    this.currentRepeatText = `¿En qué caja se escondió la letra ${targetChar}? Toca las cajas para buscarla.`;

    const title = document.createElement("p");
    title.className = "game-prompt-title";
    title.textContent = `¡Encuentra dónde se escondió la "${targetChar}"!`;

    const pool = ["a", "e", "i", "o", "u", "m", "p", "s", "l", "t"].filter(
      (c) => c !== targetChar
    );

    const boxesData = [{ content: targetChar, isTarget: true }];
    for (let i = 0; i < 5; i++) {
      boxesData.push({
        content: pool[i % pool.length],
        isTarget: false,
      });
    }
    const shuffledBoxes = this._shuffleArray(boxesData);

    const grid = document.createElement("div");
    grid.className = "hidden-boxes-grid";

    shuffledBoxes.forEach((box) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "surprise-box-btn";
      btn.textContent = "🎁";
      btn.setAttribute("aria-label", "Abrir caja sorpresa");

      btn.addEventListener("click", () => {
        if (this.roundLocked || btn.disabled) return;
        const elapsed = Date.now() - this.roundStartTime;
        btn.disabled = true;

        if (box.isTarget) {
          btn.textContent = box.content;
          btn.classList.add("revealed-hit");

          this.ai.recordAttempt(item.id, !this.roundHadError, elapsed);
          if (!this.roundHadError) this.firstTryCorrectCount += 1;

          this.audio.playSuccess();
          this.gameFeedback.textContent = `¡La encontraste${this._commaName()}! Ahí estaba la "${targetChar}".`;
          this.gameFeedback.className = "game-feedback feedback-ok";

          this._speakFeedbackLocked(
            `¡Bravo${this._commaName()}! Encontraste la ${targetChar} escondida.`,
            () => this._advanceRound()
          );
        } else {
          // Abrir caja con otra letra no cuenta como error grave, pero anima a seguir buscando
          btn.textContent = box.content;
          btn.classList.add("revealed-empty");
          this.audio.playClick();
          this.gameFeedback.textContent = `Aquí estaba la "${box.content}". ¡Sigue buscando la "${targetChar}"!`;
          this.gameFeedback.className = "game-feedback feedback-hint";

          this._speakFeedbackLocked(
            `Aquí estaba la ${box.content}. Busca en otra caja.`,
            () => {
              this.roundLocked = false;
            }
          );
        }
      });

      grid.appendChild(btn);
    });

    this.gameStage.append(title, grid);
    this.audio.speak(this.currentRepeatText);
  }

  /**
   * MINIJUEGO 10: Encuentra al intruso (discriminación visual).
   */
  _renderOddOneOutGame(item) {
    this.gameModeTitle.textContent = "🕵️ Encuentra al intruso";
    const targetChar = this._getTargetLetter(item);
    const pool = ["a", "e", "i", "o", "u", "m", "p", "s", "l", "t"].filter(
      (c) => c !== targetChar
    );
    const intruder = pool[Math.floor(Math.random() * pool.length)];

    this.currentRepeatText = `Hay una letra diferente a ${targetChar}. ¡Toca al intruso!`;

    const title = document.createElement("p");
    title.className = "game-prompt-title";
    title.textContent = `Toca la letra que NO es "${targetChar}":`;

    const options = this._shuffleArray([
      { text: targetChar, isIntruder: false },
      { text: targetChar, isIntruder: false },
      { text: targetChar, isIntruder: false },
      { text: intruder, isIntruder: true },
    ]);

    const row = document.createElement("div");
    row.className = "options-row";

    options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-option-giant";
      btn.textContent = opt.text;

      btn.addEventListener("click", () => {
        if (this.roundLocked) return;
        const elapsed = Date.now() - this.roundStartTime;

        if (opt.isIntruder) {
          btn.classList.add("is-correct");
          this.ai.recordAttempt(item.id, !this.roundHadError, elapsed);
          if (!this.roundHadError) this.firstTryCorrectCount += 1;

          this.audio.playSuccess();
          this.gameFeedback.textContent = `¡Muy bien! "${intruder}" era la diferente.`;
          this.gameFeedback.className = "game-feedback feedback-ok";

          this._speakFeedbackLocked(
            `¡Genial${this._commaName()}! ${intruder} era el intruso.`,
            () => this._advanceRound()
          );
        } else {
          this.roundHadError = true;
          btn.classList.add("is-wrong");
          btn.disabled = true;
          this.ai.recordAttempt(item.id, false, elapsed);

          this.audio.playGentleError();
          this.gameFeedback.textContent = `Esa es la "${targetChar}". Busca la que es diferente.`;
          this.gameFeedback.className = "game-feedback feedback-hint";

          this._speakFeedbackLocked(
            `Esa sí es la ${targetChar}. Busca la letra diferente.`,
            () => {
              this.roundLocked = false;
            }
          );
        }
      });

      row.appendChild(btn);
    });

    this.gameStage.append(title, row);
    this.audio.speak(this.currentRepeatText);
  }

  _advanceRound() {
    this.roundIndex += 1;
    this._renderCurrentRound();
  }

  _finishMinigameSession() {
    this._clearPhysicalKeyboard();
    this.gameProgressFill.style.width = "100%";

    const total = this.gameRounds.length;
    const accuracy = this.firstTryCorrectCount / total;
    const requiresPerfect = Boolean(this.activeLevel.requiresPerfect);

    const { stars, passed } = this.ai.completeLevel(
      this.activeLevel.id,
      accuracy,
      this.levels.length,
      requiresPerfect
    );

    this._updateStarsDisplay();
    this._showScreen("screen-victory");

    if (!passed) {
      // No aprobó el examen final de vocales con 100% perfecto
      this.victoryEmoji.textContent = "💪";
      this.victoryTitle.textContent = `¡Casi lo logras${this._commaName()}!`;
      this.victoryMessage.textContent = `Acertaste ${this.firstTryCorrectCount} de ${total} a la primera. Para pasar a las sílabas necesitas todas perfectas sin errores.`;
      this.victoryStars.textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
      this.btnVictoryReplay.textContent = "🔄 Repetir examen";

      this.audio.playGentleError();
      this.audio.speak(
        `¡Casi lo logras${this._commaName()}! Sacaste ${this.firstTryCorrectCount} de ${total}. Para pasar a las sílabas necesitas todas perfectas. ¡Intentemos otra vez!`
      );
      return;
    }

    this.victoryEmoji.textContent = "🏆";
    this.victoryTitle.textContent = `¡Muy bien${this._commaName()}!`;
    this.victoryMessage.textContent = requiresPerfect
      ? `¡Examen perfecto! Desbloqueaste las sílabas.`
      : `¡Completaste "${this.activeLevel.title}"!`;
    this.victoryStars.textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
    this.btnVictoryReplay.textContent = "🔄 Repetir nivel";

    this.audio.playVictory();
    this._launchConfetti();
    this.audio.speak(
      requiresPerfect
        ? `¡Felicidades${this._commaName()}! Sacaste calificación perfecta y desbloqueaste las sílabas.`
        : this.prompts.gameComplete
    );
  }

  // ==========================================================================
  // PUERTA PARENTAL Y PANEL DE PROGRESO
  // ==========================================================================

  _openParentGate() {
    const a = Math.floor(Math.random() * 7) + 3;
    const b = Math.floor(Math.random() * 6) + 2;
    this.gateExpectedAnswer = a * b;

    this.gateQuestion.textContent = `¿Cuánto es ${a} × ${b}?`;
    this.gateAnswer.value = "";
    this.gateError.classList.add("hidden");
    this.parentGateModal.classList.remove("hidden");
    this.gateAnswer.focus();
  }

  _verifyParentGate() {
    const val = parseInt(this.gateAnswer.value, 10);
    if (val === this.gateExpectedAnswer) {
      this.parentGateModal.classList.add("hidden");
      this._renderProgressPanel();
      this._showScreen("screen-progress");
    } else {
      this.gateError.classList.remove("hidden");
    }
  }

  _renderProgressPanel() {
    const report = this.ai.getProgressReport(this.levels);

    this.progressSummary.innerHTML = `
      <div class="summary-stat-card">
        <div class="stat-value">⭐ ${report.totalStars}</div>
        <div class="stat-label">Estrellas totales</div>
      </div>
      <div class="summary-stat-card">
        <div class="stat-value">${report.unlockedLevel} / ${this.levels.length}</div>
        <div class="stat-label">Nivel desbloqueado</div>
      </div>
      <div class="summary-stat-card">
        <div class="stat-value">${report.globalAccuracy}%</div>
        <div class="stat-label">Precisión global</div>
      </div>
      <div class="summary-stat-card">
        <div class="stat-value">${report.masteredCount}</div>
        <div class="stat-label">Dominados</div>
      </div>
      <div class="summary-stat-card">
        <div class="stat-value">${report.needsReinforcementCount}</div>
        <div class="stat-label">Por reforzar</div>
      </div>
    `;

    this.progressDetails.innerHTML = "";
    report.levels.forEach((lvl) => {
      const block = document.createElement("div");
      block.className = "progress-level-block";

      const title = document.createElement("h3");
      title.className = "progress-level-title";
      title.textContent = lvl.title;
      block.appendChild(title);

      const grid = document.createElement("div");
      grid.className = "progress-items-grid";

      lvl.items.forEach((item) => {
        const fillClass =
          item.status === "mastered"
            ? "fill-green"
            : item.status === "progress"
            ? "fill-yellow"
            : item.status === "reinforce"
            ? "fill-red"
            : "fill-gray";

        const barWidth =
          item.attempts > 0
            ? item.status === "learning"
              ? Math.min(70, Math.max(15, item.accuracy))
              : Math.max(10, item.accuracy)
            : 0;

        const card = document.createElement("div");
        card.className = "progress-item-card";
        card.innerHTML = `
          <div class="progress-item-top">
            <span>${item.subtext ? `${item.label} · ${item.subtext}` : item.label}</span>
            <span>${item.attempts > 0 ? `${barWidth}%` : "—"}</span>
          </div>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill ${fillClass}" style="width: ${barWidth}%"></div>
          </div>
          <div class="progress-item-meta">
            ${item.statusLabel}${
          item.attempts > 0
            ? ` · ${item.correct}/${item.attempts} aciertos · ${item.avgTimeSec}s`
            : ""
        }
          </div>
        `;
        grid.appendChild(card);
      });

      block.appendChild(grid);
      this.progressDetails.appendChild(block);
    });
  }

  _launchConfetti() {
    this.confettiContainer.innerHTML = "";
    const colors = ["#EF4444", "#FBBF24", "#38B26E", "#3B82F6", "#8B5CF6"];

    for (let i = 0; i < 45; i++) {
      const piece = document.createElement("div");
      piece.className = "confetti-piece";
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.animationDelay = `${Math.random() * 0.6}s`;
      piece.style.animationDuration = `${1.8 + Math.random() * 1.2}s`;
      this.confettiContainer.appendChild(piece);
    }

    setTimeout(() => {
      this.confettiContainer.innerHTML = "";
    }, 3400);
  }

  _shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  _renderRhymeGame(item) {
    this.gameModeTitle.textContent = "🎵 Encuentra la rima";
    const rhyme = item.rhyme;
    if (!rhyme) return;

    this.currentRepeatAction = () => {
      this.audio.speak(`¿Qué palabra rima con ${rhyme.baseWord}?`);
    };

    const prompt = document.createElement("p");
    prompt.className = "puzzle-prompt";
    prompt.innerHTML = `¿Qué palabra rima con <strong>${rhyme.baseWord}</strong>?`;

    const baseCard = document.createElement("div");
    baseCard.className = "rhyme-base-card";
    baseCard.innerHTML = `<span class="rhyme-emoji">${rhyme.baseEmoji}</span><span class="rhyme-word">${rhyme.baseWord}</span>`;
    baseCard.addEventListener("click", () => this.currentRepeatAction());

    const row = document.createElement("div");
    row.className = "options-row";

    const options = this._shuffleArray(rhyme.options);
    let answered = false;

    options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.className = "btn-option btn-rhyme-option";
      btn.innerHTML = `<span>${opt.emoji}</span><span>${opt.word}</span>`;
      btn.addEventListener("click", () => {
        if (answered || this.isInputLocked) return;
        const responseMs = Date.now() - this.roundStartTime;
        const isCorrect = opt.word === rhyme.correct;
        this.ai.recordAttempt(item.id, isCorrect, responseMs);

        if (isCorrect) {
          answered = true;
          btn.classList.add("correct");
          if (this.roundHadError) {
            // already marked
          } else {
            this.firstTryCorrectCount += 1;
          }
          this.audio.playSuccess();
          this.gameFeedback.textContent = `¡Muy bien${this._commaName()}! ${rhyme.baseWord} rima con ${rhyme.correct}.`;
          this._speakFeedbackLocked(
            `¡Excelente${this._commaName()}! ${rhyme.baseWord} rima con ${rhyme.correct}.`,
            () => this._advanceRound()
          );
        } else {
          this.roundHadError = true;
          btn.classList.add("wrong");
          this.audio.playGentleError();
          this.gameFeedback.textContent = "Escucha el final de la palabra e intenta otra vez.";
          setTimeout(() => btn.classList.remove("wrong"), 500);
        }
      });
      row.appendChild(btn);
    });

    this.gameStage.appendChild(prompt);
    this.gameStage.appendChild(baseCard);
    this.gameStage.appendChild(row);
    this.currentRepeatAction();
  }

  _renderMemoryGame() {
    this.gameModeTitle.textContent = "🧠 Parejas de lectura";
    const items = this.activeLevel.items.slice(0, 6);

    this.currentRepeatAction = () => {
      this.audio.speak("Encuentra cada palabra con su dibujo.");
    };

    const prompt = document.createElement("p");
    prompt.className = "puzzle-prompt";
    prompt.textContent = "Une cada palabra con su dibujo:";

    const grid = document.createElement("div");
    grid.className = "memory-grid";

    const cards = [];
    items.forEach((it) => {
      cards.push({ id: it.id, label: it.display, kind: "word", speak: it.ttsText });
      cards.push({ id: it.id, label: it.emoji, kind: "emoji", speak: it.ttsText });
    });

    const shuffled = this._shuffleArray(cards);
    let firstCard = null;
    let lockBoard = false;
    let matchedCount = 0;

    shuffled.forEach((c) => {
      const btn = document.createElement("button");
      btn.className = `memory-card ${c.kind === "emoji" ? "memory-emoji" : "memory-word"}`;
      btn.textContent = c.label;
      btn.addEventListener("click", () => {
        if (lockBoard || btn.classList.contains("matched") || btn === firstCard?.btn) return;
        this.audio.playClick();
        btn.classList.add("selected");
        if (c.kind === "word") this.audio.speak(c.speak);

        if (!firstCard) {
          firstCard = { c, btn };
          return;
        }

        if (firstCard.c.id === c.id) {
          firstCard.btn.classList.remove("selected");
          btn.classList.remove("selected");
          firstCard.btn.classList.add("matched");
          btn.classList.add("matched");
          firstCard = null;
          matchedCount += 1;
          this.audio.playSuccess();
          this.gameFeedback.textContent = `¡Pareja encontrada! (${matchedCount}/${items.length})`;

          if (matchedCount === items.length) {
            this.firstTryCorrectCount = 1;
            this._speakFeedbackLocked(
              `¡Genial${this._commaName()}! Encontraste todas las parejas.`,
              () => this._advanceRound()
            );
          }
        } else {
          lockBoard = true;
          this.audio.playGentleError();
          const prevBtn = firstCard.btn;
          firstCard = null;
          setTimeout(() => {
            prevBtn.classList.remove("selected");
            btn.classList.remove("selected");
            lockBoard = false;
          }, 600);
        }
      });
      grid.appendChild(btn);
    });

    this.gameStage.appendChild(prompt);
    this.gameStage.appendChild(grid);
    this.currentRepeatAction();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  window.leoApp = new LeoConAlegriaApp();
});
