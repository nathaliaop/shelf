const hex = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

/** What is kept of a key: enough to recognise it, not to use it. */
export const fingerprint = async (text: string): Promise<string> => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));

/** The key an e-reader's server proves whose books it brings with. */
export const newReaderKey = (): string => `shelf_${hex(crypto.getRandomValues(new Uint8Array(32)))}`;
