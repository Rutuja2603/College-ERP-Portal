import { Compass } from "lucide-react";
import ErrorShell from "./ErrorShell";

export default function NotFound() {
  return (
    <ErrorShell
      code="404"
      icon={Compass}
      title="This page doesn't exist"
      message="The page you're looking for may have been moved or never existed. Let's get you back on track."
    />
  );
}
