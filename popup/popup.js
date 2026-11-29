const scanButton = document.getElementById("scanButton");
const readingButton = document.getElementById("readingButton");

const statusElement = document.getElementById("status");
const reportElement = document.getElementById("report");
const adaptationStatus = document.getElementById("adaptationStatus");

const ACTIVE_EXECUTIONS_KEY = "webadapt.activeExecutions";
const LEGACY_ACTIVE_EXECUTION_KEY = "webadapt.activeExecution";

let lastScanResult = null;
let activeExecutions = {};

if (
  !scanButton ||
  !readingButton ||
  !statusElement ||
  !reportElement ||
  !adaptationStatus
) {
  throw new Error("A estrutura do popup está incompleta.");
}

// O histórico de reversão é específico para cada aba.
const undoButton = document.createElement("button");

undoButton.id = "undoAdaptationsButton";
undoButton.textContent = "Desfazer adaptações nesta página";
undoButton.disabled = true;

readingButton.insertAdjacentElement("afterend", undoButton);

const profileCatalog = globalThis.webadaptProfileCatalog;

if (!profileCatalog) {
  throw new Error("O catálogo de perfis não foi carregado.");
}

const defaultProfileId = profileCatalog.getDefaultProfileId();
const defaultProfile = profileCatalog.getProfile(defaultProfileId);

readingButton.textContent = defaultProfile
  ? `Aplicar perfil: ${defaultProfile.name}`
  : "Aplicar perfil de acessibilidade";

// --------------------------------------------------
// Aba ativa
// --------------------------------------------------

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  if (!tab?.id) {
    throw new Error("Não foi possível identificar a aba atual.");
  }

  return tab;
}

function getTabKey(tabId) {
  return String(tabId);
}

// --------------------------------------------------
// Armazenamento de execuções por aba
// --------------------------------------------------

function normalizeActiveExecutions(value) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return {};
  }

  const normalized = {};

  Object.entries(value).forEach(([tabId, execution]) => {
    if (
      execution &&
      typeof execution === "object" &&
      Number.isInteger(Number(tabId)) &&
      Number.isInteger(execution.tabId) &&
      execution.tabId === Number(tabId) &&
      typeof execution.planId === "string" &&
      execution.planId.trim()
    ) {
      normalized[tabId] = execution;
    }
  });

  return normalized;
}

async function loadActiveExecutions() {
  const storedData = await chrome.storage.local.get([
    ACTIVE_EXECUTIONS_KEY,
    LEGACY_ACTIVE_EXECUTION_KEY
  ]);

  activeExecutions = normalizeActiveExecutions(
    storedData[ACTIVE_EXECUTIONS_KEY]
  );

  // Migra automaticamente o registro usado pela versão anterior,
  // que permitia guardar apenas uma aba.
  const legacyExecution = storedData[LEGACY_ACTIVE_EXECUTION_KEY];

  if (
    legacyExecution &&
    Number.isInteger(legacyExecution.tabId) &&
    typeof legacyExecution.planId === "string" &&
    legacyExecution.planId.trim()
  ) {
    const legacyKey = getTabKey(legacyExecution.tabId);

    if (!activeExecutions[legacyKey]) {
      activeExecutions[legacyKey] = legacyExecution;
    }

    await chrome.storage.local.set({
      [ACTIVE_EXECUTIONS_KEY]: activeExecutions
    });

    await chrome.storage.local.remove(LEGACY_ACTIVE_EXECUTION_KEY);
  }

  return activeExecutions;
}

async function saveActiveExecutions() {
  await chrome.storage.local.set({
    [ACTIVE_EXECUTIONS_KEY]: activeExecutions
  });
}

async function saveActiveExecution(tabId, execution) {
  activeExecutions[getTabKey(tabId)] = execution;
  await saveActiveExecutions();
}

async function clearActiveExecution(tabId) {
  delete activeExecutions[getTabKey(tabId)];
  await saveActiveExecutions();
}

function getActiveExecutionForTab(tabId) {
  return activeExecutions[getTabKey(tabId)] || null;
}

// --------------------------------------------------
// Injeção de scripts na página analisada
// --------------------------------------------------

async function injectFiles(tabId, files) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files
  });
}

// --------------------------------------------------
// Auditoria de acessibilidade
// --------------------------------------------------

async function scanPage(tabId) {
  await injectFiles(tabId, [
    "lib/axe.pt_BR.min.js",
    "core/findings-normalizer.js",
    "scanner/scanner.js"
  ]);

  const [executionResult] = await chrome.scripting.executeScript({
    target: { tabId },

    func: async () => {
      if (!globalThis.webadaptScanner) {
        throw new Error("Scanner não foi carregado na página.");
      }

      return await globalThis.webadaptScanner.scan();
    }
  });

  const scanResult = executionResult?.result;

  if (!scanResult || !Array.isArray(scanResult.violations)) {
    throw new Error("O scanner não retornou um resultado válido.");
  }

  return scanResult;
}

