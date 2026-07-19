import apiClient from "./axiosClient";

export const attendanceApi = {
  mark: (courseId, date, records) =>
    apiClient.post("/admin/attendance/mark", { course_id: courseId, date, records }),
  getForCourseDate: (courseId, date) =>
    apiClient.get(`/admin/attendance/course/${courseId}/date/${date}`),
  list: (params) => apiClient.get("/admin/attendance", { params }),
  update: (id, status) => apiClient.put(`/admin/attendance/${id}`, { status }),
  monthlyReport: (courseId, year, month) =>
    apiClient.get("/admin/attendance/reports/monthly", { params: { course_id: courseId, year, month } }),
  exportPdf: (params) => apiClient.get("/admin/attendance/export/pdf", { params, responseType: "blob" }),
  exportExcel: (params) => apiClient.get("/admin/attendance/export/excel", { params, responseType: "blob" }),
  // Student-facing
  myAttendanceSummary: (courseId) =>
    apiClient.get("/student/attendance/summary", { params: courseId ? { course_id: courseId } : {} }),
};

export const ATTENDANCE_STATUSES = ["present", "absent", "late", "excused"];

export const STATUS_META = {
  present: { label: "Present", badge: "active" },
  absent: { label: "Absent", badge: "inactive" },
  late: { label: "Late", badge: "graduated" },
  excused: { label: "Excused", badge: "graduated" },
};
