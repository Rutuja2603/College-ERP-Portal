import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { Bell } from "lucide-react";

import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Pagination from "../../components/ui/Pagination";
import Spinner from "../../components/ui/Spinner";
import EmptyState from "../../components/ui/EmptyState";
import { notificationApi, NOTIFICATION_TYPE_META } from "../../api/notificationApi";

export default function MyNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [meta, setMeta] = useState({ page: 1, page_size: 10, total_items: 0, total_pages: 1 });
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  const fetchNotifications = async () => {
    setIsLoading(true);
    try {
      const { data } = await notificationApi.myNotifications({ page, page_size: 10 });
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
  }, [page]);

  const handleOpen = async (notification) => {
    if (notification.is_read) return;
    try {
      await notificationApi.markRead(notification.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notification.id ? { ...n, is_read: true } : n))
      );
    } catch {
      // silent - not critical if this fails
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Notifications</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">Announcements and alerts for you.</p>
      </div>

      {isLoading ? (
        <Spinner label="Loading notifications..." />
      ) : notifications.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications yet" message="You're all caught up - nothing here yet." />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <Card
              key={n.id}
              className={`!p-4 cursor-pointer transition-colors ${
                !n.is_read ? "border-navy-300 dark:border-navy-500" : ""
              }`}
              onClick={() => handleOpen(n)}
            >
              <div className="flex items-start gap-3">
                {!n.is_read && <span className="w-2 h-2 rounded-full bg-navy-600 dark:bg-navy-300 mt-1.5 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <h3
                      className={`text-sm ${
                        n.is_read
                          ? "font-medium text-navy-600 dark:text-navy-300"
                          : "font-semibold text-navy-900 dark:text-white"
                      }`}
                    >
                      {n.title}
                    </h3>
                    <Badge variant={NOTIFICATION_TYPE_META[n.notification_type].badge}>
                      {NOTIFICATION_TYPE_META[n.notification_type].label}
                    </Badge>
                  </div>
                  <p className="text-sm text-navy-600 dark:text-navy-300 mb-2">{n.message}</p>
                  <p className="text-xs text-navy-400">
                    {new Date(n.created_at).toLocaleString()} · from {n.created_by_name}
                  </p>
                </div>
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
    </motion.div>
  );
}
