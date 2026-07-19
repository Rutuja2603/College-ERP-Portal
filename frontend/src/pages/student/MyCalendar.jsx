import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { CalendarDays } from "lucide-react";

import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Spinner from "../../components/ui/Spinner";
import EmptyState from "../../components/ui/EmptyState";
import { scheduleApi, EVENT_TYPE_META } from "../../api/scheduleApi";

export default function MyCalendar() {
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    scheduleApi
      .myCalendarEvents()
      .then(({ data }) => setEvents(data))
      .catch(() => toast.error("Could not load calendar events"))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) return <Spinner label="Loading calendar..." />;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Academic Calendar</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">Upcoming holidays, exams, and events.</p>
      </div>

      {events.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No upcoming events" message="Nothing scheduled yet - check back later." />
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
                  <p className="text-xs text-navy-400">
                    {new Date(e.event_date).toLocaleDateString(undefined, {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                  {e.description && <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">{e.description}</p>}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </motion.div>
  );
}
