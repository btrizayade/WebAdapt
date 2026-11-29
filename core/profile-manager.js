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
      enhancedFocus: false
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

  function normalizePreferences(stored) {
    if (
      !stored ||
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

    if (stored.visual && typeof stored.visual === "object") {
      const textScale = stored.visual.textScale;
      const lineHeight = stored.visual.lineHeight;

      if (
        typeof textScale === "number" &&
        textScale >= 1 &&
        textScale <= 2
      ) {
        normalized.visual.textScale = textScale;
      }

      if (
        typeof lineHeight === "number" &&
        lineHeight >= 1 &&
        lineHeight <= 2.5
      ) {
        normalized.visual.lineHeight = lineHeight;
      }

      if (typeof stored.visual.paragraphSpacing === "boolean") {
        normalized.visual.paragraphSpacing =
          stored.visual.paragraphSpacing;
      }

      if (typeof stored.visual.underlineLinks === "boolean") {
        normalized.visual.underlineLinks =
          stored.visual.underlineLinks;
      }

      if (typeof stored.visual.enhancedFocus === "boolean") {
        normalized.visual.enhancedFocus =
          stored.visual.enhancedFocus;
      }
    }

    if (stored.motion && typeof stored.motion === "object") {
      if (typeof stored.motion.reduceMotion === "boolean") {
        normalized.motion.reduceMotion =
          stored.motion.reduceMotion;
      }
    }

    if (
      stored.interaction &&
      typeof stored.interaction === "object"
    ) {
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
    if (!changes || typeof changes !== "object") {
      throw new TypeError("As alterações de preferências são inválidas.");
    }

    const current = await getPreferences();

    const updated = normalizePreferences({
      ...current,

      visual: {
        ...current.visual,
        ...(changes.visual || {})
      },

      motion: {
        ...current.motion,
        ...(changes.motion || {})
      },

      interaction: {
        ...current.interaction,
        ...(changes.interaction || {})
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