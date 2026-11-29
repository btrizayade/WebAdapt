const scanButton = document.getElementById("scanButton");
const readingButton = document.getElementById("readingButton");
const statusElement = document.getElementById("status");
const reportElement = document.getElementById("report");
const adaptationStatus = document.getElementById("adaptationStatus");

const profileSelect = document.getElementById("profileSelect");
const profileDescription = document.getElementById("profileDescription");
const resetProfileButton = document.getElementById("resetProfileButton");

// Elementos do modal de confirmação.
const approvalDialog = document.getElementById("approvalDialog");
const approvalAdaptations = document.getElementById("approvalAdaptations");
const cancelApprovalButton = document.getElementById("cancelApprovalButton");
const confirmApprovalButton = document.getElementById("confirmApprovalButton");

const ACTIVE_EXECUTIONS_KEY = "webadapt.activeExecutions";
const LEGACY_ACTIVE_EXECUTION_KEY = "webadapt.activeExecution";

const PROFILE_CONTROLS = {
  textScale: document.getElementById("textScale"),
  lineHeight: document.getElementById("lineHeight"),
  letterSpacing: document.getElementById("letterSpacing"),
  wordSpacing: document.getElementById("wordSpacing"),
  contrastMode: document.getElementById("contrastMode"),
  paragraphSpacing: document.getElementById("paragraphSpacing"),
  underlineLinks: document.getElementById("underlineLinks"),
  enhancedFocus: document.getElementById("enhancedFocus"),
  reduceMotion: document.getElementById("reduceMotion"),
  enlargedTargets: document.getElementById("enlargedTargets")
};

const PROFILE_OUTPUTS = {
  textScale: document.getElementById("textScaleValue"),
  lineHeight: document.getElementById("lineHeightValue"),
  letterSpacing: document.getElementById("letterSpacingValue"),
  wordSpacing: document.getElementById("wordSpacingValue")
};

let lastScanResult = null;
let activeExecutions = {};
let selectedProfile = null;
let profileIsCustomized = false;

if (
  !scanButton ||
  !readingButton ||
  !statusElement ||
  !reportElement ||
  !adaptationStatus ||
  !profileSelect ||
  !profileDescription ||
  !resetProfileButton ||
  !approvalDialog ||
  !approvalAdaptations ||
  !cancelApprovalButton ||
  !confirmApprovalButton ||
  Object.values(PROFILE_CONTROLS).some((control) => !control) ||
  Object.values(PROFILE_OUTPUTS).some((output) => !output)
) {
  throw new Error("A estrutura do popup está incompleta.");
}

const profileCatalog = globalThis.webadaptProfileCatalog;
const profileManager = globalThis.webadaptProfileManager;
const adaptationEngine = globalThis.webadaptAdaptationEngine;
const presentation = globalThis.webadaptPresentation;

if (!profileCatalog || !profileManager || !adaptationEngine || !presentation) {
  throw new Error(
    "Os componentes de perfis, adaptações ou apresentação não foram carregados."
  );
}

// Cria o botão de reversão sem exigir alterações adicionais no HTML.
const undoButton = document.createElement("button");
undoButton.id = "undoAdaptationsButton";
undoButton.type = "button";
undoButton.textContent = "Desfazer adaptações nesta página";
undoButton.disabled = true;
readingButton.insertAdjacentElement("afterend", undoButton);
readingButton.textContent = "Aplicar adaptações nesta página";

// --------------------------------------------------
// Perfis e controles de personalização
// --------------------------------------------------

function getProfile(profileId) {
  const profile = profileCatalog.getProfile(profileId);

  if (!profile) {
    throw new Error("Perfil de acessibilidade não encontrado.");
  }

  return profile;
}

function populateProfileSelect() {
  const profiles = profileCatalog.listProfiles();
  const currentValue = profileSelect.value;

  profileSelect.replaceChildren();

  profiles.forEach((profile) => {
    const option = document.createElement("option");
    option.value = profile.id;
    option.textContent = profile.name;
    profileSelect.appendChild(option);
  });

  if (profiles.some((profile) => profile.id === currentValue)) {
    profileSelect.value = currentValue;
  }
}

function formatEm(value) {
  return `${Number(value).toFixed(2).replace(/0+$/, "").replace(/\.$/, "")} em`;
}

function updateRangeOutputs() {
  PROFILE_OUTPUTS.textScale.textContent =
    `${Math.round(Number(PROFILE_CONTROLS.textScale.value) * 100)}%`;

  PROFILE_OUTPUTS.lineHeight.textContent =
    Number(PROFILE_CONTROLS.lineHeight.value).toFixed(1);

  PROFILE_OUTPUTS.letterSpacing.textContent =
    formatEm(PROFILE_CONTROLS.letterSpacing.value);

  PROFILE_OUTPUTS.wordSpacing.textContent =
    formatEm(PROFILE_CONTROLS.wordSpacing.value);
}

