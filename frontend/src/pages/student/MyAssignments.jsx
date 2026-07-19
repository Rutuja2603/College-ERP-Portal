import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { ClipboardList, Upload } from "lucide-react";

import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Spinner from "../../components/ui/Spinner";
import EmptyState from "../../components/ui/EmptyState";
import { assignmentApi, SUBMISSION_STATUS_META } from "../../api/assignmentApi";

export default function MyAssignments() {
  const [assignments, setAssignments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [uploadingId, setUploadingId] = useState(null);
  const fileInputRefs = useRef({});

  const fetchAssignments = async () => {
    try {
      const { data } = await assignmentApi.myAssignments();
      setAssignments(data);
    } catch {
      toast.error("Could not load assignments");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignments();
  }, []);

  const handleFileSelect = async (assignmentId, file) => {
    if (!file) return;
    setUploadingId(assignmentId);
    try {
      await assignmentApi.submit(assignmentId, file);
      toast.success("Assignment submitted");
      fetchAssignments();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not submit assignment");
    } finally {
      setUploadingId(null);
    }
  };

  if (isLoading) return <Spinner label="Loading assignments..." />;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Assignments</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
          View and submit assignments for your enrolled courses.
        </p>
      </div>

      {assignments.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No assignments yet" message="Assignments from your courses will appear here." />
      ) : (
        <div className="space-y-3">
          {assignments.map((a) => {
            const isPastDue = new Date(a.due_date) < new Date();
            const hasSubmission = !!a.submission_id;
            return (
              <Card key={a.id} className="!p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-medium text-navy-800 dark:text-navy-100">{a.title}</h3>
                    <p className="text-xs text-navy-400 mt-0.5">
                      {a.course_code} · Due {new Date(a.due_date).toLocaleString()} · {a.max_marks} marks
                    </p>
                    {a.description && <p className="text-sm text-navy-500 dark:text-navy-400 mt-2">{a.description}</p>}
                    {a.submission_status === "graded" && (
                      <p className="text-sm mt-2 text-green-600 dark:text-green-400 font-medium">
                        Grade: {a.marks_obtained}/{a.max_marks}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    {hasSubmission ? (
                      <Badge variant={SUBMISSION_STATUS_META[a.submission_status].badge}>
                        {SUBMISSION_STATUS_META[a.submission_status].label}
                      </Badge>
                    ) : (
                      <>
                        <input
                          ref={(el) => (fileInputRefs.current[a.id] = el)}
                          type="file"
                          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                          className="hidden"
                          onChange={(e) => handleFileSelect(a.id, e.target.files?.[0])}
                        />
                        <Button
                          variant={isPastDue ? "secondary" : "primary"}
                          isLoading={uploadingId === a.id}
                          onClick={() => fileInputRefs.current[a.id]?.click()}
                          className="!px-3 !py-1.5 text-xs"
                        >
                          <Upload className="w-3.5 h-3.5" /> {isPastDue ? "Submit late" : "Submit"}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
