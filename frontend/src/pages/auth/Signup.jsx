import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { CheckCircle2 } from "lucide-react";
import AuthLayout from "../../components/layout/AuthLayout";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import { useAuth } from "../../hooks/useAuth";

export default function Signup() {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [devVerificationUrl, setDevVerificationUrl] = useState(null);
  const { signup } = useAuth();
  const navigate = useNavigate();
  const password = watch("password");

  const onSubmit = async ({ fullName, email, password }) => {
    setIsSubmitting(true);
    try {
      const result = await signup(fullName, email, password);
      if (result.dev_verification_url) {
        // No real SMTP server is configured on the backend - show the link
        // directly instead of asking the person to dig through server logs.
        setDevVerificationUrl(result.dev_verification_url);
      } else {
        toast.success("Account created! Check your email to verify your address.");
        navigate("/login", { replace: true });
      }
    } catch (err) {
      const message = err.response?.data?.message || "Could not create account";
      const fieldErrors = err.response?.data?.errors;
      if (fieldErrors?.length) {
        toast.error(fieldErrors.map((e) => e.message).join(" "));
      } else {
        toast.error(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (devVerificationUrl) {
    return (
      <AuthLayout title="Account created">
        <div className="flex flex-col items-center text-center gap-3 py-4">
          <div className="w-12 h-12 rounded-full bg-green-50 dark:bg-green-900/20 flex items-center justify-center text-green-600 dark:text-green-400">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <p className="text-sm text-navy-600 dark:text-navy-300">
            No email server is configured on this backend yet, so here's your verification
            link directly:
          </p>
          <a
            href={devVerificationUrl}
            className="text-sm font-medium text-navy-700 dark:text-navy-200 underline break-all"
          >
            {devVerificationUrl}
          </a>
          <p className="text-xs text-navy-400 mt-2">
            Click it to verify your email, then log in below.
          </p>
          <Link to="/login" className="text-sm font-medium text-navy-700 dark:text-navy-200 hover:underline mt-3">
            Go to log in
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create your student account" subtitle="Admin and faculty accounts are provisioned separately">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          id="fullName"
          label="Full name"
          placeholder="Jordan Lee"
          error={errors.fullName?.message}
          {...register("fullName", {
            required: "Full name is required",
            minLength: { value: 2, message: "Full name is too short" },
          })}
        />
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
        <Input
          id="password"
          label="Password"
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
          label="Confirm password"
          type="password"
          placeholder="Re-enter your password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword", {
            required: "Please confirm your password",
            validate: (v) => v === password || "Passwords do not match",
          })}
        />
        <Button type="submit" isLoading={isSubmitting} className="w-full mt-2">
          Create account
        </Button>
      </form>
      <p className="text-sm text-navy-500 dark:text-navy-400 mt-7 text-center">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-navy-700 dark:text-navy-200 hover:underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
