import { useEffect, useRef, useState } from 'react';
import {
  TYPEWRITER_TICK_MS,
  getNextTypewriterIndex,
  stabilizeStreamingMarkdown,
} from '../utils/typewriter';
import MarkdownMessage from './MarkdownMessage';

/**
 * Reveals assistant markdown in word-sized chunks, matching the draft typewriter.
 * @param {{
 *   text: string,
 *   onProgress?: () => void,
 *   onComplete?: () => void,
 * }} props
 */
export default function TypewriterMarkdown({ text, onProgress, onComplete }) {
  const [shown, setShown] = useState('');
  const [isStreaming, setIsStreaming] = useState(true);
  const onProgressRef = useRef(onProgress);
  const onCompleteRef = useRef(onComplete);
  const completedRef = useRef(false);

  useEffect(() => {
    onProgressRef.current = onProgress;
    onCompleteRef.current = onComplete;
  }, [onProgress, onComplete]);

  useEffect(() => {
    const fullText = text ?? '';
    let index = 0;
    let timer = null;
    let cancelled = false;
    let scrollPending = false;
    completedRef.current = false;

    setShown('');
    setIsStreaming(true);

    function finish() {
      if (completedRef.current) return;
      completedRef.current = true;
      setShown(fullText);
      setIsStreaming(false);
      onProgressRef.current?.();
      onCompleteRef.current?.();
    }

    function scheduleScroll() {
      if (!onProgressRef.current || scrollPending) return;
      scrollPending = true;
      requestAnimationFrame(() => {
        onProgressRef.current?.();
        scrollPending = false;
      });
    }

    function tick() {
      if (cancelled) return;

      if (index >= fullText.length) {
        finish();
        return;
      }

      const nextIndex = getNextTypewriterIndex(fullText, index);
      index = nextIndex <= index ? fullText.length : nextIndex;
      setShown(fullText.slice(0, index));
      scheduleScroll();
      timer = window.setTimeout(tick, TYPEWRITER_TICK_MS);
    }

    tick();

    return () => {
      cancelled = true;
      if (timer !== null) {
        window.clearTimeout(timer);
      }
    };
  }, [text]);

  return (
    <MarkdownMessage
      content={isStreaming ? stabilizeStreamingMarkdown(shown) : shown}
      isStreaming={isStreaming}
    />
  );
}
