import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useIdleTimer } from "../../hooks/useIdleTimer";
import SessionTimeoutModal from "./SessionTimeoutModal";

const WARNING_AFTER_MS = 25 * 60 * 1000; // warn after 25 minutes idle

export default function SessionGuard() {
  const { isAuthenticated, logout } = useAuth();
  const [showWarning, setShowWarning] = useState(false);
  const navigate = useNavigate();

  const handleIdle = useCallback(() => {
    setShowWarning(true);
  }, []);

  const resetTimer = useIdleTimer(WARNING_AFTER_MS, handleIdle, isAuthenticated);

  const handleStayLoggedIn = () => {
    setShowWarning(false);
    resetTimer();
  };

  const handleLogout = useCallback(async () => {
    setShowWarning(false);
    await logout();
    navigate("/login", { replace: true });
  }, [logout, navigate]);

  if (!isAuthenticated) return null;

  return (
    <SessionTimeoutModal isOpen={showWarning} onStayLoggedIn={handleStayLoggedIn} onLogout={handleLogout} />
  );
}
