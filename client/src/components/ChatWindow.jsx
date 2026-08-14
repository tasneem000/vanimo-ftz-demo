import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw, Send, X } from 'lucide-react';
import { useChatSession } from '../hooks/useChatSession';
import { fetchChatHistory, sendChatMessage } from '../services/api';
import { cn } from '../utils/cn';
import {
  MAX_PROMPT_LENGTH,
  STARTER_CHIPS,
  messageForChatFailure,
} from '../utils/chatErrors';
import MarkdownMessage from './MarkdownMessage';
import TypewriterMarkdown from './TypewriterMarkdown';

/**
 * Main interactive chat window for the Vanimo FTZ Investment Advisor.
 * @param {{ isActive?: boolean, onClose?: () => void }} props
 */
export default function ChatWindow({ isActive = true, onClose }) {
  const { sessionId, isSessionReady, sessionError, startNewSession } =
    useChatSession({ enabled: true });
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isFetchingHistory, setIsFetchingHistory] = useState(true);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const messagesEndRef = useRef(null);
  const messagesListRef = useRef(null);
  const stickToBottomRef = useRef(true);
  const inputRef = useRef(null);
  const loadedSessionRef = useRef(null);
  const resetCancelRef = useRef(null);
  const COMPOSER_MAX_HEIGHT = 112;

  const resizeComposer = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, COMPOSER_MAX_HEIGHT)}px`;
  }, []);

  useEffect(() => {
    resizeComposer();
  }, [input, resizeComposer]);

  const scrollToBottom = useCallback(() => {
    if (!stickToBottomRef.current) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
  }, []);

  function handleMessagesScroll() {
    const el = messagesListRef.current;
    if (!el) return;
    stickToBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < 96;
  }

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading, isTyping, scrollToBottom]);

  useEffect(() => {
    if (!isActive) {
      return undefined;
    }

    if (!isSessionReady || !sessionId) {
      setIsFetchingHistory(!sessionError);
      return undefined;
    }

    if (loadedSessionRef.current === sessionId) {
      setIsFetchingHistory(false);
      return undefined;
    }

    let cancelled = false;

    async function loadHistory() {
      setIsFetchingHistory(true);
      try {
        const history = await fetchChatHistory(sessionId);
        if (cancelled) return;

        loadedSessionRef.current = sessionId;
        setMessages(
          history.map((row) => ({
            role: row.role === 'assistant' ? 'assistant' : 'user',
            content: row.content,
          })),
        );
      } catch (err) {
        console.error('[ChatWindow] Failed to load history:', err);
        if (cancelled) return;

        const message = String(err?.message || '');
        if (err?.status === 401 || /invalid or unknown session/i.test(message)) {
          loadedSessionRef.current = null;
          try {
            await startNewSession();
            if (!cancelled) setMessages([]);
          } catch {
            if (!cancelled) setMessages([]);
          }
        } else if (!cancelled) {
          loadedSessionRef.current = sessionId;
          setMessages([]);
        }
      } finally {
        if (!cancelled) {
          setIsFetchingHistory(false);
        }
      }
    }

    loadHistory();

    return () => {
      cancelled = true;
    };
  }, [isActive, sessionId, isSessionReady, sessionError, startNewSession]);

  useEffect(() => {
    if (!isActive || !isSessionReady || isFetchingHistory || sessionError) {
      return undefined;
    }

    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [isActive, isSessionReady, isFetchingHistory, sessionError]);

  useEffect(() => {
    if (!isResetDialogOpen) {
      return undefined;
    }

    const frame = requestAnimationFrame(() => {
      resetCancelRef.current?.focus();
    });

    function onKeyDown(event) {
      if (event.key !== 'Escape') {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      setIsResetDialogOpen(false);
    }

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [isResetDialogOpen]);

  const finishTypewriter = useCallback(() => {
    setIsTyping(false);
    setMessages((prev) =>
      prev.map((message) =>
        message.animate ? { ...message, animate: false } : message,
      ),
    );
    inputRef.current?.focus();
  }, []);

  async function sendUserText(rawText) {
    const userText = rawText.trim().slice(0, MAX_PROMPT_LENGTH);
    if (!userText || isLoading || isFetchingHistory || !sessionId) {
      return;
    }

    if (isTyping) {
      finishTypewriter();
    }

    stickToBottomRef.current = true;
    setMessages((prev) => [...prev, { role: 'user', content: userText }]);
    setInput('');
    setIsLoading(true);

    try {
      let activeSessionId = sessionId;
      let result = await sendChatMessage(userText, activeSessionId);

      if (result?.status === 401) {
        activeSessionId = await startNewSession();
        result = await sendChatMessage(userText, activeSessionId);
      }

      if (!result?.success || typeof result.reply !== 'string') {
        throw Object.assign(
          new Error(messageForChatFailure(result)),
          {
            status: result?.status,
            isNetwork: result?.isNetwork,
          },
        );
      }

      setIsTyping(true);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: result.reply, animate: true },
      ]);
    } catch (err) {
      console.error('[ChatWindow] sendChatMessage failed:', err);

      if (err?.status === 401) {
        try {
          await startNewSession();
        } catch {
          // keep showing the error bubble below
        }
      }

      setIsTyping(true);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: messageForChatFailure({
            status: err?.status,
            error: err?.message,
            isNetwork: Boolean(err?.isNetwork),
          }),
          animate: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSend(event) {
    event?.preventDefault?.();
    await sendUserText(input);
  }

  function openResetDialog() {
    if (isLoading) return;
    setIsResetDialogOpen(true);
  }

  function closeResetDialog() {
    setIsResetDialogOpen(false);
  }

  async function handleClearView() {
    if (isLoading) return;
    setIsResetDialogOpen(false);
    setIsTyping(false);
    setMessages([]);
    setInput('');
    loadedSessionRef.current = null;
    try {
      await startNewSession();
    } catch {
      // sessionError is surfaced by the hook
    }
    inputRef.current?.focus();
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend(event);
    }
  }

  const isBusy = isLoading || isFetchingHistory || !isSessionReady;

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-paper font-sans">
      <header className="shrink-0 border-t-[3px] border-gold bg-ink px-4 py-2">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-gold">
              Vanimo FTZ
            </p>
            <h2
              id="vanimo-chat-title"
              className="font-display text-[0.98rem] font-bold leading-tight tracking-tight text-white"
            >
              Investment Advisor
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-[0.7rem] text-on-dark-mute">
              <span
                className="inline-block h-1.5 w-1.5 rounded-full bg-gold"
                aria-hidden="true"
              />
              Official investor guidance
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={openResetDialog}
              disabled={isLoading}
              className={cn(
                'inline-flex h-8 w-8 items-center justify-center rounded-full',
                'text-gold transition hover:bg-white/10',
                'disabled:cursor-not-allowed disabled:opacity-40',
              )}
              title="Reset session"
              aria-label="Reset session"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-on-dark transition hover:bg-white/10 hover:text-white"
                aria-label="Close chat"
              >
                <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <div
        ref={messagesListRef}
        onScroll={handleMessagesScroll}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
      >
        {sessionError ? (
          <div className="flex h-full min-h-[12rem] flex-col items-center justify-center gap-3 px-2 text-center">
            <p className="text-sm text-ink">{sessionError}</p>
            <button
              type="button"
              onClick={handleClearView}
              className="rounded-full bg-gold px-4 py-2 text-xs font-semibold text-ink transition hover:bg-gold-soft"
            >
              Retry session
            </button>
          </div>
        ) : !isSessionReady || isFetchingHistory ? (
          <div className="flex h-full min-h-[12rem] flex-col items-center justify-center gap-2 text-mute">
            <Loader2 className="h-5 w-5 animate-spin text-gold-2" aria-hidden="true" />
            <p className="text-sm">
              {!isSessionReady
                ? 'Starting secure session…'
                : 'Loading conversation…'}
            </p>
          </div>
        ) : messages.length === 0 && !isLoading ? (
          <div className="flex h-full min-h-[12rem] flex-col justify-center gap-3 px-1 py-2">
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-gold-2">
              Investor relations
            </p>
            <p className="font-display text-[1.35rem] font-bold leading-tight tracking-tight text-ink">
              How may we assist your inquiry?
            </p>
            <p className="text-sm leading-relaxed text-mute">
              Ask about fiscal incentives, PPP openings, sector opportunities,
              or the Vanimo 2040 master plan.
            </p>
            <div className="mt-1 flex flex-wrap gap-2">
              {STARTER_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => sendUserText(chip.prompt)}
                  disabled={isBusy}
                  className={cn(
                    'rounded-[8px] border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink',
                    'transition hover:border-gold hover:bg-white',
                    'disabled:cursor-not-allowed disabled:opacity-50',
                  )}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {messages.map((message, index) => {
              const isUser = message.role === 'user';

              return (
                <div
                  key={`${message.role}-${index}`}
                  className={cn('flex', isUser ? 'justify-end' : 'justify-start')}
                >
                  <div
                    className={cn(
                      'max-w-[92%] px-3.5 py-2.5 text-[0.9rem] leading-relaxed',
                      isUser
                        ? 'rounded-[20px] rounded-br-[5px] bg-ink text-white'
                        : 'rounded-[20px] rounded-bl-[5px] border border-line bg-white text-ink',
                    )}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap font-sans">
                        {message.content}
                      </p>
                    ) : message.animate ? (
                      <div onClick={finishTypewriter}>
                        <TypewriterMarkdown
                          text={message.content}
                          onProgress={scrollToBottom}
                          onComplete={finishTypewriter}
                        />
                      </div>
                    ) : (
                      <MarkdownMessage content={message.content} />
                    )}
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex justify-start">
                <div className="typing-bubble rounded-[20px] rounded-bl-[5px] border border-line bg-white px-5 py-3.5">
                  <div
                    className="typing-indicator"
                    role="status"
                    aria-live="polite"
                    aria-label="Assistant is typing"
                  >
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="shrink-0 bg-paper px-4 pb-4 pt-1"
      >
        <label htmlFor="chat-input" className="sr-only">
          Investment inquiry
        </label>
        <div
          className={cn(
            'flex items-center gap-2 rounded-[16px] border border-line bg-white py-1.5 pl-4 pr-1.5',
            'transition-[border-color] duration-200 focus-within:border-gold',
          )}
        >
          <textarea
            id="chat-input"
            ref={inputRef}
            rows={1}
            maxLength={MAX_PROMPT_LENGTH}
            value={input}
            onChange={(event) =>
              setInput(event.target.value.slice(0, MAX_PROMPT_LENGTH))
            }
            onKeyDown={handleKeyDown}
            disabled={isBusy || Boolean(sessionError)}
            placeholder="Ask about incentives, PPP, or Vanimo 2040…"
            className={cn(
              'max-h-28 min-h-[40px] flex-1 resize-none overflow-y-auto border-0 bg-transparent py-2',
              'font-sans text-sm leading-relaxed text-ink placeholder:text-mute',
              'focus:outline-none focus:ring-0',
              'disabled:cursor-not-allowed disabled:opacity-60',
            )}
          />
          <button
            type="submit"
            disabled={
              isBusy ||
              Boolean(sessionError) ||
              input.trim().length === 0
            }
            className={cn(
              'inline-flex h-10 w-10 shrink-0 items-center justify-center self-center rounded-full',
              'bg-gold text-ink transition hover:bg-gold-soft',
              'disabled:bg-paper-3 disabled:text-mute disabled:cursor-not-allowed',
            )}
            aria-label="Send message"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send
                className="h-4 w-4"
                fill="currentColor"
                strokeWidth={0}
                aria-hidden="true"
              />
            )}
          </button>
        </div>
        <p
          className={cn(
            'mt-1.5 text-right text-[11px] tabular-nums',
            input.length >= MAX_PROMPT_LENGTH
              ? 'font-medium text-crimson'
              : 'text-mute',
          )}
          aria-live="polite"
        >
          {input.length}/{MAX_PROMPT_LENGTH}
        </p>
      </form>

      {isResetDialogOpen ? (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-ink/45 px-4"
          onClick={closeResetDialog}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-session-title"
            aria-describedby="reset-session-desc"
            className="w-full max-w-[19.5rem] rounded-[12px] border border-line bg-white p-4 shadow-portal"
            onClick={(event) => event.stopPropagation()}
          >
            <h3
              id="reset-session-title"
              className="font-display text-[1.05rem] font-bold tracking-tight text-ink"
            >
              Reset session?
            </h3>
            <p id="reset-session-desc" className="mt-2 text-sm leading-relaxed text-mute">
              Are you sure you want to reset this session? The current
              conversation will be cleared and a new session will start
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                ref={resetCancelRef}
                type="button"
                onClick={closeResetDialog}
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-paper-2"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearView}
                className="rounded-full bg-gold px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-gold-soft"
              >
                Reset session
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
