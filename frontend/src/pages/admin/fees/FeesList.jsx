import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { Download, FileSpreadsheet, FileText, Trash2, Wallet } from "lucide-react";

import Card from "../../../components/ui/Card";
import Button from "../../../components/ui/Button";
import Select from "../../../components/ui/Select";
import Badge from "../../../components/ui/Badge";
import Pagination from "../../../components/ui/Pagination";
import Spinner from "../../../components/ui/Spinner";
import EmptyState from "../../../components/ui/EmptyState";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import RecordPaymentModal from "./RecordPaymentModal";
import { feeApi, FEE_TYPES, FEE_STATUS_META } from "../../../api/feeApi";
import { DEPARTMENTS, downloadBlob } from "../../../api/studentApi";

export default function FeesList() {
  const [fees, setFees] = useState([]);
  const [meta, setMeta] = useState({ page: 1, page_size: 10, total_items: 0, total_pages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const [department, setDepartment] = useState("");
  const [feeType, setFeeType] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const queryParams = useMemo(
    () => ({
      page,
      page_size: 10,
      ...(department && { department }),
      ...(feeType && { fee_type: feeType }),
      ...(status && { status }),
    }),
    [page, department, feeType, status]
  );

  const fetchFees = async () => {
    setIsLoading(true);
    try {
      const { data } = await feeApi.list(queryParams);
      setFees(data.items);
      setMeta(data.meta);
    } catch {
      toast.error("Could not load fees");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchFees();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryParams]);

  useEffect(() => {
    setPage(1);
  }, [department, feeType, status]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await feeApi.remove(deleteTarget.id);
      toast.success("Fee record deleted");
      setDeleteTarget(null);
      fetchFees();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not delete fee");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRecordPayment = async (payload) => {
    try {
      await feeApi.recordPayment(paymentTarget.id, payload);
      toast.success("Payment recorded");
      setPaymentTarget(null);
      fetchFees();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not record payment");
    }
  };

  const handleReceiptDownload = async (fee) => {
    setDownloadingId(fee.id);
    try {
      const { data } = await feeApi.receiptPdf(fee.id);
      downloadBlob(data, `${fee.receipt_number || "receipt"}.pdf`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not download receipt");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleExport = async (format) => {
    setIsExporting(format);
    try {
      const { page: _p, page_size: _ps, ...filterParams } = queryParams;
      const { data } =
        format === "pdf" ? await feeApi.exportPdf(filterParams) : await feeApi.exportExcel(filterParams);
      downloadBlob(data, format === "pdf" ? "fees.pdf" : "fees.xlsx");
    } catch {
      toast.error("Export failed");
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Fee Records</h2>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
            {meta.total_items} record{meta.total_items === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" isLoading={isExporting === "pdf"} onClick={() => handleExport("pdf")}>
            <FileText className="w-4 h-4" /> PDF
          </Button>
          <Button variant="secondary" isLoading={isExporting === "excel"} onClick={() => handleExport("excel")}>
            <FileSpreadsheet className="w-4 h-4" /> Excel
          </Button>
        </div>
      </div>

      <Card className="mb-4 !p-4">
        <div className="grid sm:grid-cols-3 gap-3">
          <Select value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="All departments">
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
          <Select value={feeType} onChange={(e) => setFeeType(e.target.value)} placeholder="All fee types">
            {FEE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All statuses">
            {Object.entries(FEE_STATUS_META).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      <Card className="!p-0 overflow-hidden">
        {isLoading ? (
          <Spinner label="Loading fees..." />
        ) : fees.length === 0 ? (
          <EmptyState icon={Wallet} title="No fee records yet" message="Add a fee from the 'Add Fee' tab to see records here." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-navy-100 dark:border-navy-700 text-left text-navy-500 dark:text-navy-400">
                    <th className="px-5 py-3 font-medium">Student</th>
                    <th className="px-5 py-3 font-medium">Fee Type</th>
                    <th className="px-5 py-3 font-medium">Due / Paid</th>
                    <th className="px-5 py-3 font-medium">Balance</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {fees.map((f) => (
                    <tr key={f.id} className="border-b border-navy-50 dark:border-navy-700/60 last:border-0">
                      <td className="px-5 py-3">
                        <p className="font-medium text-navy-800 dark:text-navy-100">{f.student_name}</p>
                        <p className="text-xs font-mono text-navy-400">{f.roll_number}</p>
                      </td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">
                        {f.fee_type} <span className="text-xs text-navy-400">(Sem {f.semester})</span>
                      </td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">
                        {f.amount_due.toFixed(2)} / {f.amount_paid.toFixed(2)}
                      </td>
                      <td className="px-5 py-3 font-medium text-navy-800 dark:text-navy-100">{f.balance.toFixed(2)}</td>
                      <td className="px-5 py-3">
                        <Badge variant={FEE_STATUS_META[f.status].badge}>{FEE_STATUS_META[f.status].label}</Badge>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {f.status !== "paid" && (
                            <Button variant="secondary" onClick={() => setPaymentTarget(f)} className="!px-2.5 !py-1.5 text-xs">
                              <Wallet className="w-3.5 h-3.5" /> Pay
                            </Button>
                          )}
                          {f.receipt_number && (
                            <button
                              onClick={() => handleReceiptDownload(f)}
                              disabled={downloadingId === f.id}
                              className="w-8 h-8 flex items-center justify-center rounded-lg text-navy-500 hover:bg-navy-100 dark:hover:bg-navy-700 transition-colors"
                              aria-label="Download receipt"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => setDeleteTarget(f)}
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                            aria-label={`Delete fee for ${f.student_name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-5 pb-4">
              <Pagination
                page={meta.page}
                totalPages={meta.total_pages}
                totalItems={meta.total_items}
                pageSize={meta.page_size}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </Card>

      <RecordPaymentModal fee={paymentTarget} onSave={handleRecordPayment} onCancel={() => setPaymentTarget(null)} />

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete this fee record?"
        message={`This will remove the ${deleteTarget?.fee_type} fee for ${deleteTarget?.student_name}, including any payment history.`}
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
