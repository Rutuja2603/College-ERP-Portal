import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { motion } from "framer-motion";
import { ArrowLeft, Camera, CheckCircle2, Copy } from "lucide-react";

import Card from "../../../components/ui/Card";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import Button from "../../../components/ui/Button";
import Spinner from "../../../components/ui/Spinner";
import { studentApi, DEPARTMENTS } from "../../../api/studentApi";

export default function StudentForm() {
  const { id } = useParams();
  const isEditMode = !!id;
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [photoUrl, setPhotoUrl] = useState(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [devCredentials, setDevCredentials] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm();

  useEffect(() => {
    if (!isEditMode) return;
    studentApi
      .get(id)
      .then(({ data }) => {
        reset({
          full_name: data.full_name,
          email: data.email,
          roll_number: data.roll_number,
          department: data.department,
          semester: data.semester,
          phone: data.phone || "",
          address: data.address || "",
          date_of_birth: data.date_of_birth || "",
          guardian_name: data.guardian_name || "",
          guardian_phone: data.guardian_phone || "",
          admission_date: data.admission_date,
          status: data.status,
        });
        setPhotoUrl(data.photo_url);
      })
      .catch(() => {
        toast.error("Could not load this student");
        navigate("/admin/students");
      })
      .finally(() => setIsLoading(false));
  }, [id, isEditMode, navigate, reset]);

  const onSubmit = async (formValues) => {
    setIsSubmitting(true);
    try {
      const sanitized = {
        ...formValues,
        date_of_birth: formValues.date_of_birth === "" ? null : formValues.date_of_birth,
      };
      if (isEditMode) {
        const { email: _email, admission_date: _admissionDate, ...updatable } = sanitized;
        await studentApi.update(id, {
          ...updatable,
          semester: Number(updatable.semester),
        });
        toast.success("Student updated");
        navigate("/admin/students");
      } else {
        const { data } = await studentApi.create({
          ...sanitized,
          semester: Number(sanitized.semester),
        });
        if (data.dev_temp_password || data.dev_verification_url) {
          // No SMTP server configured - show the credentials/link directly
          // instead of the admin having to dig through backend console logs.
          setDevCredentials({
            email: data.student.email,
            password: data.dev_temp_password,
            verificationUrl: data.dev_verification_url,
          });
        } else {
          toast.success("Student added. Login credentials were emailed to them.");
          navigate("/admin/students");
        }
      }
    } catch (err) {
      const fieldErrors = err.response?.data?.errors;
      if (fieldErrors?.length) {
        toast.error(fieldErrors.map((e) => e.message).join(" "));
      } else {
        toast.error(err.response?.data?.message || "Could not save student");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied");
  };

  if (devCredentials) {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <Card className="max-w-lg mx-auto text-center">
          <div className="w-12 h-12 rounded-full bg-green-50 dark:bg-green-900/20 flex items-center justify-center text-green-600 dark:text-green-400 mx-auto mb-4">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="font-display text-lg font-semibold text-navy-900 dark:text-white mb-2">
            Student added
          </h2>
          <p className="text-sm text-navy-500 dark:text-navy-400 mb-5">
            No email server is configured on this backend yet, so here are their login credentials
            and verification link directly - share these with the student securely.
          </p>
          <div className="text-left space-y-3 mb-6">
            <div className="flex items-center justify-between bg-navy-50 dark:bg-navy-700/40 rounded-lg px-4 py-2.5">
              <div>
                <p className="text-xs text-navy-400">Email</p>
                <p className="text-sm font-medium text-navy-800 dark:text-navy-100">{devCredentials.email}</p>
              </div>
            </div>
            {devCredentials.password && (
              <div className="flex items-center justify-between bg-navy-50 dark:bg-navy-700/40 rounded-lg px-4 py-2.5">
                <div>
                  <p className="text-xs text-navy-400">Temporary password</p>
                  <p className="text-sm font-mono font-medium text-navy-800 dark:text-navy-100">
                    {devCredentials.password}
                  </p>
                </div>
                <button onClick={() => copyToClipboard(devCredentials.password)} aria-label="Copy password">
                  <Copy className="w-4 h-4 text-navy-400 hover:text-navy-600" />
                </button>
              </div>
            )}
            {devCredentials.verificationUrl && (
              <div className="bg-navy-50 dark:bg-navy-700/40 rounded-lg px-4 py-2.5">
                <p className="text-xs text-navy-400 mb-1">Email verification link</p>
                <a
                  href={devCredentials.verificationUrl}
                  className="text-xs font-medium text-navy-700 dark:text-navy-200 underline break-all"
                >
                  {devCredentials.verificationUrl}
                </a>
              </div>
            )}
          </div>
          <Button onClick={() => navigate("/admin/students")} className="w-full">
            Done
          </Button>
        </Card>
      </motion.div>
    );
  }

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !isEditMode) return;
    setIsUploadingPhoto(true);
    try {
      const { data } = await studentApi.uploadPhoto(id, file);
      setPhotoUrl(data.photo_url);
      toast.success("Photo updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not upload photo");
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = "";
    }
  };

  if (isLoading) return <Spinner label="Loading student..." />;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <button
        onClick={() => navigate("/admin/students")}
        className="flex items-center gap-1.5 text-sm text-navy-500 dark:text-navy-400 hover:text-navy-700 dark:hover:text-navy-200 mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Back to students
      </button>

      <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white mb-6">
        {isEditMode ? "Edit Student" : "Add Student"}
      </h2>

      <div className="grid lg:grid-cols-3 gap-6">
        {isEditMode && (
          <Card className="lg:col-span-1 h-fit flex flex-col items-center text-center">
            <div className="relative mb-4">
              {photoUrl ? (
                <img src={photoUrl} alt="Student" className="w-28 h-28 rounded-full object-cover" />
              ) : (
                <div className="w-28 h-28 rounded-full bg-navy-100 dark:bg-navy-700 flex items-center justify-center text-navy-400">
                  <Camera className="w-8 h-8" />
                </div>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handlePhotoSelect}
            />
            <Button
              variant="secondary"
              isLoading={isUploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera className="w-4 h-4" /> {photoUrl ? "Change photo" : "Upload photo"}
            </Button>
            <p className="text-xs text-navy-400 mt-2">JPEG, PNG or WEBP · up to 5MB</p>
          </Card>
        )}

        <Card className={isEditMode ? "lg:col-span-2" : "lg:col-span-3"}>
          <form onSubmit={handleSubmit(onSubmit)} className="grid sm:grid-cols-2 gap-4" noValidate>
            <Input
              id="full_name"
              label="Full name"
              error={errors.full_name?.message}
              {...register("full_name", { required: "Full name is required", minLength: { value: 2, message: "Too short" } })}
            />
            <Input
              id="email"
              label="Email address"
              type="email"
              disabled={isEditMode}
              error={errors.email?.message}
              {...register("email", {
                required: "Email is required",
                pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email address" },
              })}
            />
            <Input
              id="roll_number"
              label="Roll number"
              error={errors.roll_number?.message}
              {...register("roll_number", { required: "Roll number is required" })}
            />
            <Select
              id="department"
              label="Department"
              placeholder="Select department"
              error={errors.department?.message}
              {...register("department", { required: "Department is required" })}
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
            <Input
              id="semester"
              label="Semester"
              type="number"
              min={1}
              max={12}
              error={errors.semester?.message}
              {...register("semester", {
                required: "Semester is required",
                min: { value: 1, message: "Must be between 1 and 12" },
                max: { value: 12, message: "Must be between 1 and 12" },
              })}
            />
            <Input
              id="admission_date"
              label="Admission date"
              type="date"
              disabled={isEditMode}
              error={errors.admission_date?.message}
              {...register("admission_date", { required: "Admission date is required" })}
            />
            <Input id="phone" label="Phone (optional)" {...register("phone")} />
            <Input id="date_of_birth" label="Date of birth (optional)" type="date" {...register("date_of_birth")} />
            <Input
              id="guardian_name"
              label="Guardian name (optional)"
              {...register("guardian_name")}
            />
            <Input
              id="guardian_phone"
              label="Guardian phone (optional)"
              {...register("guardian_phone")}
            />
            <div className="sm:col-span-2">
              <Input id="address" label="Address (optional)" {...register("address")} />
            </div>

            {isEditMode && (
              <Select id="status" label="Status" {...register("status")}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="graduated">Graduated</option>
              </Select>
            )}

            <div className="sm:col-span-2 flex justify-end gap-3 mt-2">
              <Button type="button" variant="secondary" onClick={() => navigate("/admin/students")}>
                Cancel
              </Button>
              <Button type="submit" isLoading={isSubmitting}>
                {isEditMode ? "Save changes" : "Add student"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </motion.div>
  );
}
