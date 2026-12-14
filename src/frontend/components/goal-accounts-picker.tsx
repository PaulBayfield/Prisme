"use client";

import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Account } from "@/lib/types";

// Multi-select list of accounts for a savings goal - same check-row style as
// the transaction filters' account list. What an empty selection means is up
// to the caller (all accounts for a category goal, invalid for an account
// goal), so it only renders `emptyHint` under the list when nothing's picked.
export function GoalAccountsPicker({
  accounts,
  value,
  onChange,
  emptyHint,
}: {
  accounts: Account[];
  value: string[];
  onChange: (next: string[]) => void;
  emptyHint?: string;
}) {
  function toggle(internalId: string) {
    onChange(value.includes(internalId) ? value.filter((id) => id !== internalId) : [...value, internalId]);
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex max-h-48 flex-col gap-0.5 overflow-y-auto rounded-md border p-1">
        {accounts.map((account) => {
          const isSelected = value.includes(account.internalId);
          return (
            <button
              key={account.internalId}
              type="button"
              role="checkbox"
              aria-checked={isSelected}
              onClick={() => toggle(account.internalId)}
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-muted"
            >
              <span
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-[4px] border",
                  isSelected ? "border-primary bg-primary text-primary-foreground" : "border-input",
                )}
              >
                <Check className={cn("size-3", isSelected ? "opacity-100" : "opacity-0")} />
              </span>
              {account.label}
            </button>
          );
        })}
      </div>
      {value.length === 0 && emptyHint ? <p className="text-xs text-muted-foreground">{emptyHint}</p> : null}
    </div>
  );
}
