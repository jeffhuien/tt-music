import { Button } from "@repo/ui/components/button";
import { MoonIcon, SunIcon } from "lucide-react";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [dark, setDark] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  return (
    <Button variant="outline" onClick={() => setDark((value) => !value)}>
      {dark ? <SunIcon /> : <MoonIcon />}
      {dark ? "切换到浅色" : "切换到深色"}
    </Button>
  );
}
