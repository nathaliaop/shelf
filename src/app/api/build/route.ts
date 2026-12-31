/** Which build is out now, so a page left open since an earlier one can tell. */
export const dynamic = "force-static";
export const GET = (): Response => Response.json({ build: process.env.NEXT_PUBLIC_BUILD });
