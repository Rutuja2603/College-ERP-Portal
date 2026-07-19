import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { motion } from "framer-motion";
import { ArrowLeft, Camera } from "lucide-react";

import Card from "../../../components/ui/Card";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import Button from "../../../components/ui/Button";
import Spinner from "../../../components/ui/Spinner";
import TagInput from "../../../components/ui/TagInput";
import { facultyApi, DESIGNATIONS } from "../../../api/facultyApi";
import { DEPARTMENTS } from "../../../api/studentApi";

export default function FacultyForm() {
  const { id } = useParams();
  const isEditMode = !!id;
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [photoUrl, setPhotoUrl] = useState(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [subjects, setSubjects] = useState([]);
  const [courses, setCourses] = useState([]);
  const [isSavingAssignments, setIsSavingAssignments] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm();

  useEffect(() => {
    if (!isEditMode) return;
    facultyApi
      .get(id)
      .then(({ data }) => {
        reset({
          full_name: data.full_name,
          email: data.email,
          employee_id: data.employee_id,
          department: data.department,
          designation: data.designation,
          qualification: data.qualification || "",
          experience_years: data.experience_years ?? "",
          phone: data.phone || "",
          address: data.address || "",
          date_of_birth: data.date_of_birth || "",
          joining_date: data.joining_date,
          status: data.status,
        });
        setPhotoUrl(data.photo_url);
        setSubjects(data.subjects || []);
        setCourses(data.courses || []);
      })
      .catch(() => {
        toast.error("Could not load this faculty member");
        navigate("/admin/faculty");
      })
      .finally(() => setIsLoading(false));
  }, [id, isEditMode, navigate, reset]);

  const onSubmit = async (formValues) => {
    setIsSubmitting(true);
    try {
      const payload = {
        ...formValues,
        experience_years: formValues.experience_years === "" ? null : Number(formValues.experience_years),
        date_of_birth: formValues.date_of_birth === "" ? null : formValues.date_of_birth,
      };
      if (isEditMode) {
        const { email: _email, employee_id: _empId, joining_date: _joinDate, ...updatable } = payload;
        await facultyApi.update(id, updatable);
        toast.success("Faculty member updated");
      } else {
        await facultyApi.create({ ...payload, subjects, courses });
        toast.success("Faculty member added");
      }
      navigate("/admin/faculty");
    } catch (err) {
      const fieldErrors = err.response?.data?.errors;
      if (fieldErrors?.length) {
        toast.error(fieldErrors.map((e) => e.message).join(" "));
      } else {
        toast.error(err.response?.data?.message || "Could not save faculty member");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !isEditMode) return;
    setIsUploadingPhoto(true);
    try {
      const { data } = await facultyApi.uploadPhoto(id, file);
      setPhotoUrl(data.photo_url);
      toast.success("Photo updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not upload photo");
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const saveAssignments = async () => {
    setIsSavingAssignments(true);
    try {
      await facultyApi.assignSubjects(id, subjects);
      await facultyApi.assignCourses(id, courses);
      toast.success("Subjects and courses updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save assignments");
    } finally {
      setIsSavingAssignments(false);
    }
  };

  if (isLoading) return <Spinner label="Loading faculty member..." />;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <button
        onClick={() => navigate("/admin/faculty")}
        className="flex items-center gap-1.5 text-sm text-navy-500 dark:text-navy-400 hover:text-navy-700 dark:hover:text-navy-200 mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Back to faculty
      </button>

      <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white mb-6">
        {isEditMode ? "Edit Faculty Member" : "Add Faculty Member"}
      </h2>

      <div className="grid lg:grid-cols-3 gap-6">
        {isEditMode && (
          <Card className="lg:col-span-1 h-fit flex flex-col items-center text-center">
            <div className="relative mb-4">
              {photoUrl ? (
                <img src={photoUrl} alt="Faculty" className="w-28 h-28 rounded-full object-cover" />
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

        <div className={isEditMode ? "lg:col-span-2 space-y-6" : "lg:col-span-3"}>
          <Card>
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
                id="employee_id"
                label="Employee ID"
                disabled={isEditMode}
                error={errors.employee_id?.message}
                {...register("employee_id", { required: "Employee ID is required" })}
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
              <Select
                id="designation"
                label="Designation"
                placeholder="Select designation"
                error={errors.designation?.message}
                {...register("designation", { required: "Designation is required" })}
              >
                {DESIGNATIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </Select>
              <Input
                id="joining_date"
                label="Joining date"
                type="date"
                disabled={isEditMode}
                error={errors.joining_date?.message}
                {...register("joining_date", { required: "Joining date is required" })}
              />
              <Input id="qualification" label="Qualification (optional)" {...register("qualification")} />
              <Input
                id="experience_years"
                label="Years of experience (optional)"
                type="number"
                min={0}
                max={60}
                {...register("experience_years")}
              />
              <Input id="phone" label="Phone (optional)" {...register("phone")} />
              <Input id="date_of_birth" label="Date of birth (optional)" type="date" {...register("date_of_birth")} />
              <div className="sm:col-span-2">
                <Input id="address" label="Address (optional)" {...register("address")} />
              </div>

              {!isEditMode && (
                <>
                  <TagInput
                    label="Subjects (optional)"
                    value={subjects}
                    onChange={setSubjects}
                    placeholder="e.g. Data Structures"
                  />
                  <TagInput
                    label="Courses (optional)"
                    value={courses}
                    onChange={setCourses}
                    placeholder="e.g. B.Tech CSE Sem 3"
                  />
                </>
              )}

              {isEditMode && (
                <Select id="status" label="Status" {...register("status")}>
                  <option value="active">Active</option>
                  <option value="on_leave">On Leave</option>
                  <option value="resigned">Resigned</option>
                </Select>
              )}

              <div className="sm:col-span-2 flex justify-end gap-3 mt-2">
                <Button type="button" variant="secondary" onClick={() => navigate("/admin/faculty")}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={isSubmitting}>
                  {isEditMode ? "Save changes" : "Add faculty member"}
                </Button>
              </div>
            </form>
          </Card>

          {isEditMode && (
            <Card>
              <h3 className="font-medium text-navy-800 dark:text-navy-100 mb-4">Subjects & Courses</h3>
              <div className="grid sm:grid-cols-2 gap-4 mb-4">
                <TagInput label="Subjects" value={subjects} onChange={setSubjects} placeholder="e.g. Data Structures" />
                <TagInput label="Courses" value={courses} onChange={setCourses} placeholder="e.g. B.Tech CSE Sem 3" />
              </div>
              <div className="flex justify-end">
                <Button isLoading={isSavingAssignments} onClick={saveAssignments}>
                  Save assignments
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </motion.div>
  );
}