// --------------------------------------------------
// Exibição do relatório
// --------------------------------------------------

function displayReport(data) {
  reportElement.replaceChildren();

  const engine = globalThis.webadaptAdaptationEngine;
  const presentation = globalThis.webadaptPresentation;

  if (!engine || !presentation) {
    throw new Error(
      "O motor de adaptação ou a camada de apresentação não foi carregado."
    );
  }

  const recommendations = engine.evaluate(data.violations);
  const summary = document.createElement("p");

  summary.textContent = presentation.formatAuditSummary(
    data.totalViolations,
    data.incompleteCount
  );

  reportElement.appendChild(summary);

  if (data.violations.length === 0) {
    const message = document.createElement("p");

    message.textContent =
      "Nenhuma violação automatizada foi encontrada. " +
      "Isso não significa que a página seja totalmente acessível.";

    reportElement.appendChild(message);
    return;
  }

  data.violations.forEach((violation, index) => {
    const recommendation = recommendations[index];
    const card = document.createElement("article");

    card.className = "violation";

    const title = document.createElement("h3");

    title.textContent = presentation.getRuleDescription(
      violation.ruleId,
      violation.description
    );

    const impact = document.createElement("p");

    impact.textContent =
      `Impacto: ${presentation.getImpactLabel(violation.impact)}`;

    const rule = document.createElement("p");
    rule.textContent = `Regra: ${violation.ruleId}`;

    const category = document.createElement("p");

    category.textContent =
      `Categoria: ${presentation.getCategoryLabel(recommendation.category)}`;

    card.append(title, impact, rule, category);

    const recommendationBox = document.createElement("section");

    recommendationBox.className = "recommendation";

    const intervention = document.createElement("strong");

    intervention.textContent =
      presentation.getInterventionLabel(recommendation.intervention);

    const action = document.createElement("p");
    action.textContent = recommendation.recommendation;

    const explanation = document.createElement("p");
    explanation.textContent = recommendation.rationale;

    const recommendationStatus = document.createElement("p");

    recommendationStatus.textContent =
      `Status: ${presentation.getStatusLabel(recommendation.status)}`;

    recommendationBox.append(
      intervention,
      action,
      explanation,
      recommendationStatus
    );

    card.appendChild(recommendationBox);

    const affectedTitle = document.createElement("strong");

    affectedTitle.textContent =
      `Elementos afetados: ${recommendation.affectedElementsCount}`;

    card.appendChild(affectedTitle);

    const elements = Array.isArray(violation.elements)
      ? violation.elements
      : [];

    elements.forEach((element, elementIndex) => {
      const elementInfo = document.createElement("div");

      elementInfo.className = "affected-element";

      const elementNumber = document.createElement("p");

      elementNumber.textContent = `Elemento ${elementIndex + 1}`;

      const selector = document.createElement("code");

      selector.textContent = Array.isArray(element.target)
        ? element.target.join(" | ")
        : String(element.target ?? "Seletor indisponível");

      const details = document.createElement("p");

      details.textContent =
        element.summary || "Sem explicação adicional.";

      elementInfo.append(elementNumber, selector, details);

      card.appendChild(elementInfo);
    });

    reportElement.appendChild(card);
  });
}

// --------------------------------------------------
// Preparação e execução do executor na página
// --------------------------------------------------

async function preparePageExecutor(tabId) {
  await injectFiles(tabId, [
    "adapters/visual-adapter.js",
    "core/adaptation-executor.js"
  ]);
}

async function executePlanInPage(
  tabId,
  plan,
  approvedAdaptationIds
) {
  await preparePageExecutor(tabId);

  const [executionResult] = await chrome.scripting.executeScript({
    target: { tabId },

    func: (planArgument, approvedIds) => {
      const executor = globalThis.webadaptAdaptationExecutor;

      if (!executor) {
        throw new Error("Executor de adaptações não foi carregado.");
      }

      return executor.executePlan(planArgument, {
        approvedAdaptationIds: approvedIds,
        rollbackOnError: true
      });
    },

    args: [plan, approvedAdaptationIds]
  });

  const record = executionResult?.result;

  if (
    !record ||
    typeof record !== "object" ||
    !record.planId
  ) {
    throw new Error(
      "O executor não retornou um registro de execução válido."
    );
  }

  return record;
}

// --------------------------------------------------
// Resumo da execução
// --------------------------------------------------

