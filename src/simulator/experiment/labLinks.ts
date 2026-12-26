import { LAB_PATHS, type LabId } from "./types.ts";

// Lab links stored in notebook cells are UNTRUSTED (they can come from imported
// files). Only same-lab relative paths, optionally carrying a "#s=" share
// fragment, or absolute http(s) URLs pointing at the same lab path are accepted.
// Anything else (javascript:, data:, other routes, protocol-relative URLs) is
// rejected so a notebook can never render an unsafe href.

export type LabLinkCheck = { ok: true; href: string } | { ok: false; reason: string };

const SAFE_FRAGMENT = /^#s=[A-Za-z0-9\-_.%]*$/;

function splitFragment(value: string): { path: string; fragment: string } | null {
  const hash = value.indexOf("#");
  if (hash === -1) return { path: value, fragment: "" };
  const fragment = value.slice(hash);
  if (!SAFE_FRAGMENT.test(fragment)) return null;
  return { path: value.slice(0, hash), fragment };
}

/**
 * Validates a lab link for `lab` and returns a normalized relative href
 * (e.g. "/qutrit#s=v1b.…"). An empty string means "open the lab home".
 */
export function checkLabLink(lab: LabId, raw: string): LabLinkCheck {
  const value = raw.trim();
  const labPath = LAB_PATHS[lab];
  if (value === "") return { ok: true, href: labPath };

  if (value.startsWith("#")) {
    return SAFE_FRAGMENT.test(value) ? { ok: true, href: `${labPath}${value}` } : { ok: false, reason: "invalid share fragment" };
  }
  if (/^v1b\.[A-Za-z0-9\-_]*$/.test(value)) return { ok: true, href: `${labPath}#s=${value}` };

  if (/[\u0000-\u0020\\]/.test(value)) return { ok: false, reason: "contains whitespace or control characters" };

  const parts = splitFragment(value);
  if (!parts) return { ok: false, reason: "invalid share fragment" };

  let path = parts.path;
  if (/^https?:\/\//i.test(path)) {
    let url: URL;
    try {
      url = new URL(path);
    } catch {
      return { ok: false, reason: "malformed URL" };
    }
    if (url.username || url.password || url.search) return { ok: false, reason: "URL must not carry credentials or a query" };
    path = url.pathname;
  } else if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//")) {
    return { ok: false, reason: "only relative lab paths or http(s) URLs are allowed" };
  }

  if (path.endsWith("/") && path.length > 1) path = path.slice(0, -1);
  if (path !== labPath) return { ok: false, reason: `link must point to ${labPath}` };
  return { ok: true, href: `${labPath}${parts.fragment}` };
}

/** Safe href for rendering: falls back to the lab home if the stored link is invalid. */
export function labHref(lab: LabId, link: string): string {
  const check = checkLabLink(lab, link);
  return check.ok ? check.href : LAB_PATHS[lab];
}

/** True when the link carries a share payload. */
export function hasSharePayload(link: string): boolean {
  return link.includes("#s=") && !link.endsWith("#s=");
}
