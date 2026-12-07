import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  type MockInstance,
} from "vitest";
import {
  render,
  screen,
  fireEvent,
  act,
  cleanup,
  within,
} from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import {
  buildTimeline,
  type AgentState,
  type AnnotationItem,
  type ConnectionStatus,
  type ConversationStatus,
  type Message,
  type TimelineItem,
} from "@realtalk-ai/core";
import type { UseConversationOptions } from "@realtalk-ai/react";
import { EmbedApp } from "../src/EmbedApp.js";
import { ResumeRejectedError } from "../src/session.js";
import { HUMAN_AGENT_JOINED_SOUND, MESSAGE_SOUND } from "../src/sounds.js";
import packageJson from "../package.json";

type EmbedAppProps = ComponentProps<typeof EmbedApp>;

const AGENT_ID = "agent-1";
const IDLE_PAUSE_SECONDS = 30;
const IDLE_END_SECONDS = 300;
const HANDOFF_REQUESTED: AnnotationItem = {
  id: "a1",
  createdAt: "2024-01-01T00:00:15Z",
  annotation: { kind: "handoff_requested" },
};
const HUMAN_AGENT_JOINED: AnnotationItem = {
  id: "a2",
  createdAt: "2024-01-01T00:01:00Z",
  annotation: { kind: "human_agent_joined", humanAgentName: "Filip" },
};
const INACTIVITY_WARNING: AnnotationItem = {
  id: "a3",
  createdAt: "2024-01-01T00:10:00Z",
  annotation: { kind: "inactivity_warning" },
};

const conversation = {
  conversationId: null as string | null,
  status: "not_started" as ConversationStatus,
  connectionStatus: "disconnected" as ConnectionStatus,
  messages: [] as Message[],
  annotations: [] as AnnotationItem[],
  get timeline(): TimelineItem[] {
    return buildTimeline(this.messages, this.annotations);
  },
  agentState: "idle" as AgentState,
  userState: "idle" as const,
  mode: { userAudio: false, agentAudio: false },
  isMicEnabled: false,
  isAudioMuted: false,
  startConversation: vi.fn(),
  endConversation: vi.fn(),
  clearMessages: vi.fn(),
  sendMessage: vi.fn(() => true),
  setMode: vi.fn(),
  setVolume: vi.fn(),
  enableMic: vi.fn(),
  disableMic: vi.fn(),
  toggleAudio: vi.fn(),
};

const providerProps = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
}));

const conversationOptions = vi.hoisted(() => ({
  current: {} as UseConversationOptions,
}));

vi.mock("@realtalk-ai/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@realtalk-ai/react")>();
  return {
    Markdown: actual.Markdown,
    RealTalkProvider: ({
      children,
      ...props
    }: {
      children: ReactNode;
    } & Record<string, unknown>) => {
      providerProps.current = props;
      return children;
    },
    useConversation: (options: UseConversationOptions) => {
      conversationOptions.current = options;
      return conversation;
    },
  };
});

const soundPlayer = vi.hoisted(() => ({
  unlock: vi.fn(),
  isUnlocked: vi.fn(() => false),
  play: vi.fn(() => Promise.resolve()),
  close: vi.fn(),
}));

vi.mock("../src/sound-player.js", () => ({
  createSoundPlayer: () => soundPlayer,
}));

function message(
  id: string,
  text: string,
  createdAt = "2024-01-01T00:00:00Z",
): Message {
  return { id, role: "agent", text, createdAt };
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

function mockFetch({ voiceEnabled = true } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      if (url.includes("/embed-configs/")) {
        return Promise.resolve(
          jsonResponse({
            display_name: "Support",
            greeting: "Hi there!",
            idle_pause_seconds: IDLE_PAUSE_SECONDS,
            idle_end_seconds: IDLE_END_SECONDS,
            voice_enabled: voiceEnabled,
          }),
        );
      }
      return Promise.resolve(
        jsonResponse({ token: "token", conversation_id: "conv-1" }),
      );
    }),
  );
}

function widget(props: Partial<EmbedAppProps> = {}) {
  return (
    <EmbedApp
      agentId={AGENT_ID}
      serverUrl="https://api.example.com"
      {...props}
    />
  );
}

function withConnection(
  patch: Partial<typeof conversation>,
): Partial<typeof conversation> {
  const isActiveWithoutStatus =
    patch.status === "active" && patch.connectionStatus === undefined;
  return isActiveWithoutStatus
    ? { ...patch, connectionStatus: "connected" }
    : patch;
}

async function renderWidget(
  patch: Partial<typeof conversation> = {},
  props: Partial<EmbedAppProps> = {},
) {
  Object.assign(conversation, withConnection(patch));
  const rendered = render(widget(props));
  await screen.findByRole("button", { name: /Open chat/ });

  const update = (next: Partial<typeof conversation>) => {
    Object.assign(conversation, withConnection(next));
    rendered.rerender(widget(props));
  };

  return { ...rendered, update };
}

function openPanel() {
  fireEvent.click(screen.getByRole("button", { name: /Open chat/ }));
}

function openHeaderMenu() {
  fireEvent.click(screen.getByRole("button", { name: "More" }));
}

function voiceToggle(name: RegExp): HTMLElement {
  return screen.getByRole("menuitemcheckbox", { name });
}

function endConversation() {
  fireEvent.click(screen.getByRole("button", { name: "End conversation" }));
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "End" }),
  );
}

function launcherLabel(): string | null {
  return screen
    .getByRole("button", { name: /Open chat/ })
    .getAttribute("aria-label");
}

function receiveMessage(message: Message) {
  conversationOptions.current.onMessage?.(message);
}

function receiveAnnotation(item: AnnotationItem) {
  conversationOptions.current.onAnnotation?.(item);
}

