import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { Download, GraduationCap } from "lucide-react";

import Card from "../../components/ui/Card";
import Select from "../../components/ui/Select";
import Button from "../../components/ui/Button";
import Spinner from "../../components/ui/Spinner";
import EmptyState from "../../components/ui/EmptyState";
import { resultApi, GRADE_COLORS } from "../../api/resultApi";
import { downloadBlob } from "../../api/studentApi";

export default function MyResults() {
  const [semester, setSemester] = useState(1);
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    resultApi
      .mySemesterResults(semester)
      .then(({ data }) => setReport(data))
      .catch(() => toast.error("Could not load your results"))
      .finally(() => setIsLoading(false));
  }, [semester]);

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const { data } = await resultApi.myMarksheetPdf(semester);
      downloadBlob(data, `marksheet_sem${semester}.pdf`);
    } catch {
      toast.error("Could not download marksheet");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">My Results</h2>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">Your semester results and SGPA.</p>
        </div>
        <Select value={semester} onChange={(e) => setSemester(Number(e.target.value))} className="w-40">
          {Array.from({ length: 12 }, (_, i) => i + 1).map((s) => (
            <option key={s} value={s}>
              Semester {s}
            </option>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <Spinner label="Loading your results..." />
      ) : !report || report.results.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No results yet"
          message="Results for this semester haven't been published yet - check back later."
        />
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-navy-100 dark:border-navy-700">
            <div>
              <p className="text-xl font-display font-semibold text-navy-900 dark:text-white">{report.sgpa} SGPA</p>
              <p className="text-xs text-navy-400">{report.total_credits} total credits</p>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`text-xs font-semibold uppercase px-3 py-1.5 rounded-md ${
                  report.overall_status === "pass"
                    ? "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400"
                    : "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400"
                }`}
              >
                {report.overall_status}
              </span>
              <Button variant="secondary" isLoading={isDownloading} onClick={handleDownload}>
                <Download className="w-4 h-4" /> Download Marksheet
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-navy-100 dark:border-navy-700 text-left text-navy-500 dark:text-navy-400">
                  <th className="px-5 py-3 font-medium">Course</th>
                  <th className="px-5 py-3 font-medium text-center">Credits</th>
                  <th className="px-5 py-3 font-medium text-center">Marks</th>
                  <th className="px-5 py-3 font-medium text-center">Grade</th>
                  <th className="px-5 py-3 font-medium text-center">Grade Point</th>
                </tr>
              </thead>
              <tbody>
                {report.results.map((r) => (
                  <tr key={r.id} className="border-b border-navy-50 dark:border-navy-700/60 last:border-0">
                    <td className="px-5 py-3">
                      <p className="text-navy-800 dark:text-navy-100">{r.course_name}</p>
                      <p className="text-xs font-mono text-navy-400">{r.course_code}</p>
                    </td>
                    <td className="px-5 py-3 text-center text-navy-600 dark:text-navy-300">{r.credits}</td>
                    <td className="px-5 py-3 text-center text-navy-600 dark:text-navy-300">
                      {r.marks_obtained}/{r.max_marks}
                    </td>
                    <td className={`px-5 py-3 text-center font-semibold ${GRADE_COLORS[r.grade]}`}>{r.grade}</td>
                    <td className="px-5 py-3 text-center text-navy-600 dark:text-navy-300">{r.grade_point}</td>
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
