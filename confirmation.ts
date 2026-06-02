// ═══════════════════════════════════════════
// ARCANE CONFIRMATION / PROMPT RITUALS
// ═══════════════════════════════════════════
// Replaces native confirm() and prompt() with
// arcane-themed custom modals featuring the ⚔️ sigil.

type ConfirmResolve = (value: boolean) => void;
type PromptResolve = (value: string | null) => void;

let confirmResolve: ConfirmResolve | null = null;
let promptResolve: PromptResolve | null = null;
let promptMode = false;

export function initConfirmation() {
  const overlay = document.getElementById('confirm-overlay');
  if (!overlay) return;

  document.getElementById('confirm-ok')?.addEventListener('click', () => {
    if (promptMode && promptResolve) {
      const input = document.getElementById('confirm-prompt-input') as HTMLInputElement;
      promptResolve(input.value || null);
    } else if (confirmResolve) {
      confirmResolve(true);
    }
    closeConfirmOverlay();
  });

  document.getElementById('confirm-cancel')?.addEventListener('click', () => {
    resolveReject(false);
    closeConfirmOverlay();
  });

  document.querySelectorAll('.close-confirm').forEach(btn => {
    btn.addEventListener('click', () => {
      resolveReject(false);
      closeConfirmOverlay();
    });
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      resolveReject(false);
      closeConfirmOverlay();
    }
  });

  document.getElementById('confirm-prompt-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('confirm-ok')?.click();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      document.getElementById('confirm-cancel')?.click();
    }
  });
}

function resolveReject(value: boolean) {
  if (promptResolve) {
    promptResolve(null);
    promptResolve = null;
  }
  if (confirmResolve) {
    confirmResolve(value);
    confirmResolve = null;
  }
}

function closeConfirmOverlay() {
  const overlay = document.getElementById('confirm-overlay');
  if (overlay) {
    overlay.classList.add('hidden');
  }
  promptMode = false;
  confirmResolve = null;
  promptResolve = null;
}

/**
 * Show an arcane-themed confirmation dialog.
 * Returns a Promise<boolean> — true if confirmed, false if cancelled.
 */
export function showConfirm(message: string, title = '⚔️ Confirm'): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const overlay = document.getElementById('confirm-overlay');
    if (!overlay) {
      // Fallback to native confirm if modal not in DOM
      resolve(window.confirm(message));
      return;
    }

    // Set title
    const titleEl = document.getElementById('confirm-title');
    if (titleEl) titleEl.textContent = title;

    // Set message
    const msgEl = document.getElementById('confirm-message');
    if (msgEl) msgEl.textContent = message;

    // Hide prompt input
    const promptWrap = document.getElementById('confirm-prompt-wrap');
    if (promptWrap) promptWrap.classList.add('hidden');

    // Set button text
    const okBtn = document.getElementById('confirm-ok');
    if (okBtn) okBtn.textContent = '⚔️ Confirm';

    promptMode = false;
    confirmResolve = resolve;

    overlay.classList.remove('hidden');
    // Focus on the OK button for keyboard accessibility
    setTimeout(() => okBtn?.focus(), 100);
  });
}

/**
 * Show an arcane-themed prompt dialog.
 * Returns a Promise<string | null> — the input value or null if cancelled.
 */
export function showPrompt(message: string, defaultValue = '', title = '⚔️ Speak'): Promise<string | null> {
  return new Promise<string | null>((resolve) => {
    const overlay = document.getElementById('confirm-overlay');
    if (!overlay) {
      // Fallback to native prompt if modal not in DOM
      resolve(window.prompt(message, defaultValue));
      return;
    }

    // Set title
    const titleEl = document.getElementById('confirm-title');
    if (titleEl) titleEl.textContent = title;

    // Set message
    const msgEl = document.getElementById('confirm-message');
    if (msgEl) msgEl.textContent = message;

    // Show and set prompt input
    const promptWrap = document.getElementById('confirm-prompt-wrap');
    if (promptWrap) promptWrap.classList.remove('hidden');

    const input = document.getElementById('confirm-prompt-input') as HTMLInputElement;
    if (input) {
      input.value = defaultValue;
      input.type = 'text';
    }

    // Set button text
    const okBtn = document.getElementById('confirm-ok');
    if (okBtn) okBtn.textContent = '⚔️ Inscribe';

    promptMode = true;
    promptResolve = resolve;

    overlay.classList.remove('hidden');
    // Focus on the input field
    setTimeout(() => input?.focus(), 100);
    // Select text if there's a default value
    setTimeout(() => input?.select(), 150);
  });
}

/**
 * Convenience: showPrompt with password type (no echo masking since CSS handles it).
 * For sensitive input, set input type="password".
 */
export function showPromptSecret(message: string, title = '⚔️ Seal'): Promise<string | null> {
  return new Promise<string | null>((resolve) => {
    const overlay = document.getElementById('confirm-overlay');
    if (!overlay) {
      resolve(window.prompt(message));
      return;
    }

    const titleEl = document.getElementById('confirm-title');
    if (titleEl) titleEl.textContent = title;

    const msgEl = document.getElementById('confirm-message');
    if (msgEl) msgEl.textContent = message;

    const promptWrap = document.getElementById('confirm-prompt-wrap');
    if (promptWrap) promptWrap.classList.remove('hidden');

    const input = document.getElementById('confirm-prompt-input') as HTMLInputElement;
    if (input) {
      input.value = '';
      input.type = 'password';
    }

    const okBtn = document.getElementById('confirm-ok');
    if (okBtn) okBtn.textContent = '⚔️ Unseal';

    promptMode = true;
    promptResolve = resolve;

    overlay.classList.remove('hidden');
    setTimeout(() => input?.focus(), 100);
  });
}