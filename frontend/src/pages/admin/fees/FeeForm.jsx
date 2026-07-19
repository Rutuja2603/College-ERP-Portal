import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { Search } from "lucide-react";

import Card from "../../../components/ui/Card";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import Button from "../../../components/ui/Button";
import { feeApi, FEE_TYPES } from "../../../api/feeApi";
import { studentApi } from "../../../api/studentApi";
import { useDebouncedValue } from "../../../hooks/useDebouncedValue";

export default function FeeForm() {
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [feeType, setFeeType] = useState(FEE_TYPES[0]);
  const [semester, setSemester] = useState(1);
  const [amountDue, setAmountDue] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const debouncedSearch = useDebouncedValue(search, 350);

  useEffect(() => {
    if (!debouncedSearch) {
      setSearchResults([]);
      return;
    }
    studentApi.list({ page: 1, page_size: 8, search: debouncedSearch }).then(({ data }) => setSearchResults(data.items));
  }, [debouncedSearch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedStudent) {
      toast.error("Select a student first");
      return;
    }
    if (!amountDue || Number(amountDue) <= 0 || !dueDate) {
      toast.error("Enter a valid amount and due date");
      return;
    }
    setIsSubmitting(true);
    try {
      await feeApi.add({
        student_id: selectedStudent.id,
        fee_type: feeType,
        semester: Number(semester),
        amount_due: Number(amountDue),
        due_date: dueDate,
      });
      toast.success(`Fee added for ${selectedStudent.full_name}`);
      setSelectedStudent(null);
      setAmountDue("");
      setDueDate("");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not add fee");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Add Fee</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
          Create a new fee due for a student.
        </p>
      </div>

      <Card className="max-w-xl">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="relative">
            <label className="label-text">Student</label>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
              <input
                className="input-field pl-9"
                placeholder="Search by name or roll number..."
                value={selectedStudent ? `${selectedStudent.full_name} (${selectedStudent.roll_number})` : search}
                onChange={(e) => {
                  setSelectedStudent(null);
                  setSearch(e.target.value);
                }}
              />
            </div>
            {searchResults.length > 0 && !selectedStudent && (
              <div className="absolute z-10 mt-1 w-full border border-navy-100 dark:border-navy-700 rounded-lg bg-white dark:bg-navy-800 shadow-card max-h-56 overflow-y-auto">
                {searchResults.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="w-full text-left px-4 py-2.5 hover:bg-navy-50 dark:hover:bg-navy-700/40 transition-colors"
                    onClick={() => {
                      setSelectedStudent(s);
                      setSemester(s.semester);
                      setSearch("");
                      setSearchResults([]);
                    }}
                  >
                    <p className="text-sm font-medium text-navy-800 dark:text-navy-100">{s.full_name}</p>
                    <p className="text-xs text-navy-400">{s.roll_number} · {s.department}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <Select label="Fee type" value={feeType} onChange={(e) => setFeeType(e.target.value)}>
            {FEE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>

          <Input
            label="Semester"
            type="number"
            min={1}
            max={12}
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
          />

          <Input
            label="Amount due"
            type="number"
            min={0.01}
            step="0.01"
            value={amountDue}
            onChange={(e) => setAmountDue(e.target.value)}
            placeholder="e.g. 50000"
          />

          <Input label="Due date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />

          <div className="flex justify-end pt-2">
            <Button type="submit" isLoading={isSubmitting}>
              Add fee
            </Button>
          </div>
        </form>
      </Card>
    </motion.div>
  );
}
