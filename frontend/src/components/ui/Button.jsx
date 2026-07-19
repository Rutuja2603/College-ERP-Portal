import { Loader2 } from "lucide-react";

export default function Button({
  children,
  variant = "primary",
  isLoading = false,
  className = "",
  type = "button",
  ...rest
}) {
  const base = variant === "primary" ? "btn-primary" : "btn-secondary";
  return (
    <button type={type} className={`${base} ${className}`} disabled={isLoading || rest.disabled} {...rest}>
      {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}
