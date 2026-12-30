import { accounts, hasAccounts } from "@/server/accounts";

const handle = (request: Request): Promise<Response> | Response => (hasAccounts() ? accounts().handler(request) : Response.json({ error: "needs_key", service: "shelf" }, { status: 503 }));
export { handle as GET, handle as POST };
