import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";

export default function ErrorShell({ code, title, message, icon: Icon }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center bg-surface-light dark:bg-surface-dark">
      <div className="w-16 h-16 rounded-2xl bg-navy-50 dark:bg-navy-800 text-navy-600 dark:text-navy-300 flex items-center justify-center mb-6">
        <Icon className="w-8 h-8" />
      </div>
      <p className="font-mono text-sm tracking-widest text-navy-400 mb-2">ERROR {code}</p>
      <h1 className="font-display text-3xl font-semibold text-navy-900 dark:text-white mb-3">{title}</h1>
      <p className="text-navy-500 dark:text-navy-400 max-w-sm mb-8">{message}</p>
      <Link to="/">
        <Button>Back to safety</Button>
      </Link>
    </div>
  );
}
