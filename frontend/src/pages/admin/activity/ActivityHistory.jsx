import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { History, Plus, Pencil, Trash2 } from "lucide-react";

import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import Badge from "../../../components/ui/Badge";
import Pagination from "../../../components/ui/Pagination";
import Spinner from "../../../components/ui/Spinner";
import EmptyState from "../../../components/ui/EmptyState";
import { activityApi, ACTIONS, ACTION_META, ENTITY_LABELS } from "../../../api/activityApi";

const ACTION_ICONS = { create: Plus, update: Pencil, delete: Trash2 };

function describeDetails(entry) {
  const d = entry.details || {};
  const parts = [];
  if (d.roll_number) parts.push(`roll ${d.roll_number}`);
  if (d.employee_id) parts.push(`ID ${d.employee_id}`);
  if (d.course_code) parts.push(d.course_code);
  if (d.email) parts.push(d.email);
  if (d.grade) parts.push(`grade ${d.grade}`);
  if (d.new_status) parts.push(`status → ${d.new_status}`);
  if (d.title) parts.push(`"${d.title}"`);
  if (parts.length === 0) return null;
  return parts.join(" · ");
}

export default function ActivityHistory() {
  const [entries, setEntries] = useState([]);
  const [entityTypes, setEntityTypes] = useState([]);
  const [meta, setMeta] = useState({ page: 1, page_size: 20, total_items: 0, total_pages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    activityApi.entityTypes().then(({ data }) => setEntityTypes(data.entity_types));
  }, []);

  const queryParams = useMemo(
    () => ({
      page,
      page_size: 20,
      ...(entityType && { entity_type: entityType }),
      ...(action && { action }),
    }),
    [page, entityType, action]
  );

  useEffect(() => {
    setIsLoading(true);
    activityApi
      .list(queryParams)
      .then(({ data }) => {
        setEntries(data.items);
        setMeta(data.meta);
      })
      .catch(() => toast.error("Could not load activity history"))
      .finally(() => setIsLoading(false));
  }, [queryParams]);

  useEffect(() => {
    setPage(1);
  }, [entityType, action]);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Activity History</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
          A record of every create, update, and delete across the system.
        </p>
      </div>

      <Card className="mb-4 !p-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <Select value={entityType} onChange={(e) => setEntityType(e.target.value)} placeholder="All modules">
            {entityTypes.map((t) => (
              <option key={t} value={t}>
                {ENTITY_LABELS[t] || t}
              </option>
            ))}
          </Select>
          <Select value={action} onChange={(e) => setAction(e.target.value)} placeholder="All actions">
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {ACTION_META[a].label}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {isLoading ? (
        <Spinner label="Loading activity..." />
      ) : entries.length === 0 ? (
        <EmptyState icon={History} title="No activity yet" message="Actions across the system will appear here as they happen." />
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="divide-y divide-navy-50 dark:divide-navy-700/60">
            {entries.map((entry) => {
              const Icon = ACTION_ICONS[entry.action] || History;
              const detail = describeDetails(entry);
              return (
                <div key={entry.id} className="flex items-start gap-3 px-5 py-3.5">
                  <div className="w-8 h-8 rounded-full bg-navy-50 dark:bg-navy-700 text-navy-500 dark:text-navy-300 flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={ACTION_META[entry.action].badge}>{ACTION_META[entry.action].label}</Badge>
                      <span className="text-sm font-medium text-navy-800 dark:text-navy-100">
                        {ENTITY_LABELS[entry.entity_type] || entry.entity_type}
                      </span>
                      {detail && <span className="text-sm text-navy-500 dark:text-navy-400">{detail}</span>}
                    </div>
                    <p className="text-xs text-navy-400 mt-1">
                      by {entry.performed_by_name} · {new Date(entry.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>
              );
            })}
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
        </Card>
      )}
    </motion.div>
  );
}
