import { respond } from "@/server/http";
import { status } from "@/server/status";

export const dynamic = "force-dynamic";

/** Open to anyone, for the person setting shelf up: "ok", or what is left to do, for each service. */
export const GET = (): Promise<Response> => respond(status);