function readFormPreferences() {
  return {
    visual: {
      textScale: Number(PROFILE_CONTROLS.textScale.value),
      lineHeight: Number(PROFILE_CONTROLS.lineHeight.value),
      letterSpacing: Number(PROFILE_CONTROLS.letterSpacing.value),
      wordSpacing: Number(PROFILE_CONTROLS.wordSpacing.value),
      contrastMode: PROFILE_CONTROLS.contrastMode.value,
      paragraphSpacing: PROFILE_CONTROLS.paragraphSpacing.checked,
      underlineLinks: PROFILE_CONTROLS.underlineLinks.checked,
      enhancedFocus: PROFILE_CONTROLS.enhancedFocus.checked
    },
    motion: {
      reduceMotion: PROFILE_CONTROLS.reduceMotion.checked
    },
    interaction: {
      enlargedTargets: PROFILE_CONTROLS.enlargedTargets.checked
    }
  };
}

function renderProfileControls(profileId, preferences, customized = false) {
  const profile = getProfile(profileId);
  const visual = preferences.visual || {};
  const motion = preferences.motion || {};
  const interaction = preferences.interaction || {};

  selectedProfile = profileId;
  profileIsCustomized = customized;
  profileSelect.value = profileId;

  PROFILE_CONTROLS.textScale.value = visual.textScale ?? 1;
  PROFILE_CONTROLS.lineHeight.value = visual.lineHeight ?? 1.5;
  PROFILE_CONTROLS.letterSpacing.value = visual.letterSpacing ?? 0;
  PROFILE_CONTROLS.wordSpacing.value = visual.wordSpacing ?? 0;
  PROFILE_CONTROLS.contrastMode.value = visual.contrastMode ?? "normal";

  PROFILE_CONTROLS.paragraphSpacing.checked =
    visual.paragraphSpacing === true;

  PROFILE_CONTROLS.underlineLinks.checked =
    visual.underlineLinks === true;

  PROFILE_CONTROLS.enhancedFocus.checked =
    visual.enhancedFocus === true;

  PROFILE_CONTROLS.reduceMotion.checked =
    motion.reduceMotion === true;

  PROFILE_CONTROLS.enlargedTargets.checked =
    interaction.enlargedTargets === true;

  profileDescription.textContent = customized
    ? `${profile.description} Configurações personalizadas.`
    : profile.description;

  updateRangeOutputs();
}

function markProfileCustomized() {
  if (!selectedProfile) {
    return;
  }

  profileIsCustomized = true;

  const profile = getProfile(selectedProfile);

  profileDescription.textContent =
    `${profile.description} Configurações personalizadas (ainda não aplicadas).`;
}

async function initializeProfileControls() {
  populateProfileSelect();

  const savedPreferences = await profileManager.getPreferences();

  const savedProfile = savedPreferences.presetId
    ? profileCatalog.getProfile(savedPreferences.presetId)
    : null;

  if (savedProfile) {
    renderProfileControls(
      savedProfile.id,
      savedPreferences,
      savedPreferences.isCustomized === true
    );

    return;
  }

  const defaultProfileId = profileCatalog.getDefaultProfileId();
  const defaultProfile = getProfile(defaultProfileId);

  renderProfileControls(
    defaultProfileId,
    defaultProfile.preferences,
    false
  );
}

profileSelect.addEventListener("change", () => {
  const profile = getProfile(profileSelect.value);

  renderProfileControls(
    profile.id,
    profile.preferences,
    false
  );

  adaptationStatus.textContent =
    `Perfil ${profile.name} selecionado. Ajuste as opções e aplique na página.`;
});

Object.values(PROFILE_CONTROLS).forEach((control) => {
  control.addEventListener("input", () => {
    updateRangeOutputs();
    markProfileCustomized();
  });

  control.addEventListener("change", () => {
    updateRangeOutputs();
    markProfileCustomized();
  });
});

resetProfileButton.addEventListener("click", async () => {
  try {
    const profileId = profileSelect.value;
    const profile = getProfile(profileId);

    await profileManager.applyProfile(profileId);

    renderProfileControls(
      profileId,
      profile.preferences,
      false
    );

    adaptationStatus.textContent =
      "Valores originais do perfil restaurados. Aplique as adaptações para atualizar esta página.";

  } catch (error) {
    console.error("WebAdapt profile reset error:", error);

    adaptationStatus.textContent =
      `Falha ao restaurar o perfil: ${error.message || String(error)}`;
  }
});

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

  // Migra o registro da versão anterior, que armazenava apenas uma aba.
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

  const recommendations = adaptationEngine.evaluate(data.violations);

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
    completed: "Adaptações aplicadas com sucesso.",
    partial: "Adaptações aplicadas parcialmente.",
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
    messages.push(`Aguardando confirmação: ${summary.awaitingConfirmation}`);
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
    messages.push(`Adaptações revertidas automaticamente: ${summary.rolledBack}`);
  }

  const headline = statusMessages[record.status] || "Execução finalizada.";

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
// Modal de aprovação das adaptações
// --------------------------------------------------

let resolveApproval = null;
let pendingApprovalIds = [];

