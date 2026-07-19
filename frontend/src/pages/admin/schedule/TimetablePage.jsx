import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { Calendar, Plus, Trash2, X } from "lucide-react";

import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import Input from "../../../components/ui/Input";
import Button from "../../../components/ui/Button";
import EmptyState from "../../../components/ui/EmptyState";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import { scheduleApi, DAYS_OF_WEEK } from "../../../api/scheduleApi";
import { courseApi } from "../../../api/courseApi";

export default function TimetablePage() {
  const [courses, setCourses] = useState([]);
  const [slots, setSlots] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    courseApi.list({ page: 1, page_size: 100 }).then(({ data }) => setCourses(data.items));
  }, []);

  const fetchSlots = async () => {
    try {
      const { data } = await scheduleApi.listTimetableSlots();
      setSlots(data);
    } catch {
      toast.error("Could not load timetable");
    }
  };

  useEffect(() => {
    fetchSlots();
  }, []);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await scheduleApi.removeTimetableSlot(deleteTarget.id);
      toast.success("Slot removed");
      setDeleteTarget(null);
      fetchSlots();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not remove slot");
    } finally {
      setIsDeleting(false);
    }
  };

  const slotsByDay = DAYS_OF_WEEK.reduce((acc, day) => {
    acc[day] = slots.filter((s) => s.day_of_week === day);
    return acc;
  }, {});

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Timetable</h2>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">Weekly class schedule across all courses.</p>
        </div>
        <Button onClick={() => setShowForm(true)}>
          <Plus className="w-4 h-4" /> Add Slot
        </Button>
      </div>

      {slots.length === 0 ? (
        <EmptyState icon={Calendar} title="No timetable slots yet" message="Add a slot to start building the weekly schedule." />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {DAYS_OF_WEEK.filter((day) => slotsByDay[day].length > 0).map((day) => (
            <Card key={day}>
              <h3 className="font-medium text-navy-800 dark:text-navy-100 mb-3">{day}</h3>
              <div className="space-y-2">
                {slotsByDay[day].map((s) => (
                  <div key={s.id} className="flex items-start justify-between bg-navy-50 dark:bg-navy-700/40 rounded-lg px-3 py-2">
                    <div>
                      <p className="text-sm font-medium text-navy-800 dark:text-navy-100">{s.course_name}</p>
                      <p className="text-xs text-navy-400">
                        {s.start_time.slice(0, 5)} - {s.end_time.slice(0, 5)}
                        {s.room && ` · Room ${s.room}`}
                        {s.faculty_name && ` · ${s.faculty_name}`}
                      </p>
                    </div>
                    <button onClick={() => setDeleteTarget(s)} aria-label="Remove slot">
                      <Trash2 className="w-3.5 h-3.5 text-red-400 hover:text-red-600" />
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {showForm && (
        <AddSlotModal courses={courses} onClose={() => setShowForm(false)} onCreated={() => { setShowForm(false); fetchSlots(); }} />
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Remove this slot?"
        message={`This will remove ${deleteTarget?.course_name} from ${deleteTarget?.day_of_week}'s schedule.`}
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}

function AddSlotModal({ courses, onClose, onCreated }) {
  const [courseId, setCourseId] = useState("");
  const [day, setDay] = useState("Monday");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [room, setRoom] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!courseId) {
      toast.error("Select a course");
      return;
    }
    setIsSubmitting(true);
    try {
      await scheduleApi.createTimetableSlot({
        course_id: courseId,
        day_of_week: day,
        start_time: `${startTime}:00`,
        end_time: `${endTime}:00`,
        room: room || undefined,
      });
      toast.success("Slot added");
      onCreated();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not add slot");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-navy-950/40 backdrop-blur-sm" onClick={onClose}>
      <div className="card p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-semibold text-lg text-navy-900 dark:text-white">Add Timetable Slot</h3>
          <button onClick={onClose} aria-label="Close">
            <X className="w-4 h-4 text-navy-400" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Select label="Course" placeholder="Select course" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.course_name} ({c.course_code})
              </option>
            ))}
          </Select>
          <Select label="Day" value={day} onChange={(e) => setDay(e.target.value)}>
            {DAYS_OF_WEEK.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Start time" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            <Input label="End time" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
          <Input label="Room (optional)" value={room} onChange={(e) => setRoom(e.target.value)} placeholder="e.g. A101" />
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Add
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
