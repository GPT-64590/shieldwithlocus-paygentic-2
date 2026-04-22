import { describe, it, expect, vi } from 'vitest';
import { pickRollbackTarget, containService } from '../../src/response/contain.js';

// Mock audit to avoid DB dependency in unit tests
vi.mock('../../src/response/audit.js', () => ({
  writeAudit: vi.fn().mockResolvedValue(undefined),
}));

describe('pickRollbackTarget', () => {
  it('picks the most recent healthy deployment before current', () => {
    const deployments = [
      { id: 'd5', status: 'healthy', imageUri: 'img5' },
      { id: 'd4', status: 'failed', imageUri: null },
      { id: 'd3', status: 'healthy', imageUri: 'img3' },
      { id: 'd2', status: 'healthy', imageUri: 'img2' },
    ] as any;
    expect(pickRollbackTarget(deployments, 'd5')).toBe('d3');
  });

  it('returns null when no prior healthy exists', () => {
    const deployments = [{ id: 'd1', status: 'failed', imageUri: null }] as any;
    expect(pickRollbackTarget(deployments, 'd1')).toBeNull();
  });

  it('skips deployments with null imageUri', () => {
    const deployments = [
      { id: 'd2', status: 'healthy', imageUri: null },
      { id: 'd1', status: 'healthy', imageUri: 'img1' },
    ] as any;
    expect(pickRollbackTarget(deployments, 'd2')).toBe('d1');
  });
});

describe('containService', () => {
  it('scales to zero, then rolls back when a prior healthy exists', async () => {
    const endpoints = {
      scaleToZero: vi.fn().mockResolvedValue(undefined),
      listDeployments: vi.fn().mockResolvedValue({
        deployments: [
          { id: 'cur', status: 'healthy', imageUri: 'img_cur' },
          { id: 'prev', status: 'healthy', imageUri: 'img_prev' },
        ],
      }),
      rollback: vi.fn().mockResolvedValue({ id: 'rb_new' }),
    } as any;
    const out = await containService({
      endpoints,
      incidentId: 'i1',
      serviceId: 's1',
      locusServiceId: 'locus_svc',
      currentDeploymentId: 'cur',
    });
    expect(endpoints.scaleToZero).toHaveBeenCalledWith('locus_svc');
    expect(endpoints.rollback).toHaveBeenCalledWith('prev', expect.any(String));
    expect(out.outcome).toBe('rolled_back');
  });

  it('stays at zero when no prior healthy exists', async () => {
    const endpoints = {
      scaleToZero: vi.fn().mockResolvedValue(undefined),
      listDeployments: vi.fn().mockResolvedValue({ deployments: [{ id: 'cur', status: 'healthy', imageUri: 'img' }] }),
      rollback: vi.fn(),
    } as any;
    const out = await containService({
      endpoints,
      incidentId: 'i1',
      serviceId: 's1',
      locusServiceId: 'locus_svc',
      currentDeploymentId: 'cur',
    });
    expect(endpoints.rollback).not.toHaveBeenCalled();
    expect(out.outcome).toBe('paused_no_target');
  });
});