describe("EmbedApp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mockFetch();
    Object.assign(conversation, {
      conversationId: null,
      status: "not_started",
      connectionStatus: "disconnected",
      messages: [],
      annotations: [],
      agentState: "idle",
      isMicEnabled: false,
      isAudioMuted: false,
      mode: { userAudio: false, agentAudio: false },
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("connects as the embed SDK with its package version", async () => {
    await renderWidget();

    expect(providerProps.current.sdkInfo).toEqual({
      name: "embed",
      version: packageJson.version,
      context: "embed_widget",
    });
  });

  describe("launcher", () => {
    it("shows no dot before a conversation has started", async () => {
      await renderWidget();

      expect(launcherLabel()).toBe("Open chat");
    });

    it("shows a dot while a conversation is active or paused", async () => {
      const { update } = await renderWidget();

      update({ status: "active" });
      expect(launcherLabel()).toBe("Open chat, conversation in progress");

      update({ status: "paused" });
      expect(launcherLabel()).toBe("Open chat, conversation in progress");
    });

    it("shows no dot once the conversation is finished", async () => {
      await renderWidget({
        status: "finished",
        messages: [message("m1", "Bye")],
      });

      expect(launcherLabel()).toBe("Open chat");
    });

    it("counts the agent messages that arrive while the widget is minimized", async () => {
      const seen = message("m1", "Hello", "2024-01-01T00:00:00Z");
      const { update } = await renderWidget({
        status: "active",
        conversationId: "conv-1",
        messages: [seen],
      });

      update({
        messages: [
          seen,
          message("m2", "Are you there?", "2024-01-01T00:01:00Z"),
          {
            ...message("m3", "Yes", "2024-01-01T00:02:00Z"),
            role: "user",
          },
        ],
      });
      expect(launcherLabel()).toBe("Open chat, 1 new message");
      expect(screen.getByText("1")).toBeTruthy();
    });

    it("counts the agent replies that came while the page was closed", async () => {
      sessionStorage.setItem(
        "realtalk-embed:last-seen:conv-1",
        String(Date.parse("2024-01-01T00:00:00Z")),
      );

      await renderWidget({
        status: "active",
        conversationId: "conv-1",
        messages: [
          message("m1", "Hello", "2024-01-01T00:00:00Z"),
          message("m2", "A colleague will answer", "2024-01-01T00:01:00Z"),
          message("m3", "Hi, I'm Filip", "2024-01-01T00:02:00Z"),
        ],
      });

      expect(launcherLabel()).toBe("Open chat, 2 new messages");
    });

    it("shows no new messages after a reload when the visitor had seen them all", async () => {
      sessionStorage.setItem(
        "realtalk-embed:last-seen:conv-1",
        String(Date.parse("2024-01-01T00:01:00Z")),
      );

      await renderWidget({
        status: "active",
        conversationId: "conv-1",
        messages: [
          message("m1", "Hello", "2024-01-01T00:00:00Z"),
          message("m2", "Hi, I'm Filip", "2024-01-01T00:01:00Z"),
        ],
      });

      expect(launcherLabel()).toBe("Open chat, conversation in progress");
    });

    it("treats the history as seen when nothing was seen before", async () => {
      await renderWidget({
        status: "active",
        conversationId: "conv-1",
        messages: [message("m1", "Hello", "2024-01-01T00:00:00Z")],
      });

      expect(launcherLabel()).toBe("Open chat, conversation in progress");
    });

    it("clears the new messages once the widget is opened", async () => {
      const seen = message("m1", "Hello", "2024-01-01T00:00:00Z");
      const { update } = await renderWidget({
        status: "active",
        conversationId: "conv-1",
        messages: [seen],
      });
      update({
        messages: [seen, message("m2", "Hi", "2024-01-01T00:01:00Z")],
      });
      expect(launcherLabel()).toBe("Open chat, 1 new message");

      openPanel();
      fireEvent.click(screen.getByRole("button", { name: "Minimize chat" }));

      expect(launcherLabel()).toBe("Open chat, conversation in progress");
    });
  });

  describe("losing the connection", () => {
    const textarea = () =>
      screen.getByPlaceholderText("Type a message…") as HTMLTextAreaElement;

    it("shows that it is reconnecting above the input and disables the input until the connection is back", async () => {
      const { update } = await renderWidget({
        status: "active",
        connectionStatus: "reconnecting",
      });
      openPanel();
      fireEvent.change(textarea(), { target: { value: "Hej" } });

      expect(screen.getByRole("status").textContent).toContain("Reconnecting…");
      expect(textarea().disabled).toBe(true);

      update({ connectionStatus: "connected" });

      expect(screen.queryByRole("status")).toBeNull();
      expect(textarea().disabled).toBe(false);
    });

    it("says the visitor is offline and disables the input until the internet is back", async () => {
      const onLine = vi
        .spyOn(navigator, "onLine", "get")
        .mockReturnValue(false);
      await renderWidget({ status: "active" });
      act(() => {
        window.dispatchEvent(new Event("offline"));
      });
      openPanel();

      expect(screen.getByRole("status").textContent).toContain(
        "You're offline. Check your connection",
      );
      expect(screen.getByText("Offline")).toBeTruthy();
      expect(textarea().disabled).toBe(true);

      onLine.mockReturnValue(true);
      act(() => {
        window.dispatchEvent(new Event("online"));
      });

      expect(screen.queryByRole("status")).toBeNull();
      expect(textarea().disabled).toBe(false);
      onLine.mockRestore();
    });

    it("keeps the message in the input when it could not be sent", async () => {
      await renderWidget({ status: "active" });
      openPanel();
      conversation.sendMessage.mockReturnValueOnce(false);

      fireEvent.change(textarea(), { target: { value: "Hej" } });
      fireEvent.submit(textarea().closest("form") as HTMLFormElement);

      expect(
        await screen.findByText("Your message was not sent. Please try again."),
      ).toBeTruthy();
      expect(textarea().value).toBe("Hej");
    });
  });

  describe("loading the config", () => {
    const configBody = {
      display_name: "Support",
      greeting: "Hi there!",
      idle_pause_seconds: IDLE_PAUSE_SECONDS,
      idle_end_seconds: IDLE_END_SECONDS,
      voice_enabled: true,
    };

    function mockConfigResponses(responses: Array<number | "network error">) {
      vi.mocked(fetch).mockImplementation((url) => {
        if (!String(url).includes("/embed-configs/")) {
          return Promise.resolve(
            jsonResponse({ token: "token", conversation_id: "conv-1" }),
          );
        }
        const next = responses.shift() ?? 200;
        if (next === "network error") {
          return Promise.reject(new TypeError("Failed to fetch"));
        }
        return Promise.resolve(
          new Response(JSON.stringify(configBody), { status: next }),
        );
      });
    }

    const configRequests = () =>
      vi
        .mocked(fetch)
        .mock.calls.filter(([url]) => String(url).includes("/embed-configs/"));
    const launcher = () => screen.queryByRole("button", { name: /Open chat/ });

    it("shows the widget once the config loads after the server failed temporarily", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      mockConfigResponses([503, "network error", 200]);

      render(widget());
      await act(async () => {
        await vi.advanceTimersByTimeAsync(100);
      });
      expect(launcher()).toBeNull();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });
      expect(launcher()).not.toBeNull();
      expect(configRequests()).toHaveLength(3);
    });

    it("stays hidden without retrying when the widget is not allowed on this site", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      mockConfigResponses([404]);

      render(widget());
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000);
      });

      expect(launcher()).toBeNull();
      expect(configRequests()).toHaveLength(1);
    });

    it("loads the config when the browser comes back online after it gave up", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const responses: Array<number | "network error"> = Array(500).fill(503);
      mockConfigResponses(responses);

      render(widget());
      await act(async () => {
        await vi.advanceTimersByTimeAsync(6 * 60_000);
      });
      expect(launcher()).toBeNull();
      const requestsWhenGivingUp = configRequests().length;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000);
      });
      expect(configRequests()).toHaveLength(requestsWhenGivingUp);

      responses.splice(0, responses.length);
      await act(async () => {
        fireEvent(window, new Event("online"));
        await vi.advanceTimersByTimeAsync(100);
      });
      expect(launcher()).not.toBeNull();
    });
  });

  describe("resume", () => {
    const STORAGE_KEY = `realtalk-embed:conversation:${AGENT_ID}`;

    it("resumes a stored conversation when the page loads, before the widget is opened", async () => {
      sessionStorage.setItem(STORAGE_KEY, "conv-1");

      await renderWidget();

      expect(conversation.startConversation).toHaveBeenCalledWith(
        expect.objectContaining({ agentId: AGENT_ID }),
      );
    });

    it("does not start a conversation on page load when none is stored", async () => {
      await renderWidget();

      expect(conversation.startConversation).not.toHaveBeenCalled();
    });

    describe("after the connection was given up", () => {
      let visibilityState: MockInstance<() => DocumentVisibilityState>;

      function setTabVisibility(state: DocumentVisibilityState) {
        visibilityState.mockReturnValue(state);
        fireEvent(document, new Event("visibilitychange"));
      }

      beforeEach(() => {
        visibilityState = vi
          .spyOn(document, "visibilityState", "get")
          .mockReturnValue("visible");
      });

      async function renderWithGivenUpConnection() {
        sessionStorage.setItem(STORAGE_KEY, "conv-1");
        const rendered = await renderWidget();
        await vi.waitFor(() =>
          expect(conversation.startConversation).toHaveBeenCalledTimes(1),
        );
        await act(async () => {});
        return rendered;
      }

      afterEach(() => {
        visibilityState.mockRestore();
      });

      it("resumes the stored conversation again when the browser is back online", async () => {
        await renderWithGivenUpConnection();

        await act(async () => {
          fireEvent(window, new Event("online"));
        });

        expect(conversation.startConversation).toHaveBeenCalledTimes(2);
      });

      it("resumes the stored conversation again when the tab becomes visible, not when it is hidden", async () => {
        await renderWithGivenUpConnection();

        await act(async () => {
          setTabVisibility("hidden");
        });
        expect(conversation.startConversation).toHaveBeenCalledTimes(1);

        await act(async () => {
          setTabVisibility("visible");
        });
        expect(conversation.startConversation).toHaveBeenCalledTimes(2);
      });

      it("resumes once when the browser comes online and the tab becomes visible together", async () => {
        await renderWithGivenUpConnection();
        let finishResume!: () => void;
        conversation.startConversation.mockImplementationOnce(
          () => new Promise<void>((resolve) => (finishResume = resolve)),
        );

        await act(async () => {
          fireEvent(window, new Event("online"));
          setTabVisibility("visible");
        });
        expect(conversation.startConversation).toHaveBeenCalledTimes(2);

        await act(async () => {
          finishResume();
        });
      });

      it("does not resume while the visitor's own start is still in progress", async () => {
        await renderWithGivenUpConnection();
        let finishStart!: () => void;
        conversation.startConversation.mockImplementationOnce(
          () => new Promise<void>((resolve) => (finishStart = resolve)),
        );
        openPanel();
        const textarea = screen.getByPlaceholderText("Type a message…");
        fireEvent.change(textarea, { target: { value: "Hej" } });
        fireEvent.submit(textarea.closest("form") as HTMLFormElement);
        await vi.waitFor(() =>
          expect(conversation.startConversation).toHaveBeenCalledTimes(2),
        );

        await act(async () => {
          fireEvent(window, new Event("online"));
        });
        expect(conversation.startConversation).toHaveBeenCalledTimes(2);

        await act(async () => {
          finishStart();
        });
      });

      it("leaves a connected conversation alone when the browser is back online", async () => {
        const { update } = await renderWithGivenUpConnection();
        update({ status: "active" });

        await act(async () => {
          fireEvent(window, new Event("online"));
        });

        expect(conversation.startConversation).toHaveBeenCalledTimes(1);
      });
    });

    it("forgets a conversation that can no longer be resumed instead of starting a new one", async () => {
      sessionStorage.setItem(STORAGE_KEY, "conv-old");
      const fetchMock = vi.mocked(fetch);
      fetchMock.mockImplementation((url) =>
        Promise.resolve(
          String(url).includes("/embed-configs/")
            ? jsonResponse({
                display_name: "Support",
                greeting: "Hi there!",
                idle_pause_seconds: IDLE_PAUSE_SECONDS,
                idle_end_seconds: IDLE_END_SECONDS,
                voice_enabled: true,
              })
            : new Response("{}", { status: 403 }),
        ),
      );
      conversation.startConversation.mockImplementationOnce(async () => {
        await (providerProps.current.getToken as () => Promise<unknown>)();
      });

      await renderWidget();
      openPanel();

      expect(
        await screen.findByText(/Your previous conversation ended/),
      ).toBeTruthy();
      const sessionMints = fetchMock.mock.calls.filter(([url]) =>
        String(url).includes("/embed-sessions/"),
      );
      expect(sessionMints).toHaveLength(1);
      expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    function mockMintResponses(statuses: number[], conversationId: string) {
      vi.mocked(fetch).mockImplementation((url) => {
        if (String(url).includes("/embed-configs/")) {
          return Promise.resolve(
            jsonResponse({
              display_name: "Support",
              greeting: "Hi there!",
              idle_pause_seconds: IDLE_PAUSE_SECONDS,
              idle_end_seconds: IDLE_END_SECONDS,
              voice_enabled: true,
            }),
          );
        }
        const status = statuses.shift() ?? 201;
        return Promise.resolve(
          new Response(
            JSON.stringify({ token: "token", conversation_id: conversationId }),
            { status },
          ),
        );
      });
      conversation.startConversation.mockImplementation(async () => {
        await (providerProps.current.getToken as () => Promise<unknown>)();
      });
    }

    const mints = () =>
      vi
        .mocked(fetch)
        .mock.calls.filter(([url]) => String(url).includes("/embed-sessions/"));

    it("starts a new chat when the visitor writes after resuming failed and the stored chat then turns out to have ended", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      sessionStorage.setItem(STORAGE_KEY, "conv-old");
      const statuses = Array<number>(500).fill(429);
      mockMintResponses(statuses, "conv-new");

      await renderWidget();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(6 * 60_000);
      });
      openPanel();
      expect(await screen.findByText(/could not be restored/)).toBeTruthy();
      expect(mints().length).toBeGreaterThan(50);
      statuses.splice(0, statuses.length, 403, 201);

      const textarea = screen.getByPlaceholderText("Type a message…");
      fireEvent.change(textarea, { target: { value: "Hej igen" } });
      fireEvent.submit(textarea.closest("form") as HTMLFormElement);

      expect(
        await screen.findByText(/Your previous conversation ended/),
      ).toBeTruthy();
      expect(conversation.sendMessage).toHaveBeenCalledWith("Hej igen");
      expect(sessionStorage.getItem(STORAGE_KEY)).toBe("conv-new");
    });

    it("retries a temporary failure quietly and shows no notice when a retry succeeds", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      sessionStorage.setItem(STORAGE_KEY, "conv-old");
      mockMintResponses([503, 429, 201], "conv-old");

      await renderWidget();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });

      expect(mints()).toHaveLength(3);
      expect(conversation.startConversation).toHaveBeenCalledTimes(3);
      openPanel();
      expect(screen.queryByText(/could not be restored/)).toBeNull();
      expect(sessionStorage.getItem(STORAGE_KEY)).toBe("conv-old");
    });

    it("shows that it is connecting and does not let the visitor send while it retries", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      sessionStorage.setItem(STORAGE_KEY, "conv-old");
      mockMintResponses(Array<number>(500).fill(503), "conv-old");

      await renderWidget();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(100);
      });
      openPanel();
      const textarea = screen.getByPlaceholderText("Type a message…");
      fireEvent.change(textarea, { target: { value: "Hej" } });
      const sendButton = () =>
        screen.getByRole("button", {
          name: "Send message",
        }) as HTMLButtonElement;

      expect(screen.getByText(/Connecting to your conversation/)).toBeTruthy();
      expect(screen.queryByText("Hi there!")).toBeNull();
      expect(sendButton().disabled).toBe(true);
      fireEvent.submit(textarea.closest("form") as HTMLFormElement);
      expect(conversation.sendMessage).not.toHaveBeenCalled();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(6 * 60_000);
      });
      expect(screen.queryByText(/Connecting to your conversation/)).toBeNull();
      expect(screen.getByText(/could not be restored/)).toBeTruthy();
      expect(sendButton().disabled).toBe(false);
    });

    it("stops retrying when the widget is removed", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      sessionStorage.setItem(STORAGE_KEY, "conv-old");
      mockMintResponses([503, 201], "conv-old");

      const { unmount } = await renderWidget();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(100);
      });
      unmount();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000);
      });

      expect(conversation.startConversation).toHaveBeenCalledTimes(1);
    });

    it("tells the visitor the chat ended when it can no longer be resumed while reconnecting", async () => {
      await renderWidget({ status: "active" });
      openPanel();
      expect(screen.queryByText(/Your previous conversation ended/)).toBeNull();

      act(() => {
        conversationOptions.current.onError?.({
          error: new ResumeRejectedError(403),
          fatal: true,
          timestamp: 0,
        });
      });

      expect(
        await screen.findByText(/Your previous conversation ended/),
      ).toBeTruthy();
    });
  });

  describe("composer", () => {
    it("disables the send button until there is text to send", async () => {
      await renderWidget();
      openPanel();

      const sendButton = screen.getByRole("button", { name: "Send message" });
      const textarea = screen.getByPlaceholderText("Type a message…");
      expect(sendButton.hasAttribute("disabled")).toBe(true);

      fireEvent.change(textarea, { target: { value: "   " } });
      expect(sendButton.hasAttribute("disabled")).toBe(true);

      fireEvent.change(textarea, { target: { value: "Hello" } });
      expect(sendButton.hasAttribute("disabled")).toBe(false);
    });
  });

  describe("voice", () => {
    it("hides the voice controls when the agent has voice disabled", async () => {
      mockFetch({ voiceEnabled: false });
      await renderWidget();
      openPanel();

      expect(
        screen.queryByRole("button", { name: "Enable voice mode" }),
      ).toBeNull();
      openHeaderMenu();
      expect(screen.queryByRole("menuitemcheckbox")).toBeNull();

      const textarea = screen.getByPlaceholderText("Type a message…");
      fireEvent.change(textarea, { target: { value: "Hello" } });
      fireEvent.submit(textarea.closest("form") as HTMLFormElement);
      await vi.waitFor(() =>
        expect(conversation.startConversation).toHaveBeenCalledWith({
          agentId: AGENT_ID,
          mode: { userAudio: false, agentAudio: false },
        }),
      );
    });

    it("hides the voice controls when the snippet disables voice", async () => {
      await renderWidget({}, { voiceDisabled: true });
      openPanel();

      expect(
        screen.queryByRole("button", { name: "Enable voice mode" }),
      ).toBeNull();
      openHeaderMenu();
      expect(screen.queryByRole("menuitemcheckbox")).toBeNull();
    });

    it("turns the mic on without touching the agent audio", async () => {
      await renderWidget();
      openPanel();
      openHeaderMenu();

      fireEvent.click(voiceToggle(/Microphone/));
      const micOnly = { userAudio: true, agentAudio: false };
      await vi.waitFor(() =>
        expect(conversation.startConversation).toHaveBeenCalledWith({
          agentId: AGENT_ID,
          mode: micOnly,
        }),
      );
      expect(conversation.setMode).toHaveBeenCalledWith(micOnly);
      expect(conversation.sendMessage).not.toHaveBeenCalled();
    });

    it("turns the agent audio on without touching the mic", async () => {
      await renderWidget();
      openPanel();
      openHeaderMenu();

      fireEvent.click(voiceToggle(/Audio/));
      expect(voiceToggle(/Audio/).getAttribute("aria-checked")).toBe("true");
      expect(
        screen.getByRole("button", { name: "Disable voice mode" }).classList,
      ).toContain("active");
      expect(conversation.setMode).not.toHaveBeenCalled();

      const textarea = screen.getByPlaceholderText("Type a message…");
      fireEvent.change(textarea, { target: { value: "Hello" } });
      fireEvent.submit(textarea.closest("form") as HTMLFormElement);
      await vi.waitFor(() =>
        expect(conversation.startConversation).toHaveBeenCalledWith({
          agentId: AGENT_ID,
          mode: { userAudio: false, agentAudio: true },
        }),
      );
    });

    it("turns the agent audio off without touching the mic", async () => {
      await renderWidget({
        status: "active",
        isMicEnabled: true,
        mode: { userAudio: true, agentAudio: true },
      });
      openPanel();
      openHeaderMenu();

      fireEvent.click(voiceToggle(/Audio/));
      expect(conversation.setMode).toHaveBeenCalledWith({
        userAudio: true,
        agentAudio: false,
      });
      expect(conversation.toggleAudio).not.toHaveBeenCalled();
      expect(conversation.setVolume).not.toHaveBeenCalled();
    });

    it("turns the mic off without touching the agent audio", async () => {
      await renderWidget({
        status: "active",
        isMicEnabled: true,
        mode: { userAudio: true, agentAudio: true },
      });
      openPanel();
      openHeaderMenu();

      fireEvent.click(voiceToggle(/Microphone/));
      expect(conversation.setMode).toHaveBeenCalledWith({
        userAudio: false,
        agentAudio: true,
      });
    });
  });

  describe("voice toggle", () => {
    it("turns the mic and audio on together and off together", async () => {
      const { update } = await renderWidget();
      openPanel();

      fireEvent.click(
        screen.getByRole("button", { name: "Enable voice mode" }),
      );
      const both = { userAudio: true, agentAudio: true };
      await vi.waitFor(() =>
        expect(conversation.startConversation).toHaveBeenCalledWith({
          agentId: AGENT_ID,
          mode: both,
        }),
      );
      expect(conversation.setMode).toHaveBeenCalledWith(both);

      update({ status: "active", isMicEnabled: true, mode: both });
      const toggle = screen.getByRole("button", { name: "Disable voice mode" });

      fireEvent.click(toggle);
      expect(conversation.setMode).toHaveBeenLastCalledWith({
        userAudio: false,
        agentAudio: false,
      });
    });

    it("turns everything off when only the audio is on", async () => {
      await renderWidget({
        status: "active",
        isMicEnabled: false,
        mode: { userAudio: false, agentAudio: true },
      });
      openPanel();

      const toggle = screen.getByRole("button", { name: "Disable voice mode" });
      fireEvent.click(toggle);
      expect(conversation.setMode).toHaveBeenCalledWith({
        userAudio: false,
        agentAudio: false,
      });
    });
  });

  describe("voice menu", () => {
    it("shows whether the mic and audio are on", async () => {
      const { update } = await renderWidget();
      openPanel();
      expect(screen.queryByRole("menu")).toBeNull();

      openHeaderMenu();
      expect(voiceToggle(/Microphone/).getAttribute("aria-checked")).toBe(
        "false",
      );
      expect(voiceToggle(/Audio/).getAttribute("aria-checked")).toBe("false");

      update({
        status: "active",
        isMicEnabled: true,
        mode: { userAudio: true, agentAudio: true },
      });
      expect(voiceToggle(/Microphone/).getAttribute("aria-checked")).toBe(
        "true",
      );
      expect(voiceToggle(/Audio/).getAttribute("aria-checked")).toBe("true");
    });

    it("closes on Escape and on a click outside the menu", async () => {
      await renderWidget();
      openPanel();

      openHeaderMenu();
      fireEvent.keyDown(document, { key: "Escape" });
      expect(screen.queryByRole("menu")).toBeNull();

      openHeaderMenu();
      fireEvent.pointerDown(screen.getByPlaceholderText("Type a message…"));
      expect(screen.queryByRole("menu")).toBeNull();
    });
  });

  describe("about page", () => {
    it("opens from the header menu and goes back to the chat", async () => {
      await renderWidget();
      openPanel();
      expect(screen.queryByRole("button", { name: "Back to chat" })).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "More" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "About" }));

      const link = screen.getByRole("link", { name: "callrealtalk.com" });
      expect(link.getAttribute("href")).toBe("https://callrealtalk.com");
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener nofollow");
      expect(screen.queryByText("Hi there!")).toBeNull();
      expect(screen.queryByPlaceholderText("Type a message…")).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Back to chat" }));
      expect(screen.queryByRole("button", { name: "Back to chat" })).toBeNull();
      expect(screen.getByText("Hi there!")).toBeTruthy();
      expect(screen.getByPlaceholderText("Type a message…")).toBeTruthy();
    });

    it("offers the chat in the header menu while the page is open", async () => {
      await renderWidget();
      openPanel();

      fireEvent.click(screen.getByRole("button", { name: "More" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "About" }));

      fireEvent.click(screen.getByRole("button", { name: "More" }));
      expect(screen.queryByRole("menuitem", { name: "About" })).toBeNull();
      fireEvent.click(screen.getByRole("menuitem", { name: "Chat" }));
      expect(screen.getByText("Hi there!")).toBeTruthy();
    });

    it("is closed again when the chat is reopened", async () => {
      await renderWidget();
      openPanel();

      fireEvent.click(screen.getByRole("button", { name: "More" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "About" }));
      fireEvent.click(screen.getByRole("button", { name: "Minimize chat" }));
      openPanel();

      expect(screen.queryByRole("button", { name: "Back to chat" })).toBeNull();
      expect(screen.getByText("Hi there!")).toBeTruthy();
    });
  });

  describe("messages", () => {
    it("starts the chat with an AI disclaimer above the greeting", async () => {
      await renderWidget();
      openPanel();

      const disclaimer = screen.getByRole("button", {
        name: "uses AI",
      }).parentElement as HTMLElement;
      expect(disclaimer.textContent).toContain("This chat uses AI.");
      expect(disclaimer.nextElementSibling).toBe(screen.getByText("Hi there!"));
    });

    it("toggles the AI disclaimer tooltip on click and closes it on Escape, blur or a tap outside", async () => {
      await renderWidget();
      openPanel();

      const help = screen.getByRole("button", { name: "uses AI" });
      const tooltip = screen.getByRole("tooltip");
      expect(help.getAttribute("aria-describedby")).toBe(tooltip.id);

      fireEvent.focus(help);
      expect(tooltip.classList).not.toContain("open");

      fireEvent.click(help);
      expect(tooltip.classList).toContain("open");
      fireEvent.click(help);
      expect(tooltip.classList).not.toContain("open");

      fireEvent.click(help);
      expect(tooltip.classList).toContain("open");
      fireEvent.keyDown(document, { key: "Escape" });
      expect(tooltip.classList).not.toContain("open");

      fireEvent.click(help);
      expect(tooltip.classList).toContain("open");
      fireEvent.blur(help);
      expect(tooltip.classList).not.toContain("open");

      fireEvent.click(help);
      expect(tooltip.classList).toContain("open");
      fireEvent.pointerDown(screen.getByPlaceholderText("Type a message…"));
      expect(tooltip.classList).not.toContain("open");
    });

    it("renders agent messages as markdown", async () => {
      await renderWidget({
        status: "active",
        messages: [
          message("m1", "Läs mer på [vår sida](https://example.com/om)."),
        ],
      });
      openPanel();

      const link = screen.getByRole("link", { name: "vår sida" });
      expect(link.getAttribute("href")).toBe("https://example.com/om");
    });

    it("shows user messages as plain text", async () => {
      await renderWidget({
        status: "active",
        messages: [
          {
            ...message("m1", "Se [vår sida](https://example.com/om)"),
            role: "user",
          },
        ],
      });
      openPanel();

      expect(
        screen.getByText("Se [vår sida](https://example.com/om)"),
      ).toBeTruthy();
      expect(screen.queryByRole("link", { name: "vår sida" })).toBeNull();
    });
  });

  describe("ending", () => {
    it("ends an active conversation and keeps the history", async () => {
      const { update } = await renderWidget({
        status: "active",
        messages: [message("m1", "Hello")],
      });
      openPanel();

      endConversation();
      expect(conversation.endConversation).toHaveBeenCalledTimes(1);

      update({ status: "finished" });
      expect(screen.getByText("Conversation ended")).toBeTruthy();
      expect(screen.getByText("Hello")).toBeTruthy();
      expect(
        screen.getByRole("button", { name: "Start new conversation" }),
      ).toBeTruthy();
      expect(screen.queryByPlaceholderText("Type a message…")).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Minimize chat" }));
      expect(launcherLabel()).toBe("Open chat");
    });

    it("ends a paused conversation and forgets its stored id", async () => {
      sessionStorage.setItem(
        `realtalk-embed:conversation:${AGENT_ID}`,
        "conv-1",
      );
      const { update } = await renderWidget({
        status: "paused",
        messages: [message("m1", "Hello")],
      });
      openPanel();

      endConversation();
      expect(conversation.endConversation).toHaveBeenCalledTimes(1);

      update({ status: "finished" });
      expect(screen.getByText("Conversation ended")).toBeTruthy();
      expect(
        sessionStorage.getItem(`realtalk-embed:conversation:${AGENT_ID}`),
      ).toBeNull();
    });

    it("asks before ending and offers no end button without a conversation", async () => {
      const { update } = await renderWidget();
      openPanel();
      expect(
        screen.queryByRole("button", { name: "End conversation" }),
      ).toBeNull();

      update({ status: "active" });
      fireEvent.click(screen.getByRole("button", { name: "End conversation" }));
      expect(conversation.endConversation).not.toHaveBeenCalled();
      expect(screen.getByText("End this conversation?")).toBeTruthy();
    });
  });

  describe("ended conversation", () => {
    it("shows the status when the server finishes the conversation", async () => {
      await renderWidget({
        status: "finished",
        messages: [message("m1", "Bye")],
      });
      openPanel();

      expect(screen.getByText("Conversation ended")).toBeTruthy();
      expect(screen.getByText("Bye")).toBeTruthy();
      expect(
        screen.getByRole("button", { name: "Start new conversation" }),
      ).toBeTruthy();
    });

    it("starts over with a clean chat and no ended note", async () => {
      const { update } = await renderWidget({
        status: "finished",
        messages: [message("m1", "Bye")],
      });
      openPanel();

      fireEvent.click(
        screen.getByRole("button", { name: "Start new conversation" }),
      );
      expect(conversation.clearMessages).toHaveBeenCalledTimes(1);

      update({ messages: [] });
      expect(screen.getByText("Hi there!")).toBeTruthy();
      expect(screen.getByText("Online")).toBeTruthy();
      expect(screen.queryByText(/previous conversation ended/)).toBeNull();

      const textarea = screen.getByPlaceholderText("Type a message…");
      fireEvent.change(textarea, { target: { value: "Again" } });
      fireEvent.submit(textarea.closest("form") as HTMLFormElement);
      await vi.waitFor(() =>
        expect(conversation.startConversation).toHaveBeenCalledTimes(1),
      );
      expect(screen.queryByText(/previous conversation ended/)).toBeNull();
    });

    it("offers no voice controls until a new conversation is started", async () => {
      const { update } = await renderWidget({
        status: "finished",
        messages: [message("m1", "Bye")],
      });
      openPanel();

      expect(
        screen.queryByRole("button", { name: "Enable voice mode" }),
      ).toBeNull();
      openHeaderMenu();
      expect(screen.queryByRole("menuitemcheckbox")).toBeNull();
      fireEvent.keyDown(document, { key: "Escape" });

      fireEvent.click(
        screen.getByRole("button", { name: "Start new conversation" }),
      );
      update({ messages: [] });
      expect(
        screen.getByRole("button", { name: "Enable voice mode" }),
      ).toBeTruthy();
    });

    it("expires a paused conversation once the server idle window has passed", async () => {
      const { update } = await renderWidget({
        status: "active",
        messages: [message("m1", "Hello")],
      });
      openPanel();

      vi.useFakeTimers();
      update({ status: "paused" });
      expect(screen.getByText("Still here")).toBeTruthy();

      act(() => {
        vi.advanceTimersByTime(IDLE_END_SECONDS * 1000);
      });

      expect(screen.getByText("Conversation ended")).toBeTruthy();
      expect(screen.getByText("Hello")).toBeTruthy();

      fireEvent.click(screen.getByRole("button", { name: "Minimize chat" }));
      expect(launcherLabel()).toBe("Open chat");
    });
  });

  describe("handoff", () => {
    it("types out the handoff message before showing the waiting state", async () => {
      const { update } = await renderWidget({
        status: "active",
        agentState: "speaking",
        annotations: [HANDOFF_REQUESTED],
      });
      openPanel();
      expect(screen.getByText("Typing")).toBeTruthy();

      update({ agentState: "idle" });
      expect(screen.getByText("Waiting for human agent")).toBeTruthy();
    });

    it("goes back to Online and says who joined once a human agent has joined the chat", async () => {
      const { update } = await renderWidget({
        status: "active",
        messages: [message("m1", "Hello")],
        annotations: [HANDOFF_REQUESTED],
      });
      openPanel();
      expect(screen.getByText("Waiting for human agent")).toBeTruthy();
      expect(screen.queryByText(/has joined the chat/)).toBeNull();

      update({ annotations: [HANDOFF_REQUESTED, HUMAN_AGENT_JOINED] });
      expect(screen.getByText("Online")).toBeTruthy();
      expect(screen.queryByText("Waiting for human agent")).toBeNull();
      expect(screen.getByText("Filip has joined the chat")).toBeTruthy();
    });

    it("places the request note between the messages from before and after the request", async () => {
      await renderWidget({
        status: "active",
        messages: [
          message("m1", "Before"),
          message("m2", "After", "2024-01-01T00:00:30Z"),
        ],
        annotations: [HANDOFF_REQUESTED],
      });
      openPanel();

      const requestedNote = screen.getByText(
        "A human agent has been requested",
      );
      expect(
        screen.getByText("Before").closest(".message")?.nextElementSibling,
      ).toBe(requestedNote);
      expect(requestedNote.nextElementSibling).toBe(
        screen.getByText("After").closest(".message"),
      );
    });

    it("keeps the request note above the joined note once a human agent joins", async () => {
      await renderWidget({
        status: "active",
        messages: [message("m1", "Hello")],
        annotations: [HANDOFF_REQUESTED, HUMAN_AGENT_JOINED],
      });
      openPanel();

      expect(
        screen.getByText("A human agent has been requested").nextElementSibling,
      ).toBe(screen.getByText("Filip has joined the chat"));
    });

    it("still asks for a message while a waiting chat is paused", async () => {
      await renderWidget({
        status: "paused",
        annotations: [HANDOFF_REQUESTED],
      });
      openPanel();

      expect(screen.getByText("Still here")).toBeTruthy();
      expect(screen.queryByText("Waiting for human agent")).toBeNull();
    });

    it("says a human agent joined when there is no first name", async () => {
      await renderWidget({
        status: "active",
        messages: [message("m1", "Hello")],
        annotations: [
          {
            ...HUMAN_AGENT_JOINED,
            annotation: { kind: "human_agent_joined", humanAgentName: null },
          },
        ],
      });
      openPanel();

      expect(
        screen.getByText("A human agent has joined the chat"),
      ).toBeTruthy();
    });

    it("places the joined note between the messages from before and after the join", async () => {
      const beforeJoin = message("m1", "Before", "2024-01-01T00:00:30Z");
      const { update } = await renderWidget({
        status: "active",
        messages: [beforeJoin],
        annotations: [HUMAN_AGENT_JOINED],
      });
      openPanel();
      expect(
        screen.getByText("Before").closest(".message")?.nextElementSibling,
      ).toBe(screen.getByText("Filip has joined the chat"));

      update({
        messages: [beforeJoin, message("m2", "After", "2024-01-01T00:01:30Z")],
      });
      const joinedNote = screen.getByText("Filip has joined the chat");
      expect(
        screen.getByText("Before").closest(".message")?.nextElementSibling,
      ).toBe(joinedNote);
      expect(joinedNote.nextElementSibling).toBe(
        screen.getByText("After").closest(".message"),
      );
    });

    it("keeps the joined note when the chat ends and drops it on Start new", async () => {
      const { update } = await renderWidget({
        status: "finished",
        messages: [message("m1", "Bye")],
        annotations: [HUMAN_AGENT_JOINED],
      });
      openPanel();
      expect(screen.getByText("Conversation ended")).toBeTruthy();
      expect(screen.getByText("Filip has joined the chat")).toBeTruthy();

      conversation.clearMessages.mockImplementationOnce(() => {
        conversation.annotations = [];
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Start new conversation" }),
      );
      update({ messages: [] });
      expect(screen.queryByText("Filip has joined the chat")).toBeNull();
    });

    it("asks if the visitor is still there when the chat is about to close", async () => {
      await renderWidget({
        status: "active",
        messages: [message("m1", "Thanks, let me check")],
        annotations: [HUMAN_AGENT_JOINED, INACTIVITY_WARNING],
      });
      openPanel();

      expect(
        screen.getByText("Are you still there? This chat will close soon."),
      ).toBeTruthy();
    });

    it("drops the inactivity warning once the visitor writes", async () => {
      const { update } = await renderWidget({
        status: "active",
        messages: [message("m1", "Thanks, let me check")],
        annotations: [HUMAN_AGENT_JOINED, INACTIVITY_WARNING],
      });
      openPanel();

      update({
        messages: [
          message("m1", "Thanks, let me check"),
          {
            ...message("m2", "Still here!", "2024-01-01T00:10:30Z"),
            role: "user",
          },
        ],
      });

      expect(
        screen.queryByText("Are you still there? This chat will close soon."),
      ).toBeNull();
    });
    it("drops the inactivity warning when the chat ends", async () => {
      await renderWidget({
        status: "finished",
        messages: [message("m1", "Thanks, let me check")],
        annotations: [HUMAN_AGENT_JOINED, INACTIVITY_WARNING],
      });
      openPanel();

      expect(screen.getByText("Conversation ended")).toBeTruthy();
      expect(
        screen.queryByText("Are you still there? This chat will close soon."),
      ).toBeNull();
    });
  });

  describe("sounds", () => {
    let visibilityState: MockInstance<() => DocumentVisibilityState>;
    let hasFocus: MockInstance<() => boolean>;

    beforeEach(() => {
      visibilityState = vi
        .spyOn(document, "visibilityState", "get")
        .mockReturnValue("visible");
      hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(true);
    });

    afterEach(() => {
      visibilityState.mockRestore();
      hasFocus.mockRestore();
    });

    it("unlocks sound on clicks and key presses anywhere on the page until it is unlocked", async () => {
      await renderWidget();

      fireEvent.click(document.body);
      expect(soundPlayer.unlock).toHaveBeenCalledTimes(1);

      fireEvent.keyDown(document.body, { key: "a" });
      expect(soundPlayer.unlock).toHaveBeenCalledTimes(2);

      soundPlayer.isUnlocked.mockReturnValue(true);
      fireEvent.click(document.body);
      soundPlayer.isUnlocked.mockReturnValue(false);
      fireEvent.click(document.body);
      expect(soundPlayer.unlock).toHaveBeenCalledTimes(2);
    });

    it("plays no message sound while the visitor watches the open widget", async () => {
      await renderWidget({ status: "active" });
      openPanel();

      receiveMessage(message("m1", "Hello"));
      expect(soundPlayer.play).not.toHaveBeenCalled();
    });

    it("plays the message sound for an agent message while the widget is minimized", async () => {
      await renderWidget({ status: "active" });
      openPanel();
      fireEvent.click(screen.getByRole("button", { name: "Minimize chat" }));

      receiveMessage(message("m1", "Hello"));
      expect(soundPlayer.play).toHaveBeenCalledWith(MESSAGE_SOUND);
    });

    it("plays the message sound for an agent message while the tab is hidden", async () => {
      await renderWidget({ status: "active" });
      openPanel();
      visibilityState.mockReturnValue("hidden");

      receiveMessage(message("m1", "Hello"));
      expect(soundPlayer.play).toHaveBeenCalledWith(MESSAGE_SOUND);
    });

    it("plays the message sound for an agent message while the window has no focus", async () => {
      await renderWidget({ status: "active" });
      openPanel();
      hasFocus.mockReturnValue(false);

      receiveMessage(message("m1", "Hello"));
      expect(soundPlayer.play).toHaveBeenCalledWith(MESSAGE_SOUND);
    });

    it("plays the message sound once while the same agent message updates", async () => {
      await renderWidget({ status: "active" });

      receiveMessage(message("m1", "Hel"));
      receiveMessage(message("m1", "Hello"));
      receiveMessage(message("m1", "Hello there"));
      expect(soundPlayer.play).toHaveBeenCalledTimes(1);
    });

    it("plays the message sound only the first time a message shows text, not when it updates after the visitor minimizes", async () => {
      await renderWidget({ status: "active" });
      openPanel();

      receiveMessage(message("m1", "Hel"));
      fireEvent.click(screen.getByRole("button", { name: "Minimize chat" }));
      receiveMessage(message("m1", "Hello"));
      expect(soundPlayer.play).not.toHaveBeenCalled();

      receiveMessage(message("m2", "Anything else?"));
      expect(soundPlayer.play).toHaveBeenCalledTimes(1);
    });

    it("plays no message sound when a message from history updates after the visitor minimizes", async () => {
      await renderWidget({
        status: "active",
        messages: [message("m1", "Hello")],
      });
      openPanel();
      fireEvent.click(screen.getByRole("button", { name: "Minimize chat" }));

      receiveMessage({ ...message("m1", "Hello"), hasBeenAnswered: true });
      expect(soundPlayer.play).not.toHaveBeenCalled();

      receiveMessage(message("m2", "Anything else?"));
      expect(soundPlayer.play).toHaveBeenCalledTimes(1);
    });

    it("plays no message sound for the visitor's own message or an agent message without text", async () => {
      await renderWidget({ status: "active" });

      receiveMessage({ ...message("m1", "Hello"), role: "user" });
      receiveMessage(message("m2", "  "));
      expect(soundPlayer.play).not.toHaveBeenCalled();
    });

    it("plays the message sound when an agent message first shows text, not for its hidden sub-tasks", async () => {
      await renderWidget({ status: "active" });
      const metadata = {
        subTasks: [
          {
            id: "t1",
            name: "look_up",
            type: "tool",
            context: {},
            status: "pending" as const,
          },
        ],
      };

      receiveMessage({ ...message("m1", ""), metadata });
      expect(soundPlayer.play).not.toHaveBeenCalled();

      receiveMessage({ ...message("m1", "Found it"), metadata });
      expect(soundPlayer.play).toHaveBeenCalledWith(MESSAGE_SOUND);
    });

    it("plays the join sound once when a human agent joins, even while the visitor watches", async () => {
      await renderWidget({ status: "active" });
      openPanel();

      receiveAnnotation(HANDOFF_REQUESTED);
      expect(soundPlayer.play).not.toHaveBeenCalled();

      receiveAnnotation(HUMAN_AGENT_JOINED);
      receiveAnnotation(HUMAN_AGENT_JOINED);
      expect(soundPlayer.play).toHaveBeenCalledTimes(1);
      expect(soundPlayer.play).toHaveBeenCalledWith(HUMAN_AGENT_JOINED_SOUND);
    });

    it("plays the message sound once for an inactivity warning while the window has no focus", async () => {
      await renderWidget({ status: "active" });
      openPanel();
      hasFocus.mockReturnValue(false);

      receiveAnnotation(INACTIVITY_WARNING);
      receiveAnnotation(INACTIVITY_WARNING);
      expect(soundPlayer.play).toHaveBeenCalledTimes(1);
      expect(soundPlayer.play).toHaveBeenCalledWith(MESSAGE_SOUND);
    });

    it("plays no sound for an inactivity warning while the visitor watches the open widget", async () => {
      await renderWidget({ status: "active" });
      openPanel();

      receiveAnnotation(INACTIVITY_WARNING);
      expect(soundPlayer.play).not.toHaveBeenCalled();
    });

    it("plays nothing while agent audio is on", async () => {
      await renderWidget({
        status: "active",
        mode: { userAudio: false, agentAudio: true },
      });

      receiveMessage(message("m1", "Hello"));
      receiveAnnotation(HUMAN_AGENT_JOINED);
      expect(soundPlayer.play).not.toHaveBeenCalled();
    });

    it("never unlocks or plays the sounds when the snippet disables them", async () => {
      await renderWidget({ status: "active" }, { soundsDisabled: true });
      openPanel();
      const textarea = screen.getByPlaceholderText("Type a message…");
      fireEvent.change(textarea, { target: { value: "Hello" } });
      fireEvent.submit(textarea.closest("form") as HTMLFormElement);
      await vi.waitFor(() =>
        expect(conversation.sendMessage).toHaveBeenCalledWith("Hello"),
      );
      hasFocus.mockReturnValue(false);

      receiveMessage(message("m1", "Hi"));
      receiveAnnotation(HUMAN_AGENT_JOINED);
      expect(soundPlayer.unlock).not.toHaveBeenCalled();
      expect(soundPlayer.play).not.toHaveBeenCalled();
    });

    it("unlocks the sounds when the visitor opens the chat and sends a message", async () => {
      await renderWidget();
      expect(soundPlayer.unlock).not.toHaveBeenCalled();

      openPanel();
      expect(soundPlayer.unlock).toHaveBeenCalled();
      soundPlayer.unlock.mockClear();

      const textarea = screen.getByPlaceholderText("Type a message…");
      fireEvent.change(textarea, { target: { value: "Hello" } });
      fireEvent.submit(textarea.closest("form") as HTMLFormElement);
      expect(soundPlayer.unlock).toHaveBeenCalledTimes(1);
      await vi.waitFor(() =>
        expect(conversation.sendMessage).toHaveBeenCalledWith("Hello"),
      );
    });

    it("closes the player when the widget goes away", async () => {
      const { unmount } = await renderWidget();

      unmount();
      expect(soundPlayer.close).toHaveBeenCalledTimes(1);
    });
  });
});
