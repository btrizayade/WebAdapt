(() => {
  const ADAPTATIONS = {
    "text-scaling": {
      id: "text-scaling",
      name: "Ampliação de texto",

      description:
        "Aumenta o tamanho do conteúdo textual da página.",

      adapter: "visual",
      operation: "text-scaling",
      category: "visual",

      riskLevel: "low",
      approval: "preauthorized",
      reversible: true,

      trigger: {
        type: "preference",
        path: "visual.textScale",
        condition: "greater-than",
        value: 1
      },

      preconditions: [
        "document-is-accessible"
      ]
    },

    "line-height": {
      id: "line-height",
      name: "Ajuste da altura de linha",

      description:
        "Aumenta o espaço vertical entre as linhas do texto.",

      adapter: "visual",
      operation: "line-height",
      category: "visual",

      riskLevel: "low",
      approval: "preauthorized",
      reversible: true,

      trigger: {
        type: "preference",
        path: "visual.lineHeight",
        condition: "greater-than",
        value: 1.5
      },

      preconditions: [
        "document-is-accessible"
      ]
    },

    "paragraph-spacing": {
      id: "paragraph-spacing",
      name: "Espaçamento entre parágrafos",

      description:
        "Aumenta a separação visual entre blocos de texto.",

      adapter: "visual",
      operation: "paragraph-spacing",
      category: "visual",

      riskLevel: "low",
      approval: "preauthorized",
      reversible: true,

      trigger: {
        type: "preference",
        path: "visual.paragraphSpacing",
        condition: "equals",
        value: true
      },

      preconditions: [
        "document-is-accessible"
      ]
    },

    "underline-links": {
      id: "underline-links",
      name: "Sublinhar links",

      description:
        "Adiciona sublinhado aos links para facilitar sua identificação.",

      adapter: "visual",
      operation: "underline-links",
      category: "visual",

      riskLevel: "low",
      approval: "preauthorized",
      reversible: true,

      trigger: {
        type: "preference",
        path: "visual.underlineLinks",
        condition: "equals",
        value: true
      },

      preconditions: [
        "document-is-accessible"
      ]
    },

    "enhanced-focus": {
      id: "enhanced-focus",
      name: "Destaque de foco",

      description:
        "Melhora a identificação visual do elemento que recebe foco.",

      adapter: "visual",
      operation: "enhanced-focus",
      category: "navigation",

      riskLevel: "low",
      approval: "preauthorized",
      reversible: true,

      trigger: {
        type: "preference",
        path: "visual.enhancedFocus",
        condition: "equals",
        value: true
      },

      preconditions: [
        "document-is-accessible"
      ]
    },

    "reduce-motion": {
      id: "reduce-motion",
      name: "Redução de movimento",

      description:
        "Reduz animações e transições que podem causar desconforto.",

      adapter: "motion",
      operation: "reduce-motion",
      category: "motion",

      riskLevel: "low",
      approval: "preauthorized",
      reversible: true,

      trigger: {
        type: "preference",
        path: "motion.reduceMotion",
        condition: "equals",
        value: true
      },

      preconditions: [
        "document-is-accessible"
      ]
    },

    "contrast-mode": {
      id: "contrast-mode",
      name: "Alto contraste",

      description:
        "Aumenta a diferenciação entre textos, fundos, links e elementos interativos.",

      adapter: "visual",
      operation: "contrast-mode",
      category: "visual",

      riskLevel: "medium",
      approval: "preauthorized",
      reversible: true,

      trigger: {
        type: "preference",
        path: "visual.contrastMode",
        condition: "equals",
        value: "high"
      },

      preconditions: [
        "document-is-accessible"
      ]
    },

    "letter-spacing": {
      id: "letter-spacing",
      name: "Espaçamento entre letras",

      description:
        "Aumenta o espaço horizontal entre os caracteres do texto.",

      adapter: "visual",
      operation: "letter-spacing",
      category: "visual",

      riskLevel: "low",
      approval: "preauthorized",
      reversible: true,

      trigger: {
        type: "preference",
        path: "visual.letterSpacing",
        condition: "greater-than",
        value: 0
      },

      preconditions: [
        "document-is-accessible"
      ]
    },

    "word-spacing": {
      id: "word-spacing",
      name: "Espaçamento entre palavras",

      description:
        "Aumenta a distância visual entre palavras.",

      adapter: "visual",
      operation: "word-spacing",
      category: "visual",

      riskLevel: "low",
      approval: "preauthorized",
      reversible: true,

      trigger: {
        type: "preference",
        path: "visual.wordSpacing",
        condition: "greater-than",
        value: 0
      },

      preconditions: [
        "document-is-accessible"
      ]
    },

    "enlarged-targets": {
      id: "enlarged-targets",
      name: "Ampliação de áreas interativas",

      description:
        "Aumenta as áreas de interação de controles selecionados.",

      adapter: "visual",
      operation: "enlarged-targets",
      category: "interaction",

      riskLevel: "medium",
      approval: "confirmation",
      reversible: true,

      trigger: {
        type: "preference",
        path: "interaction.enlargedTargets",
        condition: "equals",
        value: true
      },

      preconditions: [
        "document-is-accessible"
      ]
    },

    "distinguish-inline-links": {
      id: "distinguish-inline-links",
      name: "Diferenciação de links no texto",

      description:
        "Destaca visualmente links que não se distinguem adequadamente do texto ao redor.",

      adapter: "visual",
      operation: "underline-affected-links",
      category: "navigation",

      riskLevel: "low",
      approval: "confirmation",
      reversible: true,

      trigger: {
        type: "finding",
        ruleIds: [
          "link-in-text-block"
        ]
      },

      preconditions: [
        "document-is-accessible",
        "target-elements-exist"
      ]
    }
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function listAdaptations() {
    return Object.values(ADAPTATIONS).map(clone);
  }

  function getAdaptation(adaptationId) {
    const adaptation = ADAPTATIONS[adaptationId];

    return adaptation ? clone(adaptation) : null;
  }

  function findByFindingRule(ruleId) {
    return Object.values(ADAPTATIONS)
      .filter((adaptation) =>
        adaptation.trigger.type === "finding" &&
        adaptation.trigger.ruleIds.includes(ruleId)
      )
      .map(clone);
  }

  function findByPreferencePath(path) {
    return Object.values(ADAPTATIONS)
      .filter((adaptation) =>
        adaptation.trigger.type === "preference" &&
        adaptation.trigger.path === path
      )
      .map(clone);
  }

  globalThis.webadaptAdaptationCatalog = {
    listAdaptations,
    getAdaptation,
    findByFindingRule,
    findByPreferencePath
  };
})();