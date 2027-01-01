"use client";

import { useId, useRef } from "react";
import { MAX_COFOUNDERS, MAX_NAME } from "@/lib/startup/founders";

interface FounderNamesProps {
  founder: string;
  cofounders: string[];
  onFounder: (name: string) => void;
  onCofounders: (names: string[]) => void;
  inputClassName: string;
}

/** The founder's name and a list of co-founders. Typed names, no account needed. */
export function FounderNames({ founder, cofounders, onFounder, onCofounders, inputClassName }: FounderNamesProps) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);

  const add = () => {
    onCofounders([...cofounders, ""]);
    // Put the cursor in the new field once it is on the page.
    requestAnimationFrame(() => {
      const inputs = list.current?.querySelectorAll("input");
      inputs?.[inputs.length - 1]?.focus();
    });
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label htmlFor={id} className="text-sm text-on-surface-variant font-medium">Founder name</label>
        <input id={id} type="text" value={founder} maxLength={MAX_NAME} onChange={(e) => onFounder(e.target.value)}
          className={inputClassName} placeholder="e.g. Asha Rao" />
      </div>
      <div className="space-y-2" role="group" aria-labelledby={`${id}-co`}>
        <p id={`${id}-co`} className="text-sm text-on-surface-variant font-medium">Co-founders (optional)</p>
        <div ref={list} className="space-y-2">
          {cofounders.map((name, i) => (
            <div key={i} className="flex gap-2">
              <input type="text" value={name} maxLength={MAX_NAME} aria-label={`Co-founder ${i + 1} name`}
                onChange={(e) => onCofounders(cofounders.map((n, j) => (j === i ? e.target.value : n)))}
                className={`${inputClassName} min-w-0`} placeholder="Full name" />
              <button type="button" aria-label={`Remove co-founder ${i + 1}`}
                onClick={() => onCofounders(cofounders.filter((_, j) => j !== i))}
                className="shrink-0 rounded-lg px-3 text-sm font-semibold text-on-surface-variant hover:text-white">
                Remove
              </button>
            </div>
          ))}
        </div>
        {cofounders.length < MAX_COFOUNDERS && (
          <button type="button" onClick={add}
            className="rounded-xl border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:border-white transition-colors">
            Add a co-founder
          </button>
        )}
        <p className="text-xs text-on-surface-variant">
          These names show on your startup page. Co-founders don&apos;t need an account, but ask them before adding their name.
        </p>
      </div>
    </div>
  );
}
