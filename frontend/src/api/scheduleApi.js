import apiClient from "./axiosClient";

export const scheduleApi = {
  createTimetableSlot: (payload) => apiClient.post("/admin/timetable", payload),
  listTimetableSlots: (params) => apiClient.get("/admin/timetable", { params }),
  removeTimetableSlot: (id) => apiClient.delete(`/admin/timetable/${id}`),

  createCalendarEvent: (payload) => apiClient.post("/admin/calendar-events", payload),
  listCalendarEvents: (params) => apiClient.get("/admin/calendar-events", { params }),
  removeCalendarEvent: (id) => apiClient.delete(`/admin/calendar-events/${id}`),

  // Student-facing
  myTimetable: () => apiClient.get("/student/timetable"),
  myCalendarEvents: () => apiClient.get("/student/calendar-events"),
};

export const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const EVENT_TYPES = ["holiday", "exam", "event", "deadline"];

export const EVENT_TYPE_META = {
  holiday: { label: "Holiday", badge: "graduated" },
  exam: { label: "Exam", badge: "inactive" },
  event: { label: "Event", badge: "active" },
  deadline: { label: "Deadline", badge: "inactive" },
};
