(() => {
  const STORAGE_KEY = "webadapt.preferences";
  const SCHEMA_VERSION = 1;

  const DEFAULT_PREFERENCES = {
    schemaVersion: SCHEMA_VERSION,
    presetId: null,
    isCustomized: false,

    visual: {
      textScale: 1,
      lineHeight: 1.5,
      paragraphSpacing: false,
      underlineLinks: false,
      enhancedFocus: false,
      contrastMode: "normal",
      letterSpacing: 0,
      wordSpacing: 0
    },

    motion: {
      reduceMotion: false
    },

    interaction: {
      enlargedTargets: false
    }
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function isObject(value) {
    return (
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value)
    );
  }

  function isValidNumber(value, min, max) {
    return (
      typeof value === "number" &&
      Number.isFinite(value) &&
      value >= min &&
      value <= max
    );
  }

  function normalizePreferences(stored) {
    if (
      !isObject(stored) ||
      stored.schemaVersion !== SCHEMA_VERSION
    ) {
      return clone(DEFAULT_PREFERENCES);
    }

    const normalized = clone(DEFAULT_PREFERENCES);

    if (
      stored.presetId === null ||
      typeof stored.presetId === "string"
    ) {
      normalized.presetId = stored.presetId;
    }

    normalized.isCustomized =
      stored.isCustomized === true;

    if (isObject(stored.visual)) {
      const visual = stored.visual;

      if (isValidNumber(visual.textScale, 1, 2)) {
        normalized.visual.textScale = visual.textScale;
      }

      if (isValidNumber(visual.lineHeight, 1.5, 2.5)) {
        normalized.visual.lineHeight = visual.lineHeight;
      }

      if (typeof visual.paragraphSpacing === "boolean") {
        normalized.visual.paragraphSpacing =
          visual.paragraphSpacing;
      }

      if (typeof visual.underlineLinks === "boolean") {
        normalized.visual.underlineLinks =
          visual.underlineLinks;
      }

      if (typeof visual.enhancedFocus === "boolean") {
        normalized.visual.enhancedFocus =
          visual.enhancedFocus;
      }

      if (
        visual.contrastMode === "normal" ||
        visual.contrastMode === "high"
      ) {
        normalized.visual.contrastMode =
          visual.contrastMode;
      }

      if (isValidNumber(visual.letterSpacing, 0, 0.2)) {
        normalized.visual.letterSpacing =
          visual.letterSpacing;
      }

      if (isValidNumber(visual.wordSpacing, 0, 0.5)) {
        normalized.visual.wordSpacing =
          visual.wordSpacing;
      }
    }

    if (isObject(stored.motion)) {
      if (typeof stored.motion.reduceMotion === "boolean") {
        normalized.motion.reduceMotion =
          stored.motion.reduceMotion;
      }
    }

    if (isObject(stored.interaction)) {
      if (typeof stored.interaction.enlargedTargets === "boolean") {
        normalized.interaction.enlargedTargets =
          stored.interaction.enlargedTargets;
      }
    }

    return normalized;
  }

  async function getPreferences() {
    const result = await chrome.storage.local.get(STORAGE_KEY);

    return normalizePreferences(result[STORAGE_KEY]);
  }

  async function savePreferences(preferences) {
    const normalized = normalizePreferences({
      ...preferences,
      schemaVersion: SCHEMA_VERSION
    });

    await chrome.storage.local.set({
      [STORAGE_KEY]: normalized
    });

    return clone(normalized);
  }

  async function applyProfile(profileId) {
    const catalog = globalThis.webadaptProfileCatalog;

    if (!catalog) {
      throw new Error("O catálogo de perfis não foi carregado.");
    }

    const profile = catalog.getProfile(profileId);

    if (!profile) {
      throw new Error("Perfil de acessibilidade não encontrado.");
    }

    const preferences = {
      schemaVersion: SCHEMA_VERSION,
      presetId: profile.id,
      isCustomized: false,
      ...clone(profile.preferences)
    };

    return savePreferences(preferences);
  }

  async function updatePreferences(changes) {
    if (!isObject(changes)) {
      throw new TypeError(
        "As alterações de preferências são inválidas."
      );
    }

    const current = await getPreferences();

    const updated = normalizePreferences({
      ...current,

      visual: {
        ...current.visual,
        ...(isObject(changes.visual) ? changes.visual : {})
      },

      motion: {
        ...current.motion,
        ...(isObject(changes.motion) ? changes.motion : {})
      },

      interaction: {
        ...current.interaction,
        ...(isObject(changes.interaction)
          ? changes.interaction
          : {})
      },

      isCustomized: true
    });

    return savePreferences(updated);
  }

  async function resetPreferences() {
    await chrome.storage.local.remove(STORAGE_KEY);

    return clone(DEFAULT_PREFERENCES);
  }

  globalThis.webadaptProfileManager = {
    getPreferences,
    applyProfile,
    updatePreferences,
    resetPreferences
  };
})();
