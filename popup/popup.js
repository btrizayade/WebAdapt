const scanButton = document.getElementById("scanButton");
const readingButton = document.getElementById("readingButton");

const statusElement = document.getElementById("status");
const reportElement = document.getElementById("report");
const adaptationStatus = document.getElementById("adaptationStatus");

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

async function injectFiles(tabId, files) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files
  });
}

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
    throw new Error(
      "O scanner não retornou um resultado válido."
    );
  }

  return scanResult;
}

function displayReport(data) {
  reportElement.replaceChildren();

  const recommendations =
    globalThis.webadaptAdaptationEngine.evaluate(data.violations);

  const presentation = globalThis.webadaptPresentation;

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

    // Finding information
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

    // Adaptation recommendation
    const recommendationBox = document.createElement("section");
    recommendationBox.className = "recommendation";

    const intervention = document.createElement("strong");

    intervention.textContent =
      presentation.getInterventionLabel(recommendation.intervention);

    const action = document.createElement("p");
    action.textContent = recommendation.recommendation;

    const explanation = document.createElement("p");
    explanation.textContent = recommendation.rationale;

    const status = document.createElement("p");

    status.textContent =
      `Status: ${presentation.getStatusLabel(recommendation.status)}`;

    recommendationBox.append(
      intervention,
      action,
      explanation,
      status
    );

    card.appendChild(recommendationBox);

    // Affected elements
    const affectedTitle = document.createElement("strong");

    affectedTitle.textContent =
      `Elementos afetados: ${recommendation.affectedElementsCount}`;

    card.appendChild(affectedTitle);

    violation.elements.forEach((element, elementIndex) => {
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

scanButton.addEventListener("click", async () => {
  try {
    scanButton.disabled = true;
    statusElement.textContent = "Analisando página...";

    const tab = await getActiveTab();
    const results = await scanPage(tab.id);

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

readingButton.addEventListener("click", async () => {
  try {
    readingButton.disabled = true;

    const tab = await getActiveTab();

    await injectFiles(tab.id, [
      "adapters/visual-adapter.js"
    ]);

    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },

      func: () => {
        return globalThis.webadaptVisualAdapter.toggle();
      }
    });

    adaptationStatus.textContent = result.result
      ? "Modo de leitura ativado."
      : "Modo de leitura desativado.";

  } catch (error) {
    console.error("WebAdapt adaptation error:", error);

    adaptationStatus.textContent =
      `Falha na adaptação: ${error.message || String(error)}`;

  } finally {
    readingButton.disabled = false;
  }
});