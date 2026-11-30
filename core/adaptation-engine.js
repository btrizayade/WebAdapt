(() => {
  const RULES = {
    "frame-title": {
      category: "semantic",
      intervention: "assisted",
      recommendation:
        "Fornecer um título que identifique a finalidade ou o conteúdo do frame.",
      rationale:
        "O significado de um frame depende do seu conteúdo. A extensão não deve inventar um título."
    },

    "heading-order": {
      category: "structure",
      intervention: "manual",
      recommendation:
        "Revisar a hierarquia dos títulos e verificar a organização do conteúdo.",
      rationale:
        "Alterar níveis de títulos sem compreender a estrutura pode prejudicar a navegação."
    },

    "image-alt": {
      category: "alternative-text",
      intervention: "assisted",
      recommendation:
        "Solicitar uma descrição textual adequada para cada imagem relevante.",
      rationale:
        "A extensão não consegue determinar automaticamente o significado de uma imagem apenas pela ausência de texto alternativo."
    },

    "link-name": {
      category: "navigation",
      intervention: "assisted",
      recommendation:
        "Identificar o destino ou a finalidade do link e fornecer um nome acessível.",
      rationale:
        "O nome acessível precisa comunicar corretamente o destino ou a ação do link."
    },

    "link-in-text-block": {
      category: "navigation",
      intervention: "assisted",
      recommendation:
        "Diferenciar visualmente os links do texto ao redor utilizando recursos além da cor, como sublinhado, e verificar o contraste.",
      rationale:
        "A diferenciação dos links não deve depender exclusivamente da percepção das cores. A alteração também precisa preservar a legibilidade e a identificação dos links em diferentes estados."
    },

    "list": {
      category: "structure",
      intervention: "manual",
      recommendation:
        "Revisar os elementos filhos diretos da lista e manter apenas os elementos permitidos pela estrutura HTML.",
      rationale:
        "Modificar a estrutura de uma lista sem compreender a organização do conteúdo pode prejudicar sua semântica e navegação."
    },

    "listitem": {
      category: "structure",
      intervention: "manual",
      recommendation:
        "Garantir que cada item de lista esteja associado a uma lista ordenada ou não ordenada.",
      rationale:
        "A extensão não deve alterar automaticamente a estrutura dos elementos sem compreender sua relação semântica."
    },

    "page-has-heading-one": {
      category: "structure",
      intervention: "manual",
      recommendation:
        "Identificar o título principal da página e garantir que ele esteja marcado com um cabeçalho de nível 1 (h1).",
      rationale:
        "A extensão não consegue determinar com segurança qual conteúdo deve representar o título principal sem avaliar o contexto da página."
    },

    "landmark-one-main": {
      category: "structure",
      intervention: "manual",
      recommendation:
        "Identificar a região que representa o conteúdo principal da página e verificar se está definida semanticamente como main.",
      rationale:
        "A extensão não deve escolher automaticamente qual região representa o conteúdo principal sem compreender a estrutura da página."
    },

    "region": {
      category: "structure",
      intervention: "manual",
      recommendation:
        "Revisar a organização do conteúdo em regiões semânticas da página.",
      rationale:
        "Adicionar landmarks sem compreender a estrutura pode prejudicar a navegação por leitores de tela."
    },

    "select-name": {
      category: "semantic",
      intervention: "assisted",
      recommendation:
        "Associar ao campo de seleção um rótulo visível (label) ou um nome acessível apropriado (aria-label ou aria-labelledby).",
      rationale:
        "O rótulo precisa comunicar a finalidade do campo. A extensão não deve inventar um nome acessível sem compreender o contexto."
    }
  };

  const FALLBACK_RULE = {
    category: "unclassified",
    intervention: "manual",
    recommendation:
      "Consultar os detalhes da violação e avaliar uma possível correção.",
    rationale:
      "Ainda não existe uma regra de adaptação específica para este problema."
  };

  const INTERVENTION_LABELS = {
    automatic: "Correção automática",
    assisted: "Correção assistida",
    manual: "Revisão humana"
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  // Reads a nested preference using a path such as visual.textScale.
  function readPath(source, path) {
    return path.split(".").reduce((current, key) => {
      if (
        current === null ||
        typeof current !== "object" ||
        !Object.prototype.hasOwnProperty.call(current, key)
      ) {
        return undefined;
      }

      return current[key];
    }, source);
  }

  function matchesCondition(value, trigger) {
    switch (trigger.condition) {
      case "equals":
        return value === trigger.value;

      case "greater-than":
        return (
          typeof value === "number" &&
          value > trigger.value
        );

      case "less-than":
        return (
          typeof value === "number" &&
          value < trigger.value
        );

      default:
        return false;
    }
  }

  function evaluate(findings) {
    if (!Array.isArray(findings)) {
      throw new TypeError("Os resultados devem ser um array.");
    }

    return findings.map((finding) => {
      const rule = RULES[finding.ruleId] || FALLBACK_RULE;

      return {
        ruleId: finding.ruleId,
        description: finding.description,
        impact: finding.impact,

        category: rule.category,
        intervention: rule.intervention,

        interventionLabel:
          INTERVENTION_LABELS[rule.intervention],

        recommendation: rule.recommendation,
        rationale: rule.rationale,

        affectedElementsCount:
          Array.isArray(finding.elements)
            ? finding.elements.length
            : 0,

        canAutoApply: rule.intervention === "automatic",
        status: "not-applied"
      };
    });
  }

  function createPreferenceAdaptation(adaptation, value) {
    return {
      id: adaptation.id,
      name: adaptation.name,
      description: adaptation.description,

      adapter: adaptation.adapter,
      operation: adaptation.operation,
      category: adaptation.category,

      source: "profile",

      parameters: {
        preferencePath: adaptation.trigger.path,
        value
      },

      riskLevel: adaptation.riskLevel,
      approval: adaptation.approval,
      reversible: adaptation.reversible,

      preconditions: clone(adaptation.preconditions),

      targets: [],

      status:
        adaptation.approval === "preauthorized"
          ? "ready"
          : "awaiting-confirmation"
    };
  }

  function createFindingAdaptation(adaptation, finding) {
    const targets = Array.isArray(finding.elements)
      ? finding.elements.map((element) =>
          clone(element.target)
        )
      : [];

    return {
      id: adaptation.id,
      name: adaptation.name,
      description: adaptation.description,

      adapter: adaptation.adapter,
      operation: adaptation.operation,
      category: adaptation.category,

      source: "audit",

      parameters: {
        findingRuleId: finding.ruleId
      },

      riskLevel: adaptation.riskLevel,
      approval: adaptation.approval,
      reversible: adaptation.reversible,

      preconditions: clone(adaptation.preconditions),

      targets,

      status:
        adaptation.approval === "preauthorized"
          ? "ready"
          : "awaiting-confirmation"
    };
  }

  function createReviewItem(finding, recommendation) {
    return {
      findingRuleId: finding.ruleId,
      description: recommendation.description,
      impact: recommendation.impact,
      category: recommendation.category,

      intervention: recommendation.intervention,
      interventionLabel: recommendation.interventionLabel,

      recommendation: recommendation.recommendation,
      rationale: recommendation.rationale,

      affectedElementsCount:
        recommendation.affectedElementsCount,

      status: "requires-human-action"
    };
  }

  function createPlan({ preferences, findings }) {
    if (!preferences || typeof preferences !== "object") {
      throw new TypeError("As preferências do usuário são inválidas.");
    }

    if (preferences.schemaVersion !== 1) {
      throw new Error("Versão de preferências não suportada.");
    }

    if (!Array.isArray(findings)) {
      throw new TypeError("Os resultados da auditoria devem ser um array.");
    }

    const catalog = globalThis.webadaptAdaptationCatalog;

    if (!catalog) {
      throw new Error("O catálogo de adaptações não foi carregado.");
    }

    const catalogEntries = catalog.listAdaptations();
    const recommendations = evaluate(findings);

    const adaptations = [];
    const activePreferenceIds = new Set();
    const handledFindings = new Set();

    // 1. Select adaptations enabled by personal preferences.
    catalogEntries.forEach((adaptation) => {
      if (adaptation.trigger.type !== "preference") {
        return;
      }

      const value = readPath(
        preferences,
        adaptation.trigger.path
      );

      if (!matchesCondition(value, adaptation.trigger)) {
        return;
      }

      const plannedAdaptation =
        createPreferenceAdaptation(adaptation, value);

      adaptations.push(plannedAdaptation);
      activePreferenceIds.add(adaptation.id);
    });

    // 2. Select adaptations associated with audit findings.
    findings.forEach((finding) => {
      const matchingAdaptations =
        catalog.findByFindingRule(finding.ruleId);

      matchingAdaptations.forEach((adaptation) => {
        // Avoid duplicating a global preference that already
        // addresses the same visual need.
        if (
          adaptation.id === "distinguish-inline-links" &&
          activePreferenceIds.has("underline-links")
        ) {
          handledFindings.add(finding.ruleId);
          return;
        }

        const plannedAdaptation =
          createFindingAdaptation(adaptation, finding);

        adaptations.push(plannedAdaptation);
        handledFindings.add(finding.ruleId);
      });
    });

    // 3. Keep findings that still need human interpretation.
    const reviewItems = findings
      .map((finding, index) => ({
        finding,
        recommendation: recommendations[index]
      }))
      .filter(({ finding }) =>
        !handledFindings.has(finding.ruleId)
      )
      .map(({ finding, recommendation }) =>
        createReviewItem(finding, recommendation)
      );

    // 4. Summarize the plan.
    const summary = {
      totalAdaptations: adaptations.length,

      readyToApply: adaptations.filter(
        (item) => item.status === "ready"
      ).length,

      awaitingConfirmation: adaptations.filter(
        (item) => item.status === "awaiting-confirmation"
      ).length,

      requiringHumanAction: reviewItems.length
    };

    return {
      schemaVersion: 1,

      id: `plan-${Date.now()}`,
      profileId: preferences.presetId,

      createdAt: new Date().toISOString(),

      adaptations,
      reviewItems,
      summary,

      status: "planned"
    };
  }

  globalThis.webadaptAdaptationEngine = {
    evaluate,
    createPlan
  };
})();