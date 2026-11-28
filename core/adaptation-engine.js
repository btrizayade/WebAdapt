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

  globalThis.webadaptAdaptationEngine = {
    evaluate
  };
})();