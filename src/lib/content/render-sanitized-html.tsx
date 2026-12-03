import { createElement, type ReactNode } from "react";
import { sanitizeEventHtml } from "@/lib/content/sanitize-event-html";

const ALLOWED_TAGS = new Set([
  "a",
  "blockquote",
  "br",
  "code",
  "em",
  "h2",
  "h3",
  "h4",
  "hr",
  "img",
  "li",
  "ol",
  "p",
  "pre",
  "span",
  "strong",
  "ul",
]);

const VOID_TAGS = new Set(["br", "hr", "img"]);

const ALLOWED_ATTRIBUTES: Record<string, ReadonlySet<string>> = {
  a: new Set(["href", "name", "rel", "target", "title"]),
  img: new Set(["alt", "height", "src", "title", "width"]),
  span: new Set(["title"]),
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  nbsp: "\u00a0",
  quot: '"',
};

function decodeHtmlEntities(input: string): string {
  return input.replace(
    /&(?:#x([0-9a-fA-F]+)|#(\d+)|(amp|apos|gt|lt|nbsp|quot));/g,
    (match, hex?: string, dec?: string, named?: string) => {
      if (hex) {
        const codePoint = Number.parseInt(hex, 16);
        return Number.isFinite(codePoint) && codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : match;
      }
      if (dec) {
        const codePoint = Number.parseInt(dec, 10);
        return Number.isFinite(codePoint) && codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : match;
      }
      return named ? (NAMED_ENTITIES[named] ?? match) : match;
    }
  );
}

function isSafeUrl(raw: string, allowedSchemes: readonly string[]): boolean {
  const value = raw.trim();
  if (!value) {
    return false;
  }
  if (value.startsWith("/") && !value.startsWith("//")) {
    return true;
  }
  if (value.startsWith("#")) {
    return allowedSchemes.includes("#");
  }
  try {
    const parsed = new URL(value);
    const scheme = parsed.protocol.replace(/:$/, "").toLowerCase();
    return allowedSchemes.includes(scheme);
  } catch {
    return false;
  }
}

function isWhitespace(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 12 || code === 13;
}

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  let index = 0;
  const length = raw.length;

  while (index < length) {
    while (index < length && (isWhitespace(raw.charCodeAt(index)) || raw[index] === "/")) {
      index += 1;
    }
    if (index >= length) {
      break;
    }

    const nameStart = index;
    while (
      index < length &&
      !isWhitespace(raw.charCodeAt(index)) &&
      raw[index] !== "=" &&
      raw[index] !== "/"
    ) {
      index += 1;
    }
    const name = raw.slice(nameStart, index).toLowerCase();
    if (!name) {
      index += 1;
      continue;
    }

    while (index < length && isWhitespace(raw.charCodeAt(index))) {
      index += 1;
    }

    let value = "";
    if (index < length && raw[index] === "=") {
      index += 1;
      while (index < length && isWhitespace(raw.charCodeAt(index))) {
        index += 1;
      }
      if (index < length && (raw[index] === '"' || raw[index] === "'")) {
        const quote = raw[index];
        index += 1;
        const valStart = index;
        while (index < length && raw[index] !== quote) {
          index += 1;
        }
        value = decodeHtmlEntities(raw.slice(valStart, index));
        if (index < length && raw[index] === quote) {
          index += 1;
        }
      } else {
        const valStart = index;
        while (index < length && !isWhitespace(raw.charCodeAt(index))) {
          index += 1;
        }
        value = decodeHtmlEntities(raw.slice(valStart, index));
      }
    }

    attrs[name] = value;
  }

  return attrs;
}

type ElementNode = {
  attrs: Record<string, string>;
  children: ParsedNode[];
  tag: string;
};

type ParsedNode = string | ElementNode;

function parseSanitizedHtml(html: string): ParsedNode[] {
  const root: ElementNode = { attrs: {}, children: [], tag: "root" };
  const stack: ElementNode[] = [root];
  let cursor = 0;
  const length = html.length;

  while (cursor < length) {
    const openAngle = html.indexOf("<", cursor);
    if (openAngle === -1) {
      const text = decodeHtmlEntities(html.slice(cursor));
      if (text) {
        stack[stack.length - 1].children.push(text);
      }
      break;
    }

    if (openAngle > cursor) {
      const text = decodeHtmlEntities(html.slice(cursor, openAngle));
      if (text) {
        stack[stack.length - 1].children.push(text);
      }
    }

    const closeAngle = html.indexOf(">", openAngle + 1);
    if (closeAngle === -1) {
      break;
    }

    const rawTag = html.slice(openAngle + 1, closeAngle).trim();
    cursor = closeAngle + 1;

    if (!rawTag) {
      continue;
    }

    if (rawTag.startsWith("/")) {
      const closingName = rawTag.slice(1).trim().toLowerCase();
      for (let i = stack.length - 1; i >= 1; i -= 1) {
        if (stack[i].tag === closingName) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    let nameEnd = 0;
    while (
      nameEnd < rawTag.length &&
      !isWhitespace(rawTag.charCodeAt(nameEnd)) &&
      rawTag[nameEnd] !== "/"
    ) {
      nameEnd += 1;
    }

    const tagName = rawTag.slice(0, nameEnd).toLowerCase();
    if (!ALLOWED_TAGS.has(tagName)) {
      continue;
    }

    const selfClosing = rawTag.endsWith("/") || VOID_TAGS.has(tagName);
    const attrSlice = rawTag.slice(nameEnd, rawTag.endsWith("/") ? -1 : undefined);
    const element: ElementNode = {
      attrs: parseAttributes(attrSlice),
      children: [],
      tag: tagName,
    };

    stack[stack.length - 1].children.push(element);
    if (!selfClosing) {
      stack.push(element);
    }
  }

  return root.children;
}

function buildSafeProps(tag: string, attrs: Record<string, string>, key: number): Record<string, unknown> {
  const props: Record<string, unknown> = { key };
  const allowed = ALLOWED_ATTRIBUTES[tag];

  if (allowed) {
    for (const [name, value] of Object.entries(attrs)) {
      if (!allowed.has(name)) {
        continue;
      }
      if (tag === "a" && name === "href") {
        if (isSafeUrl(value, ["http", "https", "mailto", "tel", "#"])) {
          props.href = value;
        }
        continue;
      }
      if (tag === "img" && name === "src") {
        if (isSafeUrl(value, ["http", "https"])) {
          props.src = value;
        }
        continue;
      }
      props[name] = value;
    }
  }

  if (tag === "a") {
    props.rel = "noreferrer";
    props.target = "_blank";
  }

  return props;
}

function renderNodes(nodes: ParsedNode[]): ReactNode[] {
  return nodes.map((node, index) => {
    if (typeof node === "string") {
      return node;
    }

    const props = buildSafeProps(node.tag, node.attrs, index);
    if (VOID_TAGS.has(node.tag)) {
      return createElement(node.tag, props);
    }

    return createElement(node.tag, props, ...renderNodes(node.children));
  });
}

/**
 * Sanitizes untrusted event HTML with `sanitize-html` and converts the strict
 * allowlisted output into pure React elements without `dangerouslySetInnerHTML`.
 */
export function renderSanitizedEventHtml(content: string): ReactNode[] {
  const sanitized = sanitizeEventHtml(content);
  return renderNodes(parseSanitizedHtml(sanitized));
}
