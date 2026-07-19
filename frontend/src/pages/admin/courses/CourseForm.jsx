import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { motion } from "framer-motion";
import { ArrowLeft, Check, Search, UserCog } from "lucide-react";

import Card from "../../../components/ui/Card";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import Button from "../../../components/ui/Button";
import Spinner from "../../../components/ui/Spinner";
import { courseApi } from "../../../api/courseApi";
import { facultyApi } from "../../../api/facultyApi";
import { studentApi, DEPARTMENTS } from "../../../api/studentApi";
import { useDebouncedValue } from "../../../hooks/useDebouncedValue";

export default function CourseForm() {
  const { id } = useParams();
  const isEditMode = !!id;
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [course, setCourse] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm();

  useEffect(() => {
    if (!isEditMode) return;
    courseApi
      .get(id)
      .then(({ data }) => {
        setCourse(data);
        reset({
          course_code: data.course_code,
          course_name: data.course_name,
          department: data.department,
          semester: data.semester,
          credits: data.credits,
          description: data.description || "",
          capacity: data.capacity,
          status: data.status,
        });
      })
      .catch(() => {
        toast.error("Could not load this course");
        navigate("/admin/courses");
      })
      .finally(() => setIsLoading(false));
  }, [id, isEditMode, navigate, reset]);

  const onSubmit = async (formValues) => {
    setIsSubmitting(true);
    try {
      const payload = {
        ...formValues,
        semester: Number(formValues.semester),
        credits: Number(formValues.credits),
        capacity: Number(formValues.capacity),
      };
      if (isEditMode) {
        const { course_code: _code, ...updatable } = payload;
        await courseApi.update(id, updatable);
        toast.success("Course updated");
      } else {
        await courseApi.create(payload);
        toast.success("Course created");
      }
      navigate("/admin/courses");
    } catch (err) {
      const fieldErrors = err.response?.data?.errors;
      if (fieldErrors?.length) {
        toast.error(fieldErrors.map((e) => e.message).join(" "));
      } else {
        toast.error(err.response?.data?.message || "Could not save course");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <Spinner label="Loading course..." />;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <button
        onClick={() => navigate("/admin/courses")}
        className="flex items-center gap-1.5 text-sm text-navy-500 dark:text-navy-400 hover:text-navy-700 dark:hover:text-navy-200 mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Back to courses
      </button>

      <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white mb-6">
        {isEditMode ? "Edit Course" : "Add Course"}
      </h2>

      <div className="space-y-6">
        <Card>
          <form onSubmit={handleSubmit(onSubmit)} className="grid sm:grid-cols-2 gap-4" noValidate>
            <Input
              id="course_code"
              label="Course code"
              disabled={isEditMode}
              error={errors.course_code?.message}
              {...register("course_code", { required: "Course code is required" })}
            />
            <Input
              id="course_name"
              label="Course name"
              error={errors.course_name?.message}
              {...register("course_name", { required: "Course name is required", minLength: { value: 2, message: "Too short" } })}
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
              {...register("semester", { required: "Semester is required", min: 1, max: 12 })}
            />
            <Input
              id="credits"
              label="Credits"
              type="number"
              min={1}
              max={10}
              error={errors.credits?.message}
              {...register("credits", { required: "Credits are required", min: 1, max: 10 })}
            />
            <Input
              id="capacity"
              label="Capacity"
              type="number"
              min={1}
              max={500}
              error={errors.capacity?.message}
              {...register("capacity", { required: "Capacity is required", min: 1, max: 500 })}
            />
            <div className="sm:col-span-2">
              <Input id="description" label="Description (optional)" {...register("description")} />
            </div>

            {isEditMode && (
              <Select id="status" label="Status" {...register("status")}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="completed">Completed</option>
              </Select>
            )}

            <div className="sm:col-span-2 flex justify-end gap-3 mt-2">
              <Button type="button" variant="secondary" onClick={() => navigate("/admin/courses")}>
                Cancel
              </Button>
              <Button type="submit" isLoading={isSubmitting}>
                {isEditMode ? "Save changes" : "Create course"}
              </Button>
            </div>
          </form>
        </Card>

        {isEditMode && course && (
          <>
            <FacultyAssignmentCard course={course} onUpdated={setCourse} />
            <EnrollmentCard course={course} onUpdated={setCourse} />
          </>
        )}
      </div>
    </motion.div>
  );
}

function FacultyAssignmentCard({ course, onUpdated }) {
  const [facultyOptions, setFacultyOptions] = useState([]);
  const [selectedId, setSelectedId] = useState(course.faculty_id || "");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    facultyApi
      .list({ page: 1, page_size: 100 })
      .then(({ data }) => setFacultyOptions(data.items))
      .catch(() => toast.error("Could not load faculty list"));
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const { data } = await courseApi.assignFaculty(course.id, selectedId || null);
      onUpdated(data);
      toast.success("Faculty assignment updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not assign faculty");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <div className="flex items-center gap-2 mb-4">
        <UserCog className="w-4.5 h-4.5 text-navy-500" />
        <h3 className="font-medium text-navy-800 dark:text-navy-100">Assigned Faculty</h3>
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <Select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} placeholder="Unassigned">
            {facultyOptions.map((f) => (
              <option key={f.id} value={f.id}>
                {f.full_name} · {f.department}
              </option>
            ))}
          </Select>
        </div>
        <Button isLoading={isSaving} onClick={handleSave}>
          Save
        </Button>
      </div>
    </Card>
  );
}

