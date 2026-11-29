
(() => {
  const ADAPTER_VERSION = 3;

  // Preserve the existing adapter instance when the script is injected again.
  if (
    globalThis.webadaptVisualAdapter?.version >= ADAPTER_VERSION
  ) {
    return;
  }

  const STYLE_PREFIX = "webadapt-adaptation-";
  const LEGACY_STYLE_ID = "webadapt-reading-style";

  const activeAdaptations = new Map();

  function validateId(id) {
    if (
      typeof id !== "string" ||
      !/^[a-z0-9-]+$/.test(id)
    ) {
      throw new Error("Identificador de adaptação inválido.");
    }
  }

  function validateNumber(value, min, max, label) {
    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < min ||
      value > max
    ) {
      throw new TypeError(`Valor inválido para ${label}.`);
    }

    return value;
  }

  function createStyle(styleId, cssText) {
    document.getElementById(styleId)?.remove();

    const style = document.createElement("style");
    style.id = styleId;
    style.textContent = cssText;

    document.documentElement.appendChild(style);

    return style;
  }

  // Collect visible elements that contain text nodes.
  function collectTextElements() {
    const root = document.body || document.documentElement;

    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          if (!node.nodeValue.trim()) {
            return NodeFilter.FILTER_REJECT;
          }

          const parent = node.parentElement;

          if (
            !parent ||
            parent.closest(
              "script, style, noscript, template, svg, canvas, [hidden], [aria-hidden='true']"
            )
          ) {
            return NodeFilter.FILTER_REJECT;
          }

          const computed = getComputedStyle(parent);

          if (
            computed.display === "none" ||
            computed.visibility === "hidden" ||
            computed.visibility === "collapse" ||
            Number.parseFloat(computed.opacity) === 0
          ) {
            return NodeFilter.FILTER_REJECT;
          }

          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    const elements = new Set();

    let node;

    while ((node = walker.nextNode())) {
      elements.add(node.parentElement);
    }

    return Array.from(elements);
  }

  // Apply scaling while preserving each element's original typography.
  function applyTextScaling(adaptation, styleId) {
    const scale = validateNumber(
      adaptation.parameters?.value,
      1,
      2,
      "ampliação de texto"
    );

    // Remove a stale stylesheet from an earlier adapter version.
    document.getElementById(styleId)?.remove();

    const elements = collectTextElements();

    if (elements.length === 0) {
      throw new Error(
        "Nenhum elemento com texto visível foi encontrado."
      );
    }

    // Capture every original value before changing the page.
    const records = elements.map((element) => {
      const originalFontSize = Number.parseFloat(
        getComputedStyle(element).fontSize
      );

      if (
        !Number.isFinite(originalFontSize) ||
        originalFontSize <= 0
      ) {
        return null;
      }

      return {
        element,
        originalFontSize,

        originalInlineFontSize:
          element.style.getPropertyValue("font-size"),

        originalInlinePriority:
          element.style.getPropertyPriority("font-size"),

        appliedFontSize:
          `${originalFontSize * scale}px`
      };
    }).filter(Boolean);

    if (records.length === 0) {
      throw new Error(
        "Não foi possível identificar tamanhos de texto válidos."
      );
    }

    const appliedRecords = [];

    try {
      records.forEach((record) => {
        record.element.style.setProperty(
          "font-size",
          record.appliedFontSize,
          "important"
        );

        appliedRecords.push(record);
      });
    } catch (error) {
      // Roll back partially applied changes.
      appliedRecords.reverse().forEach((record) => {
        restoreFontSize(record);
      });

      throw error;
    }

    return {
      elements: records,
      matchedElements: records.length
    };
  }

  function restoreFontSize(record) {
    const { element } = record;

    const currentFontSize =
      element.style.getPropertyValue("font-size");

    const currentPriority =
      element.style.getPropertyPriority("font-size");

    // Do not overwrite a font-size change made by another actor
    // after WebAdapt applied its own value.
    if (
      currentFontSize !== record.appliedFontSize ||
      currentPriority !== "important"
    ) {
      return false;
    }

    if (record.originalInlineFontSize) {
      element.style.setProperty(
        "font-size",
        record.originalInlineFontSize,
        record.originalInlinePriority
      );
    } else {
      element.style.removeProperty("font-size");
    }

    return true;
  }

  function getTargetSelectors(targets) {
    if (!Array.isArray(targets)) {
      return [];
    }

    return targets
      .flat(Infinity)
      .filter((target) =>
        typeof target === "string" &&
        target.trim().length > 0
      );
  }

  // Apply underlining only to links identified by the audit.
  function applyAffectedLinks(adaptation, styleId) {
    const className = `webadapt-${adaptation.id}`;

    const selectors = getTargetSelectors(adaptation.targets);

    if (selectors.length === 0) {
      throw new Error(
        "Nenhum seletor foi fornecido para identificar os links."
      );
    }

    const elements = new Set();

    selectors.forEach((selector) => {
      try {
        document.querySelectorAll(selector).forEach((element) => {
          if (element.matches("a[href], [role='link']")) {
            elements.add(element);
          }
        });
      } catch (error) {
        console.warn(
          "WebAdapt: seletor inválido ignorado:",
          selector,
          error
        );
      }
    });

    if (elements.size === 0) {
      throw new Error(
        "Nenhum link correspondente foi encontrado na página."
      );
    }

    const records = [];

    elements.forEach((element) => {
      const alreadyHadClass =
        element.classList.contains(className);

      if (!alreadyHadClass) {
        element.classList.add(className);
      }

      records.push({
        element,
        classAdded: !alreadyHadClass
      });
    });

    try {
      createStyle(
        styleId,
        `
          .${className} {
            text-decoration-line: underline !important;
            text-decoration-thickness: 0.12em !important;
            text-underline-offset: 0.15em !important;
          }
        `
      );
    } catch (error) {
      records.forEach(({ element, classAdded }) => {
        if (classAdded) {
          element.classList.remove(className);
        }
      });

      throw error;
    }

    return {
      elements: records,
      matchedElements: records.length
    };
  }

  // Styles for adaptations that do not require individual DOM tracking.
    // Estilos das adaptações que não exigem
  // acompanhamento individual dos elementos.
  function getStyleFor(adaptation) {
    const value = adaptation.parameters?.value;

    switch (adaptation.operation) {
      case "line-height": {
        const lineHeight = validateNumber(
          value,
          1,
          2.5,
          "altura de linha"
        );

        return `
          body {
            line-height: ${lineHeight} !important;
          }

          body :is(
            p,
            li,
            blockquote,
            figcaption,
            label,
            td,
            th,
            dd,
            dt
          ) {
            line-height: ${lineHeight} !important;
          }
        `;
      }

      case "paragraph-spacing":
        return `
          p {
            margin-block-end: 1em !important;
          }
        `;

      case "underline-links":
        return `
          a {
            text-decoration-line: underline !important;
            text-decoration-thickness: 0.12em !important;
            text-underline-offset: 0.15em !important;
          }
        `;

      case "enhanced-focus":
        return `
          :focus-visible {
            outline: 3px solid #005fcc !important;
            outline-offset: 3px !important;
          }
        `;

      case "reduce-motion":
        return `
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            scroll-behavior: auto !important;
          }
        `;

      // Alto contraste.
      case "contrast-mode": {
        if (value !== "high") {
          throw new TypeError(
            "Modo de contraste não suportado."
          );
        }

        return `
          html,
          body {
            color-scheme: dark !important;
            background-color: #000000 !important;
            color: #ffffff !important;
          }

          body :not(img):not(video):not(canvas):not(iframe):not(svg):not(svg *) {
            color: #ffffff !important;
            background-color: #000000 !important;
            border-color: #ffffff !important;
          }

          body a[href],
          body [role="link"] {
            color: #ffff00 !important;
            background-color: #000000 !important;
            text-decoration: underline !important;
            text-decoration-thickness: 0.12em !important;
          }

          body button,
          body input:not([type="hidden"]),
          body select,
          body textarea,
          body [role="button"] {
            color: #ffffff !important;
            background-color: #000000 !important;
            border: 2px solid #ffffff !important;
          }

          body :focus-visible {
            outline: 3px solid #00ffff !important;
            outline-offset: 3px !important;
          }

          img,
          video,
          canvas,
          iframe,
          svg {
            background-color: transparent !important;
          }
        `;
      }

      // Espaçamento entre letras.
      case "letter-spacing": {
        const spacing = validateNumber(
          value,
          0,
          0.2,
          "espaçamento entre letras"
        );

        return `
          body {
            letter-spacing: ${spacing}em !important;
          }

          body :is(
            p,
            li,
            blockquote,
            figcaption,
            label,
            td,
            th,
            dd,
            dt,
            h1,
            h2,
            h3,
            h4,
            h5,
            h6,
            a,
            button,
            input,
            select,
            textarea
          ) {
            letter-spacing: ${spacing}em !important;
          }
        `;
      }

      // Espaçamento entre palavras.
      case "word-spacing": {
        const spacing = validateNumber(
          value,
          0,
          0.5,
          "espaçamento entre palavras"
        );

        return `
          body {
            word-spacing: ${spacing}em !important;
          }

          body :is(
            p,
            li,
            blockquote,
            figcaption,
            label,
            td,
            th,
            dd,
            dt,
            h1,
            h2,
            h3,
            h4,
            h5,
            h6,
            a,
            button,
            input,
            select,
            textarea
          ) {
            word-spacing: ${spacing}em !important;
          }
        `;
      }

      // Ampliação das áreas interativas.
      case "enlarged-targets": {
        if (value !== true) {
          throw new TypeError(
            "A ampliação de áreas interativas não está ativada."
          );
        }

        return `
          body :is(
            button,
            input:not([type="hidden"]),
            select,
            textarea,
            [role="button"],
            [role="checkbox"],
            [role="radio"],
            [role="switch"],
            summary
          ) {
            box-sizing: border-box !important;
            min-width: 44px !important;
            min-height: 44px !important;
            padding: 0.65rem 0.8rem !important;
          }

          body :is(a[href], [role="link"]) {
            display: inline-block !important;
            box-sizing: border-box !important;
            min-height: 44px !important;
            padding-block: 0.65rem !important;
            padding-inline: 0.25rem !important;
          }

          body label {
            min-height: 44px !important;
            padding-block: 0.4rem !important;
          }
        `;
      }

      default:
        return null;
    }
  }

  function apply(adaptation) {
    if (!adaptation || typeof adaptation !== "object") {
      throw new TypeError("Adaptação inválida.");
    }

    validateId(adaptation.id);

    if (activeAdaptations.has(adaptation.id)) {
      return {
        success: true,
        alreadyActive: true,
        id: adaptation.id
      };
    }

    if (adaptation.reversible !== true) {
      throw new Error(
        "A adaptação precisa ser reversível."
      );
    }

    const styleId = `${STYLE_PREFIX}${adaptation.id}`;

    // Text scaling uses individual inline styles.
    if (adaptation.operation === "text-scaling") {
      const result = applyTextScaling(
        adaptation,
        styleId
      );

      activeAdaptations.set(adaptation.id, {
        id: adaptation.id,
        operation: adaptation.operation,
        styleId,
        elements: result.elements,
        appliedAt: new Date().toISOString()
      });

      return {
        success: true,
        id: adaptation.id,
        matchedElements: result.matchedElements
      };
    }

    // Targeted link adaptation.
    if (
      adaptation.operation === "underline-affected-links"
    ) {
      const result = applyAffectedLinks(
        adaptation,
        styleId
      );

      activeAdaptations.set(adaptation.id, {
        id: adaptation.id,
        operation: adaptation.operation,
        styleId,
        elements: result.elements,
        appliedAt: new Date().toISOString()
      });

      return {
        success: true,
        id: adaptation.id,
        matchedElements: result.matchedElements
      };
    }

    // General visual adaptations.
    const cssText = getStyleFor(adaptation);

    if (!cssText) {
      throw new Error(
        `Operação visual não suportada: ${adaptation.operation}`
      );
    }

    createStyle(styleId, cssText);

    activeAdaptations.set(adaptation.id, {
      id: adaptation.id,
      operation: adaptation.operation,
      styleId,
      elements: [],
      appliedAt: new Date().toISOString()
    });

    return {
      success: true,
      id: adaptation.id
    };
  }

  function remove(adaptationId) {
    validateId(adaptationId);

    const adaptation = activeAdaptations.get(adaptationId);

    const styleId = `${STYLE_PREFIX}${adaptationId}`;

    document.getElementById(styleId)?.remove();

    if (!adaptation) {
      return {
        success: true,
        removed: false,
        id: adaptationId
      };
    }

    // Restore individual text sizes.
    if (adaptation.operation === "text-scaling") {
      adaptation.elements.forEach((record) => {
        restoreFontSize(record);
      });
    }

    // Remove only classes created by this adaptation.
    if (
      adaptation.operation === "underline-affected-links"
    ) {
      const className = `webadapt-${adaptationId}`;

      adaptation.elements.forEach((record) => {
        if (
          record.classAdded &&
          record.element.isConnected
        ) {
          record.element.classList.remove(className);
        }
      });
    }

    activeAdaptations.delete(adaptationId);

    return {
      success: true,
      removed: true,
      id: adaptationId
    };
  }

  function removeAll() {
    const adaptationIds = Array.from(
      activeAdaptations.keys()
    );

    const results = adaptationIds.map((id) => remove(id));

    // Clean up the legacy stylesheet if it exists.
    const legacyStyle =
      document.getElementById(LEGACY_STYLE_ID);

    if (legacyStyle) {
      legacyStyle.remove();
    }

    return {
      success: results.every((result) => result.success),
      removedCount: results.filter(
        (result) => result.removed
      ).length
    };
  }

  function getState() {
    return Array.from(activeAdaptations.values()).map(
      (adaptation) => ({
        id: adaptation.id,
        operation: adaptation.operation,
        appliedAt: adaptation.appliedAt,
        affectedElements: adaptation.elements.length
      })
    );
  }

  // Backward-compatible reading mode.
  // Uses the new independent operations internally.
  function toggle() {
    // Remove styles left by the previous implementation.
    if (document.getElementById(LEGACY_STYLE_ID)) {
      document.getElementById(LEGACY_STYLE_ID).remove();
      return false;
    }

    const readingAdaptations = [
      {
        id: "reading-text-scaling",
        operation: "text-scaling",
        parameters: {
          value: 1.25
        },
        reversible: true
      },
      {
        id: "reading-line-height",
        operation: "line-height",
        parameters: {
          value: 1.6
        },
        reversible: true
      },
      {
        id: "reading-enhanced-focus",
        operation: "enhanced-focus",
        parameters: {},
        reversible: true
      }
    ];

    const isActive = readingAdaptations.some(
      (adaptation) => activeAdaptations.has(adaptation.id)
    );

    // Disable the complete reading package.
    if (isActive) {
      readingAdaptations
        .slice()
        .reverse()
        .forEach((adaptation) => {
          remove(adaptation.id);
        });

      return false;
    }

    // Apply all adaptations as one operation.
    const newlyApplied = [];

    try {
      readingAdaptations.forEach((adaptation) => {
        const result = apply(adaptation);

        if (!result.alreadyActive) {
          newlyApplied.push(adaptation.id);
        }
      });

      return true;

    } catch (error) {
      // Roll back adaptations applied during this attempt.
      newlyApplied.reverse().forEach((id) => {
        remove(id);
      });

      throw error;
    }
  }

  globalThis.webadaptVisualAdapter = {
    version: ADAPTER_VERSION,
    apply,
    remove,
    removeAll,
    getState,
    toggle
  };
})();
