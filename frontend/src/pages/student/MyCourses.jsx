import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { BookOpen, GraduationCap } from "lucide-react";

import Card from "../../components/ui/Card";
import Spinner from "../../components/ui/Spinner";
import EmptyState from "../../components/ui/EmptyState";
import apiClient from "../../api/axiosClient";

export default function MyCourses() {
  const [courses, setCourses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get("/student/courses")
      .then(({ data }) => setCourses(data))
      .catch(() => toast.error("Could not load your courses"))
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">My Courses</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
          {courses.length} course{courses.length === 1 ? "" : "s"} enrolled
        </p>
      </div>

      {isLoading ? (
        <Spinner label="Loading your courses..." />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No courses yet"
          message="You're not enrolled in any courses yet. Once an admin enrolls you, they'll show up here."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {courses.map((c) => (
            <Card key={c.id}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="font-medium text-navy-800 dark:text-navy-100">{c.course_name}</p>
                  <p className="text-xs font-mono text-navy-400 mt-0.5">{c.course_code}</p>
                </div>
                <span className="text-xs font-medium bg-navy-100 dark:bg-navy-700 text-navy-600 dark:text-navy-300 px-2 py-1 rounded-md">
                  {c.credits} cr
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm text-navy-500 dark:text-navy-400">
                <GraduationCap className="w-4 h-4" />
                {c.faculty_name || "Faculty not yet assigned"}
              </div>
              <p className="text-xs text-navy-400 mt-2">Semester {c.semester}</p>
            </Card>
          ))}
        </div>
      )}
    </motion.div>
  );
}
