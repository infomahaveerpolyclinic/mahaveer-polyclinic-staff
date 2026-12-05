import { createContext, useContext } from "react";
import pages from "./staff-pages.json";

export const PageAccess = createContext({ canWrite: true });

export function usePageAccess() {
  return useContext(PageAccess);
}

export function canUsePage(user, page, action) {
  if (user.role === "owner") return true;
  const definition = pages[page];
  const roles = action === "write" ? definition?.writers : definition?.roles;
  if (!roles?.includes(user.role)) return false;
  const mode = user.page_access?.[page];
  return mode === undefined || mode === action || mode === "read_write";
}
