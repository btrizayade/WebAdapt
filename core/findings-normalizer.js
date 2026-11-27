
(() => {
  globalThis.webadaptNormalizer = {
    fromAxe(results) {
      return results.violations.map((violation) => ({
        source: "axe-core",
        ruleId: violation.id,
        impact: violation.impact,
        description: violation.help,
        helpUrl: violation.helpUrl,

        wcagCriteria: violation.tags.filter((tag) =>
          tag.startsWith("wcag")
        ),

        elements: violation.nodes.map((node) => ({
          target: node.target,
          summary: node.failureSummary
        }))
      }));
    }
  };
})();
