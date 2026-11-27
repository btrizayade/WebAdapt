
(() => {
  globalThis.webadaptScanner = {
    async scan() {
      const axe = globalThis.axe;

      if (!axe || typeof axe.run !== "function") {
        throw new Error("axe-core nao foi carregado.");
      }

      if (!globalThis.webadaptNormalizer) {
        throw new Error("Normalizer nao foi carregado.");
      }

      const results = await axe.run(document);

      return {
        totalViolations: results.violations.length,
        incompleteCount: results.incomplete.length,
        passCount: results.passes.length,

        violations: globalThis.webadaptNormalizer.fromAxe(results)
      };
    }
  };
})();
