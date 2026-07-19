import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { AlertTriangle } from "lucide-react";

import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import Spinner from "../../../components/ui/Spinner";
import EmptyState from "../../../components/ui/EmptyState";
import { feeApi } from "../../../api/feeApi";
import { DEPARTMENTS } from "../../../api/studentApi";

export default function FeesPendingReport() {
  const [department, setDepartment] = useState("");
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(true);
    feeApi
      .pendingReport(department ? { department } : {})
      .then(({ data }) => setReport(data))
      .catch(() => toast.error("Could not load pending fees report"))
      .finally(() => setIsLoading(false));
  }, [department]);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Pending Fees Report</h2>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
            Students with outstanding balances, for collections follow-up.
          </p>
        </div>
        <div className="w-56">
          <Select value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="All departments">
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {isLoading ? (
        <Spinner label="Loading report..." />
      ) : !report || report.rows.length === 0 ? (
        <EmptyState icon={AlertTriangle} title="No pending fees" message="Every student is fully paid up - nothing outstanding." />
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-navy-100 dark:border-navy-700">
            <p className="text-sm text-navy-500 dark:text-navy-400">{report.rows.length} student(s) with dues</p>
            <p className="text-lg font-display font-semibold text-red-600 dark:text-red-400">
              Rs. {report.grand_total_balance.toLocaleString()}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-navy-100 dark:border-navy-700 text-left text-navy-500 dark:text-navy-400">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Department</th>
                  <th className="px-5 py-3 font-medium text-right">Total Due</th>
                  <th className="px-5 py-3 font-medium text-right">Total Paid</th>
                  <th className="px-5 py-3 font-medium text-right">Balance</th>
                  <th className="px-5 py-3 font-medium text-center">Overdue Items</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((r) => (
                  <tr key={r.student_id} className="border-b border-navy-50 dark:border-navy-700/60 last:border-0">
                    <td className="px-5 py-3">
                      <p className="font-medium text-navy-800 dark:text-navy-100">{r.student_name}</p>
                      <p className="text-xs font-mono text-navy-400">{r.roll_number}</p>
                    </td>
                    <td className="px-5 py-3 text-navy-600 dark:text-navy-300">{r.department}</td>
                    <td className="px-5 py-3 text-right text-navy-600 dark:text-navy-300">{r.total_due.toFixed(2)}</td>
                    <td className="px-5 py-3 text-right text-navy-600 dark:text-navy-300">{r.total_paid.toFixed(2)}</td>
                    <td className="px-5 py-3 text-right font-semibold text-red-600 dark:text-red-400">
                      {r.total_balance.toFixed(2)}
                    </td>
                    <td className="px-5 py-3 text-center">
                      {r.overdue_count > 0 ? (
                        <span className="text-xs font-semibold bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400 px-2 py-1 rounded-md">
                          {r.overdue_count}
                        </span>
                      ) : (
                        <span className="text-navy-400">-</span>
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
