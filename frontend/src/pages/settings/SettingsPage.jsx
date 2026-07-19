import { useState } from "react";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { KeyRound, User } from "lucide-react";

import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import apiClient from "../../api/axiosClient";
import { authApi } from "../../api/authApi";
import { useAuth } from "../../hooks/useAuth";

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Settings</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">Manage your profile and account security.</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6 max-w-3xl">
        <ProfileCard user={user} onUpdated={refreshUser} />
        <PasswordCard />
      </div>
    </motion.div>
  );
}

function ProfileCard({ user, onUpdated }) {
  const [isSaving, setIsSaving] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { full_name: user?.full_name || "" } });

  const onSubmit = async ({ full_name }) => {
    setIsSaving(true);
    try {
      await apiClient.put("/auth/me", { full_name });
      toast.success("Profile updated");
      await onUpdated();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not update profile");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <div className="flex items-center gap-2 mb-4">
        <User className="w-4.5 h-4.5 text-navy-500" />
        <h3 className="font-medium text-navy-800 dark:text-navy-100">Profile</h3>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          id="full_name"
          label="Full name"
          error={errors.full_name?.message}
          {...register("full_name", { required: "Full name is required", minLength: { value: 2, message: "Too short" } })}
        />
        <Input id="email" label="Email address" value={user?.email || ""} disabled />
        <div className="flex justify-end">
          <Button type="submit" isLoading={isSaving}>
            Save changes
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PasswordCard() {
  const [isSaving, setIsSaving] = useState(false);
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm();
  const newPassword = watch("password");

  const onSubmit = async ({ current_password, password }) => {
    setIsSaving(true);
    try {
      await authApi.changePassword(current_password, password);
      toast.success("Password changed. Please log in again next time with your new password.");
      reset();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not change password");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <div className="flex items-center gap-2 mb-4">
        <KeyRound className="w-4.5 h-4.5 text-navy-500" />
        <h3 className="font-medium text-navy-800 dark:text-navy-100">Change Password</h3>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          id="current_password"
          label="Current password"
          type="password"
          error={errors.current_password?.message}
          {...register("current_password", { required: "Current password is required" })}
        />
        <Input
          id="password"
          label="New password"
          type="password"
          placeholder="At least 8 characters"
          error={errors.password?.message}
          {...register("password", {
            required: "New password is required",
            minLength: { value: 8, message: "Password must be at least 8 characters" },
            validate: {
              hasUpper: (v) => /[A-Z]/.test(v) || "Include at least one uppercase letter",
              hasLower: (v) => /[a-z]/.test(v) || "Include at least one lowercase letter",
              hasDigit: (v) => /\d/.test(v) || "Include at least one digit",
            },
          })}
        />
        <Input
          id="confirm_password"
          label="Confirm new password"
          type="password"
          error={errors.confirm_password?.message}
          {...register("confirm_password", {
            required: "Please confirm your new password",
            validate: (v) => v === newPassword || "Passwords do not match",
          })}
        />
        <div className="flex justify-end">
          <Button type="submit" isLoading={isSaving}>
            Change password
          </Button>
        </div>
      </form>
    </Card>
  );
}
