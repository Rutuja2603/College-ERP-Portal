import apiClient from "./axiosClient";

export const resultApi = {
  add: (payload) => apiClient.post("/admin/results", payload),
  update: (id, payload) => apiClient.put(`/admin/results/${id}`, payload),
  remove: (id) => apiClient.delete(`/admin/results/${id}`),
  list: (params) => apiClient.get("/admin/results", { params }),
  semesterReport: (studentId, semester) =>
    apiClient.get("/admin/results/semester-report", { params: { student_id: studentId, semester } }),
  marksheetPdf: (studentId, semester) =>
    apiClient.get(`/admin/results/marksheet/${studentId}/${semester}/pdf`, { responseType: "blob" }),
  exportPdf: (params) => apiClient.get("/admin/results/export/pdf", { params, responseType: "blob" }),
  exportExcel: (params) => apiClient.get("/admin/results/export/excel", { params, responseType: "blob" }),
  // Student-facing
  mySemesterResults: (semester) => apiClient.get("/student/results", { params: { semester } }),
  myMarksheetPdf: (semester) =>
    apiClient.get(`/student/results/marksheet/${semester}/pdf`, { responseType: "blob" }),
};

export const GRADE_COLORS = {
  "A+": "text-green-600 dark:text-green-400",
  A: "text-green-600 dark:text-green-400",
  "B+": "text-navy-600 dark:text-navy-300",
  B: "text-navy-600 dark:text-navy-300",
  C: "text-amber-600 dark:text-amber-400",
  D: "text-amber-600 dark:text-amber-400",
  F: "text-red-600 dark:text-red-400",
};
