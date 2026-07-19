import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { Calendar } from "lucide-react";

import Card from "../../components/ui/Card";
import Spinner from "../../components/ui/Spinner";
import EmptyState from "../../components/ui/EmptyState";
import { scheduleApi, DAYS_OF_WEEK } from "../../api/scheduleApi";

export default function MyTimetable() {
  const [slots, setSlots] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    scheduleApi
      .myTimetable()
      .then(({ data }) => setSlots(data))
      .catch(() => toast.error("Could not load your timetable"))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) return <Spinner label="Loading your timetable..." />;

  const slotsByDay = DAYS_OF_WEEK.reduce((acc, day) => {
    acc[day] = slots.filter((s) => s.day_of_week === day);
    return acc;
  }, {});

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">My Timetable</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">Your weekly class schedule.</p>
      </div>

      {slots.length === 0 ? (
        <EmptyState icon={Calendar} title="No timetable yet" message="Once your admin sets up the schedule, it will appear here." />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {DAYS_OF_WEEK.filter((day) => slotsByDay[day].length > 0).map((day) => (
            <Card key={day}>
              <h3 className="font-medium text-navy-800 dark:text-navy-100 mb-3">{day}</h3>
              <div className="space-y-2">
                {slotsByDay[day].map((s) => (
                  <div key={s.id} className="bg-navy-50 dark:bg-navy-700/40 rounded-lg px-3 py-2">
                    <p className="text-sm font-medium text-navy-800 dark:text-navy-100">{s.course_name}</p>
                    <p className="text-xs text-navy-400">
                      {s.start_time.slice(0, 5)} - {s.end_time.slice(0, 5)}
                      {s.room && ` · Room ${s.room}`}
                      {s.faculty_name && ` · ${s.faculty_name}`}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </motion.div>
  );
}
