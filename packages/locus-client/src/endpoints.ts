import type { LocusClient } from './client';

export interface LocusService {
  id: string;
  name: string;
  projectId: string;
  environmentId: string;
  url: string;
  autoDeploy?: boolean;
  runtime?: { cpu: number; memory: number; minInstances: number; maxInstances: number };
}

export interface LocusProject {
  id: string;
  name: string;
  workspaceId: string;
  region: string;
}

export interface LocusDeployment {
  id: string;
  serviceId: string;
  version: number;
  status: 'queued' | 'building' | 'deploying' | 'healthy' | 'failed' | 'cancelled' | 'rolled_back';
  imageUri?: string | null;
  lastLogs?: string[];
}

export interface LocusLogLine {
  timestamp: number | string;
  message: string;
}

export interface LogSearchResponse {
  logs: LocusLogLine[];
  matchCount: number;
  truncated: boolean;
}

export interface LocusWebhook {
  id: string;
  projectId: string;
  url: string;
  events: string[];
  secret: string;
}

/**
 * Typed endpoint wrappers. One method per Locus API call that ShieldWithLocus uses.
 * Errors throw; non-OK statuses return the Locus error body untouched via `.json()`.
 */
export class LocusEndpoints {
  constructor(private readonly client: LocusClient) {}

  listProjects() {
    return this.client.json<{ projects: LocusProject[] }>('/projects');
  }

  listServices(projectId?: string) {
    const q = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
    return this.client.json<{ services: LocusService[] }>(`/services${q}`);
  }

  getService(id: string, opts: { includeRuntime?: boolean } = {}) {
    const q = opts.includeRuntime ? '?include=runtime' : '';
    return this.client.json<LocusService & { runtime_instances?: unknown }>(`/services/${id}${q}`);
  }

  getDeployment(id: string) {
    return this.client.json<LocusDeployment>(`/deployments/${id}`);
  }

  listDeployments(serviceId: string) {
    return this.client.json<{ deployments: LocusDeployment[] }>(
      `/deployments/service/${serviceId}`,
    );
  }

  searchLogs(
    serviceId: string,
    pattern: string,
    opts: { since?: string; until?: string; limit?: number } = {},
  ) {
    const q = new URLSearchParams({ pattern });
    if (opts.since) q.set('since', opts.since);
    if (opts.until) q.set('until', opts.until);
    if (opts.limit) q.set('limit', String(opts.limit));
    return this.client.json<LogSearchResponse>(`/services/${serviceId}/logs/search?${q}`);
  }

  getDeploymentLogs(deploymentId: string) {
    return this.client.json<{ logs: LocusLogLine[] }>(`/deployments/${deploymentId}/logs`);
  }

  async scaleToZero(serviceId: string): Promise<void> {
    await this.client.json<LocusService>(`/services/${serviceId}`, {
      method: 'PATCH',
      body: JSON.stringify({ runtime: { minInstances: 0, maxInstances: 0 } }),
    });
  }

  async restoreScale(serviceId: string, min = 1, max = 3): Promise<void> {
    await this.client.json<LocusService>(`/services/${serviceId}`, {
      method: 'PATCH',
      body: JSON.stringify({ runtime: { minInstances: min, maxInstances: max } }),
    });
  }

  async rollback(deploymentId: string, reason?: string): Promise<LocusDeployment> {
    return this.client.json<LocusDeployment>(`/deployments/${deploymentId}/rollback`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason ?? 'shieldwithlocus: HIGH severity containment' }),
    });
  }

  async restartService(serviceId: string): Promise<void> {
    await this.client.json<unknown>(`/services/${serviceId}/restart`, { method: 'POST' });
  }

  async cancelDeployment(deploymentId: string): Promise<void> {
    await this.client.json<unknown>(`/deployments/${deploymentId}/cancel`, { method: 'POST' });
  }

  async setAutoDeploy(serviceId: string, value: boolean): Promise<void> {
    await this.client.json<LocusService>(`/services/${serviceId}`, {
      method: 'PATCH',
      body: JSON.stringify({ autoDeploy: value }),
    });
  }

  async mergeVariables(serviceId: string, variables: Record<string, string>): Promise<void> {
    await this.client.json<unknown>(`/variables/service/${serviceId}`, {
      method: 'PATCH',
      body: JSON.stringify({ variables }),
    });
  }

  async createWebhook(args: {
    projectId: string;
    url: string;
    events: string[];
    description?: string;
  }) {
    return this.client.json<LocusWebhook>('/webhooks', {
      method: 'POST',
      body: JSON.stringify(args),
    });
  }
}
