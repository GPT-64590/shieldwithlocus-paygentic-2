import { describe, it, expect, vi } from 'vitest';

// Mock DB-dependent modules so planActions (pure) can be tested without env vars
vi.mock('../../src/response/audit.js', () => ({ writeAudit: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../../src/response/contain.js', () => ({
  containService: vi.fn().mockResolvedValue({ outcome: 'rolled_back' }),
  pickRollbackTarget: vi.fn(),
}));
vi.mock('../../src/response/forensics.js', () => ({ captureForensics: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../../src/response/approvals.js', () => ({
  createApproval: vi.fn().mockResolvedValue({ id: 'approval-1' }),
}));

import { planActions } from '../../src/response/executor.js';

describe('planActions', () => {
  it('observe never takes destructive action', () => {
    expect(planActions('observe', 'CRITICAL')).toEqual(['alert', 'forensic_capture', 'breadth_search']);
  });

  it('contain on HIGH plans scale-to-zero + rollback', () => {
    const actions = planActions('contain', 'HIGH');
    expect(actions).toContain('scale_to_zero');
    expect(actions).toContain('rollback');
  });

  it('contain on CRITICAL requires approval for rebuild', () => {
    const actions = planActions('contain', 'CRITICAL');
    expect(actions).toContain('scale_to_zero');
    expect(actions).not.toContain('rebuild'); // approval-gated
  });

  it('recover on CRITICAL plans rebuild', () => {
    const actions = planActions('recover', 'CRITICAL');
    expect(actions).toContain('rebuild');
  });

  it('paranoid on HIGH adds autodeploy_disable', () => {
    const actions = planActions('paranoid', 'HIGH');
    expect(actions).toContain('autodeploy_disable');
  });

  it('EXPOSURE never scales — secret is already out', () => {
    const actions = planActions('contain', 'EXPOSURE');
    expect(actions).not.toContain('scale_to_zero');
    expect(actions).toContain('secret_rotation_marked');
  });
});
