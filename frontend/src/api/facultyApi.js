import apiClient from "./axiosClient";

export const facultyApi = {
  list: (params) => apiClient.get("/admin/faculty", { params }),
  get: (id) => apiClient.get(`/admin/faculty/${id}`),
  create: (payload) => apiClient.post("/admin/faculty", payload),
  update: (id, payload) => apiClient.put(`/admin/faculty/${id}`, payload),
  remove: (id) => apiClient.delete(`/admin/faculty/${id}`),
  assignSubjects: (id, subjects) => apiClient.put(`/admin/faculty/${id}/subjects`, { subjects }),
  assignCourses: (id, courses) => apiClient.put(`/admin/faculty/${id}/courses`, { courses }),
  uploadPhoto: (id, file) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient.post(`/admin/faculty/${id}/photo`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  exportPdf: (params) => apiClient.get("/admin/faculty/export/pdf", { params, responseType: "blob" }),
  exportExcel: (params) => apiClient.get("/admin/faculty/export/excel", { params, responseType: "blob" }),
};

export const DESIGNATIONS = [
  "Head of Department",
  "Professor",
  "Associate Professor",
  "Assistant Professor",
  "Lecturer",
];

export const FACULTY_STATUSES = ["active", "on_leave", "resigned"];
