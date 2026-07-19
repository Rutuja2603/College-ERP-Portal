import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Clock } from "lucide-react";
import Button from "../ui/Button";

const COUNTDOWN_SECONDS = 60;

export default function SessionTimeoutModal({ isOpen, onStayLoggedIn, onLogout }) {
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);

  useEffect(() => {
    if (!isOpen) {
      setSecondsLeft(COUNTDOWN_SECONDS);
      return undefined;
    }
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onLogout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen, onLogout]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center px-4 bg-navy-950/50 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="card p-6 w-full max-w-sm text-center"
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
          >
            <div className="w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-4">
              <Clock className="w-6 h-6" />
            </div>
            <h3 className="font-display font-semibold text-lg text-navy-900 dark:text-white mb-1.5">
              Still there?
            </h3>
            <p className="text-sm text-navy-500 dark:text-navy-400 mb-5">
              You've been inactive for a while. For your security, you'll be logged out in{" "}
              <strong className="text-navy-700 dark:text-navy-200">{secondsLeft}s</strong>.
            </p>
            <div className="flex justify-center gap-3">
              <Button variant="secondary" onClick={onLogout}>
                Log out now
              </Button>
              <Button onClick={onStayLoggedIn}>Stay logged in</Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
