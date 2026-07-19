import apiClient from "./axiosClient";

export const assignmentApi = {
  create: (payload) => apiClient.post("/admin/assignments", payload),
  list: (params) => apiClient.get("/admin/assignments", { params }),
  remove: (id) => apiClient.delete(`/admin/assignments/${id}`),
  listSubmissions: (assignmentId) => apiClient.get(`/admin/assignments/${assignmentId}/submissions`),
  gradeSubmission: (submissionId, payload) =>
    apiClient.put(`/admin/assignments/submissions/${submissionId}/grade`, payload),
  // Student-facing
  myAssignments: () => apiClient.get("/student/assignments"),
  submit: (assignmentId, file) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient.post(`/student/assignments/${assignmentId}/submit`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
};

export const SUBMISSION_STATUS_META = {
  submitted: { label: "Submitted", badge: "active" },
  late: { label: "Late", badge: "graduated" },
  graded: { label: "Graded", badge: "active" },
};
