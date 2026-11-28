(() => {
  const IMPACT_LABELS = Object.freeze({
    critical: "Crítico",
    serious: "Grave",
    moderate: "Moderado",
    minor: "Leve"
  });

  const CATEGORY_LABELS = Object.freeze({
    semantic: "Semântica",
    structure: "Estrutura",
    navigation: "Navegação",
    "alternative-text": "Texto alternativo",
    unclassified: "Não classificada"
  });

  const INTERVENTION_LABELS = Object.freeze({
    automatic: "Correção automática",
    assisted: "Correção assistida",
    manual: "Revisão humana"
  });

  const STATUS_LABELS = Object.freeze({
    "not-applied": "Ainda não aplicada",
    applied: "Aplicada",
    pending: "Pendente",
    "partially-applied": "Parcialmente aplicada",
    "not-applicable": "Não aplicável"
  });

  const RULE_DESCRIPTIONS = Object.freeze({
    "frame-title":
      "Frames devem ter um título que identifique seu conteúdo.",

    "heading-order":
      "A hierarquia dos títulos deve seguir uma ordem lógica.",

    "image-alt":
      "Imagens informativas devem possuir texto alternativo.",

    "link-in-text-block":
      "Links em blocos de texto devem ser distinguíveis sem depender apenas da cor.",

    "link-name":
      "Links devem ter um nome acessível que identifique seu destino ou finalidade.",

    "list":
      "Listas devem conter apenas elementos permitidos como filhos diretos.",

    "listitem":
      "Itens de lista devem estar dentro de uma lista ordenada ou não ordenada.",

    "page-has-heading-one":
      "A página deve conter um título principal de nível 1.",

    "region":
      "Todo o conteúdo da página deve estar dentro de regiões semânticas.",

    "select-name":
      "Campos de seleção devem ter um nome acessível."
  });

  function getImpactLabel(impact) {
    const normalizedImpact = String(impact || "").toLowerCase();

    return IMPACT_LABELS[normalizedImpact] || "Não informado";
  }

  function getCategoryLabel(category) {
    const normalizedCategory = String(category || "").toLowerCase();

    return CATEGORY_LABELS[normalizedCategory] || "Outras";
  }

  function getInterventionLabel(intervention) {
    const normalizedIntervention =
      String(intervention || "").toLowerCase();

    return INTERVENTION_LABELS[normalizedIntervention] ||
      "Não definida";
  }

  function getStatusLabel(status) {
    const normalizedStatus = String(status || "").toLowerCase();

    return STATUS_LABELS[normalizedStatus] || "Não informado";
  }

  function getRuleDescription(ruleId, originalDescription) {
    return RULE_DESCRIPTIONS[ruleId] ||
      originalDescription ||
      "Descrição indisponível.";
  }

  function formatAuditSummary(totalViolations, incompleteCount) {
    const violationLabel = totalViolations === 1
      ? "violação encontrada"
      : "violações encontradas";

    const reviewLabel = incompleteCount === 1
      ? "verificação precisa de revisão"
      : "verificações precisam de revisão";

    return (
      `${totalViolations} ${violationLabel}. ` +
      `${incompleteCount} ${reviewLabel}.`
    );
  }

  globalThis.webadaptPresentation = {
    getImpactLabel,
    getCategoryLabel,
    getInterventionLabel,
    getStatusLabel,
    getRuleDescription,
    formatAuditSummary
  };
})();