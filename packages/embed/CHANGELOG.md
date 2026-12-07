# @realtalk-ai/embed

## 0.11.0

### Minor Changes

- 77a2694: Add the `inactivity_warning` annotation, sent when a visitor in a chat with a human agent has gone quiet and the chat is about to close. The embed widget shows "Are you still there? This chat will close soon." for it as a pill like the connection notice until the next message arrives or the chat ends, and plays the message sound while the visitor is not looking.

### Patch Changes

- Updated dependencies [77a2694]
  - @realtalk-ai/core@0.10.0
  - @realtalk-ai/react@0.11.0

## 0.10.0

### Minor Changes

- dc87774: Add a `launcher-size` attribute to the embed widget that makes the launcher `small`, `medium` or `large`.

## 0.9.0

### Minor Changes

- ec87e50: `ConversationClient` in core runs a conversation without any UI framework: it fetches session tokens, connects, keeps the messages and annotations, and reconnects when the connection drops. The React and React Native SDKs now use it, so both behave the same way; `useConversation` and its options are unchanged. `@realtalk-ai/react` and `@realtalk-ai/react-native` now need `@realtalk-ai/core` 0.9.0 or later.

  `useConnection` and `useMessages` are no longer exported from `@realtalk-ai/react` and `@realtalk-ai/react-native`. Use `useConversation`, which returns the same state and functions, or `ConversationClient` from `@realtalk-ai/core` for lower-level control.

  In `ConversationClient`, and so in the React and React Native SDKs, a dropped connection is now retried for up to 5 minutes, every few seconds after the first quick attempts and with a random spread, instead of giving up after about a minute. Reconnecting reuses the session token while it is still valid, stops with a fatal error when a new token is refused, or when its token has expired and the new one is for another conversation, and stops when the conversation is ended. `sendMessage` returns whether the message was sent, which it is not while the connection is down. `startConversation` accepts a `getToken` of its own for fetching fresh tokens when reconnecting, and `getToken` receives `{ conversationId }` (and `tokenUrl` a `conversation_id` parameter) when a token is renewed. The new retry behavior is `ConversationReconnectPolicy`, exported from core.

  `ConversationClient` and `RealTalkProvider` accept `reconnectPolicy`, and `null` ends the conversation instead of reconnecting when the connection drops. Status callbacks fire only when the status changes, a rejected token without `getToken` or `tokenUrl` ends the conversation instead of retrying, and a new conversation no longer starts as thinking.

  The embed widget now reconnects to an ongoing chat when the page loads, and again when the browser is back online or the tab becomes visible, so replies that arrive while the widget is minimized or the visitor is on another page are noticed right away. The launcher shows the number of new agent messages, also after a page load, and message sounds are unlocked by a click or key press anywhere on the page. If the widget's settings cannot be loaded because the server is unavailable, it keeps trying and appears as soon as they load. While the connection is lost, or the visitor is offline, a notice above the input says so and the input is disabled, and a message that could not be sent stays in the input. A chat that can no longer be resumed is forgotten and the visitor is told it ended, while a temporary server error is retried quietly the same way as a dropped connection, for up to 5 minutes, with the widget showing that it is connecting, and keeps the stored chat if it still fails.

### Patch Changes

- Updated dependencies [ec87e50]
  - @realtalk-ai/core@0.9.0
  - @realtalk-ai/react@0.11.0

## 0.8.1

### Patch Changes

- Updated dependencies [320c237]
  - @realtalk-ai/core@0.8.0
  - @realtalk-ai/react@0.10.0

## 0.8.0

### Minor Changes

- 18ed3f8: Show "This chat uses AI." at the top of the chat in the embed widget, with a tooltip on "uses AI" that explains it.

## 0.7.0

### Minor Changes

- 92ccf98: Add an `onAnnotation` option to `useConversation`, called for each annotation created during a conversation, such as a human agent joining, and not for those sent on connect. The embed widget now plays a sound when a human agent joins, and another for each new agent message while the visitor is not looking. The new `disable-sounds` attribute turns both off on a site.

### Patch Changes

- Updated dependencies [92ccf98]
  - @realtalk-ai/react@0.9.0

## 0.6.0

### Minor Changes

