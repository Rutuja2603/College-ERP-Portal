import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Wallet } from "lucide-react";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import { PAYMENT_METHODS } from "../../../api/feeApi";

export default function RecordPaymentModal({ fee, onSave, onCancel }) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [transactionId, setTransactionId] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const balance = fee ? fee.amount_due - fee.amount_paid : 0;

  const handleSave = async () => {
    if (!amount || Number(amount) <= 0) return;
    setIsSaving(true);
    try {
      await onSave({
        amount_paid: Number(amount),
        payment_method: method,
        transaction_id: transactionId || undefined,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {fee && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-navy-950/40 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onCancel}
        >
          <motion.div
            className="card p-6 w-full max-w-sm"
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-10 rounded-full bg-navy-50 dark:bg-navy-700 text-navy-600 dark:text-navy-200 flex items-center justify-center mb-4">
              <Wallet className="w-5 h-5" />
            </div>
            <h3 className="font-display font-semibold text-lg text-navy-900 dark:text-white mb-1">
              Record payment
            </h3>
            <p className="text-sm text-navy-500 dark:text-navy-400 mb-5">
              {fee?.student_name} · {fee?.fee_type} · Balance: <strong>Rs. {balance?.toFixed(2)}</strong>
            </p>
            <div className="space-y-4">
              <Input
                id="amount"
                label="Amount"
                type="number"
                min={0.01}
                max={balance}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <Select id="method" label="Payment method" value={method} onChange={(e) => setMethod(e.target.value)}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                  </option>
                ))}
              </Select>
              <Input
                id="transactionId"
                label="Transaction ID (optional)"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <Button variant="secondary" onClick={onCancel} disabled={isSaving}>
                Cancel
              </Button>
              <Button onClick={handleSave} isLoading={isSaving}>
                Save payment
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
