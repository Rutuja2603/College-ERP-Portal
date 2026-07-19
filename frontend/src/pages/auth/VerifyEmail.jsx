import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import AuthLayout from "../../components/layout/AuthLayout";
import { authApi } from "../../api/authApi";

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState("verifying"); // verifying | success | error

  useEffect(() => {
    if (!token) {
      setStatus("error");
      return;
    }
    authApi
      .verifyEmail(token)
      .then(() => setStatus("success"))
      .catch(() => setStatus("error"));
  }, [token]);

  const content = {
    verifying: {
      icon: <Loader2 className="w-6 h-6 animate-spin" />,
      iconClass: "bg-navy-50 dark:bg-navy-700 text-navy-600 dark:text-navy-200",
      title: "Verifying your email...",
      message: "Hang tight, this only takes a moment.",
    },
    success: {
      icon: <CheckCircle2 className="w-6 h-6" />,
      iconClass: "bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400",
      title: "Email verified",
      message: "Your email address has been confirmed. You can now log in.",
    },
    error: {
      icon: <XCircle className="w-6 h-6" />,
      iconClass: "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400",
      title: "Verification failed",
      message: "This link is invalid or has expired. Please request a new verification email.",
    },
  }[status];

  return (
    <AuthLayout title={content.title}>
      <div className="flex flex-col items-center text-center gap-3 py-4">
        <div className={`w-12 h-12 rounded-full flex items-center justify-center ${content.iconClass}`}>
          {content.icon}
        </div>
        <p className="text-sm text-navy-600 dark:text-navy-300">{content.message}</p>
        <Link to="/login" className="text-sm font-medium text-navy-700 dark:text-navy-200 hover:underline mt-2">
          Go to log in
        </Link>
      </div>
    </AuthLayout>
  );
}