function formatExecutionSummary(record) {
  const summary = record.summary || {};

  const statusMessages = {
    completed: "Perfil aplicado com sucesso.",
    partial: "Perfil aplicado parcialmente.",
    failed: "A execução falhou e foi interrompida.",

    "awaiting-approval":
      "Nenhuma adaptação foi aplicada porque há confirmações pendentes.",

    blocked: "Nenhuma adaptação pôde ser aplicada.",

    "nothing-to-apply": "Não havia adaptações para executar."
  };

  const messages = [];

  if (summary.applied > 0) {
    messages.push(`Adaptações aplicadas: ${summary.applied}`);
  }

  if (summary.alreadyActive > 0) {
    messages.push(`Adaptações já ativas: ${summary.alreadyActive}`);
  }

  if (summary.awaitingConfirmation > 0) {
    messages.push(
      `Adaptações aguardando confirmação: ${summary.awaitingConfirmation}`
    );
  }

  if (summary.unsupported > 0) {
    messages.push(`Adaptações não suportadas: ${summary.unsupported}`);
  }

  if (summary.blocked > 0) {
    messages.push(`Adaptações bloqueadas: ${summary.blocked}`);
  }

  if (summary.failed > 0) {
    messages.push(`Adaptações com falha: ${summary.failed}`);
  }

  if (summary.rolledBack > 0) {
    messages.push(
      `Adaptações revertidas automaticamente: ${summary.rolledBack}`
    );
  }

  const headline =
    statusMessages[record.status] || "Execução finalizada.";

  return messages.length > 0
    ? `${headline} ${messages.join(" · ")}.`
    : headline;
}

function updateUndoButton(record) {
  const hasOwnedAdaptations =
    Array.isArray(record.ownedAdaptationIds) &&
    record.ownedAdaptationIds.length > 0;

  undoButton.disabled = !hasOwnedAdaptations;

  return hasOwnedAdaptations;
}

// --------------------------------------------------
// Recuperação da execução da aba atual
// --------------------------------------------------

async function restoreActiveExecution() {
  await loadActiveExecutions();

  const tab = await getActiveTab();
  const storedExecution = getActiveExecutionForTab(tab.id);

  if (!storedExecution) {
    undoButton.disabled = true;

    adaptationStatus.textContent =
      "Nenhuma adaptação ativa nesta página.";

    return;
  }

  try {
    const [executionResult] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },

      func: (planId) => {
        const executor = globalThis.webadaptAdaptationExecutor;

        if (!executor) {
          return null;
        }

        const state = executor.getState();

        return state.executions.find(
          (execution) => execution.planId === planId
        ) || null;
      },

      args: [storedExecution.planId]
    });

    const record = executionResult?.result;

    if (
      !record ||
      !Array.isArray(record.ownedAdaptationIds) ||
      record.ownedAdaptationIds.length === 0
    ) {
      await clearActiveExecution(tab.id);

      undoButton.disabled = true;

      adaptationStatus.textContent =
        "Nenhuma adaptação ativa nesta página.";

      return;
    }

    undoButton.disabled = false;

    adaptationStatus.textContent =
      "Há adaptações ativas nesta página. Você pode desfazê-las.";

  } catch (error) {
    // Preserva o registro para não perder a possibilidade de recuperação.
    undoButton.disabled = true;

    adaptationStatus.textContent =
      "Não foi possível verificar as adaptações desta página: " +
      (error.message || String(error));
  }
}

// --------------------------------------------------
// Aprovação das adaptações
// --------------------------------------------------

function requestAdaptationApproval(plan) {
  const supportedOperations = {
    visual: new Set([
      "text-scaling",
      "line-height",
      "paragraph-spacing",
      "underline-links",
      "enhanced-focus",
      "underline-affected-links"
    ]),

    motion: new Set([
      "reduce-motion"
    ])
  };

  const pendingAdaptations = plan.adaptations.filter(
    (adaptation) => {
      const operations = supportedOperations[adaptation.adapter];

      return (
        adaptation.approval === "confirmation" &&
        operations?.has(adaptation.operation)
      );
    }
  );

  if (pendingAdaptations.length === 0) {
    return [];
  }

  const adaptationNames = pendingAdaptations
    .map((adaptation) => `• ${adaptation.name}`)
    .join("\n");

  const approved = window.confirm(
    "O plano contém adaptações que precisam da sua confirmação:\n\n" +
    `${adaptationNames}\n\n` +
    "Deseja autorizar essas alterações?"
  );

  return approved
    ? pendingAdaptations.map((adaptation) => adaptation.id)
    : [];
}

// --------------------------------------------------
// Aplicação do perfil na aba atual
// --------------------------------------------------

