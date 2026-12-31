import { respond } from "@/server/http";
import { receiveSwitch } from "@/server/switch";

/** The Switch 1 homebrew app sends its play-time codes here when Wi-Fi is on. */
export const POST = (request: Request): Promise<Response> => respond(() => receiveSwitch(request));
