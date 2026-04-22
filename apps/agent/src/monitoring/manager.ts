import { WorkspaceOrchestrator } from './workspace-orchestrator.js';

/**
 * Singleton registry of running WorkspaceOrchestrators, keyed by workspace row id.
 * Lets the sync / connect-locus flow spin up (or reload) an orchestrator without
 * restarting the whole agent process.
 */
class OrchestratorManager {
  private readonly running = new Map<string, WorkspaceOrchestrator>();

  get(workspaceId: string): WorkspaceOrchestrator | undefined {
    return this.running.get(workspaceId);
  }

  async start(workspaceId: string): Promise<WorkspaceOrchestrator> {
    const existing = this.running.get(workspaceId);
    if (existing) return existing;

    const orch = new WorkspaceOrchestrator(workspaceId);
    this.running.set(workspaceId, orch);
    try {
      await orch.start();
    } catch (err) {
      console.error(`[manager] start ${workspaceId} failed:`, err);
      this.running.delete(workspaceId);
      throw err;
    }
    return orch;
  }

  /**
   * Fully teardown + re-start an orchestrator so it re-reads the `services`
   * table and re-attaches Locus SSE subscriptions. Use this after seeding /
   * updating services for a workspace.
   */
  async restart(workspaceId: string): Promise<WorkspaceOrchestrator> {
    const existing = this.running.get(workspaceId);
    if (existing) {
      existing.stop();
      this.running.delete(workspaceId);
    }
    return this.start(workspaceId);
  }

  stopAll(): void {
    for (const orch of this.running.values()) orch.stop();
    this.running.clear();
  }
}

export const orchestratorManager = new OrchestratorManager();
