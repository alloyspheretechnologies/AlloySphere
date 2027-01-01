import { isPersonName } from "@/lib/startup/founders";

/** Under the startup name field, so the company's name and a person's name don't get mixed up. */
export function StartupNameHint({ id, startupName, founder }: { id: string; startupName: string; founder: string }) {
  return (
    <p id={id} className="text-xs text-on-surface-variant" aria-live="polite">
      {isPersonName(startupName, founder)
        ? "This is the same as the founder's name. Use your startup's own name if it has one."
        : "Your company or project's name, not your own."}
    </p>
  );
}
