import type { Provider } from "@repo/core";
import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Sheet, useCloseSheet } from "@/components/sheet";
import { cn } from "@/lib/cn";
import { providerKey } from "@/music/providers";

/** 插件规范里由宿主提供的平台图标 */
const hostIcons: Record<string, number> = {
  "platform.kg": require("@/assets/images/platforms/kg.png"),
  "platform.kw": require("@/assets/images/platforms/kw.png"),
  "platform.mg": require("@/assets/images/platforms/mg.png"),
  "platform.tx": require("@/assets/images/platforms/tx.png"),
  "platform.wy": require("@/assets/images/platforms/wy.png"),
};

type SourceSwitchProps = {
  providers: Provider[];
  selected: Provider;
  onSelect: (provider: Provider) => void;
};

/** 首页右上角的音源切换：显示当前平台的图标，点开选别的平台 */
export function SourceSwitch({ providers, selected, onSelect }: SourceSwitchProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        role="button"
        aria-label={`音源：${selected.name}，点击切换`}
        className="size-hit center active:opacity-55"
        onPress={() => setOpen(true)}
      >
        <SourceIcon provider={selected} size={28} />
      </Pressable>
      {open ? (
        <Sheet title="切换音源" onClose={() => setOpen(false)}>
          <SourceGrid providers={providers} selected={selected} onSelect={onSelect} />
        </Sheet>
      ) : null}
    </>
  );
}

function SourceGrid({ providers, selected, onSelect }: SourceSwitchProps) {
  const close = useCloseSheet();

  return (
    <View role="radiogroup" aria-label="音源" className="flex-row flex-wrap px-3 pt-1 pb-4">
      {providers.map((provider) => {
        const checked = provider === selected;
        return (
          <Pressable
            key={providerKey(provider)}
            role="radio"
            aria-checked={checked}
            aria-label={provider.name}
            className="h-18 w-1/4 center active:opacity-55"
            onPress={() => {
              onSelect(provider);
              close();
            }}
          >
            <View
              className={cn(
                "rounded-2xl border-2 p-1.5",
                checked ? "border-primary" : "border-transparent",
              )}
            >
              <SourceIcon provider={provider} size={40} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 插件没给图标，或给了不认识的宿主图标时，显示名称的第一个字 */
function SourceIcon({ provider: { icon, name }, size }: { provider: Provider; size: number }) {
  const source = icon?.startsWith("data:") ? icon : icon && hostIcons[icon];
  return source ? (
    <Image
      source={source}
      // 插件自带的图片可能是直角的
      style={{ width: size, height: size, borderRadius: 8 }}
      accessible={false}
    />
  ) : (
    <View className="center rounded-lg bg-muted" style={{ width: size, height: size }}>
      <Text className="text-body font-semibold text-foreground">{name.slice(0, 1)}</Text>
    </View>
  );
}