function closeApprovalDialog(approved) {
  if (!resolveApproval) {
    return;
  }

  const resolve = resolveApproval;

  // null significa que o usuário cancelou o plano inteiro.
  const result = approved
    ? [...pendingApprovalIds]
    : null;

  resolveApproval = null;
  pendingApprovalIds = [];

  if (approvalDialog.open) {
    approvalDialog.close();
  }

  resolve(result);
}

function requestAdaptationApproval(plan) {
  const pendingAdaptations = plan.adaptations.filter(
    (adaptation) => adaptation.approval === "confirmation"
  );

  if (pendingAdaptations.length === 0) {
    return Promise.resolve([]);
  }

  if (approvalDialog.open || resolveApproval) {
    return Promise.reject(
      new Error("Já existe uma confirmação em andamento.")
    );
  }

  approvalAdaptations.replaceChildren();

  pendingAdaptations.forEach((adaptation) => {
    const item = document.createElement("li");

    const title = document.createElement("span");
    title.className = "approval-dialog__item-title";
    title.textContent = adaptation.name || adaptation.id;

    const description = document.createElement("span");
    description.className = "approval-dialog__item-description";
    description.textContent =
      adaptation.description ||
      "Esta adaptação modificará elementos da página.";

    item.append(title, description);
    approvalAdaptations.appendChild(item);
  });

  pendingApprovalIds = pendingAdaptations.map(
    (adaptation) => adaptation.id
  );

  return new Promise((resolve, reject) => {
    resolveApproval = resolve;

    try {
      approvalDialog.showModal();
      cancelApprovalButton.focus();
    } catch (error) {
      resolveApproval = null;
      pendingApprovalIds = [];
      reject(error);
    }
  });
}

// Autorizar o plano.
confirmApprovalButton.addEventListener("click", () => {
  closeApprovalDialog(true);
});

// Cancelar o plano inteiro.
cancelApprovalButton.addEventListener("click", () => {
  closeApprovalDialog(false);
});

// Escape cancela o plano.
document.addEventListener(
  "keydown",
  (event) => {
    if (event.key === "Escape" && approvalDialog.open) {
      event.preventDefault();
      event.stopPropagation();
      closeApprovalDialog(false);
    }
  },
  true
);

// Trata também o evento nativo de cancelamento do dialog.
approvalDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeApprovalDialog(false);
});

// Clique fora da área do modal cancela o plano.
approvalDialog.addEventListener("click", (event) => {
  const rect = approvalDialog.getBoundingClientRect();

  const clickedOutside =
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom;

  if (clickedOutside) {
    closeApprovalDialog(false);
  }
});

// --------------------------------------------------
// Aplicação do perfil personalizado na aba atual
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

    const profileId = profileSelect.value;
    const profile = getProfile(profileId);

    // Combina o perfil com as configurações do formulário,
    // sem salvar ou aplicar alterações antes da confirmação.
    const formPreferences = readFormPreferences();

    const preferences = {
    schemaVersion: 1,
    presetId: profileId,
    isCustomized: true,

    visual: {
        ...profile.preferences.visual,
        ...formPreferences.visual
    },

    motion: {
        ...profile.preferences.motion,
        ...formPreferences.motion
    },

    interaction: {
        ...profile.preferences.interaction,
        ...formPreferences.interaction
    }
    };

    // Gera o plano de adaptações.
    const plan = adaptationEngine.createPlan({
        preferences,
        findings: lastScanResult?.violations || []
    });

    // Aguarda a decisão do usuário.
    const approvedAdaptationIds =
      await requestAdaptationApproval(plan);

    // Cancelar significa interromper o plano inteiro.
    if (approvedAdaptationIds === null) {
        adaptationStatus.textContent =
            "Aplicação cancelada. Nenhuma adaptação foi realizada.";

    return;
    }

    // Só salva as preferências depois da autorização.
    await profileManager.applyProfile(profileId);

    await profileManager.updatePreferences(formPreferences);

    adaptationStatus.textContent =
    "Executando adaptações na página...";

    const record = await executePlanInPage(
      tab.id,
      plan,
      approvedAdaptationIds
    );

    adaptationStatus.textContent = formatExecutionSummary(record);

    if (updateUndoButton(record)) {
      await saveActiveExecution(tab.id, {
        tabId: tab.id,
        planId: record.planId,
        profileId,
        profileName: profile.name,
        startedAt: record.startedAt
      });
    } else {
      await clearActiveExecution(tab.id);
    }

    profileIsCustomized = true;

    profileDescription.textContent =
      `${profile.description} Configurações personalizadas salvas.`;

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
    const storedExecution = getActiveExecutionForTab(tab.id);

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

    const remainingIds = Array.isArray(result.remainingAdaptationIds)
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

// Inicializa perfis, preferências salvas e execução da aba atual.
readingButton.disabled = true;

async function initializePopup() {
  await initializeProfileControls();
  await restoreActiveExecution();
}

initializePopup()
  .catch((error) => {
    console.error("WebAdapt initialization error:", error);

    adaptationStatus.textContent =
      "Não foi possível inicializar as preferências: " +
      (error.message || String(error));
  })
  .finally(() => {
    readingButton.disabled = false;
  });