import type { ReaderReport } from "@/domain/reader";
import type { Library } from "@/domain/types";

/** Somewhere a library can live besides this device. Your account is one, an artifact's own database is another. */
export interface Remote {
  /** Null only when the remote answered and holds nothing. A failure throws. */
  pull(): Promise<Library | null>;
  /** Sends what changed between two libraries. `before` is what the remote is known to hold. */
  push(before: Library | null, after: Library): Promise<void>;
  /** What an e-reader said since. `seen` is the stamp already taken in for each of its books. */
  reports?(seen: ReadonlyMap<string, string>): Promise<ReaderReport[]>;
}
