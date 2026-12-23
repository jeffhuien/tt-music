import { ThemeToggle } from "@/components/theme-toggle";

export function App() {
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-3xl font-semibold tracking-tight">tt-music</h1>
      <p className="text-center text-sm text-muted-foreground">
        编辑 <code className="rounded-sm bg-muted px-1.5 py-0.5">apps/web/src/app.tsx</code>{" "}
        开始开发
      </p>
      <ThemeToggle />

      <div className="center">
        <div className="center size-[200px] bg-sidebar">
          <span>q2</span>
        </div>
      </div>
    </main>
  );
}
