import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { MailCheck } from "lucide-react";
import AuthLayout from "../../components/layout/AuthLayout";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import { authApi } from "../../api/authApi";

export default function ForgotPassword() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [devUrl, setDevUrl] = useState(null);

  const onSubmit = async ({ email }) => {
    setIsSubmitting(true);
    try {
      const { data } = await authApi.forgotPassword(email);
      if (data.dev_url) setDevUrl(data.dev_url);
    } finally {
      setIsSubmitting(false);
      setSent(true); // always show the same state - don't leak account existence
    }
  };

  if (sent) {
    return (
      <AuthLayout title="Check your email">
        <div className="flex flex-col items-center text-center gap-3 py-4">
          <div className="w-12 h-12 rounded-full bg-navy-50 dark:bg-navy-700 flex items-center justify-center text-navy-600 dark:text-navy-200">
            <MailCheck className="w-6 h-6" />
          </div>
          <p className="text-sm text-navy-600 dark:text-navy-300">
            If an account exists for that email, a password reset link is on its way. It expires in 30 minutes.
          </p>
          {devUrl && (
            <>
              <p className="text-xs text-navy-400 mt-2">
                No email server is configured on this backend yet, so here's the link directly:
              </p>
              <a href={devUrl} className="text-sm font-medium text-navy-700 dark:text-navy-200 underline break-all">
                {devUrl}
              </a>
            </>
          )}
          <Link to="/login" className="text-sm font-medium text-navy-700 dark:text-navy-200 hover:underline mt-2">
            Back to log in
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Forgot your password?" subtitle="Enter your email and we'll send you a reset link">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          id="email"
          label="Email address"
          type="email"
          placeholder="you@college.edu"
          error={errors.email?.message}
          {...register("email", {
            required: "Email is required",
            pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email address" },
          })}
        />
        <Button type="submit" isLoading={isSubmitting} className="w-full mt-2">
          Send reset link
        </Button>
      </form>
      <p className="text-sm text-navy-500 dark:text-navy-400 mt-7 text-center">
        <Link to="/login" className="font-medium text-navy-700 dark:text-navy-200 hover:underline">
          Back to log in
        </Link>
      </p>
    </AuthLayout>
  );
}
