/** useColors 能取到的颜色，需要更多时在这里加 */
export const colorNames = [
  "primary",
  "track",
  "primary-foreground",
  "background",
  "foreground",
  "muted",
  "muted-foreground",
  "popover",
  "border",
  "destructive",
  "glow-a",
  "glow-b",
] as const;

export type Colors = Record<(typeof colorNames)[number], string>;
