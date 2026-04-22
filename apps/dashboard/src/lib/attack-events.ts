"use client";

import { useEffect, useState } from "react";

/**
 * Global "attack in flight" state.
 *
 * Start is hint-driven: a caller fires `notifyAttackStart(label, minMs)` right
 * after hitting the demo endpoint. End is DATA-driven: every log line that
 * arrives in the terminal calls `notifyLogActivity()`. The attack is
 * considered over when:
 *   (now - startedAt) >= minDurationMs   (don't end too eagerly for fast modes)
 *   AND (now - lastActivityAt) >= IDLE_MS  (logs have gone quiet)
 *
 * A hard `HARD_TIMEOUT_MS` guard prevents the badge getting stuck if the agent
 * never emits a log line.
 *
 * The AI analyst report is treated as part of the lifecycle: once the agent
 * emits `report_started`, `awaitingReport` flips true and stays true until a
 * `report_ready`, `report_failed`, or `report_rate_limited` event lands (or a
 * hard timeout). Consumers use `attack.busy` as a single disabled-gate that
 * spans log streaming AND report generation.
 */

export type AttackStatus = {
  firing: boolean;
  awaitingReport: boolean;
  busy: boolean;
  label: string;
  reason: "idle" | "firing" | "awaitingReport" | "rateLimited";
};

const STATUS_EVENT = "shield:attack-status";
const IDLE_MS = 1800;
const HARD_TIMEOUT_MS = 60_000;
const REPORT_TIMEOUT_MS = 120_000;

type InternalState = {
  firing: boolean;
  label: string;
  startedAt: number;
  minDurationMs: number;
  lastActivityAt: number;
  awaitingReport: boolean;
  /** True only once the agent's `report_started` SSE event has actually arrived;
   * optimistic awaitingReport set from notifyAttackStart leaves this false so we
   * can distinguish "waiting for first SSE confirmation" from "streaming". */
  awaitingReportConfirmed: boolean;
  reportStartedAt: number;
  firingEndedAt: number;
  reason: AttackStatus["reason"];
};

const state: InternalState = {
  firing: false,
  label: "",
  startedAt: 0,
  minDurationMs: 0,
  lastActivityAt: 0,
  awaitingReport: false,
  awaitingReportConfirmed: false,
  reportStartedAt: 0,
  firingEndedAt: 0,
  reason: "idle",
};

let tickTimer: ReturnType<typeof setInterval> | null = null;
let rateLimitedUntil = 0;
const RATE_LIMITED_COOLDOWN_MS = 6_000;

function currentStatus(): AttackStatus {
  const now = Date.now();
  const rateLimited = now < rateLimitedUntil;
  const reason: AttackStatus["reason"] = state.firing
    ? "firing"
    : state.awaitingReport
      ? "awaitingReport"
      : rateLimited
        ? "rateLimited"
        : "idle";
  return {
    firing: state.firing,
    awaitingReport: state.awaitingReport,
    busy: state.firing || state.awaitingReport || rateLimited,
    label: state.label,
    reason,
  };
}

function publish() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<AttackStatus>(STATUS_EVENT, { detail: currentStatus() }),
  );
}

const UNCONFIRMED_REPORT_GRACE_MS = 4000;

function tick() {
  if (!state.firing && !state.awaitingReport) {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
    return;
  }
  const now = Date.now();
  // Firing → idle when logs stop streaming.
  if (state.firing) {
    const sinceStart = now - state.startedAt;
    const sinceActivity = now - state.lastActivityAt;
    const pastMinDuration = sinceStart >= state.minDurationMs;
    const idle = sinceActivity >= IDLE_MS;
    const hardTimeoutHit = sinceStart >= HARD_TIMEOUT_MS;
    if ((pastMinDuration && idle) || hardTimeoutHit) {
      state.firing = false;
      state.firingEndedAt = now;
      publish();
    }
  }
  if (state.awaitingReport) {
    // Hard ceiling — the report really isn't coming.
    if (now - state.reportStartedAt >= REPORT_TIMEOUT_MS) {
      state.awaitingReport = false;
      state.awaitingReportConfirmed = false;
      publish();
    } else if (
      !state.firing &&
      !state.awaitingReportConfirmed &&
      now - state.firingEndedAt >= UNCONFIRMED_REPORT_GRACE_MS
    ) {
      // Optimistically waiting, but firing ended and the agent never confirmed
      // a report_started. Likely the attack produced no matches. Release so the
      // button doesn't stay disabled for the full 120s hard timeout.
      state.awaitingReport = false;
      state.awaitingReportConfirmed = false;
      publish();
    }
  }
}

function ensureTicking() {
  if (tickTimer) return;
  tickTimer = setInterval(tick, 400);
}

export function notifyAttackStart(label: string, minDurationMs = 2500): void {
  const now = Date.now();
  state.firing = true;
  state.label = label;
  state.startedAt = now;
  state.minDurationMs = minDurationMs;
  // Seed activity to start so the idle window starts from now — prevents
  // immediate end if the first line doesn't land quickly.
  state.lastActivityAt = now;
  // Optimistically lock awaitingReport so the busy-gate never flickers open
  // between "logs went idle" and the SSE report_started event landing (there's
  // a 100–500ms delivery delay). The real notifyReportStarted() reaffirms this
  // when the agent actually begins generation. If the attack produces no
  // incident (no matches at all) awaitingReport is released by the no-report
  // grace window in tick() below.
  state.awaitingReport = true;
  state.awaitingReportConfirmed = false;
  state.reportStartedAt = now;
  publish();
  ensureTicking();
}

/** Call this on every log line that streams into the terminal. */
export function notifyLogActivity(): void {
  state.lastActivityAt = Date.now();
  // Don't publish — activity alone doesn't change status.
}

/** Hard stop (e.g., error path). Rarely needed now that end is data-driven. */
export function notifyAttackEnd(): void {
  if (!state.firing && !state.awaitingReport) return;
  state.firing = false;
  state.awaitingReport = false;
  state.awaitingReportConfirmed = false;
  publish();
}

/** AI analyst started generating. Keeps simulate disabled + fire indicator up. */
export function notifyReportStarted(): void {
  state.awaitingReport = true;
  state.awaitingReportConfirmed = true;
  state.reportStartedAt = Date.now();
  publish();
  ensureTicking();
}

/** Report reached a terminal state (ready / failed). Releases the gate. */
export function notifyReportEnded(opts: { rateLimited?: boolean } = {}): void {
  state.awaitingReport = false;
  state.awaitingReportConfirmed = false;
  if (opts.rateLimited) rateLimitedUntil = Date.now() + RATE_LIMITED_COOLDOWN_MS;
  publish();
}

export function useAttackStatus(): AttackStatus {
  const [status, setStatus] = useState<AttackStatus>(() => currentStatus());

  useEffect(() => {
    function onStatus(e: Event) {
      const detail = (e as CustomEvent<AttackStatus>).detail;
      if (detail) setStatus(detail);
    }
    window.addEventListener(STATUS_EVENT, onStatus);
    // Sync initial state in case we mount mid-attack
    setStatus(currentStatus());
    // Re-render on rate-limit cooldown expiry
    const id = setInterval(() => {
      const now = Date.now();
      if (rateLimitedUntil > 0 && now >= rateLimitedUntil) {
        rateLimitedUntil = 0;
        setStatus(currentStatus());
      }
    }, 1000);
    return () => {
      window.removeEventListener(STATUS_EVENT, onStatus);
      clearInterval(id);
    };
  }, []);

  return status;
}
