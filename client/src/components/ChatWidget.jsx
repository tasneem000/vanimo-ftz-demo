import { useEffect, useRef, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { cn } from '../utils/cn';
import ChatWindow from './ChatWindow';

/**
 * Floating chat widget with bottom-right launcher (matches site .float-contact).
 * ChatWindow mounts after first open; history loads only while the panel is visible.
 */
export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const fabRef = useRef(null);

  function openPanel() {
    setHasOpened(true);
    setIsOpen(true);
  }

  function closePanel() {
    setIsOpen(false);
    requestAnimationFrame(() => {
      fabRef.current?.focus();
    });
  }

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePanel();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  return (
    <>
      <div
        id="vanimo-chat-panel"
        role="dialog"
        aria-modal={isOpen}
        aria-labelledby="vanimo-chat-title"
        inert={!isOpen}
        className={cn(
          'fixed z-50 flex flex-col overflow-hidden border border-line bg-paper shadow-portal',
          'origin-bottom-right transition-all duration-300 ease-in-out',
          'inset-x-3 top-3 bottom-3 h-auto w-auto rounded-[10px]',
          'sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100vh-3rem))] sm:w-[400px]',
          isOpen
            ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
            : 'pointer-events-none translate-y-3 scale-[0.98] opacity-0',
        )}
        aria-hidden={!isOpen}
      >
        {hasOpened ? (
          <ChatWindow isActive={isOpen} onClose={closePanel} />
        ) : null}
      </div>

      <button
        ref={fabRef}
        type="button"
        onClick={openPanel}
        className={cn(
          'fixed bottom-6 right-6 z-50 inline-flex items-center gap-2 rounded-portal',
          'border border-white/12 bg-ink-2 px-5 py-3.5 text-sm font-semibold text-white shadow-portal',
          'transition-[transform,background] duration-200 hover:-translate-y-0.5 hover:bg-ink hover:text-white',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2',
          isOpen && 'pointer-events-none invisible opacity-0',
        )}
        aria-label="Open Vanimo FTZ Investment Advisor"
        aria-expanded={isOpen}
        aria-controls="vanimo-chat-panel"
        tabIndex={isOpen ? -1 : 0}
      >
        <MessageSquare
          className="h-[0.95rem] w-[0.95rem] fill-gold text-gold"
          fill="currentColor"
          strokeWidth={0}
          aria-hidden="true"
        />
        <span>Investment Advisor</span>
      </button>
    </>
  );
}
