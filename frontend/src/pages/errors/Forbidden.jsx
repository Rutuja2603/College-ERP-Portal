import { ShieldOff } from "lucide-react";
import ErrorShell from "./ErrorShell";

export default function Forbidden() {
  return (
    <ErrorShell
      code="403"
      icon={ShieldOff}
      title="Access denied"
      message="Your account doesn't have permission to view this page. If you think this is a mistake, contact an administrator."
    />
  );
}
