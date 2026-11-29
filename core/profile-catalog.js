(() => {
  const DEFAULT_PROFILE_ID = "enhanced-reading";

  const PROFILES = {
    "enhanced-reading": {
      id: "enhanced-reading",
      name: "Leitura ampliada",

      description:
        "Para pessoas que preferem textos maiores, " +
        "maior espaçamento e elementos visuais mais destacados.",

      category: "visual",

      preferences: {
        visual: {
          textScale: 1.25,
          lineHeight: 1.6,
          paragraphSpacing: true,
          underlineLinks: true,
          enhancedFocus: true,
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
      }
    },

    "high-contrast": {
      id: "high-contrast",
      name: "Alto contraste",

      description:
        "Prioriza a diferenciação visual entre textos, " +
        "elementos e planos de fundo, com foco mais evidente.",

      category: "visual",

      preferences: {
        visual: {
          textScale: 1,
          lineHeight: 1.5,
          paragraphSpacing: false,
          underlineLinks: true,
          enhancedFocus: true,
          contrastMode: "high",
          letterSpacing: 0,
          wordSpacing: 0.1
        },

        motion: {
          reduceMotion: false
        },

        interaction: {
          enlargedTargets: false
        }
      }
    },

    "reduced-motion": {
      id: "reduced-motion",
      name: "Movimento reduzido",

      description:
        "Reduz animações, transições e movimentos visuais " +
        "para proporcionar uma experiência mais estável.",

      category: "motion",

      preferences: {
        visual: {
          textScale: 1,
          lineHeight: 1.5,
          paragraphSpacing: false,
          underlineLinks: false,
          enhancedFocus: true,
          contrastMode: "normal",
          letterSpacing: 0,
          wordSpacing: 0
        },

        motion: {
          reduceMotion: true
        },

        interaction: {
          enlargedTargets: false
        }
      }
    },

    "enlarged-targets": {
      id: "enlarged-targets",
      name: "Alvos ampliados",

      description:
        "Prioriza áreas de interação maiores para facilitar " +
        "o uso de botões, links e outros controles.",

      category: "interaction",

      preferences: {
        visual: {
          textScale: 1,
          lineHeight: 1.5,
          paragraphSpacing: false,
          underlineLinks: true,
          enhancedFocus: true,
          contrastMode: "normal",
          letterSpacing: 0,
          wordSpacing: 0
        },

        motion: {
          reduceMotion: false
        },

        interaction: {
          enlargedTargets: true
        }
      }
    }
  };

  function cloneProfile(profile) {
    return JSON.parse(JSON.stringify(profile));
  }

  function listProfiles() {
    return Object.values(PROFILES).map(cloneProfile);
  }

  function getProfile(profileId) {
    const profile = PROFILES[profileId];

    return profile ? cloneProfile(profile) : null;
  }

  function getDefaultProfileId() {
    return DEFAULT_PROFILE_ID;
  }

  globalThis.webadaptProfileCatalog = {
    listProfiles,
    getProfile,
    getDefaultProfileId
  };
})();