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
          enhancedFocus: true
        },

        motion: {
          reduceMotion: false
        },

        interaction: {
          enlargedTargets: false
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