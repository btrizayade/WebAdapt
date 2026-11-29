(() => {
  const EXECUTOR_VERSION = 3;

  // Preserva a instância existente caso o script já esteja atualizado.
  if (
    globalThis.webadaptAdaptationExecutor?.version >=
    EXECUTOR_VERSION
  ) {
    return;
  }

  const executionHistory = new Map();

  // Operações implementadas pelo adaptador visual atual.
  // A operação reduce-motion também é aplicada pelo adaptador visual.
  const SUPPORTED_OPERATIONS = {
    visual: new Set([
      "text-scaling",
      "line-height",
      "paragraph-spacing",
      "underline-links",
      "enhanced-focus",
      "underline-affected-links",
      "contrast-mode",
      "letter-spacing",
      "word-spacing",
      "enlarged-targets"
    ]),

    motion: new Set([
      "reduce-motion"
    ])
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function validatePlan(plan) {
    if (!plan || typeof plan !== "object" || Array.isArray(plan)) {
      throw new TypeError("Plano de adaptação inválido.");
    }

    if (
      typeof plan.id !== "string" ||
      !plan.id.trim()
    ) {
      throw new TypeError(
        "O plano precisa ter um identificador."
      );
    }

    if (
      plan.schemaVersion !== undefined &&
      plan.schemaVersion !== 1
    ) {
      throw new Error(
        "Versão do plano de adaptação não suportada."
      );
    }

    if (!Array.isArray(plan.adaptations)) {
      throw new TypeError(
        "O plano precisa conter uma lista de adaptações."
      );
    }

    const ids = plan.adaptations.map(
      (adaptation) => adaptation?.id
    );

    if (
      ids.some(
        (id) => typeof id !== "string" || !id.trim()
      )
    ) {
      throw new Error(
        "O plano contém uma adaptação sem identificador válido."
      );
    }

    if (new Set(ids).size !== ids.length) {
      throw new Error(
        "O plano contém identificadores de adaptação duplicados."
      );
    }
  }

  function normalizeTargets(targets) {
    if (!Array.isArray(targets)) {
      return [];
    }

    return targets
      .flat(Infinity)
      .filter(
        (target) =>
          typeof target === "string" &&
          target.trim().length > 0
      );
  }

  function checkPreconditions(adaptation) {
    const preconditions = Array.isArray(
      adaptation.preconditions
    )
      ? adaptation.preconditions
      : [];

    for (const condition of preconditions) {
      switch (condition) {
        case "document-is-accessible": {
          if (!document.documentElement || !document.body) {
            return {
              valid: false,
              reason: "document-not-accessible"
            };
          }

          break;
        }

        case "target-elements-exist": {
          const selectors = normalizeTargets(
            adaptation.targets
          );

          if (selectors.length === 0) {
            return {
              valid: false,
              reason: "target-selectors-missing"
            };
          }

          const hasMatchingTarget = selectors.some(
            (selector) => {
              try {
                return document.querySelector(selector) !== null;
              } catch {
                return false;
              }
            }
          );

          if (!hasMatchingTarget) {
            return {
              valid: false,
              reason: "target-elements-not-found"
            };
          }

          break;
        }

        default:
          return {
            valid: false,
            reason: `unsupported-precondition:${condition}`
          };
      }
    }

    return { valid: true };
  }

  function isOperationSupported(adaptation) {
    const operations =
      SUPPORTED_OPERATIONS[adaptation.adapter];

    return Boolean(
      operations?.has(adaptation.operation)
    );
  }

  function requiresConfirmation(adaptation) {
    return (
      adaptation.approval === "confirmation" ||
      adaptation.requiresApproval === true
    );
  }

  // Só o nível explícito do catálogo autoriza execução automática.
  function isPreauthorized(adaptation) {
    return adaptation.approval === "preauthorized";
  }

  function prepareAdaptation(
    adaptation,
    approvedIds
  ) {
    if (adaptation.reversible !== true) {
      return {
        executable: false,
        status: "blocked",
        reason: "adaptation-is-not-reversible"
      };
    }

    if (!isOperationSupported(adaptation)) {
      return {
        executable: false,
        status: "unsupported",
        reason: "adapter-or-operation-not-implemented"
      };
    }

    if (requiresConfirmation(adaptation)) {
      if (!approvedIds.has(adaptation.id)) {
        return {
          executable: false,
          status: "awaiting-confirmation",
          reason: "user-approval-required"
        };
      }
    } else if (!isPreauthorized(adaptation)) {
      return {
        executable: false,
        status: "blocked",
        reason: "unsupported-approval-level"
      };
    }

    if (
      adaptation.status &&
      adaptation.status !== "ready" &&
      adaptation.status !== "awaiting-confirmation"
    ) {
      return {
        executable: false,
        status: "blocked",
        reason: "adaptation-not-ready"
      };
    }

    const preconditions = checkPreconditions(adaptation);

    if (!preconditions.valid) {
      return {
        executable: false,
        status: "blocked",
        reason: preconditions.reason
      };
    }

    return { executable: true };
  }

  function getVisualAdapter() {
    const adapter = globalThis.webadaptVisualAdapter;

    if (
      !adapter ||
      typeof adapter.apply !== "function" ||
      typeof adapter.remove !== "function"
    ) {
      throw new Error(
        "O adaptador visual não foi carregado corretamente."
      );
    }

    return adapter;
  }

  function summarize(results) {
    return {
      total: results.length,

      applied: results.filter(
        (item) => item.status === "applied"
      ).length,

      alreadyActive: results.filter(
        (item) => item.status === "already-active"
      ).length,

      awaitingConfirmation: results.filter(
        (item) => item.status === "awaiting-confirmation"
      ).length,

      unsupported: results.filter(
        (item) => item.status === "unsupported"
      ).length,

      blocked: results.filter(
        (item) => item.status === "blocked"
      ).length,

      failed: results.filter(
        (item) =>
          item.status === "failed" ||
          item.status === "rollback-failed" ||
          item.status === "undo-failed"
      ).length,

      rolledBack: results.filter(
        (item) => item.status === "rolled-back"
      ).length,

      undone: results.filter(
        (item) => item.status === "undone"
      ).length,

      notExecuted: results.filter(
        (item) => item.status === "not-executed"
      ).length
    };
  }

  function updateResult(record, adaptationId, updates) {
    const result = record.results.find(
      (item) => item.adaptationId === adaptationId
    );

    if (result) {
      Object.assign(result, updates);
    }
  }

  function executePlan(
    plan,
    {
      approvedAdaptationIds = [],
      rollbackOnError = true
    } = {}
  ) {
    validatePlan(plan);

    if (!Array.isArray(approvedAdaptationIds)) {
      throw new TypeError(
        "As aprovações precisam ser fornecidas em um array."
      );
    }

    if (
      approvedAdaptationIds.some(
        (id) => typeof id !== "string" || !id.trim()
      )
    ) {
      throw new TypeError(
        "Cada aprovação precisa conter um identificador válido."
      );
    }

    if (typeof rollbackOnError !== "boolean") {
      throw new TypeError(
        "A opção rollbackOnError precisa ser booleana."
      );
    }

    const existingRecord = executionHistory.get(plan.id);

    // Impede repetir um plano que ainda possui adaptações sob
    // responsabilidade deste executor.
    if (
      existingRecord &&
      existingRecord.ownedAdaptationIds.length > 0 &&
      !existingRecord.undoneAt
    ) {
      throw new Error(
        "Este plano ainda possui adaptações ativas. " +
        "Desfaça-o antes de executá-lo novamente."
      );
    }

    // Evita execuções simultâneas que possam interferir
    // no controle de propriedade e na reversão.
    const activeExecution = Array.from(
      executionHistory.values()
    ).find(
      (record) =>
        !record.undoneAt &&
        record.ownedAdaptationIds.length > 0
    );

    if (activeExecution) {
      throw new Error(
        "Existe outro plano ativo. " +
        "Desfaça o plano anterior antes de continuar."
      );
    }

    const approvedIds = new Set(
      approvedAdaptationIds
    );

    const results = [];
    const prepared = [];
    const ownedAdaptationIds = [];

    const startedAt = new Date().toISOString();

    // Primeiro valida todas as adaptações sem modificar a página.
    plan.adaptations.forEach((adaptation) => {
      const assessment = prepareAdaptation(
        adaptation,
        approvedIds
      );

      const result = {
        adaptationId: adaptation.id,
        name: adaptation.name || adaptation.id,
        status: assessment.executable
          ? "ready-to-apply"
          : assessment.status,
        reason: assessment.reason || null,
        adapterResult: null
      };

      results.push(result);

      if (assessment.executable) {
        prepared.push({
          adaptation,
          result
        });
      }
    });

    // Só exige que o adaptador esteja carregado quando há
    // alguma adaptação efetivamente pronta para execução.
    const adapter = prepared.length > 0
      ? getVisualAdapter()
      : null;

    let executionFailed = false;

    // Executa somente as adaptações que passaram
    // pelas validações e autorizações.
    for (
      let index = 0;
      index < prepared.length;
      index += 1
    ) {
      const { adaptation, result } = prepared[index];

      try {
        const adapterResult = adapter.apply(adaptation);

        if (adapterResult?.success !== true) {
          throw new Error(
            "O adaptador não confirmou a aplicação."
          );
        }

        result.adapterResult = clone(adapterResult);

        if (adapterResult.alreadyActive === true) {
          result.status = "already-active";
        } else {
          result.status = "applied";
          ownedAdaptationIds.push(adaptation.id);
        }
      } catch (error) {
        result.status = "failed";
        result.reason =
          error.message || "application-failed";

        executionFailed = true;

        if (rollbackOnError) {
          const originalOwnedIds = [
            ...ownedAdaptationIds
          ];
          const failedRollbackIds = new Set();

          // Reverte as adaptações desta execução em ordem inversa.
          for (
            let rollbackIndex = originalOwnedIds.length - 1;
            rollbackIndex >= 0;
            rollbackIndex -= 1
          ) {
            const adaptationId =
              originalOwnedIds[rollbackIndex];

            try {
              const removal = adapter.remove(
                adaptationId
              );

              if (removal?.success !== true) {
                throw new Error(
                  "Rollback não confirmado."
                );
              }

              updateResult(
                { results },
                adaptationId,
                {
                  status: "rolled-back",
                  reason: null
                }
              );
            } catch (rollbackError) {
              failedRollbackIds.add(adaptationId);

              updateResult(
                { results },
                adaptationId,
                {
                  status: "rollback-failed",
                  reason:
                    rollbackError.message ||
                    "rollback-failed"
                }
              );
            }
          }

          // Mantém a ordem original de aplicação. A próxima
          // tentativa de reversão percorrerá essa lista ao contrário.
          ownedAdaptationIds.length = 0;
          ownedAdaptationIds.push(
            ...originalOwnedIds.filter(
              (id) => failedRollbackIds.has(id)
            )
          );

          // Marca as próximas adaptações como não executadas.
          prepared.slice(index + 1).forEach(
            ({ result: pendingResult }) => {
              pendingResult.status = "not-executed";
              pendingResult.reason =
                "execution-stopped-after-error";
            }
          );

          break;
        }
      }
    }

    const summary = summarize(results);
    const appliedCount =
      summary.applied + summary.alreadyActive;

    let status = "nothing-to-apply";

    if (executionFailed) {
      status = ownedAdaptationIds.length > 0
        ? "partial"
        : "failed";
    } else if (
      appliedCount > 0 &&
      (
        summary.awaitingConfirmation > 0 ||
        summary.unsupported > 0 ||
        summary.blocked > 0
      )
    ) {
      status = "partial";
    } else if (appliedCount > 0) {
      status = "completed";
    } else if (summary.awaitingConfirmation > 0) {
      status = "awaiting-approval";
    } else if (
      summary.unsupported > 0 ||
      summary.blocked > 0
    ) {
      status = "blocked";
    }

    const record = {
      planId: plan.id,
      profileId: plan.profileId || null,
      status,
      startedAt,
      finishedAt: new Date().toISOString(),
      undoneAt: null,
      ownedAdaptationIds: [
        ...ownedAdaptationIds
      ],
      results,
      summary
    };

    executionHistory.set(plan.id, record);

    return clone(record);
  }

  function undoPlan(planId) {
    if (
      typeof planId !== "string" ||
      !planId.trim()
    ) {
      throw new TypeError(
        "Identificador do plano inválido."
      );
    }

    const record = executionHistory.get(planId);

    if (!record) {
      return {
        success: true,
        undone: false,
        reason: "plan-not-found",
        planId
      };
    }

    if (record.undoneAt) {
      return {
        success: true,
        undone: false,
        reason: "already-undone",
        planId
      };
    }

    // Não declara uma reversão concluída quando o executor
    // não aplicou nenhuma alteração de sua propriedade.
    if (record.ownedAdaptationIds.length === 0) {
      return {
        success: true,
        undone: false,
        reason: "no-owned-adaptations",
        planId,
        results: []
      };
    }

    const adapter = getVisualAdapter();
    const originalOwnedIds = [
      ...record.ownedAdaptationIds
    ];
    const failedAdaptationIds = new Set();
    const results = [];

    // A lista armazenada permanece na ordem de aplicação;
    // a reversão sempre percorre a ordem inversa.
    for (
      let index = originalOwnedIds.length - 1;
      index >= 0;
      index -= 1
    ) {
      const adaptationId = originalOwnedIds[index];

      try {
        const removal = adapter.remove(
          adaptationId
        );

        if (removal?.success !== true) {
          throw new Error(
            "O adaptador não confirmou a reversão."
          );
        }

        results.push({
          adaptationId,
          success: true,
          removed: removal.removed === true
        });

        updateResult(
          record,
          adaptationId,
          {
            status: "undone",
            reason: null
          }
        );
      } catch (error) {
        failedAdaptationIds.add(adaptationId);

        results.push({
          adaptationId,
          success: false,
          error:
            error.message || "removal-failed"
        });

        updateResult(
          record,
          adaptationId,
          {
            status: "undo-failed",
            reason:
              error.message || "removal-failed"
          }
        );
      }
    }

    const success = failedAdaptationIds.size === 0;

    if (success) {
      record.undoneAt = new Date().toISOString();
      record.ownedAdaptationIds = [];
      record.status = "undone";
    } else {
      // Preserva a ordem original de aplicação dos itens pendentes.
      // Assim, uma nova tentativa também desfaz do mais recente ao mais antigo.
      record.ownedAdaptationIds = originalOwnedIds.filter(
        (id) => failedAdaptationIds.has(id)
      );
      record.status = "undo-failed";
    }

    record.finishedAt = new Date().toISOString();
    record.summary = summarize(record.results);

    return {
      success,
      undone: success,
      planId,
      results,
      remainingAdaptationIds: [
        ...record.ownedAdaptationIds
      ],
      undoneAt: record.undoneAt
    };
  }

  function getState() {
    const adapter = globalThis.webadaptVisualAdapter;

    return {
      executions: Array.from(
        executionHistory.values()
      ).map(clone),

      activeAdaptations:
        typeof adapter?.getState === "function"
          ? adapter.getState()
          : []
    };
  }

  globalThis.webadaptAdaptationExecutor = {
    version: EXECUTOR_VERSION,
    executePlan,
    undoPlan,
    getState
  };
})();