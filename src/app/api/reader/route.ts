import { respond } from "@/server/http";
import { receiveBook } from "@/server/reader";
import { notesFor } from "@/server/readerNotes";

/** Every quote, for exlibris to keep a copy in Obsidian. */
export const GET = (request: Request): Promise<Response> => respond(() => notesFor(request));
/** exlibris sends each book here whenever the e-reader has news about it. */
export const PUT = (request: Request): Promise<Response> => respond(() => receiveBook(request));
