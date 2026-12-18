/**
 * ============================================================================
 * ai_engine.js — Motor de Aprendizaje Adaptativo Local (IA Pedagógica)
 * ----------------------------------------------------------------------------
 * Persiste el progreso del niño en localStorage y adapta los minijuegos en
 * tiempo real:
 *   - Registra aciertos, intentos, racha y tiempo de respuesta por elemento.
 *   - Calcula un índice de dificultad (0-100) para cada vocal, sílaba,
 *     palabra o frase.
 *   - Prioriza e inyecta con mayor frecuencia los elementos difíciles hasta
 *     que el niño los domine.
 *   - Administra el desbloqueo progresivo de los 5 niveles y estrellas.
 * ============================================================================
 */

class AdaptiveLearningEngine {
  constructor() {
    /** Clave única en localStorage para guardar el perfil del estudiante */
    this.storageKey = "leoconalegria_adaptive_v2";
    this.state = this._loadState();
  }

  /**
   * Crea una estructura de estado inicial limpia.
   * @returns {Object}
   */
  _createDefaultState() {
    return {
      childName: "",    // Nombre del estudiante
      unlockedLevel: 1, // Nivel 1 desbloqueado desde el inicio
      levelStars: {},   // Ej: { "1": 3, "2": 2 }
      items: {},        // Métricas por itemId
    };
  }

