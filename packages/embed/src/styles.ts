import { WIDGET_BACKGROUND, WIDGET_FOREGROUND } from "./theme.js";

export const styles = `
:host {
  all: initial;
  position: fixed;
  bottom: 20px;
  right: 20px;
  z-index: 999999;
}

.theme {
  --rt-accent: #000000;
  --rt-accent-fg: #ffffff;
  --rt-accent-ink: var(--rt-accent);
  --rt-accent-edge: var(--rt-accent);
  --rt-accent-hover: color-mix(in srgb, var(--rt-accent) 85%, var(--rt-accent-fg));
  --rt-accent-subtle: color-mix(in srgb, var(--rt-accent-ink) 10%, transparent);
  --rt-bg: ${WIDGET_BACKGROUND};
  --rt-fg: ${WIDGET_FOREGROUND};
  --rt-muted: #6b7280;
  --rt-border: #e5e7eb;
  --rt-agent-bg: #f3f4f6;
  --rt-danger: #dc2626;
  --rt-online: #16a34a;
  --rt-online-fg: #ffffff;
  --rt-online-subtle: color-mix(in srgb, var(--rt-online) 12%, transparent);
  --rt-live: var(--rt-online);
  --rt-warn: #f59e0b;
  --rt-radius: 12px;
  --rt-radius-sm: 8px;
  --rt-launcher-size: 52px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica,
    Arial, sans-serif;
  color: var(--rt-fg);
}

button {
  font-family: inherit;
}

.container {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12px;
}

.launcher {
  --rt-launcher-unit: calc(var(--rt-launcher-size) / 52);
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--rt-launcher-size);
  height: var(--rt-launcher-size);
  border: none;
  border-radius: 50%;
  background: var(--rt-accent);
  color: var(--rt-accent-fg);
  cursor: pointer;
  box-shadow: 0 calc(4 * var(--rt-launcher-unit)) calc(16 * var(--rt-launcher-unit)) rgba(0, 0, 0, 0.2);
  transition: transform 0.15s ease;
}

.launcher:hover {
  background: var(--rt-accent-hover);
  transform: scale(1.06);
}

.launcher svg {
  width: calc(24 * var(--rt-launcher-unit));
  height: calc(24 * var(--rt-launcher-unit));
}

.launcher-badge {
  position: absolute;
  top: calc(3 * var(--rt-launcher-unit));
  right: calc(3 * var(--rt-launcher-unit));
  width: calc(12 * var(--rt-launcher-unit));
  height: calc(12 * var(--rt-launcher-unit));
  border-radius: 50%;
  background: var(--rt-online);
}

.launcher-badge::before {
  --rt-ring-scale: 2;
  content: "";
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  border-radius: 50%;
  background: var(--rt-online);
  animation: rt-pulse-ring 1.2s ease infinite;
  pointer-events: none;
}

.launcher-unread {
  position: absolute;
  top: calc(-2 * var(--rt-launcher-unit));
  right: calc(-2 * var(--rt-launcher-unit));
  min-width: calc(20 * var(--rt-launcher-unit));
  height: calc(20 * var(--rt-launcher-unit));
  padding: 0 calc(5 * var(--rt-launcher-unit));
  box-sizing: border-box;
  border-radius: calc(10 * var(--rt-launcher-unit));
  background: var(--rt-danger);
  color: #fff;
  font-size: max(11px, calc(12 * var(--rt-launcher-unit)));
  font-weight: 600;
  line-height: calc(20 * var(--rt-launcher-unit));
  text-align: center;
}

.panel {
  display: flex;
  flex-direction: column;
  width: 360px;
  height: 540px;
  max-width: calc(100vw - 40px);
  max-height: calc(100vh - 40px);
  max-height: calc(100dvh - 40px);
  background: var(--rt-bg);
  border: 1px solid var(--rt-border);
  border-radius: var(--rt-radius);
  overflow: hidden;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.12);
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--rt-border);
}

.header .title {
  font-weight: 600;
  font-size: 15px;
}

.header .status {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 400;
  color: var(--rt-muted);
  margin-top: 2px;
}

.status-dot {
  position: relative;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
  background: var(--rt-muted);
}

.status.online .status-dot,
.status.live .status-dot {
  background: var(--rt-online);
}

.status.live .status-dot::before {
  content: "";
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  border-radius: 50%;
  background: var(--rt-online);
  animation: rt-pulse-ring 1.2s ease infinite;
  pointer-events: none;
}

.status.offline .status-dot {
  background: var(--rt-muted);
}

.status.connecting .status-dot {
  background: var(--rt-warn);
  animation: rt-pulse 1.4s infinite ease-in-out;
}

.status.paused .status-dot,
.status.waiting .status-dot {
  background: var(--rt-warn);
}

@keyframes rt-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

@keyframes rt-pulse-ring {
  0% { transform: scale(1); opacity: 0.5; }
  100% { transform: scale(var(--rt-ring-scale, 3)); opacity: 0; }
}

.header .actions {
  display: flex;
  gap: 4px;
}

.icon-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: var(--rt-radius-sm);
  background: transparent;
  color: var(--rt-muted);
  cursor: pointer;
}

.icon-button:hover:not(:disabled) {
  background: var(--rt-agent-bg);
  color: var(--rt-fg);
}

.icon-button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.button-primary {
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: var(--rt-radius-sm);
  background: var(--rt-accent);
  color: var(--rt-accent-fg);
  box-shadow: inset 0 0 0 1px var(--rt-accent-edge);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}

.button-primary:hover:not(:disabled) {
  background: var(--rt-accent-hover);
}

.button-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.messages {
  flex: 1;
  overflow-y: auto;
  padding: 12px 12px 22px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.about {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 20px 16px 48px;
  font-size: 14px;
  line-height: 1.4;
  text-align: center;
}

.about p {
  max-width: 260px;
  margin: 0;
  text-wrap: balance;
}

.about-logo {
  width: 140px;
  height: auto;
  margin-bottom: 8px;
}

.about a {
  color: var(--rt-accent-ink);
}

.about-back {
  margin-top: 16px;
  height: 38px;
  padding: 0 16px;
}

.message {
  max-width: 80%;
  padding: 8px 12px;
  border-radius: var(--rt-radius);
  font-size: 14px;
  line-height: 1.4;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.message.user {
  align-self: flex-end;
  background: var(--rt-accent);
  color: var(--rt-accent-fg);
  box-shadow: inset 0 0 0 1px var(--rt-accent-edge);
}

.message.agent {
  align-self: flex-start;
  background: var(--rt-agent-bg);
  color: var(--rt-fg);
  min-width: 0;
}

.rt-markdown {
  white-space: normal;
}

.rt-markdown > * {
  max-width: 100%;
  overflow-x: auto;
  margin: 0;
}

.rt-markdown > * + * {
  margin-top: 8px;
}

.rt-markdown ul,
.rt-markdown ol {
  padding-left: 20px;
}

.rt-markdown li + li {
  margin-top: 2px;
}

.rt-markdown a {
  color: var(--rt-accent-ink);
  text-decoration: underline;
  text-underline-offset: 2px;
  overflow-wrap: anywhere;
}

.rt-markdown strong {
  font-weight: 600;
}

.rt-markdown blockquote {
  padding-left: 10px;
  border-left: 2px solid var(--rt-muted);
}

/* Tables only scroll with block display. */
.rt-markdown table {
  display: block;
  border-collapse: collapse;
}

.rt-markdown img {
  max-width: 100%;
  height: auto;
}

.rt-markdown th,
.rt-markdown td {
  padding: 4px 8px;
  border: 1px solid var(--rt-muted);
  text-align: left;
}

.rt-markdown code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
}

.rt-markdown h1,
.rt-markdown h2,
.rt-markdown h3,
.rt-markdown h4 {
  font-size: 14px;
  font-weight: 600;
}

.thinking {
  align-self: flex-start;
  display: flex;
  gap: 4px;
  padding: 12px;
  visibility: hidden;
}

.thinking.visible {
  visibility: visible;
}

.thinking span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--rt-muted);
  animation: rt-bounce 1.2s infinite ease-in-out;
}

.thinking span:nth-child(2) {
  animation-delay: 0.15s;
}

.thinking span:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes rt-bounce {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
  30% { transform: translateY(-4px); opacity: 1; }
}

.subtasks {
  position: relative;
  align-self: flex-start;
}

.subtasks-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.subtasks-badge.pending {
  background: var(--rt-accent-subtle);
  color: var(--rt-accent-ink);
}

.subtasks-badge.completed {
  background: var(--rt-online-subtle);
  color: var(--rt-online);
}

.subtasks-details {
  display: none;
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  background: var(--rt-bg);
  border: 1px solid var(--rt-border);
  border-radius: var(--rt-radius-sm);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  white-space: nowrap;
  z-index: 1;
}

.subtasks:hover .subtasks-details {
  display: flex;
}

.subtask {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  line-height: 1.3;
  color: var(--rt-muted);
}

.subtask.completed {
  color: var(--rt-fg);
}

.subtask-indicator {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  flex: none;
}

.subtask-spinner,
.connecting-spinner {
  box-sizing: border-box;
  width: 12px;
  height: 12px;
  border: 2px solid var(--rt-border);
  border-top-color: var(--rt-accent-ink);
  border-radius: 50%;
  animation: rt-spin 0.7s linear infinite;
}

.subtask-check {
  box-sizing: border-box;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--rt-online);
  position: relative;
}

.subtask-check::after {
  content: "";
  position: absolute;
  left: 3.5px;
  top: 1.5px;
  width: 3px;
  height: 6px;
  border: solid var(--rt-online-fg);
  border-width: 0 1.5px 1.5px 0;
  transform: rotate(45deg);
}

@keyframes rt-spin {
  to { transform: rotate(360deg); }
}

.finished-note,
.requested-note,
.joined-note,
.ai-disclaimer {
  align-self: center;
  font-size: 12px;
  color: var(--rt-muted);
  padding: 4px 0;
}

.ai-disclaimer {
  position: relative;
  isolation: isolate;
}

.ai-disclaimer-term {
  position: relative;
  z-index: 2;
  padding: 4px 0;
  margin: -4px 0;
  border: none;
  background: none;
  font: inherit;
  color: inherit;
  text-decoration: underline dotted 1px;
  text-underline-offset: 3px;
  cursor: help;
}

.ai-disclaimer-term:hover,
.ai-disclaimer-term:focus-visible {
  color: var(--rt-fg);
}

.ai-disclaimer-tooltip {
  display: none;
  position: absolute;
  top: calc(100% + 6px);
  left: 50%;
  translate: -50%;
  z-index: 1;
  box-sizing: border-box;
  width: 220px;
  padding: 10px 12px;
  background: var(--rt-bg);
  border: 1px solid var(--rt-border);
  border-radius: var(--rt-radius-sm);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  color: var(--rt-fg);
  line-height: 1.4;
  animation: rt-menu-in 0.12s ease-out;
}

.ai-disclaimer-tooltip.open {
  display: block;
}

@media (hover: hover) {
  .ai-disclaimer-term:hover ~ .ai-disclaimer-tooltip,
  .ai-disclaimer-tooltip:hover {
    display: block;
  }
}

.ai-disclaimer-tooltip::before {
  content: "";
  position: absolute;
  top: -10px;
  left: 0;
  right: 0;
  height: 10px;
}

.connection-bar,
.inactivity-note {
  align-self: center;
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 auto 18px;
  padding: 6px 14px;
  border: 1px solid var(--rt-border);
  border-radius: var(--rt-radius);
  background: var(--rt-bg);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
  font-size: 12.5px;
  color: var(--rt-fg);
}

.inactivity-note {
  margin: 4px auto;
  text-align: center;
}

.inactivity-note svg {
  flex: none;
}

.connection-bar.offline svg {
  flex: none;
  color: var(--rt-danger);
}

.notice {
  align-self: center;
  font-size: 12px;
  color: var(--rt-danger);
  padding: 4px 0;
  text-align: center;
}

.composer {
  position: relative;
  display: flex;
  flex-direction: column;
  margin-top: -10px;
  padding: 0 12px 12px;
}

.composer .field {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--rt-border);
  border-radius: var(--rt-radius-sm);
  background: var(--rt-bg);
}

.composer .field:has(textarea:focus) {
  border-color: var(--rt-accent-ink);
}

.composer textarea {
  box-sizing: border-box;
  field-sizing: content;
  min-height: 32px;
  max-height: 112px;
  padding: 8px 12px 4px;
  border: none;
  border-radius: var(--rt-radius-sm);
  font-size: 14px;
  line-height: 20px;
  font-family: inherit;
  color: inherit;
  background: transparent;
  outline: none;
  resize: none;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.composer .field-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 6px 6px;
  cursor: text;
}

.composer .field-actions-end {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.composer .voice-toggle {
  background: var(--rt-agent-bg);
  color: var(--rt-fg);
}

.composer .voice-toggle:hover:not(:disabled) {
  background: var(--rt-border);
}

.composer .voice-toggle.active {
  background: color-mix(in srgb, var(--rt-live) 10%, transparent);
  color: var(--rt-live);
}

.composer .voice-toggle.active:hover:not(:disabled) {
  background: color-mix(in srgb, var(--rt-live) 18%, transparent);
}

.popup-menu {
  position: relative;
}

.popup-menu-dropdown {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  z-index: 1;
  display: flex;
  flex-direction: column;
  min-width: 190px;
  padding: 4px;
  background: var(--rt-bg);
  border: 1px solid var(--rt-border);
  border-radius: var(--rt-radius-sm);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  cursor: default;
  animation: rt-menu-in 0.12s ease-out;
}

.popup-menu-dropdown.below {
  top: calc(100% + 6px);
  bottom: auto;
  right: 0;
  left: auto;
}

@keyframes rt-menu-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

.popup-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border: none;
  border-radius: calc(var(--rt-radius-sm) - 2px);
  background: transparent;
  color: var(--rt-fg);
  font-size: 14px;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.popup-menu-item:hover {
  background: var(--rt-agent-bg);
}

.popup-menu-item svg {
  flex: none;
  color: var(--rt-muted);
}

.popup-menu-separator {
  height: 1px;
  margin: 4px 0;
  background: var(--rt-border);
}

.popup-menu-item.on svg {
  color: var(--rt-accent-ink);
}

.popup-menu-item .state {
  margin-left: auto;
  padding-left: 16px;
  font-size: 12px;
  color: var(--rt-muted);
}

.end-confirm {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
  font-size: 14px;
  text-align: center;
  white-space: nowrap;
}

.end-confirm .button-primary {
  height: 32px;
  padding: 0 12px;
}

.composer .send {
  box-sizing: border-box;
  flex: none;
  width: 32px;
  height: 32px;
  padding: 0;
}

.composer .start-new {
  height: 38px;
}
`;
