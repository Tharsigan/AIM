"use client";

import React, { useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

interface MathTextProps {
  text: string;
  className?: string;
}

type MathPart =
  | { type: "block" | "inline"; html: string }
  | { type: "text"; value: string };

/**
 * Renders text containing inline ($...$) or block ($$...$$) LaTeX equations
 * using KaTeX while preserving surrounding prose and chemical formulas.
 */
export const MathText = React.memo(function MathText({
  text,
  className = "",
}: MathTextProps) {
  const renderedParts = useMemo<MathPart[]>(() => {
    if (!text) return [];
    const parts = text.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+?\$)/g);

    return parts.map((part) => {
      if (part.startsWith("$$") && part.endsWith("$$")) {
        const expr = part.slice(2, -2).trim();
        try {
          return {
            type: "block",
            html: katex.renderToString(expr, {
              displayMode: true,
              throwOnError: false,
            }),
          };
        } catch {
          return { type: "text", value: part };
        }
      }
      if (part.startsWith("$") && part.endsWith("$")) {
        const expr = part.slice(1, -1).trim();
        try {
          return {
            type: "inline",
            html: katex.renderToString(expr, {
              displayMode: false,
              throwOnError: false,
            }),
          };
        } catch {
          return { type: "text", value: part };
        }
      }
      return { type: "text", value: part };
    });
  }, [text]);

  if (!text) return null;

  return (
    <span className={className}>
      {renderedParts.map((part, idx) => {
        if (part.type === "block") {
          return (
            <span
              key={idx}
              className="block my-2 overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: part.html }}
            />
          );
        }
        if (part.type === "inline") {
          return (
            <span
              key={idx}
              className="inline-block align-middle"
              dangerouslySetInnerHTML={{ __html: part.html }}
            />
          );
        }
        if (part.type === "text") {
          return <React.Fragment key={idx}>{part.value}</React.Fragment>;
        }
        return null;
      })}
    </span>
  );
});
