import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  variant?: "ghost" | "surface" | "dark";
}

export function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  className = "",
  variant = "surface",
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }

    setCopied(true);
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = window.setTimeout(() => setCopied(false), 1800);
  }

  const baseStyle: React.CSSProperties =
    variant === "dark"
      ? {
          backgroundColor: copied
            ? "rgba(74, 210, 149, 0.14)"
            : "rgba(255, 255, 255, 0.05)",
          borderColor: copied
            ? "rgba(74, 210, 149, 0.45)"
            : "rgba(255, 255, 255, 0.12)",
          color: copied ? "#4ad295" : "#b6c2cf",
        }
      : variant === "ghost"
        ? {
            backgroundColor: copied ? "var(--green-soft)" : "transparent",
            borderColor: "transparent",
            color: copied ? "var(--green)" : "var(--text-muted)",
          }
        : {
            backgroundColor: copied ? "var(--green-soft)" : "var(--surface-elevated)",
            borderColor: copied ? "var(--green)" : "var(--border-strong)",
            color: copied ? "var(--green)" : "var(--text-secondary)",
          };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? copiedLabel : label}
      className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-medium transition-colors hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#39d0d8]/60 ${className}`}
      style={baseStyle}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
