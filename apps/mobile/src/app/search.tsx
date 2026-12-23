import { Blank } from "@/components/blank";
import { NavBar } from "@/components/nav-bar";
import { Screen } from "@/components/screen";

// 占位，页面还没做
export default function SearchScreen() {
  return (
    <Screen className="pt-safe pb-safe">
      <NavBar title="搜索" />
      <Blank title="这个页面还没有做" />
    </Screen>
  );
}
