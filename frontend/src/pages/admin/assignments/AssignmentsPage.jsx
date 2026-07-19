import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { ClipboardList, Download, Plus, Trash2, X } from "lucide-react";

import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import Input from "../../../components/ui/Input";
import Button from "../../../components/ui/Button";
import Badge from "../../../components/ui/Badge";
import Spinner from "../../../components/ui/Spinner";
import EmptyState from "../../../components/ui/EmptyState";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import { assignmentApi, SUBMISSION_STATUS_META } from "../../../api/assignmentApi";
import { courseApi } from "../../../api/courseApi";

export default function AssignmentsPage() {
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [assignments, setAssignments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewingAssignment, setViewingAssignment] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  useEffect(() => {
    courseApi.list({ page: 1, page_size: 100 }).then(({ data }) => setCourses(data.items));
  }, []);

  const fetchAssignments = async () => {
    setIsLoading(true);
    try {
      const { data } = await assignmentApi.list({ page: 1, page_size: 50, ...(courseId && { course_id: courseId }) });
      setAssignments(data.items);
    } catch {
      toast.error("Could not load assignments");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await assignmentApi.remove(deleteTarget.id);
      toast.success("Assignment deleted");
      setDeleteTarget(null);
      fetchAssignments();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not delete assignment");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Assignments</h2>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
            Create assignments and review student submissions.
          </p>
        </div>
        <Button onClick={() => setShowCreateForm(true)}>
          <Plus className="w-4 h-4" /> New Assignment
        </Button>
      </div>

      <Card className="mb-4 !p-4">
        <div className="max-w-xs">
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)} placeholder="All courses">
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.course_name} ({c.course_code})
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {isLoading ? (
        <Spinner label="Loading assignments..." />
      ) : assignments.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No assignments yet" message="Create your first assignment to get started." />
      ) : (
        <div className="space-y-3">
          {assignments.map((a) => (
            <Card key={a.id} className="!p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-medium text-navy-800 dark:text-navy-100">{a.title}</h3>
                  <p className="text-xs text-navy-400 mt-0.5">
                    {a.course_code} · Due {new Date(a.due_date).toLocaleString()} · {a.max_marks} marks
                  </p>
                  {a.description && <p className="text-sm text-navy-500 dark:text-navy-400 mt-2">{a.description}</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="secondary" onClick={() => setViewingAssignment(a)} className="!px-3 !py-1.5 text-xs">
                    View Submissions
                  </Button>
                  <button
                    onClick={() => setDeleteTarget(a)}
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                    aria-label={`Delete ${a.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {showCreateForm && (
        <CreateAssignmentModal
          courses={courses}
          onClose={() => setShowCreateForm(false)}
          onCreated={() => {
            setShowCreateForm(false);
            fetchAssignments();
          }}
        />
      )}

      {viewingAssignment && (
        <SubmissionsModal assignment={viewingAssignment} onClose={() => setViewingAssignment(null)} />
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete this assignment?"
        message={`This will remove "${deleteTarget?.title}" and all of its submissions.`}
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}

function CreateAssignmentModal({ courses, onClose, onCreated }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [courseId, setCourseId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [maxMarks, setMaxMarks] = useState(100);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title || !courseId || !dueDate) {
      toast.error("Title, course, and due date are required");
      return;
    }
    setIsSubmitting(true);
    try {
      await assignmentApi.create({
        title,
        description: description || undefined,
        course_id: courseId,
        due_date: new Date(dueDate).toISOString(),
        max_marks: Number(maxMarks),
      });
      toast.success("Assignment created");
      onCreated();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not create assignment");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-navy-950/40 backdrop-blur-sm" onClick={onClose}>
      <div className="card p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-semibold text-lg text-navy-900 dark:text-white">New Assignment</h3>
          <button onClick={onClose} aria-label="Close">
            <X className="w-4 h-4 text-navy-400" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Assignment 1: UML Diagrams" />
          <div>
            <label className="label-text">Description (optional)</label>
            <textarea
              className="input-field min-h-[80px] resize-y"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <Select label="Course" placeholder="Select course" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.course_name} ({c.course_code})
              </option>
            ))}
          </Select>
          <Input label="Due date & time" type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          <Input label="Max marks" type="number" min={1} value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} />
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Create
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SubmissionsModal({ assignment, onClose }) {
  const [submissions, setSubmissions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [gradingId, setGradingId] = useState(null);

  const fetchSubmissions = async () => {
    setIsLoading(true);
    try {
      const { data } = await assignmentApi.listSubmissions(assignment.id);
      setSubmissions(data);
    } catch {
      toast.error("Could not load submissions");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignment.id]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-navy-950/40 backdrop-blur-sm" onClick={onClose}>
      <div className="card p-6 w-full max-w-2xl max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display font-semibold text-lg text-navy-900 dark:text-white">{assignment.title}</h3>
            <p className="text-xs text-navy-400">{assignment.course_code} · Out of {assignment.max_marks} marks</p>
          </div>
          <button onClick={onClose} aria-label="Close">
            <X className="w-4 h-4 text-navy-400" />
          </button>
        </div>

        {isLoading ? (
          <Spinner label="Loading submissions..." />
        ) : submissions.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No submissions yet" message="No students have submitted this assignment yet." />
        ) : (
          <div className="space-y-3">
            {submissions.map((s) => (
              <SubmissionRow
                key={s.id}
                submission={s}
                maxMarks={assignment.max_marks}
                isGrading={gradingId === s.id}
                onGradeStart={() => setGradingId(s.id)}
                onGradeCancel={() => setGradingId(null)}
                onGraded={() => {
                  setGradingId(null);
                  fetchSubmissions();
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SubmissionRow({ submission, maxMarks, isGrading, onGradeStart, onGradeCancel, onGraded }) {
  const [marks, setMarks] = useState(submission.marks_obtained ?? "");
  const [feedback, setFeedback] = useState(submission.feedback || "");
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (marks === "") {
      toast.error("Enter marks");
      return;
    }
    setIsSaving(true);
    try {
      await assignmentApi.gradeSubmission(submission.id, {
        marks_obtained: Number(marks),
        feedback: feedback || undefined,
      });
      toast.success("Submission graded");
      onGraded();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not grade submission");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="border border-navy-100 dark:border-navy-700 rounded-lg p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium text-navy-800 dark:text-navy-100">{submission.student_name}</p>
          <p className="text-xs font-mono text-navy-400">{submission.roll_number}</p>
          <p className="text-xs text-navy-400 mt-1">
            Submitted {new Date(submission.submitted_at).toLocaleString()}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Badge variant={SUBMISSION_STATUS_META[submission.status].badge}>
            {SUBMISSION_STATUS_META[submission.status].label}
          </Badge>
          <a
            href={submission.file_url}
            target="_blank"
            rel="noreferrer"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-navy-500 hover:bg-navy-50 dark:hover:bg-navy-700 transition-colors"
            aria-label="Download submission"
          >
            <Download className="w-4 h-4" />
          </a>
        </div>
      </div>

      {submission.status === "graded" && !isGrading ? (
        <div className="mt-3 flex items-center justify-between bg-navy-50 dark:bg-navy-700/40 rounded-lg px-3 py-2">
          <p className="text-sm text-navy-700 dark:text-navy-200">
            Grade: <strong>{submission.marks_obtained}/{maxMarks}</strong>
            {submission.feedback && <span className="text-navy-400"> · {submission.feedback}</span>}
          </p>
          <button onClick={onGradeStart} className="text-xs font-medium text-navy-600 dark:text-navy-300 hover:underline">
            Edit
          </button>
        </div>
      ) : (
        <div className="mt-3 grid sm:grid-cols-[100px_1fr_auto] gap-2 items-start">
          <Input
            type="number"
            min={0}
            max={maxMarks}
            placeholder={`/ ${maxMarks}`}
            value={marks}
            onChange={(e) => setMarks(e.target.value)}
          />
          <Input placeholder="Feedback (optional)" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
          <Button isLoading={isSaving} onClick={handleSave} className="!px-3">
            Save
          </Button>
        </div>
      )}
    </div>
  );
}
