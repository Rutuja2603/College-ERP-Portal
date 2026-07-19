import apiClient from "./axiosClient";

export const courseApi = {
  list: (params) => apiClient.get("/admin/courses", { params }),
  get: (id) => apiClient.get(`/admin/courses/${id}`),
  create: (payload) => apiClient.post("/admin/courses", payload),
  update: (id, payload) => apiClient.put(`/admin/courses/${id}`, payload),
  remove: (id) => apiClient.delete(`/admin/courses/${id}`),
  assignFaculty: (id, facultyId) => apiClient.put(`/admin/courses/${id}/faculty`, { faculty_id: facultyId }),
  enrollStudents: (id, studentIds) => apiClient.put(`/admin/courses/${id}/students`, { student_ids: studentIds }),
  exportPdf: (params) => apiClient.get("/admin/courses/export/pdf", { params, responseType: "blob" }),
  exportExcel: (params) => apiClient.get("/admin/courses/export/excel", { params, responseType: "blob" }),
};

export const COURSE_STATUSES = ["active", "inactive", "completed"];
