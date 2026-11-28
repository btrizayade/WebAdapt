(() => {
  globalThis.webadaptScanner = {
    async scan() {
      const axe = globalThis.axe;

      if (!axe || typeof axe.run !== "function") {
        throw new Error("axe-core não foi carregado.");
      }

      if (!globalThis.webadaptNormalizer) {
        throw new Error("Normalizer não foi carregado.");
      }

      const results = await axe.run(document);

      if (
        !results ||
        !Array.isArray(results.violations) ||
        !Array.isArray(results.incomplete) ||
        !Array.isArray(results.passes)
      ) {
        throw new Error(
          "O axe-core não retornou um resultado de análise válido."
        );
      }

      return {
        totalViolations: results.violations.length,
        incompleteCount: results.incomplete.length,
        passCount: results.passes.length,

        violations: globalThis.webadaptNormalizer.fromAxe(results)
      };
    }
  };
})();