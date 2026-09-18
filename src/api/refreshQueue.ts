/**
 * Single-flight refresh queue: concurrent 401s share one refresh call
 * instead of stampeding the backend (which would trip reuse detection).
 */
export function createRefreshQueue() {
  let pending: Promise<string | null> | null = null;

  return (refreshFn: () => Promise<string | null>): Promise<string | null> => {
    if (!pending) {
      pending = refreshFn()
        .catch(() => null)
        .finally(() => {
          pending = null;
        });
    }
    return pending;
  };
}

export const refreshQueue = createRefreshQueue();