  /**
   * Carga el estado desde localStorage o inicializa uno nuevo si no existe.
   * @returns {Object}
   */
  _loadState() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return this._createDefaultState();
      const parsed = JSON.parse(raw);
      return {
        childName: typeof parsed.childName === "string" ? parsed.childName : "",
        unlockedLevel: parsed.unlockedLevel || 1,
        levelStars: parsed.levelStars || {},
        items: parsed.items || {},
      };
    } catch (_) {
      return this._createDefaultState();
    }
  }

  /**
   * Guarda el estado actual en localStorage.
   */
  _saveState() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.state));
    } catch (_) {
      // Ignorar si el almacenamiento está lleno o restringido
    }
  }

  /**
   * Reinicia todo el progreso guardado (usado desde el panel de padres).
   */
  resetAllProgress() {
    const keepName = this.state.childName || "";
    this.state = this._createDefaultState();
    this.state.childName = keepName;
    this._saveState();
  }

  setChildName(name) {
    this.state.childName = (name || "").trim();
    this._saveState();
  }

  getChildName() {
    return this.state.childName || "";
  }

  exportProgress() {
    return JSON.stringify(
      {
        app: "LeoConAlegria",
        version: 1,
        exportedAt: new Date().toISOString(),
        state: this.state,
      },
      null,
      2
    );
  }

  importProgress(jsonText) {
    const parsed = JSON.parse(jsonText);
    const incoming = parsed && parsed.state ? parsed.state : parsed;
    if (!incoming || typeof incoming !== "object") {
      throw new Error("Archivo de progreso inválido.");
    }
    this.state = {
      childName: typeof incoming.childName === "string" ? incoming.childName : "",
      unlockedLevel: Math.max(1, Number(incoming.unlockedLevel) || 1),
      levelStars: incoming.levelStars && typeof incoming.levelStars === "object" ? incoming.levelStars : {},
      items: incoming.items && typeof incoming.items === "object" ? incoming.items : {},
    };
    this._saveState();
    return this.state;
  }

  /**
   * Registra el resultado de un intento en cualquier minijuego y recalcula
   * el índice de dificultad del elemento.
   * @param {string} itemId - Identificador único del elemento (ej. "s_pe", "v_u").
   * @param {boolean} isCorrect - Si el niño acertó en este intento.
   * @param {number} responseTimeMs - Tiempo que tardó en responder en milisegundos.
   */
  recordAttempt(itemId, isCorrect, responseTimeMs) {
    if (!itemId) return;

    const prev = this.state.items[itemId] || {
      attempts: 0,
      correct: 0,
      totalTimeMs: 0,
      streak: 0,
      difficultyScore: 50,
      lastSeen: 0,
    };

    const clampedTime = Math.max(400, Math.min(responseTimeMs || 3000, 30000));
    const attempts = prev.attempts + 1;
    const correct = prev.correct + (isCorrect ? 1 : 0);
    const totalTimeMs = prev.totalTimeMs + clampedTime;
    const avgTimeMs = totalTimeMs / attempts;
    const streak = isCorrect ? prev.streak + 1 : 0;

    // Cálculo del índice de dificultad (0 = dominado, 100 = necesita mucho refuerzo)
    const errorRate = (attempts - correct) / attempts; // 0.0 a 1.0
    // Penalización suave si tarda más de 5 segundos en promedio
    const timePenalty = Math.max(0, Math.min(20, ((avgTimeMs - 4500) / 1000) * 3));
    // Bono por racha de aciertos consecutivos
    const streakBonus = Math.min(35, streak * 10);

    let difficultyScore = Math.round(errorRate * 80 + timePenalty - streakBonus);
    if (!isCorrect) {
      // Si acaba de fallar, asegurar que suba su prioridad de refuerzo de inmediato
      difficultyScore = Math.max(difficultyScore, 70);
    }
    difficultyScore = Math.max(5, Math.min(100, difficultyScore));

    this.state.items[itemId] = {
      attempts,
      correct,
      totalTimeMs,
      avgTimeMs: Math.round(avgTimeMs),
      streak,
      difficultyScore,
      lastSeen: Date.now(),
    };

    this._saveState();
  }

  /**
   * Obtiene el índice de dificultad actual de un elemento.
   * @param {string} itemId
   * @returns {number} Valor entre 0 y 100.
   */
  getDifficulty(itemId) {
    const record = this.state.items[itemId];
    return record ? record.difficultyScore : 55; // Elementos nuevos tienen prioridad media-alta
  }

  /**
   * Selecciona elementos de un nivel de forma adaptativa para los minijuegos.
   * Los elementos con mayor índice de dificultad (más fallos o más lentos)
   * tienen una probabilidad mucho mayor de ser elegidos e inyectados.
   *
   * @param {Array} levelItems - Lista completa de elementos del nivel.
   * @param {number} count - Cantidad de rondas/elementos a generar.
   * @returns {Array} Lista de elementos seleccionados adaptativamente.
   */
  selectAdaptiveItems(levelItems, count) {
    if (!levelItems || levelItems.length === 0) return [];

    // Asignar un peso a cada elemento basado en su dificultad
    const weightedPool = levelItems.map((item) => {
      const diff = this.getDifficulty(item.id);
      // Peso cuadrático para que los elementos con dificultad alta salgan con más frecuencia
      const weight = Math.max(10, Math.pow(diff / 10, 1.8));
      return { item, weight, diff };
    });

    const selected = [];
    for (let i = 0; i < count; i++) {
      // Evitar repetir exactamente el mismo elemento dos veces seguidas si hay opciones
      const candidates =
        selected.length > 0 && weightedPool.length > 1
          ? weightedPool.filter((w) => w.item.id !== selected[selected.length - 1].id)
          : weightedPool;

      const totalWeight = candidates.reduce((acc, c) => acc + c.weight, 0);
      let randomPick = Math.random() * totalWeight;
      let chosen = candidates[0].item;

      for (const candidate of candidates) {
        randomPick -= candidate.weight;
        if (randomPick <= 0) {
          chosen = candidate.item;
          break;
        }
      }
      selected.push(chosen);
    }

    return selected;
  }

  /**
   * Ordena los elementos para la lección priorizando aquellos que el niño
   * aún necesita reforzar, útil en niveles extensos como el Nivel 2.
   * @param {Array} levelItems
   * @param {number} limit
   * @returns {Array}
   */
  getLessonItems(levelItems, limit) {
    if (!limit || levelItems.length <= limit) return [...levelItems];

    const sorted = [...levelItems].sort(
      (a, b) => this.getDifficulty(b.id) - this.getDifficulty(a.id)
    );
    return sorted.slice(0, limit);
  }

  // ==========================================================================
  // PROGRESIÓN DE NIVELES Y ESTRELLAS
  // ==========================================================================

  /**
   * Verifica si un nivel está desbloqueado.
   * @param {number} levelId
   * @returns {boolean}
   */
  isLevelUnlocked(levelId) {
    return levelId <= this.state.unlockedLevel;
  }

  /**
   * Devuelve las estrellas ganadas en un nivel (0 a 3).
   * @param {number} levelId
   * @returns {number}
   */
  getLevelStars(levelId) {
    return this.state.levelStars[String(levelId)] || 0;
  }

  /**
   * Suma total de estrellas ganadas en todo el juego.
   * @returns {number}
   */
  getTotalStars() {
    return Object.values(this.state.levelStars).reduce((sum, s) => sum + s, 0);
  }

  /**
   * Registra la finalización de un nivel, otorga estrellas (1-3) y
   * desbloquea el siguiente nivel secuencialmente.
   * @param {number} levelId
   * @param {number} accuracyRatio - Porcentaje de aciertos en el primer intento (0 a 1).
   * @returns {number} Estrellas obtenidas en esta partida.
   */
  /**
   * Registra la finalización de un nivel, otorga estrellas (1-3) y
   * desbloquea el siguiente nivel secuencialmente.
   * Si requiresPerfect es true, exige 100% de aciertos para desbloquear el siguiente.
   * @param {number} levelId
   * @param {number} accuracyRatio - Porcentaje de aciertos en el primer intento (0 a 1).
   * @param {number} totalLevels
   * @param {boolean} requiresPerfect
   * @returns {{ stars: number, passed: boolean }}
   */
  completeLevel(levelId, accuracyRatio, totalLevels = 13, requiresPerfect = false) {
    let stars = 1;
    if (accuracyRatio >= 0.99) stars = 3;
    else if (accuracyRatio >= 0.7) stars = 2;

    const passed = !requiresPerfect || accuracyRatio >= 0.999;

    const key = String(levelId);
    const previousStars = this.state.levelStars[key] || 0;
    this.state.levelStars[key] = Math.max(previousStars, stars);

    // Desbloquear el siguiente nivel solo si aprobó el nivel actual
    if (passed && levelId >= this.state.unlockedLevel && levelId < totalLevels) {
      this.state.unlockedLevel = levelId + 1;
    }

    this._saveState();
    return { stars, passed };
  }

  // ==========================================================================
  // REPORTE PARA EL PANEL DE PADRES Y DOCENTES
  // ==========================================================================

  /**
   * Genera un informe completo del progreso por elemento y estadísticas globales.
   * @param {Array} levelsData - Niveles definidos en PEDAGOGICAL_DATA.
   * @returns {Object}
   */
  getProgressReport(levelsData) {
    let totalAttempts = 0;
    let totalCorrect = 0;
    let masteredCount = 0;
    let needsReinforcementCount = 0;

    const levelsReport = levelsData.map((level) => {
      const itemsReport = level.items.map((item) => {
        const stat = this.state.items[item.id];
        if (!stat || stat.attempts === 0) {
          return {
            id: item.id,
            label: item.display,
            attempts: 0,
            correct: 0,
            accuracy: 0,
            avgTimeSec: 0,
            status: "unseen", // Sin practicar aún
            statusLabel: "Sin practicar",
          };
        }

        totalAttempts += stat.attempts;
        totalCorrect += stat.correct;

        const accuracy = Math.round((stat.correct / stat.attempts) * 100);
        const avgTimeSec = (stat.avgTimeMs / 1000).toFixed(1);

        let status = "progress";
        let statusLabel = "En progreso";

        if (stat.difficultyScore <= 30 && stat.correct >= 2) {
          status = "mastered";
          statusLabel = "Dominado";
          masteredCount += 1;
        } else if (stat.difficultyScore >= 60) {
          status = "reinforce";
          statusLabel = "Necesita refuerzo";
          needsReinforcementCount += 1;
        }

        return {
          id: item.id,
          label: item.display,
          attempts: stat.attempts,
          correct: stat.correct,
          accuracy,
          avgTimeSec,
          status,
          statusLabel,
        };
      });

      return {
        id: level.id,
        title: level.title,
        items: itemsReport,
      };
    });

    const globalAccuracy =
      totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

    return {
      totalStars: this.getTotalStars(),
      unlockedLevel: this.state.unlockedLevel,
      totalAttempts,
      globalAccuracy,
      masteredCount,
      needsReinforcementCount,
      levels: levelsReport,
    };
  }
}

// Instancia global accesible desde app.js
window.aiEngine = new AdaptiveLearningEngine();
