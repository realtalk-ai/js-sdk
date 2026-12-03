import type {
  Annotation,
  AnnotationItem,
  BackendMessage,
  ClientEvent,
  Message,
  MessageMetadata,
  SubTask,
  TimelineItem,
  ToolCall,
  ToolResult,
  ConversationEvent,
  Protocol,
  UserMessageLatencies,
  AssistantMessageLatencies,
} from "./types.js";
import { logger } from "./logger.js";

// --- EventEmitter ---

type EventCallback = (...args: unknown[]) => void;

interface OnceCallback extends EventCallback {
  _original?: EventCallback;
}

export class EventEmitter<
  T extends Record<string, unknown[]> = Record<string, unknown[]>,
> {
  private listeners: Map<string, Set<EventCallback>> = new Map();

  on<K extends keyof T & string>(
    event: K,
    callback: (...args: T[K]) => void,
  ): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback as EventCallback);
  }

  once<K extends keyof T & string>(
    event: K,
    callback: (...args: T[K]) => void,
  ): void {
    const wrapped: OnceCallback = (...args: unknown[]) => {
      this.listeners.get(event)?.delete(wrapped);
      (callback as EventCallback)(...args);
    };
    wrapped._original = callback as EventCallback;
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(wrapped);
  }

  off<K extends keyof T & string>(
    event: K,
    callback: (...args: T[K]) => void,
  ): void {
    const listeners = this.listeners.get(event);
    if (!listeners) return;
    for (const listener of listeners) {
      if (
        listener === callback ||
        (listener as OnceCallback)._original === callback
      ) {
        listeners.delete(listener);
        return;
      }
    }
  }

  emit<K extends keyof T & string>(event: K, ...args: T[K]): void {
    this.listeners.get(event)?.forEach((callback) => {
      try {
        callback(...args);
      } catch (error) {
        console.error("[realtalk] unhandled_listener_error", { event, error });
      }
    });
  }

  removeAllListeners(event?: keyof T & string): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }
}

// --- Message normalization ---

function normalizeLatencies(
  raw: Record<string, number>,
): UserMessageLatencies | AssistantMessageLatencies {
  if ("transcription_ms" in raw) {
    return { transcriptionMs: raw.transcription_ms };
  }
  return {
    feedbackLatencyMs: raw.feedback_latency_ms,
    answerLatencyMs: raw.answer_latency_ms,
    firstSentenceLlmMs: raw.first_sentence_llm_ms,
    firstSentenceTtsMs: raw.first_sentence_tts_ms,
    userSilenceToSpeechMs: raw.user_silence_to_speech_ms,
  };
}

function normalizeMetadata(
  raw: BackendMessage["metadata"],
): MessageMetadata | undefined {
  if (!raw) return undefined;
  return {
    type: raw.type,
    interrupted: raw.interrupted,
    intent: raw.intent,
    ragDocumentsUsed: raw.rag_documents_used,
    toolCalls: raw.tool_calls?.map(
      (tc): ToolCall => ({
        id: tc.id,
        function: tc.function,
      }),
    ),
    toolResults: raw.tool_results?.map(
      (tr): ToolResult => ({
        toolCallId: tr.tool_call_id,
        type: tr.type,
        role: tr.role,
        name: tr.name,
        content: tr.content,
      }),
    ),
    latencies: raw.latencies ? normalizeLatencies(raw.latencies) : undefined,
    subTasks: raw.sub_tasks?.map(
      (sq): SubTask => ({
        id: sq.id,
        name: sq.name,
        type: sq.type,
        context: sq.context,
        status: sq.status,
      }),
    ),
  };
}

export const normalizeMessage = (raw: BackendMessage): Message => ({
  id: raw.id,
  role: raw.sender === "Agent" ? "agent" : "user",
  text: raw.text,
  createdAt: raw.timestamp,
  metadata: normalizeMetadata(raw.metadata),
  hasBeenAnswered: raw.has_been_answered,
  shouldBeAnswered: raw.should_be_answered,
});

export const sortChronological = <T extends { createdAt: string }>(
  items: T[],
): T[] =>
  [...items].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

// --- Annotation normalization ---

function normalizeAnnotation(
  metadata: BackendMessage["metadata"],
): Annotation | null {
  switch (metadata?.kind) {
    case "handoff_requested":
      return { kind: "handoff_requested" };
    case "human_agent_joined":
      return {
        kind: "human_agent_joined",
        humanAgentName: metadata.human_agent_name ?? null,
      };
    case "inactivity_warning":
      return {
        kind: "inactivity_warning",
        closesInMinutes: metadata.closes_in_minutes ?? null,
      };
    default:
      return null;
  }
}

