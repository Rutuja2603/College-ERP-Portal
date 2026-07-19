import { Loader2 } from "lucide-react";

export default function Spinner({ fullScreen = false, label = "Loading..." }) {
  return (
    <div
      className={
        fullScreen
          ? "min-h-screen flex flex-col items-center justify-center gap-3 bg-surface-light dark:bg-surface-dark"
          : "flex flex-col items-center justify-center gap-3 py-16"
      }
    >
      <Loader2 className="w-7 h-7 text-navy-600 dark:text-navy-300 animate-spin" />
      <p className="text-sm text-navy-500 dark:text-navy-400">{label}</p>
    </div>
  );
}
