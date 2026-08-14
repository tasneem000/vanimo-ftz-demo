import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import ChatWidget from './components/ChatWidget';

/**
 * Local dev preview — same widget as production embed, mounted on #root.
 */
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <div id="vanimo-chat-root">
      <ChatWidget />
    </div>
  </StrictMode>,
);
