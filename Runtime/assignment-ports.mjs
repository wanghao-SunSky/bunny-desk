import { PassThrough } from "node:stream";
import {
  assignmentTransitions as T,
  SKIP,
  RespDataType,
} from "./upstream/assignments.js";

// Feed each subscriber independently. Upstream owns admission, activity, status
// projections and reporting, while external CLIs emit a single stream per turn.
export function sessionEvents() {
  const sinks = new Set();
  const streams = new Map();
  return {
    events: {
      subscribe(subscriber) {
        sinks.add(subscriber);
        return () => sinks.delete(subscriber);
      },
    },
    stream: {
      reserve(id) {
        const source = new PassThrough({ objectMode: true });
        streams.set(id, source);
        return {
          source,
          close() {
            if (streams.get(id) === source) streams.delete(id);
            source.end();
          },
        };
      },
    },
    update(id, text) {
      streams.get(id)?.write({
        kind: "runtime-event",
        data: JSON.stringify({
          type: RespDataType.AgentMessageChunk,
          agent_message_chunk: { msg_id: text, msg_content: text },
        }),
      });
    },
    emit(type, t) {
      const event = {
        type,
        timestamp: Date.now(),
        payload: {
          sessionId: t.id,
          turnId: t.turn,
          agentName: t.config.agent,
          error: type === "session.error" ? t.progress : undefined,
        },
      };
      for (const s of sinks) s.next(event);
    },
  };
}

// Persist the same transitions as the upstream assignment repository in the
// existing desk database. The transport receipts are independent of the UI.
export function taskRepository(state, persist) {
  const get = (id) => state.assignments[id];
  const apply = (id, transition) => {
    const next = transition(get(id));
    if (next === SKIP) return false;
    if (next) state.assignments[id] = next;
    else delete state.assignments[id];
    return true;
  };
  return {
    get,
    assignerOf: (id) => get(id)?.assignerAgentName,
    list: async (f = {}) =>
      Object.entries(state.assignments)
        .filter(
          ([id, a]) =>
            (!f.request ||
              (a.requestId === f.request.requestId &&
                (a.requestAssignerSessionId ?? a.assignerSessionId) ===
                  f.request.assignerSessionId)) &&
            (!f.assignerAgentName ||
              a.assignerAgentName === f.assignerAgentName) &&
            (!f.pendingStart || a.pendingStart) &&
            (!f.reviewSessionId || a.review?.sessionId === f.reviewSessionId) &&
            (f.archived === undefined ||
              !!state.sessions[id]?.archived === f.archived),
        )
        .map(([sessionId, assignment]) => ({ sessionId, assignment })),
    openInSpace(id, data, ref) {
      apply(id, T.open(id, data));
      state.sessions[id].ref = ref;
    },
    clearPendingStart: (id) => apply(id, T.clearPendingStart()),
    reopen: (id, startedAt) => apply(id, T.reopen(startedAt)),
    reassign: (id, data) => apply(id, T.reassign(data)),
    restore: (id, applied, previous) => apply(id, T.restore(applied, previous)),
    close: (id, completion) => apply(id, T.close(completion)),
    finishReview: (id, input) => apply(id, T.finishReview(input)),
    resumeReview: (id, turnId) => apply(id, T.resumeReview(turnId)),
    appendEvent(id, event) {
      const session = state.sessions[id];
      if (!session) return false;
      const events = (session.events ??= []);
      if (
        event.dedupeKey &&
        events.some((e) => e.dedupeKey === event.dedupeKey)
      )
        return false;
      events.push({ ...event, time: Date.now() });
      return true;
    },
    recordReport(id, expected, event) {
      const task = state.tasks.find((t) => t.id === id);
      if (!task || !event.reportKey.startsWith(id + ":" + task.turn + ":"))
        return false;
      if (!apply(id, T.recordReport(expected, event))) return false;
      if (task.state === "done" && task.verifiedTurn === task.turn) {
        apply(
          id,
          T.finishReview({
            completion: {
              state: "completed",
              at: task.finishedAt,
              by: "assigner",
              reason: "review_passed",
              artifacts: task.files,
              deliverables:
                task.files.length > 1 ? task.files.slice(1) : task.files,
            },
          }),
        );
      }
      persist();
      return true;
    },
  };
}
