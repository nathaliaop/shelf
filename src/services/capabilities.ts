/**
 * What this copy of shelf can do. The Next.js app has a server behind it; the exported
 * single-file artifact does not, and its build replaces this constant.
 */
declare const __SHELF_STANDALONE__: boolean | undefined;
export const STANDALONE: boolean = typeof __SHELF_STANDALONE__ !== "undefined" && __SHELF_STANDALONE__ === true;
