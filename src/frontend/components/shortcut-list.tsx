"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";

import { Kbd } from "@/components/ui/kbd";
import { comboLabel, SHORTCUTS } from "@/lib/shortcuts";
import { useModKey } from "@/lib/use-mod-key";

// Settings -> Shortcuts - rendered straight from lib/shortcuts.ts, the same
// list the global handler matches against.
export function ShortcutList() {
  const t = useTranslations("shortcuts");
  const mac = useModKey() === "⌘";
  return (
    <div className="space-y-2">
      {SHORTCUTS.map((shortcut) => (
        <div key={shortcut.id} className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3">
          <span className="text-sm">{t(shortcut.id)}</span>
          <div className="flex shrink-0 items-center gap-1.5">
            {shortcut.id === "goToPage" ? (
              <>
                <Kbd>1</Kbd>
                <span className="text-xs text-muted-foreground">–</span>
                <Kbd>9</Kbd>
              </>
            ) : (
              shortcut.combos.map((combo, index) => (
                <Fragment key={index}>
                  {index > 0 ? <span className="text-xs text-muted-foreground">{t("or")}</span> : null}
                  <span className="flex items-center gap-0.5">
                    {comboLabel(combo, mac).map((key) => (
                      <Kbd key={key}>{key}</Kbd>
                    ))}
                  </span>
                </Fragment>
              ))
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
