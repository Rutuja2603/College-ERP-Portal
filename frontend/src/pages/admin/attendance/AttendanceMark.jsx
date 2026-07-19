import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { CalendarCheck, Check } from "lucide-react";

import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import Button from "../../../components/ui/Button";
import Spinner from "../../../components/ui/Spinner";
import EmptyState from "../../../components/ui/EmptyState";
import { attendanceApi, ATTENDANCE_STATUSES, STATUS_META } from "../../../api/attendanceApi";
import { courseApi } from "../../../api/courseApi";
import { studentApi } from "../../../api/studentApi";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function AttendanceMark() {
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [date, setDate] = useState(todayIso());
  const [roster, setRoster] = useState([]); // [{ id, full_name, roll_number, status }]
  const [isLoadingRoster, setIsLoadingRoster] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    courseApi.list({ page: 1, page_size: 100 }).then(({ data }) => setCourses(data.items));
  }, []);

  useEffect(() => {
    if (!courseId || !date) {
      setRoster([]);
      return;
    }
    loadRoster();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, date]);

  const loadRoster = async () => {
    setIsLoadingRoster(true);
    try {
      const course = courses.find((c) => c.id === courseId);
      if (!course || course.enrolled_student_ids.length === 0) {
        setRoster([]);
        return;
      }

      const [existingRes, ...studentResults] = await Promise.all([
        attendanceApi.getForCourseDate(courseId, date),
        ...course.enrolled_student_ids.map((id) => studentApi.get(id)),
      ]);

      const existingByStudent = Object.fromEntries(existingRes.data.map((r) => [r.student_id, r.status]));

      setRoster(
        studentResults.map(({ data: s }) => ({
          id: s.id,
          full_name: s.full_name,
          roll_number: s.roll_number,
          status: existingByStudent[s.id] || "present",
        }))
      );
    } catch {
      toast.error("Could not load the class roster");
    } finally {
      setIsLoadingRoster(false);
    }
  };

  const setStatus = (studentId, status) => {
    setRoster((prev) => prev.map((r) => (r.id === studentId ? { ...r, status } : r)));
  };

  const markAll = (status) => {
    setRoster((prev) => prev.map((r) => ({ ...r, status })));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await attendanceApi.mark(
        courseId,
        date,
        roster.map((r) => ({ student_id: r.id, status: r.status }))
      );
      toast.success("Attendance saved");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save attendance");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Mark Attendance</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
          Pick a course and date, then mark each enrolled student.
        </p>
      </div>

      <Card className="mb-4 !p-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)} placeholder="Select a course">
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.course_name} ({c.course_code})
              </option>
            ))}
          </Select>
          <input
            type="date"
            className="input-field"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            max={todayIso()}
          />
        </div>
      </Card>

      {!courseId ? (
        <EmptyState icon={CalendarCheck} title="Choose a course to get started" message="Select a course and date above to load its roster." />
      ) : isLoadingRoster ? (
        <Spinner label="Loading roster..." />
      ) : roster.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="No enrolled students" message="This course has no enrolled students yet - enroll some from the Courses page first." />
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-navy-100 dark:border-navy-700">
            <p className="text-sm text-navy-500 dark:text-navy-400">{roster.length} students</p>
            <div className="flex gap-2">
              {ATTENDANCE_STATUSES.map((s) => (
                <button
                  key={s}
                  onClick={() => markAll(s)}
                  className="text-xs font-medium px-2.5 py-1 rounded-md border border-navy-200 dark:border-navy-600 text-navy-500 dark:text-navy-300 hover:bg-navy-50 dark:hover:bg-navy-700 transition-colors"
                >
                  Mark all {STATUS_META[s].label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-navy-50 dark:divide-navy-700/60">
            {roster.map((r) => (
              <div key={r.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm font-medium text-navy-800 dark:text-navy-100">{r.full_name}</p>
                  <p className="text-xs text-navy-400 font-mono">{r.roll_number}</p>
                </div>
                <div className="flex gap-1.5">
                  {ATTENDANCE_STATUSES.map((s) => {
                    const isSelected = r.status === s;
                    return (
                      <button
                        key={s}
                        onClick={() => setStatus(r.id, s)}
                        className={`flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-md border transition-colors ${
                          isSelected
                            ? "bg-navy-700 border-navy-700 text-white"
                            : "border-navy-200 dark:border-navy-600 text-navy-500 dark:text-navy-300 hover:bg-navy-50 dark:hover:bg-navy-700"
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                        {STATUS_META[s].label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end px-5 py-4 border-t border-navy-100 dark:border-navy-700">
            <Button isLoading={isSaving} onClick={handleSave}>
              Save attendance
            </Button>
          </div>
        </Card>
      )}
    </motion.div>
  );
}