async function applyProfile() {
  readingButton.disabled = true;

  adaptationStatus.textContent = "Preparando adaptações...";

  try {
    const tab = await getActiveTab();
    const existingExecution = getActiveExecutionForTab(tab.id);

    if (existingExecution) {
      throw new Error(
        "Esta página já possui adaptações ativas. " +
        "Desfaça-as antes de aplicar outro plano."
      );
    }

    const currentProfileCatalog =
      globalThis.webadaptProfileCatalog;

    const profileManager =
      globalThis.webadaptProfileManager;

    const adaptationEngine =
      globalThis.webadaptAdaptationEngine;

    if (
      !currentProfileCatalog ||
      !profileManager ||
      !adaptationEngine
    ) {
      throw new Error(
        "Os componentes de gerenciamento de perfis não foram carregados."
      );
    }

    const profileId =
      currentProfileCatalog.getDefaultProfileId();

    const preferences =
      await profileManager.applyProfile(profileId);

    const findings = lastScanResult?.violations || [];

    const plan = adaptationEngine.createPlan({
      preferences,
      findings
    });

    const approvedAdaptationIds =
      requestAdaptationApproval(plan);

    adaptationStatus.textContent =
      "Executando adaptações na página...";

    const record = await executePlanInPage(
      tab.id,
      plan,
      approvedAdaptationIds
    );

    adaptationStatus.textContent =
      formatExecutionSummary(record);

    if (updateUndoButton(record)) {
      await saveActiveExecution(tab.id, {
        tabId: tab.id,
        planId: record.planId,
        profileId,
        startedAt: record.startedAt
      });
    } else {
      await clearActiveExecution(tab.id);
    }

  } catch (error) {
    console.error("WebAdapt adaptation error:", error);

    adaptationStatus.textContent =
      `Falha na adaptação: ${error.message || String(error)}`;

  } finally {
    readingButton.disabled = false;
  }
}

// --------------------------------------------------
// Reversão das adaptações da aba atual
// --------------------------------------------------

async function undoAdaptations() {
  undoButton.disabled = true;

  adaptationStatus.textContent =
    "Desfazendo adaptações desta página...";

  try {
    const tab = await getActiveTab();

    const storedExecution =
      getActiveExecutionForTab(tab.id);

    if (!storedExecution) {
      throw new Error(
        "Não existe um plano ativo nesta página para desfazer."
      );
    }

    const [executionResult] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },

      func: (planId) => {
        const executor = globalThis.webadaptAdaptationExecutor;

        if (!executor) {
          throw new Error(
            "Executor de adaptações não está disponível nesta página."
          );
        }

        return executor.undoPlan(planId);
      },

      args: [storedExecution.planId]
    });

    const result = executionResult?.result;

    if (!result) {
      throw new Error(
        "O executor não retornou o resultado da reversão."
      );
    }

    if (
      result.undone ||
      result.reason === "no-owned-adaptations" ||
      result.reason === "already-undone"
    ) {
      await clearActiveExecution(tab.id);

      undoButton.disabled = true;

      adaptationStatus.textContent =
        "Todas as adaptações aplicadas por este plano foram desfeitas.";

      return;
    }

    const remainingIds =
      Array.isArray(result.remainingAdaptationIds)
        ? result.remainingAdaptationIds
        : [];

    if (remainingIds.length === 0) {
      await clearActiveExecution(tab.id);
      undoButton.disabled = true;
    } else {
      undoButton.disabled = false;
    }

    adaptationStatus.textContent =
      "Não foi possível desfazer todas as adaptações. " +
      "Você pode tentar novamente nesta página.";

  } catch (error) {
    console.error("WebAdapt undo error:", error);

    adaptationStatus.textContent =
      `Falha ao desfazer adaptações: ${error.message || String(error)}`;

    // Permite nova tentativa caso a execução ainda esteja registrada.
    const tab = await getActiveTab().catch(() => null);

    undoButton.disabled =
      !tab || !getActiveExecutionForTab(tab.id);
  }
}

// --------------------------------------------------
// Eventos
// --------------------------------------------------

scanButton.addEventListener("click", async () => {
  try {
    scanButton.disabled = true;

    statusElement.textContent = "Analisando página...";

    const tab = await getActiveTab();
    const results = await scanPage(tab.id);

    lastScanResult = results;

    displayReport(results);

    statusElement.textContent = "Análise concluída.";

  } catch (error) {
    console.error("WebAdapt scan error:", error);

    statusElement.textContent =
      `Falha na análise: ${error.message || String(error)}`;

  } finally {
    scanButton.disabled = false;
  }
});

readingButton.addEventListener("click", applyProfile);

undoButton.addEventListener("click", undoAdaptations);

// Inicializa o histórico e recupera apenas a execução da aba atual.
readingButton.disabled = true;

restoreActiveExecution()
  .catch((error) => {
    console.error("WebAdapt execution recovery error:", error);

    adaptationStatus.textContent =
      "Não foi possível recuperar as adaptações desta página: " +
      (error.message || String(error));
  })
  .finally(() => {
    readingButton.disabled = false;
  });