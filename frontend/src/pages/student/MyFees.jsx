import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { Download, Wallet } from "lucide-react";

import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Spinner from "../../components/ui/Spinner";
import EmptyState from "../../components/ui/EmptyState";
import { feeApi, FEE_STATUS_META } from "../../api/feeApi";
import { downloadBlob } from "../../api/studentApi";

export default function MyFees() {
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);

  useEffect(() => {
    feeApi
      .myFees()
      .then(({ data }) => setSummary(data))
      .catch(() => toast.error("Could not load your fees"))
      .finally(() => setIsLoading(false));
  }, []);

  const handleDownload = async (fee) => {
    setDownloadingId(fee.id);
    try {
      const { data } = await feeApi.myReceiptPdf(fee.id);
      downloadBlob(data, `${fee.receipt_number || "receipt"}.pdf`);
    } catch {
      toast.error("Could not download receipt");
    } finally {
      setDownloadingId(null);
    }
  };

  if (isLoading) return <Spinner label="Loading your fees..." />;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">My Fees</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">Your fee dues and payment history.</p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        <Card>
          <p className="text-xs text-navy-400 mb-1">Total Due</p>
          <p className="text-xl font-display font-semibold text-navy-900 dark:text-white">
            Rs. {summary?.total_due.toLocaleString()}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-navy-400 mb-1">Total Paid</p>
          <p className="text-xl font-display font-semibold text-green-600 dark:text-green-400">
            Rs. {summary?.total_paid.toLocaleString()}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-navy-400 mb-1">Balance</p>
          <p className="text-xl font-display font-semibold text-red-600 dark:text-red-400">
            Rs. {summary?.total_balance.toLocaleString()}
          </p>
        </Card>
      </div>

      {!summary || summary.fees.length === 0 ? (
        <EmptyState icon={Wallet} title="No fee records yet" message="No fees have been assigned to your account yet." />
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-navy-100 dark:border-navy-700 text-left text-navy-500 dark:text-navy-400">
                  <th className="px-5 py-3 font-medium">Fee Type</th>
                  <th className="px-5 py-3 font-medium">Due / Paid</th>
                  <th className="px-5 py-3 font-medium">Due Date</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Receipt</th>
                </tr>
              </thead>
              <tbody>
                {summary.fees.map((f) => (
                  <tr key={f.id} className="border-b border-navy-50 dark:border-navy-700/60 last:border-0">
                    <td className="px-5 py-3 text-navy-800 dark:text-navy-100">
                      {f.fee_type} <span className="text-xs text-navy-400">(Sem {f.semester})</span>
                    </td>
                    <td className="px-5 py-3 text-navy-600 dark:text-navy-300">
                      {f.amount_due.toFixed(2)} / {f.amount_paid.toFixed(2)}
                    </td>
                    <td className="px-5 py-3 text-navy-600 dark:text-navy-300">{f.due_date}</td>
                    <td className="px-5 py-3">
                      <Badge variant={FEE_STATUS_META[f.status].badge}>{FEE_STATUS_META[f.status].label}</Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {f.receipt_number ? (
                        <button
                          onClick={() => handleDownload(f)}
                          disabled={downloadingId === f.id}
                          className="inline-flex items-center gap-1 text-xs font-medium text-navy-600 dark:text-navy-300 hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" /> Download
                        </button>
                      ) : (
                        <span className="text-navy-400 text-xs">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </motion.div>
  );
}