export const normalizeAnnotationMessage = (
  raw: BackendMessage,
): AnnotationItem | null => {
  const annotation = normalizeAnnotation(raw.metadata);
  if (!annotation) {
    logger.info("unknown_annotation_kind_skipped", {
      id: raw.id,
      kind: raw.metadata?.kind,
    });
    return null;
  }
  return { id: raw.id, createdAt: raw.timestamp, annotation };
};

const isAnnotationRow = (row: BackendMessage): boolean =>
  row.role === "annotation";

export const splitBackendMessages = (
  raw: BackendMessage[],
): { messages: Message[]; annotations: AnnotationItem[] } => ({
  messages: sortChronological(
    raw.filter((row) => !isAnnotationRow(row)).map(normalizeMessage),
  ),
  annotations: sortChronological(
    raw
      .filter(isAnnotationRow)
      .map(normalizeAnnotationMessage)
      .filter((item): item is AnnotationItem => item !== null),
  ),
});

// Sorts only the annotations and merges them in, so messages keep the
// order they are passed in, such as the order they arrived in.
export function buildTimeline(
  messages: Message[],
  annotations: AnnotationItem[],
): TimelineItem[] {
  const sortedAnnotations = sortChronological(annotations);
  const timeline: TimelineItem[] = [];
  let next = 0;
  for (const message of messages) {
    const messageTime = new Date(message.createdAt).getTime();
    while (
      next < sortedAnnotations.length &&
      new Date(sortedAnnotations[next].createdAt).getTime() < messageTime
    ) {
      timeline.push({
        type: "annotation",
        annotation: sortedAnnotations[next],
      });
      next++;
    }
    timeline.push({ type: "message", message });
  }
  for (const annotation of sortedAnnotations.slice(next)) {
    timeline.push({ type: "annotation", annotation });
  }
  return timeline;
}

// --- Event conversion ---

const CLIENT_TO_WIRE_TYPES: Record<string, string> = {
  message: "web_message",
};

const V2_NAME_BY_CLIENT_TYPE: Record<string, string> = {
  start: "conversation.start",
  message: "message.create",
  end_conversation: "conversation.end",
  hangup: "conversation.end",
  dtmf: "dtmf.press",
  set_conversation_mode: "conversation_mode.update",
  subscribe_audio: "audio.subscribe",
  unsubscribe_audio: "audio.unsubscribe",
  audio_clip_started: "audio_clip.started",
  audio_clip_ended: "audio_clip.ended",
};

const SDK_TYPE_BY_V2_NAME: Record<string, string> = {
  "message.history": "existing_messages",
  "message.created": "message_created",
  "message.updated": "message_updated",
  "annotation.created": "annotation_created",
  "vad.changed": "vad",
  "audio.clear": "clear",
  "conversation_mode.updated": "conversation_mode",
  "conversation.status": "conversation_status",
  "call.transfer": "blind_transfer",
};

function convertEventForProtocolV2(
  event: ClientEvent,
): Record<string, unknown> {
  const { event: legacyType, ...rest } = event as Record<string, unknown>;
  const type = (rest.type ?? legacyType) as string;
  return { ...rest, type: V2_NAME_BY_CLIENT_TYPE[type] ?? type };
}

export function convertEventForTransport(
  event: ClientEvent,
  protocol: Protocol = 1,
): Record<string, unknown> {
  if (protocol === 2) {
    return convertEventForProtocolV2(event);
  }
  if ("type" in event && CLIENT_TO_WIRE_TYPES[event.type]) {
    return { ...event, type: CLIENT_TO_WIRE_TYPES[event.type] };
  }
  return event;
}

export function eventTypeFromTransport(
  type: string,
  protocol: Protocol = 1,
): string {
  if (protocol === 2) {
    return SDK_TYPE_BY_V2_NAME[type] ?? type;
  }
  return type;
}

export function convertEventForSDK(
  raw: Record<string, unknown>,
): ConversationEvent | null {
  switch (raw.type) {
    case "existing_messages": {
      const { messages, annotations } = splitBackendMessages(
        raw.data as BackendMessage[],
      );
      return { type: "existing_messages", data: messages, annotations };
    }
    case "message_created":
      return {
        type: "message_created",
        data: normalizeMessage(raw.data as BackendMessage),
      };
    case "message_updated":
      return {
        type: "message_updated",
        data: normalizeMessage(raw.data as BackendMessage),
      };
    case "annotation_created": {
      const item = normalizeAnnotationMessage(raw.data as BackendMessage);
      if (!item) return null;
      return { type: "annotation_created", data: item };
    }
    default:
      return raw as ConversationEvent;
  }
}
