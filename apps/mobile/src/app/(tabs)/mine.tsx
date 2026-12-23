import { ScrollView } from "react-native";

import { PluginList } from "@/components/plugin-list";
import { Screen } from "@/components/screen";

export default function MineScreen() {
  return (
    <Screen className="pt-safe">
      <ScrollView contentContainerClassName="pb-6">
        <PluginList />
      </ScrollView>
    </Screen>
  );
}
