import apiClient from "./axiosClient";

export const feeApi = {
  add: (payload) => apiClient.post("/admin/fees", payload),
  update: (id, payload) => apiClient.put(`/admin/fees/${id}`, payload),
  recordPayment: (id, payload) => apiClient.put(`/admin/fees/${id}/payment`, payload),
  remove: (id) => apiClient.delete(`/admin/fees/${id}`),
  list: (params) => apiClient.get("/admin/fees", { params }),
  pendingReport: (params) => apiClient.get("/admin/fees/reports/pending", { params }),
  receiptPdf: (id) => apiClient.get(`/admin/fees/${id}/receipt/pdf`, { responseType: "blob" }),
  exportPdf: (params) => apiClient.get("/admin/fees/export/pdf", { params, responseType: "blob" }),
  exportExcel: (params) => apiClient.get("/admin/fees/export/excel", { params, responseType: "blob" }),
  // Student-facing
  myFees: () => apiClient.get("/student/fees"),
  myReceiptPdf: (id) => apiClient.get(`/student/fees/${id}/receipt/pdf`, { responseType: "blob" }),
};

export const FEE_TYPES = ["Tuition", "Hostel", "Library", "Examination", "Transport", "Other"];
export const PAYMENT_METHODS = ["cash", "online", "cheque", "bank_transfer"];

export const FEE_STATUS_META = {
  paid: { label: "Paid", badge: "active" },
  partial: { label: "Partial", badge: "graduated" },
  pending: { label: "Pending", badge: "inactive" },
  overdue: { label: "Overdue", badge: "inactive" },
};
