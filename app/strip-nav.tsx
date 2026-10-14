"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export type StripLight = {
  name: string;
  color: string;
  value: string;
  title: string;
};

export type FaultTickerItem = {
  label: string;
  group: string;
  tone: string;
};

const PIN_EVENT = "magneto-pin-group";

export function groupForLight(lightName: string): string {
  return lightName === "MQTT" ? "Health" : lightName;
}

export function pinGroup(group: string) {
  if (typeof window === "undefined") return;
  if (!group) return;
  window.dispatchEvent(new CustomEvent(PIN_EVENT, { detail: group }));
  const el = document.querySelector(
    `details.mg-group[aria-label="${group}"]`,
  ) as HTMLDetailsElement | null;
  if (!el) return;
  el.open = true;
  el.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

/** v0.87: pin a group open without scrolling (offline banner must not hide in a collapsed group). */
export function pinGroupOpen(group: string) {
  if (typeof window === "undefined" || !group) return;
  window.dispatchEvent(new CustomEvent(PIN_EVENT, { detail: group }));
}

function itemsSig(items: FaultTickerItem[]): string {
  return items.map((i) => `${i.group}\0${i.label}\0${i.tone}`).join("\n");
}

/** v0.67: clickable fault ticker (buttons); skips DOM rebuild when list unchanged. */
export function FaultTicker({ items }: { items: FaultTickerItem[] }) {
  const rootRef = useRef<HTMLParagraphElement>(null);
  const sigRef = useRef<string>("");
  const [display, setDisplay] = useState<FaultTickerItem[]>(items);

  useLayoutEffect(() => {
    const next = itemsSig(items);
    if (next === sigRef.current) return; // Q2: skip unchanged rebuild
    const active = document.activeElement;
    const keepGroup =
      active instanceof HTMLElement &&
      rootRef.current &&
      rootRef.current.contains(active)
        ? active.getAttribute("data-group")
        : null;
    sigRef.current = next;
    setDisplay(items);
    if (keepGroup) {
      requestAnimationFrame(() => {
        const btn = rootRef.current?.querySelector(
          `button[data-group="${keepGroup}"]`,
        ) as HTMLButtonElement | null;
        btn?.focus();
      });
    }
  }, [items]);

  if (display.length === 0) return null;

  return (
    <p className="fault-ticker" role="status" ref={rootRef}>
      {display.map((it, i) => (
        <span key={it.group}>
          {i > 0 ? (
            <span className="fault-ticker-sep" aria-hidden="true">
              {" · "}
            </span>
          ) : null}
          <button
            type="button"
            className="fault-ticker-btn"
            data-group={it.group}
            data-tone={it.tone}
            onClick={() => pinGroup(it.group)}
          >
            {it.label}
          </button>
        </span>
      ))}
    </p>
  );
}

export function MissionStrip({ lights }: { lights: StripLight[] }) {
  const activate = useCallback((lightName: string) => {
    pinGroup(groupForLight(lightName));
  }, []);

  const onKey = useCallback(
    (lightName: string, e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activate(lightName);
      }
    },
    [activate],
  );

  return (
    <div
      className="mission"
      role="group"
      aria-label="Mission strip"
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "0.75rem",
        padding: "0.85rem 1rem",
        marginBottom: "1.5rem",
        border: "1px solid #2a3540",
        borderRadius: 10,
        background: "#12181e",
      }}
    >
      {lights.map((L) => (
        <div
          key={L.name}
          className="light"
          role="button"
          tabIndex={0}
          title={L.title}
          aria-label={`${L.name} ${L.value}`}
          onClick={() => activate(L.name)}
          onKeyDown={(e) => onKey(L.name, e)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            minWidth: "9.5rem",
            padding: "0.35rem 0.55rem",
            borderRadius: 8,
            background: "#1a222a",
            cursor: "pointer",
          }}
        >
          <span
            aria-hidden
            className={
              L.color === "#f0d78c" || L.color === "#f0a8a8" ? "dot breath" : "dot"
            }
            style={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              background: L.color,
              boxShadow: `0 0 8px ${L.color}`,
              flexShrink: 0,
            }}
          />
          <div>
            <div
              style={{
                fontSize: "0.72rem",
                opacity: 0.65,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
              }}
            >
              {L.name}
            </div>
            <div
              style={{
                fontVariantNumeric: "tabular-nums",
                color: L.color,
                fontSize: "0.95rem",
              }}
            >
              {L.value}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export type SumTone = "plain" | "grey" | "amber" | "red";

export function MgGroup({
  label,
  clear,
  sum,
  tone = "plain",
  children,
}: {
  label: string;
  clear: boolean;
  sum: string;
  tone?: SumTone;
  children: ReactNode;
}) {
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    const onPin = (e: Event) => {
      const ce = e as CustomEvent<string>;
      if (ce.detail === label) setPinned(true);
    };
    window.addEventListener(PIN_EVENT, onPin);
    return () => window.removeEventListener(PIN_EVENT, onPin);
  }, [label]);

  return (
    <details
      className="mg-group"
      aria-label={label}
      open={pinned || !clear}
      onToggle={(e) => {
        if (!e.currentTarget.open) setPinned(false);
      }}
    >
      <summary>
        <span className="mg-group-title">{label}</span>
        <span className={tone === "plain" ? "mg-sum" : `mg-sum sum-${tone}`}>{sum}</span>
      </summary>
      {children}
    </details>
  );
}
