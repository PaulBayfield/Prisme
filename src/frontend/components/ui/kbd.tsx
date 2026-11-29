import { cn } from "@/lib/utils";

// Keyboard key hint - used by the shortcuts list, the command palette, the
// sidebar and the account menu.
export function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "pointer-events-none inline-flex h-5 min-w-5 items-center justify-center gap-0.5 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium whitespace-nowrap text-muted-foreground select-none",
        className,
      )}
      {...props}
    />
  );
}
