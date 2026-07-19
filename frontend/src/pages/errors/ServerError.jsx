import { ServerCrash } from "lucide-react";
import ErrorShell from "./ErrorShell";

export default function ServerError() {
  return (
    <ErrorShell
      code="500"
      icon={ServerCrash}
      title="Something went wrong"
      message="An unexpected error occurred on our end. Please try again in a moment."
    />
  );
}
