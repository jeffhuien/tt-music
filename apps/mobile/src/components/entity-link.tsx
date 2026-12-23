import type { ContentEntity } from "@repo/core";
import { Link } from "expo-router";
import type { ReactNode } from "react";
import { Pressable } from "react-native";

import { cn } from "@/lib/cn";

type EntityLinkProps = {
  entity: ContentEntity;
  className?: string;
  style?: { width: number };
  children: ReactNode;
};

/** 打开歌单详情。排行榜共用这个页面，由 ref.kind 区分 */
export function EntityLink({ entity, className, style, children }: EntityLinkProps) {
  return (
    <Link
      asChild
      href={{
        pathname: "/playlist",
        params: { ref: JSON.stringify(entity.ref), title: entity.title },
      }}
    >
      <Pressable
        className={cn("active:opacity-55", className)}
        style={style}
        aria-label={entity.title}
      >
        {children}
      </Pressable>
    </Link>
  );
}
