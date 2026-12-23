import type { LucideIcon } from "lucide-react-native";
import { withUniwind } from "uniwind";

import { cn } from "@/lib/cn";

import type { IconProps } from "./icon-props";

type IconBaseProps = {
  as: LucideIcon;
  size?: number;
  color?: string;
  solid?: boolean;
  strokeWidth?: number;
};

function IconBase({ as: LucideComponent, size, color, solid, strokeWidth }: IconBaseProps) {
  return (
    <LucideComponent
      size={size}
      color={color}
      fill={solid ? color : "none"}
      strokeWidth={strokeWidth}
    />
  );
}

const StyledIcon = withUniwind(IconBase, {
  size: { fromClassName: "sizeClassName", styleProperty: "width" },
  color: { fromClassName: "colorClassName", styleProperty: "color" },
});

/**
 * Lucide 图标。从单独的路径引入，避免把整个图标库打进包里：
 *
 *   import Search from "lucide-react-native/icons/search";
 *   <Icon as={Search} className="size-5 text-primary" />
 */
export function Icon({ className, ...props }: IconProps) {
  const classes = cn("size-6 text-foreground", className);
  return <StyledIcon sizeClassName={classes} colorClassName={classes} {...props} />;
}
