import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { CalendarDays, Plus, Trash2, X } from "lucide-react";

import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import Input from "../../../components/ui/Input";
import Button from "../../../components/ui/Button";
import Badge from "../../../components/ui/Badge";
import EmptyState from "../../../components/ui/EmptyState";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import { scheduleApi, EVENT_TYPES, EVENT_TYPE_META } from "../../../api/scheduleApi";

export default function CalendarPage() {
  const [events, setEvents] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const fetchEvents = async () => {
    try {
      const { data } = await scheduleApi.listCalendarEvents();
      setEvents(data);
    } catch {
      toast.error("Could not load calendar events");
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await scheduleApi.removeCalendarEvent(deleteTarget.id);
      toast.success("Event removed");
      setDeleteTarget(null);
      fetchEvents();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not remove event");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Academic Calendar</h2>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">Holidays, exams, and events.</p>
        </div>
        <Button onClick={() => setShowForm(true)}>
          <Plus className="w-4 h-4" /> Add Event
        </Button>
      </div>

      {events.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No upcoming events" message="Add a holiday, exam date, or event to get started." />
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="divide-y divide-navy-50 dark:divide-navy-700/60">
            {events.map((e) => (
              <div key={e.id} className="flex items-start justify-between px-5 py-3.5">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium text-navy-800 dark:text-navy-100">{e.title}</p>
                    <Badge variant={EVENT_TYPE_META[e.event_type].badge}>{EVENT_TYPE_META[e.event_type].label}</Badge>
                  </div>
                  <p className="text-xs text-navy-400">{new Date(e.event_date).toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
                  {e.description && <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">{e.description}</p>}
                </div>
                <button onClick={() => setDeleteTarget(e)} aria-label={`Delete ${e.title}`}>
                  <Trash2 className="w-4 h-4 text-red-400 hover:text-red-600" />
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {showForm && (
        <AddEventModal onClose={() => setShowForm(false)} onCreated={() => { setShowForm(false); fetchEvents(); }} />
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete this event?"
        message={`This will remove "${deleteTarget?.title}" from the academic calendar.`}
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}

function AddEventModal({ onClose, onCreated }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventType, setEventType] = useState("event");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title || !eventDate) {
      toast.error("Title and date are required");
      return;
    }
    setIsSubmitting(true);
    try {
      await scheduleApi.createCalendarEvent({
        title,
        description: description || undefined,
        event_date: eventDate,
        event_type: eventType,
      });
      toast.success("Event added");
      onCreated();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not add event");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-navy-950/40 backdrop-blur-sm" onClick={onClose}>
      <div className="card p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-semibold text-lg text-navy-900 dark:text-white">Add Calendar Event</h3>
          <button onClick={onClose} aria-label="Close">
            <X className="w-4 h-4 text-navy-400" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Diwali Break" />
          <Select label="Type" value={eventType} onChange={(e) => setEventType(e.target.value)}>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {EVENT_TYPE_META[t].label}
              </option>
            ))}
          </Select>
          <Input label="Date" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
          <div>
            <label className="label-text">Description (optional)</label>
            <textarea
              className="input-field min-h-[70px] resize-y"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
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
