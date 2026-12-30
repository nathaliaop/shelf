/** The browser's own QR reader. Android has it; where it is missing, the phone's camera app opens the link instead. */
interface Detector {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
}
interface DetectorClass {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats: () => Promise<string[]>;
}
const detectorClass = (): DetectorClass | undefined => (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;

export async function canScan(): Promise<boolean> {
  try {
    return typeof navigator.mediaDevices?.getUserMedia === "function" && ((await detectorClass()?.getSupportedFormats())?.includes("qr_code") ?? false);
  } catch {
    return false;
  }
}

/** Fills the video with the back camera and hands over the first code that is wanted. Rejects if the camera cannot open. */
export async function scan(video: HTMLVideoElement, wanted: (text: string) => boolean, signal: AbortSignal): Promise<string | null> {
  const Reader = detectorClass();
  if (!Reader) return null;
  // A full code has small dots, so ask for a sharp picture.
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } } });
  try {
    if (signal.aborted) return null;
    video.srcObject = stream;
    await video.play();
    const reader = new Reader({ formats: ["qr_code"] });
    while (!signal.aborted) {
      // A frame that cannot be read is no reason to stop: the next one is a moment away.
      const codes = await reader.detect(video).catch(() => []);
      const found = codes.find((c) => wanted(c.rawValue));
      if (found && !signal.aborted) return found.rawValue;
      await new Promise((done) => setTimeout(done, 150));
    }
    return null;
  } catch (e) {
    // Closing the screen interrupts the video, which is not a failure.
    if (signal.aborted) return null;
    throw e;
  } finally {
    stream.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  }
}
