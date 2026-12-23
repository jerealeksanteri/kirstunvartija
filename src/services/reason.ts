/**
 * The cause of a failed start as text for the screen. Our own messages and SQLite's are plain Errors or, straight from
 * the bridge, text. Of the engine's own errors only the name is given: their messages can quote the value they failed on.
 */
export function reason(error: unknown): string {
  if (error instanceof Error) return (error.name === 'Error' && error.message) || error.name;
  const text = typeof error === 'object' && error !== null && 'detail' in error ? error.detail : error;
  return typeof text === 'string' && text ? text : 'unknown error';
}
