import apiClient from "./axiosClient";

export const studentApi = {
  list: (params) => apiClient.get("/admin/students", { params }),
  get: (id) => apiClient.get(`/admin/students/${id}`),
  create: (payload) => apiClient.post("/admin/students", payload),
  update: (id, payload) => apiClient.put(`/admin/students/${id}`, payload),
  remove: (id) => apiClient.delete(`/admin/students/${id}`),
  uploadPhoto: (id, file) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient.post(`/admin/students/${id}/photo`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  exportPdf: (params) =>
    apiClient.get("/admin/students/export/pdf", { params, responseType: "blob" }),
  exportExcel: (params) =>
    apiClient.get("/admin/students/export/excel", { params, responseType: "blob" }),
};

/** Triggers a browser download for a blob response (exports need auth headers,
 * so a plain <a href> link can't be used - the request must go through axios). */
export function downloadBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export const DEPARTMENTS = [
  "Computer Science",
  "Information Technology",
  "Electronics & Communication",
  "Mechanical Engineering",
  "Civil Engineering",
  "Electrical Engineering",
  "Business Administration",
];

export const STUDENT_STATUSES = ["active", "inactive", "graduated"];
