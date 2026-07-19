import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { Search, Send } from "lucide-react";

import Card from "../../../components/ui/Card";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import Button from "../../../components/ui/Button";
import { notificationApi, NOTIFICATION_TYPES, TARGET_TYPES } from "../../../api/notificationApi";
import { studentApi, DEPARTMENTS } from "../../../api/studentApi";
import { useDebouncedValue } from "../../../hooks/useDebouncedValue";

export default function SendNotification() {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [notificationType, setNotificationType] = useState("general");
  const [targetType, setTargetType] = useState("all");
  const [targetDepartment, setTargetDepartment] = useState("");
  const [targetSemester, setTargetSemester] = useState(1);
  const [studentSearch, setStudentSearch] = useState("");
  const [studentResults, setStudentResults] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const debouncedSearch = useDebouncedValue(studentSearch, 350);

  useEffect(() => {
    if (!debouncedSearch) {
      setStudentResults([]);
      return;
    }
    studentApi.list({ page: 1, page_size: 8, search: debouncedSearch }).then(({ data }) => setStudentResults(data.items));
  }, [debouncedSearch]);

  const resetForm = () => {
    setTitle("");
    setMessage("");
    setNotificationType("general");
    setTargetType("all");
    setTargetDepartment("");
    setTargetSemester(1);
    setSelectedStudent(null);
    setStudentSearch("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title || !message) {
      toast.error("Title and message are required");
      return;
    }
    if (targetType === "department" && !targetDepartment) {
      toast.error("Select a department");
      return;
    }
    if (targetType === "student" && !selectedStudent) {
      toast.error("Select a student");
      return;
    }

    setIsSubmitting(true);
    try {
      await notificationApi.send({
        title,
        message,
        notification_type: notificationType,
        target_type: targetType,
        ...(targetType === "department" && { target_department: targetDepartment }),
        ...(targetType === "semester" && { target_semester: Number(targetSemester) }),
        ...(targetType === "student" && { target_student_id: selectedStudent.id }),
      });
      toast.success("Notification sent");
      resetForm();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not send notification");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Send Notification</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
          Broadcast an announcement, event, or alert to students.
        </p>
      </div>

      <Card className="max-w-xl">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Campus closed tomorrow" />

          <div>
            <label className="label-text">Message</label>
            <textarea
              className="input-field min-h-[100px] resize-y"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write the announcement..."
            />
          </div>

          <Select label="Type" value={notificationType} onChange={(e) => setNotificationType(e.target.value)}>
            {NOTIFICATION_TYPES.map((t) => (
              <option key={t} value={t}>
                {t[0].toUpperCase() + t.slice(1)}
              </option>
            ))}
          </Select>

          <Select label="Send to" value={targetType} onChange={(e) => setTargetType(e.target.value)}>
            {TARGET_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>

          {targetType === "department" && (
            <Select
              label="Department"
              placeholder="Select department"
              value={targetDepartment}
              onChange={(e) => setTargetDepartment(e.target.value)}
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          )}

          {targetType === "semester" && (
            <Select label="Semester" value={targetSemester} onChange={(e) => setTargetSemester(e.target.value)}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </Select>
          )}

          {targetType === "student" && (
            <div className="relative">
              <label className="label-text">Student</label>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
                <input
                  className="input-field pl-9"
                  placeholder="Search by name or roll number..."
                  value={selectedStudent ? `${selectedStudent.full_name} (${selectedStudent.roll_number})` : studentSearch}
                  onChange={(e) => {
                    setSelectedStudent(null);
                    setStudentSearch(e.target.value);
                  }}
                />
              </div>
              {studentResults.length > 0 && !selectedStudent && (
                <div className="absolute z-10 mt-1 w-full border border-navy-100 dark:border-navy-700 rounded-lg bg-white dark:bg-navy-800 shadow-card max-h-56 overflow-y-auto">
                  {studentResults.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="w-full text-left px-4 py-2.5 hover:bg-navy-50 dark:hover:bg-navy-700/40 transition-colors"
                      onClick={() => {
                        setSelectedStudent(s);
                        setStudentSearch("");
                        setStudentResults([]);
                      }}
                    >
                      <p className="text-sm font-medium text-navy-800 dark:text-navy-100">{s.full_name}</p>
                      <p className="text-xs text-navy-400">{s.roll_number} · {s.department}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button type="submit" isLoading={isSubmitting}>
              <Send className="w-4 h-4" /> Send notification
            </Button>
          </div>
        </form>
      </Card>
    </motion.div>
  );
}
