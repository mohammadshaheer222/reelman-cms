// Client-side real-time event bus to instantly synchronize cached data across components

export const REELMAN_MUTATION_EVENT = 'reelman:data-mutated';

/**
 * Notify all active hooks and widgets that data has changed,
 * triggering immediate background re-synchronization.
 */
export function notifyDataMutated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(REELMAN_MUTATION_EVENT));
  }
}

// Automatically bridge legacy custom events to the mutation event bus
if (typeof window !== 'undefined') {
  const bridgeEvents = ['client-created', 'client-updated', 'client-deleted', 'lead-added'];
  bridgeEvents.forEach((evt) => {
    window.addEventListener(evt, () => {
      window.dispatchEvent(new CustomEvent(REELMAN_MUTATION_EVENT));
    });
  });
}
