import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { ShieldAlert } from "lucide-react";
import AuthLayout from "../../components/layout/AuthLayout";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import { authApi } from "../../api/authApi";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const password = watch("password");

  if (!token) {
    return (
      <AuthLayout title="Invalid link">
        <div className="flex flex-col items-center text-center gap-3 py-4">
          <div className="w-12 h-12 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center text-red-600 dark:text-red-400">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <p className="text-sm text-navy-600 dark:text-navy-300">
            This reset link is missing its token. Please request a new one.
          </p>
          <Link to="/forgot-password" className="text-sm font-medium text-navy-700 dark:text-navy-200 hover:underline mt-2">
            Request a new link
          </Link>
        </div>
      </AuthLayout>
    );
  }

  const onSubmit = async ({ password }) => {
    setIsSubmitting(true);
    try {
      await authApi.resetPassword(token, password);
      toast.success("Password reset. Please log in with your new password.");
      navigate("/login", { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || "This reset link is invalid or has expired");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          id="password"
          label="New password"
          type="password"
          placeholder="At least 8 characters"
          error={errors.password?.message}
          {...register("password", {
            required: "Password is required",
            minLength: { value: 8, message: "Password must be at least 8 characters" },
            validate: {
              hasUpper: (v) => /[A-Z]/.test(v) || "Include at least one uppercase letter",
              hasLower: (v) => /[a-z]/.test(v) || "Include at least one lowercase letter",
              hasDigit: (v) => /\d/.test(v) || "Include at least one digit",
            },
          })}
        />
        <Input
          id="confirmPassword"
          label="Confirm new password"
          type="password"
          placeholder="Re-enter your new password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword", {
            required: "Please confirm your password",
            validate: (v) => v === password || "Passwords do not match",
          })}
        />
        <Button type="submit" isLoading={isSubmitting} className="w-full mt-2">
          Reset password
        </Button>
      </form>
    </AuthLayout>
  );
}
