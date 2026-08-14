import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import ChatWidget from './components/ChatWidget';
import { setApiBaseUrl } from './services/api';

export const MOUNT_ID = 'vanimo-chat-root';

/**
 * Mounts the Vanimo FTZ chat widget into the host page.
 * Expects `<div id="vanimo-chat-root" data-api-base-url="..."></div>`.
 */
export function mountVanimoChatWidget(container = document.getElementById(MOUNT_ID)) {
  if (!container) {
    console.error(
      `[VanimoChat] Mount element #${MOUNT_ID} not found. Add <div id="${MOUNT_ID}"></div> before the script tag.`,
    );
    return null;
  }

  const apiBaseUrl = container.dataset.apiBaseUrl?.trim();
  if (apiBaseUrl) {
    setApiBaseUrl(apiBaseUrl);
  }

  const root = createRoot(container);
  root.render(
    <StrictMode>
      <ChatWidget />
    </StrictMode>,
  );

  return root;
}

function autoMount() {
  mountVanimoChatWidget();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoMount);
} else {
  autoMount();
}

// Expose for manual init if the host loads the script before the mount node exists.
if (typeof window !== 'undefined') {
  window.VanimoChatWidget = { mount: mountVanimoChatWidget, MOUNT_ID };
}
