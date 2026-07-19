import apiClient from "./axiosClient";

export const notificationApi = {
  send: (payload) => apiClient.post("/admin/notifications", payload),
  list: (params) => apiClient.get("/admin/notifications", { params }),
  remove: (id) => apiClient.delete(`/admin/notifications/${id}`),
  // Student-facing
  myNotifications: (params) => apiClient.get("/student/notifications", { params }),
  myUnreadCount: () => apiClient.get("/student/notifications/unread-count"),
  markRead: (id) => apiClient.put(`/student/notifications/${id}/read`),
};

export const NOTIFICATION_TYPES = ["general", "event", "assignment", "academic", "fee", "urgent"];

export const NOTIFICATION_TYPE_META = {
  general: { label: "General", badge: "inactive" },
  event: { label: "Event", badge: "graduated" },
  assignment: { label: "Assignment", badge: "graduated" },
  academic: { label: "Academic", badge: "active" },
  fee: { label: "Fee", badge: "graduated" },
  urgent: { label: "Urgent", badge: "inactive" },
};

export const TARGET_TYPES = [
  { value: "all", label: "Everyone" },
  { value: "department", label: "A Department" },
  { value: "semester", label: "A Semester" },
  { value: "student", label: "A Specific Student" },
];