- 6dd720f: Add the `annotation_created` event and `annotations` on `existing_messages`, return `annotations` and a `timeline` of messages and annotations from `useConversation`, and show "Waiting for human agent", a requested note and a joined note in the embed widget. `@realtalk-ai/react` now needs `@realtalk-ai/core` 0.7.0 or later.

### Patch Changes

- Updated dependencies [6dd720f]
  - @realtalk-ai/react@0.8.0
  - @realtalk-ai/core@0.7.0

## 0.5.0

### Minor Changes

- 789a7d9: Show voice mode only when it is turned on in the agent's Chat Widget settings, which the widget reads from the embed config. The new `disable-voice` attribute hides voice in the widget even when the agent allows it. The temporary `enable-voice` attribute is removed.

## 0.4.0

### Minor Changes

- 893ff4e: Render agent messages as markdown, with links that open in a new tab. Visitor messages stay plain text.

### Patch Changes

- Updated dependencies [893ff4e]
  - @realtalk-ai/react@0.7.0

## 0.3.1

### Patch Changes

- 948bb90: Report the installed package version when connecting. The embed widget now identifies itself as `embed` with its own version.
- Updated dependencies [948bb90]
  - @realtalk-ai/core@0.6.1
  - @realtalk-ai/react@0.6.1

## 0.3.0

### Minor Changes

- 341a1c6: Restyle the embed widget, add theme attributes and move the controls into menus.
  - `accent-color` sets the accent from a hex color. The launcher, the buttons and the visitor's messages use it, and the text color and a readable darker shade are derived from it so light accents stay legible. The default accent is now black.
  - `rounding` picks `small`, `medium` or `large` corners.
  - The header has an end conversation button that asks for confirmation, and a menu with the microphone and audio toggles and an about page.
  - Ending a conversation shows a start new conversation button in place of the message field, and the launcher shows a pulsing dot while a conversation is in progress.
  - The icons now match the Real Talk web app, and internal sub tasks are no longer shown to visitors.

  **Breaking:** voice is off by default, so the widget is a text chat until voice is enabled for the agent. With voice enabled, the message field has a phone button that turns the microphone and the agent's audio on and off together, and the menu switches them separately.

## 0.2.1

### Patch Changes

- Updated dependencies [bec4f70]
  - @realtalk-ai/react@0.6.0

## 0.2.0

### Minor Changes

- 9083a9e: Add conversation modes. A mode is two independent flags, `userAudio` and `agentAudio`, that say which audio the conversation carries. Text always goes both ways. The mode is sent when connecting and can be changed on the open connection with the new `set_conversation_mode` event (`setMode` in `useConversation`), which the server confirms with a `conversation_mode` event.

  **Breaking:** `mode` is now an object instead of `"voice"` or `"text"`. Pass `{ userAudio: true, agentAudio: true }` where you passed `"voice"`. A conversation with both flags off is a real text-only conversation and the new default, also when no mode is given. Use `{ userAudio: false, agentAudio: true }` to keep hearing the agent in a typed conversation, which is what `"text"` and no mode used to do. `{ userAudio: true, agentAudio: false }` lets the user speak and read the replies.

  `@realtalk-ai/react` and `@realtalk-ai/react-native` now need `@realtalk-ai/core` 0.6.0 or later, which sends the mode when connecting.

  The embed widget starts as a text chat and switches mode with its speaker and microphone buttons instead of playing muted audio.

### Patch Changes

- Updated dependencies [9083a9e]
  - @realtalk-ai/core@0.6.0
  - @realtalk-ai/react@0.5.0

## 0.1.3

### Patch Changes

- 89c49ad: Grow the embed widget text input box with its content up to five lines.

## 0.1.2

### Patch Changes

- 7371981: Recommend jsDelivr with an always-latest URL in the embed docs.
- Updated dependencies [596cc09]
  - @realtalk-ai/core@0.5.0
  - @realtalk-ai/react@0.4.0

## 0.1.1

### Patch Changes

- cbe4154: Declare the bundled `@realtalk-ai/core` and `@realtalk-ai/react` packages as exact dependencies so every release of either automatically triggers an embed rebuild and release.
- 3a1e467: Move `hasPendingSubTasks` from the embed package into core so any SDK consumer can tell whether the agent is still working on sub-tasks.
- Updated dependencies [3a1e467]
- Updated dependencies [a3239f1]
  - @realtalk-ai/core@0.4.0
  - @realtalk-ai/react@0.3.1