function EnrollmentCard({ course, onUpdated }) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [selectedIds, setSelectedIds] = useState(course.enrolled_student_ids || []);
  const [selectedDetails, setSelectedDetails] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const debouncedSearch = useDebouncedValue(search, 350);

  useEffect(() => {
    if (!debouncedSearch) {
      setResults([]);
      return;
    }
    studentApi
      .list({ page: 1, page_size: 10, search: debouncedSearch })
      .then(({ data }) => setResults(data.items))
      .catch(() => toast.error("Could not search students"));
  }, [debouncedSearch]);

  // Keep a lookup of full details for already-selected students so we can
  // render their names even after the search box is cleared.
  useEffect(() => {
    const known = new Map(selectedDetails.map((s) => [s.id, s]));
    results.forEach((r) => known.set(r.id, r));
    setSelectedDetails(selectedIds.map((id) => known.get(id)).filter(Boolean));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results]);

  const toggleStudent = (student) => {
    setSelectedIds((prev) =>
      prev.includes(student.id) ? prev.filter((id) => id !== student.id) : [...prev, student.id]
    );
    setSelectedDetails((prev) =>
      prev.some((s) => s.id === student.id) ? prev.filter((s) => s.id !== student.id) : [...prev, student]
    );
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const { data } = await courseApi.enrollStudents(course.id, selectedIds);
      onUpdated(data);
      toast.success("Enrollment updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not update enrollment");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-medium text-navy-800 dark:text-navy-100">Enrolled Students</h3>
        <span className="text-sm text-navy-500 dark:text-navy-400">
          {selectedIds.length} / {course.capacity} seats
        </span>
      </div>

      <div className="relative mb-3">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
        <input
          className="input-field pl-9"
          placeholder="Search students to enroll..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {results.length > 0 && (
        <div className="border border-navy-100 dark:border-navy-700 rounded-lg mb-4 divide-y divide-navy-100 dark:divide-navy-700 max-h-56 overflow-y-auto">
          {results.map((s) => {
            const isSelected = selectedIds.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => toggleStudent(s)}
                className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-navy-50 dark:hover:bg-navy-700/40 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-navy-800 dark:text-navy-100">{s.full_name}</p>
                  <p className="text-xs text-navy-400">{s.roll_number} · {s.department}</p>
                </div>
                {isSelected && (
                  <span className="w-5 h-5 rounded-full bg-navy-700 text-white flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-4">
        {selectedDetails.map((s) => (
          <span
            key={s.id}
            className="inline-flex items-center gap-1.5 bg-navy-100 dark:bg-navy-700 text-navy-700 dark:text-navy-200 text-xs font-medium px-2.5 py-1.5 rounded-md"
          >
            {s.full_name}
            <button type="button" onClick={() => toggleStudent(s)} aria-label={`Remove ${s.full_name}`}>
              ×
            </button>
          </span>
        ))}
        {selectedDetails.length === 0 && (
          <p className="text-sm text-navy-400 italic">No students enrolled yet - search above to add some.</p>
        )}
      </div>

      <div className="flex justify-end">
        <Button isLoading={isSaving} onClick={handleSave}>
          Save enrollment
        </Button>
      </div>
    </Card>
  );
}
