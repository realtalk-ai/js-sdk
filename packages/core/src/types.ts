export type ConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting";

export type ConversationStatus =
  | "not_started"
  | "active"
  | "paused"
  | "finished";

export interface ConversationMode {
  userAudio: boolean;
  agentAudio: boolean;
}

export interface ToolCall {
  id: string;
  function: {
    name: string;
    arguments: string;
  };
}

export type DTMFDigit =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "*"
  | "#"
  | "A"
  | "B"
  | "C"
  | "D";

export interface ToolResult {
  toolCallId: string;
  type: string;
  role: string;
  name: string;
  content: string;
}

export type SubTaskStatus = "pending" | "completed";

export interface SubTask {
  id: string;
  name: string;
  type: string;
  context: Record<string, unknown>;
  status: SubTaskStatus;
}

export interface UserMessageLatencies {
  transcriptionMs?: number;
}

export interface AssistantMessageLatencies {
  feedbackLatencyMs?: number;
  answerLatencyMs?: number;
  firstSentenceLlmMs?: number;
  firstSentenceTtsMs?: number;
  userSilenceToSpeechMs?: number;
}

export interface MessageMetadata {
  type?: string;
  interrupted?: boolean;
  intent?: string;
  ragDocumentsUsed?: string[];
  toolCalls?: ToolCall[];
  toolResults?: ToolResult[];
  latencies?: UserMessageLatencies | AssistantMessageLatencies;
  subTasks?: SubTask[];
}

export interface Message {
  id: string;
  role: "user" | "agent";
  text: string;
  createdAt: string;
  metadata?: MessageMetadata;
  hasBeenAnswered?: boolean;
  shouldBeAnswered?: boolean;
}

export interface BackendMessage {
  id: string;
  sender: "Agent" | "User";
  role?: "user" | "assistant" | "annotation";
  text: string;
  timestamp: string;
  metadata?: {
    type?: string;
    kind?: string;
    human_agent_name?: string | null;
    closes_in_minutes?: number | null;
    interrupted?: boolean;
    intent?: string;
    rag_documents_used?: string[];
    tool_calls?: Array<{
      id: string;
      function: { name: string; arguments: string };
    }>;
    tool_results?: Array<{
      tool_call_id: string;
      type: string;
      role: string;
      name: string;
      content: string;
    }>;
    latencies?: Record<string, number>;
    sub_tasks?: Array<{
      id: string;
      name: string;
      type: string;
      context: Record<string, unknown>;
      status: SubTaskStatus;
    }>;
  };
  has_been_answered?: boolean;
  should_be_answered?: boolean;
}

export type Annotation =
  | { kind: "handoff_requested" }
  | { kind: "human_agent_joined"; humanAgentName: string | null }
  | { kind: "inactivity_warning"; closesInMinutes: number | null };

export interface AnnotationItem {
  id: string;
  createdAt: string;
  annotation: Annotation;
}

export type TimelineItem =
  | { type: "message"; message: Message }
  | { type: "annotation"; annotation: AnnotationItem };

export interface SessionToken {
  token: string;
  agent_id?: string;
  conversation_id?: string;
  expires_at?: string;
}

export type TokenResponse = string | { token: string; conversationId?: string };

export interface TokenRequest {
  conversationId?: string;
}

export type GetToken = (request: TokenRequest) => Promise<TokenResponse>;

export type VadState = "speech" | "silence";

export type AgentState = "idle" | "thinking" | "speaking";

export type UserState = "idle" | "speaking";

export type AudioSource = "agent" | "user";

export type Protocol = 1 | 2;

export type ServerConversationStatus = "ongoing" | "idle" | "ended";

export interface ConversationError {
  error: Error;
  fatal: boolean;
  timestamp: number;
}

export const EventType = {
  ExistingMessages: "existing_messages",
  MessageCreated: "message_created",
  MessageUpdated: "message_updated",
  AnnotationCreated: "annotation_created",
  Vad: "vad",
  Clear: "clear",
  ConversationFinished: "conversation_finished",
  ConversationStatus: "conversation_status",
  ConversationMode: "conversation_mode",
  Close: "close",
  Error: "error",
} as const;

export type EventTypeValue = (typeof EventType)[keyof typeof EventType];

export type ClientEvent =
  | { type: "message"; data: string }
  | { type: "hangup"; data?: Record<string, unknown> }
  | { type: "end_conversation"; data?: Record<string, unknown> }
  | { type: "start"; agent_id?: string }
  | { type: "dtmf"; data: DTMFDigit }
  | { event: "dtmf"; data: DTMFDigit }
  | {
      type: "set_conversation_mode";
      data: { user_audio: boolean; agent_audio: boolean };
    }
  | { type: string; [key: string]: unknown };

export type ConversationEvent =
  | {
      type: "existing_messages";
      data: Message[];
      annotations: AnnotationItem[];
    }
  | { type: "message_created"; data: Message }
  | { type: "message_updated"; data: Message }
  | { type: "annotation_created"; data: AnnotationItem }
  | { type: "vad"; data: { state: VadState } }
  | { type: "clear" }
  | { type: "conversation_finished" }
  | {
      type: "conversation_status";
      data: { status: ServerConversationStatus };
    }
  | {
      type: "conversation_mode";
      data: { user_audio: boolean; agent_audio: boolean };
    }
  | { type: "close"; code: number; reason: string }
  | { type: "error"; message?: string };
