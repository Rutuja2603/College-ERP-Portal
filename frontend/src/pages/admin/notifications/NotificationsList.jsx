import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { Bell, Trash2 } from "lucide-react";

import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import Badge from "../../../components/ui/Badge";
import Pagination from "../../../components/ui/Pagination";
import Spinner from "../../../components/ui/Spinner";
import EmptyState from "../../../components/ui/EmptyState";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import { notificationApi, NOTIFICATION_TYPES, NOTIFICATION_TYPE_META } from "../../../api/notificationApi";

const TARGET_LABELS = {
  all: "Everyone",
  department: "Department",
  semester: "Semester",
  student: "Specific Student",
};

export default function NotificationsList() {
  const [notifications, setNotifications] = useState([]);
  const [meta, setMeta] = useState({ page: 1, page_size: 10, total_items: 0, total_pages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [notificationType, setNotificationType] = useState("");
  const [page, setPage] = useState(1);

  const queryParams = useMemo(
    () => ({ page, page_size: 10, ...(notificationType && { notification_type: notificationType }) }),
    [page, notificationType]
  );

  const fetchNotifications = async () => {
    setIsLoading(true);
    try {
      const { data } = await notificationApi.list(queryParams);
      setNotifications(data.items);
      setMeta(data.meta);
    } catch {
      toast.error("Could not load notifications");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryParams]);

  useEffect(() => {
    setPage(1);
  }, [notificationType]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await notificationApi.remove(deleteTarget.id);
      toast.success("Notification deleted");
      setDeleteTarget(null);
      fetchNotifications();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not delete notification");
    } finally {
      setIsDeleting(false);
    }
  };

  const targetDescription = (n) => {
    if (n.target_type === "department") return `Department: ${n.target_department}`;
    if (n.target_type === "semester") return `Semester ${n.target_semester}`;
    if (n.target_type === "student") return `Student: ${n.target_student_name}`;
    return TARGET_LABELS.all;
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Sent Notifications</h2>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
            {meta.total_items} notification{meta.total_items === 1 ? "" : "s"}
          </p>
        </div>
        <div className="w-48">
          <Select value={notificationType} onChange={(e) => setNotificationType(e.target.value)} placeholder="All types">
            {NOTIFICATION_TYPES.map((t) => (
              <option key={t} value={t}>
                {NOTIFICATION_TYPE_META[t].label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {isLoading ? (
        <Spinner label="Loading notifications..." />
      ) : notifications.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications sent yet" message="Send your first announcement from the 'Send Notification' tab." />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <Card key={n.id} className="!p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <h3 className="font-medium text-navy-800 dark:text-navy-100">{n.title}</h3>
                    <Badge variant={NOTIFICATION_TYPE_META[n.notification_type].badge}>
                      {NOTIFICATION_TYPE_META[n.notification_type].label}
                    </Badge>
                  </div>
                  <p className="text-sm text-navy-600 dark:text-navy-300 mb-2">{n.message}</p>
                  <p className="text-xs text-navy-400">
                    To: {targetDescription(n)} · {new Date(n.created_at).toLocaleString()} · by {n.created_by_name}
                  </p>
                </div>
                <button
                  onClick={() => setDeleteTarget(n)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors shrink-0"
                  aria-label={`Delete ${n.title}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Card>
          ))}
          <Pagination
            page={meta.page}
            totalPages={meta.total_pages}
            totalItems={meta.total_items}
            pageSize={meta.page_size}
            onPageChange={setPage}
          />
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete this notification?"
        message={`This will retract "${deleteTarget?.title}" - students will no longer see it.`}
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
