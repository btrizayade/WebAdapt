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
    throw new Error("Nao foi possivel acessar a aba atual.");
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
    "lib/axe.min.js",
    "core/findings-normalizer.js",
    "scanner/scanner.js"
  ]);

  const [result] = await chrome.scripting.executeScript({
    target: { tabId },

    func: async () => {
      return await globalThis.webadaptScanner.scan();
    }
  });

  return result.result;
}


function displayReport(data) {
  reportElement.replaceChildren();

  const summary = document.createElement("p");

  summary.textContent =
    `${data.totalViolations} regras violadas. ` +
    `${data.incompleteCount} verificacoes precisam de revisao.`;

  reportElement.appendChild(summary);

  if (data.violations.length === 0) {
    const message = document.createElement("p");

    message.textContent =
      "Nenhuma violacao automatizada foi encontrada. " +
      "Isso nao significa que a pagina seja totalmente acessivel.";

    reportElement.appendChild(message);
    return;
  }

  data.violations.forEach((violation) => {
    const card = document.createElement("article");
    card.className = "violation";

    const title = document.createElement("h3");
    title.textContent = violation.description;

    const impact = document.createElement("p");
    impact.textContent =
      `Impacto: ${violation.impact || "Nao definido"}`;

    const rule = document.createElement("p");
    rule.textContent = `Regra: ${violation.ruleId}`;

    const wcag = document.createElement("p");
    wcag.textContent =
      `Criterios WCAG: ${
        violation.wcagCriteria.join(", ") || "Nao identificados"
      }`;

    const affectedTitle = document.createElement("strong");
    affectedTitle.textContent =
      `Elementos afetados: ${violation.elements.length}`;

    card.append(title, impact, rule, wcag, affectedTitle);

    violation.elements.forEach((element, index) => {
      const elementInfo = document.createElement("div");

      const elementNumber = document.createElement("p");
      elementNumber.textContent = `Elemento ${index + 1}`;

      const selector = document.createElement("code");
      selector.textContent = JSON.stringify(element.target);

      const explanation = document.createElement("p");
      explanation.textContent =
        element.summary || "Sem explicacao adicional.";

      elementInfo.append(elementNumber, selector, explanation);
      card.appendChild(elementInfo);
    });

    reportElement.appendChild(card);
  });

  data.violations.forEach((violation) => {
    const card = document.createElement("article");
    card.className = "violation";

    const title = document.createElement("h3");
    title.textContent = violation.description;

    const impact = document.createElement("p");
    impact.textContent = `Impacto: ${violation.impact || "Nao definido"}`;

    const rule = document.createElement("p");
    rule.textContent = `Regra: ${violation.ruleId}`;

    card.append(title, impact, rule);

    reportElement.appendChild(card);
  });
}

scanButton.addEventListener("click", async () => {
  try {
    scanButton.disabled = true;
    statusElement.textContent = "Analisando pagina...";

    const tab = await getActiveTab();
    const results = await scanPage(tab.id);

    displayReport(results);

    statusElement.textContent = "Analise concluida.";
    } catch (error) {
    console.error("WebAdapt scan error:", error);

    statusElement.textContent =
        `Falha na analise: ${error.message || String(error)}`;

    } finally {
    scanButton.disabled = false;
    }
});

readingButton.addEventListener("click", async () => {
  try {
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
    console.error(error);
    adaptationStatus.textContent =
      "Nao foi possivel aplicar a adaptacao.";
  }
});