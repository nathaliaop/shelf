/** The parts of the artifact host that shelf uses. */
interface ArtifactSnapshot {
  id: string;
  exists: boolean;
  data(): Record<string, unknown> | undefined;
}
interface ArtifactCollection {
  get(): Promise<{ docs: ArtifactSnapshot[]; metadata: { fromCache: boolean } }>;
  doc(id: string): { set(data: Record<string, unknown>): Promise<void>; delete(): Promise<void> };
}
interface ArtifactCapabilities {
  db: { collection(path: string): ArtifactCollection };
  user: { id(): Promise<string | null> };
  downloads: { save(file: { filename: string; data: string }): Promise<unknown> };
}
interface Window {
  claude?: { use<K extends keyof ArtifactCapabilities>(name: K): Promise<ArtifactCapabilities[K] | null> };
}
