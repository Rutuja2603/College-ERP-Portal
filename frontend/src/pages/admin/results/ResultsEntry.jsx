import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { ClipboardList, Save } from "lucide-react";

import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import Button from "../../../components/ui/Button";
import Spinner from "../../../components/ui/Spinner";
import EmptyState from "../../../components/ui/EmptyState";
import { resultApi, GRADE_COLORS } from "../../../api/resultApi";
import { courseApi } from "../../../api/courseApi";
import { studentApi } from "../../../api/studentApi";

export default function ResultsEntry() {
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [roster, setRoster] = useState([]);
  const [isLoadingRoster, setIsLoadingRoster] = useState(false);

  useEffect(() => {
    courseApi.list({ page: 1, page_size: 100 }).then(({ data }) => setCourses(data.items));
  }, []);

  useEffect(() => {
    if (!courseId) {
      setRoster([]);
      return;
    }
    loadRoster();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  const loadRoster = async () => {
    setIsLoadingRoster(true);
    try {
      const course = courses.find((c) => c.id === courseId);
      if (!course || course.enrolled_student_ids.length === 0) {
        setRoster([]);
        return;
      }
      const [existingRes, ...studentResults] = await Promise.all([
        resultApi.list({ course_id: courseId, page: 1, page_size: 100 }),
        ...course.enrolled_student_ids.map((id) => studentApi.get(id)),
      ]);
      const existingByStudent = Object.fromEntries(existingRes.data.items.map((r) => [r.student_id, r]));

      setRoster(
        studentResults.map(({ data: s }) => {
          const existing = existingByStudent[s.id];
          return {
            studentId: s.id,
            name: s.full_name,
            roll: s.roll_number,
            resultId: existing?.id || null,
            marks: existing ? String(existing.marks_obtained) : "",
            maxMarks: existing ? String(existing.max_marks) : "100",
            grade: existing?.grade || null,
            isSaving: false,
          };
        })
      );
    } catch {
      toast.error("Could not load the class roster");
    } finally {
      setIsLoadingRoster(false);
    }
  };

  const updateField = (studentId, field, value) => {
    setRoster((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, [field]: value } : r)));
  };

  const saveOne = async (row) => {
    if (row.marks === "" || row.maxMarks === "") {
      toast.error("Enter marks before saving");
      return;
    }
    updateField(row.studentId, "isSaving", true);
    try {
      let response;
      if (row.resultId) {
        response = await resultApi.update(row.resultId, {
          marks_obtained: Number(row.marks),
          max_marks: Number(row.maxMarks),
        });
      } else {
        response = await resultApi.add({
          student_id: row.studentId,
          course_id: courseId,
          marks_obtained: Number(row.marks),
          max_marks: Number(row.maxMarks),
        });
      }
      setRoster((prev) =>
        prev.map((r) =>
          r.studentId === row.studentId
            ? { ...r, resultId: response.data.id, grade: response.data.grade, isSaving: false }
            : r
        )
      );
      toast.success(`Saved for ${row.name}`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save marks");
      updateField(row.studentId, "isSaving", false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Enter Marks</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
          Pick a course, then enter or edit marks for each enrolled student.
        </p>
      </div>

      <Card className="mb-4 !p-4">
        <Select value={courseId} onChange={(e) => setCourseId(e.target.value)} placeholder="Select a course">
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.course_name} ({c.course_code}) - {c.credits} credits
            </option>
          ))}
        </Select>
      </Card>

      {!courseId ? (
        <EmptyState icon={ClipboardList} title="Choose a course to get started" message="Select a course above to load its roster." />
      ) : isLoadingRoster ? (
        <Spinner label="Loading roster..." />
      ) : roster.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No enrolled students" message="This course has no enrolled students yet." />
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-navy-100 dark:border-navy-700 text-left text-navy-500 dark:text-navy-400">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Marks Obtained</th>
                  <th className="px-5 py-3 font-medium">Max Marks</th>
                  <th className="px-5 py-3 font-medium">Grade</th>
                  <th className="px-5 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {roster.map((row) => (
                  <tr key={row.studentId} className="border-b border-navy-50 dark:border-navy-700/60 last:border-0">
                    <td className="px-5 py-3">
                      <p className="font-medium text-navy-800 dark:text-navy-100">{row.name}</p>
                      <p className="text-xs font-mono text-navy-400">{row.roll}</p>
                    </td>
                    <td className="px-5 py-3">
                      <input
                        type="number"
                        min={0}
                        className="input-field w-24"
                        value={row.marks}
                        onChange={(e) => updateField(row.studentId, "marks", e.target.value)}
                      />
                    </td>
                    <td className="px-5 py-3">
                      <input
                        type="number"
                        min={1}
                        className="input-field w-24"
                        value={row.maxMarks}
                        onChange={(e) => updateField(row.studentId, "maxMarks", e.target.value)}
                      />
                    </td>
                    <td className="px-5 py-3">
                      {row.grade ? (
                        <span className={`font-semibold ${GRADE_COLORS[row.grade]}`}>{row.grade}</span>
                      ) : (
                        <span className="text-navy-400 italic text-xs">Not graded</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Button variant="secondary" isLoading={row.isSaving} onClick={() => saveOne(row)}>
                        <Save className="w-3.5 h-3.5" /> {row.resultId ? "Update" : "Save"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </motion.div>
  );
}
