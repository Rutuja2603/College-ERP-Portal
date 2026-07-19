import apiClient from "./axiosClient";

export const activityApi = {
  list: (params) => apiClient.get("/admin/activity-log", { params }),
  entityTypes: () => apiClient.get("/admin/activity-log/entity-types"),
};

export const ACTIONS = ["create", "update", "delete"];

export const ACTION_META = {
  create: { label: "Created", badge: "active" },
  update: { label: "Updated", badge: "graduated" },
  delete: { label: "Deleted", badge: "inactive" },
};

export const ENTITY_LABELS = {
  student: "Student",
  faculty: "Faculty",
  course: "Course",
  attendance: "Attendance",
  result: "Result",
  fee: "Fee",
  notification: "Notification",
};
