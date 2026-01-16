"use client";

import { useEffect, useMemo, useState } from "react";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  useDroppable,
} from "@dnd-kit/core";

import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import { CSS } from "@dnd-kit/utilities";

import ChatBot from "./ChatBot";

const API = "http://localhost:8000";

const COLUMNS = [
  { key: "todo", title: "To Do", color: "bg-slate-100", dot: "bg-slate-400" },
  {
    key: "in_progress",
    title: "In Progress",
    color: "bg-amber-50",
    dot: "bg-amber-400",
  },
  {
    key: "done",
    title: "Done",
    color: "bg-emerald-50",
    dot: "bg-emerald-400",
  },
];

function cn(...cls) {
  return cls.filter(Boolean).join(" ");
}

function formatDate(dateStr) {
  if (!dateStr) return "-";
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function toISODateInput(dateStr) {
  if (!dateStr) return "";
  try {
    return String(dateStr).slice(0, 10);
  } catch {
    return "";
  }
}

function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

function authHeaders() {
  const token = getToken();
  return token
    ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };
}

/** ===========================
 *  Toast (popup)
 *  =========================== */
function ToastHost({ toasts, removeToast }) {
  return (
    <div className="fixed top-4 right-4 z-[9999] space-y-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "w-[340px] rounded-2xl border px-4 py-3 shadow-sm bg-white",
            "animate-[toastIn_.2s_ease-out]"
          )}
        >
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "mt-0.5 w-2.5 h-2.5 rounded-full",
                t.type === "success"
                  ? "bg-emerald-500"
                  : t.type === "error"
                  ? "bg-rose-500"
                  : "bg-indigo-500"
              )}
            />
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-slate-900">{t.title}</p>
              {t.message ? (
                <p className="text-sm text-slate-600 mt-0.5 line-clamp-2">
                  {t.message}
                </p>
              ) : null}
            </div>

            <button
              onClick={() => removeToast(t.id)}
              className="ml-auto px-2 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 transition text-slate-700 text-xs font-bold"
              title="Close"
            >
              ✕
            </button>
          </div>
        </div>
      ))}

      <style jsx global>{`
        @keyframes toastIn {
          from {
            transform: translateY(-8px);
            opacity: 0;
          }
          to {
            transform: translateY(0px);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
}

/** ===========================
 *  Confirm Dialog
 *  =========================== */
function ConfirmDialog({ open, title, message, onCancel, onConfirm }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/35 flex items-center justify-center p-4 z-[9998]">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-slate-900">{title}</p>
            <p className="text-sm text-slate-600 mt-1">{message}</p>
          </div>
          <button
            onClick={onCancel}
            className="px-3 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 transition text-slate-700 font-bold"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-2xl border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 rounded-2xl bg-rose-600 text-white font-semibold hover:bg-rose-700 transition"
          >
            Yes, Delete
          </button>
        </div>
      </div>
    </div>
  );
}

/** ===========================
 *  UI atoms
 *  =========================== */
function TabButton({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "px-3 py-2 rounded-2xl text-sm font-semibold border transition",
        active
          ? "bg-indigo-50 text-indigo-700 border-indigo-100"
          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
      )}
    >
      {label}
    </button>
  );
}

function Badge({ children, tone = "slate" }) {
  const map = {
    slate: "bg-slate-100 text-slate-700",
    amber: "bg-amber-100 text-amber-800",
    emerald: "bg-emerald-100 text-emerald-800",
    indigo: "bg-indigo-100 text-indigo-800",
    rose: "bg-rose-100 text-rose-700",
  };
  return (
    <span
      className={cn(
        "text-xs px-2 py-1 rounded-xl font-semibold",
        map[tone] || map.slate
      )}
    >
      {children}
    </span>
  );
}

function IconButton({ children, onClick, tone = "slate" }) {
  const map = {
    slate: "bg-slate-100 text-slate-700 hover:bg-slate-200",
    indigo: "bg-indigo-600 text-white hover:bg-indigo-700",
    rose: "bg-rose-600 text-white hover:bg-rose-700",
  };
  return (
    <button
      onClick={onClick}
      className={cn(
        "px-4 py-2 rounded-2xl text-sm font-semibold transition",
        map[tone]
      )}
    >
      {children}
    </button>
  );
}

function Modal({ open, title, children, onClose }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 bg-black/35 flex items-center justify-center p-4 z-50"
      onMouseDown={onClose}
    >
      <div
        className="bg-white w-full max-w-xl rounded-3xl shadow-xl border border-slate-200 p-5"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-black text-lg text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500">.</p>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Drawer({ open, onClose, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/35" onMouseDown={onClose} />
      <div
        className="absolute right-0 top-0 h-full w-full max-w-[520px] bg-white border-l border-slate-200 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

function Input({ label, ...props }) {
  return (
    <div className="space-y-1">
      <p className="text-sm font-semibold text-slate-700">{label}</p>
      <input
        {...props}
        className={cn(
          "w-full px-3 py-2 rounded-2xl border border-slate-200 bg-white text-slate-800",
          "focus:outline-none focus:ring-2 focus:ring-indigo-200"
        )}
      />
    </div>
  );
}

function Textarea({ label, ...props }) {
  return (
    <div className="space-y-1">
      <p className="text-sm font-semibold text-slate-700">{label}</p>
      <textarea
        {...props}
        className={cn(
          "w-full px-3 py-2 rounded-2xl border border-slate-200 bg-white text-slate-800",
          "focus:outline-none focus:ring-2 focus:ring-indigo-200"
        )}
      />
    </div>
  );
}

function Select({ label, children, ...props }) {
  return (
    <div className="space-y-1">
      <p className="text-sm font-semibold text-slate-700">{label}</p>
      <select
        {...props}
        className={cn(
          "w-full px-3 py-2 rounded-2xl border border-slate-200 bg-white text-slate-800",
          "focus:outline-none focus:ring-2 focus:ring-indigo-200"
        )}
      >
        {children}
      </select>
    </div>
  );
}

/** ===========================
 *  Drag components
 *  =========================== */
function ColumnDropArea({ id }) {
  const { setNodeRef, isOver } = useDroppable({
    id,
    data: { type: "column", columnId: id },
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "h-2 w-full rounded-xl transition",
        isOver ? "bg-indigo-200" : "bg-transparent"
      )}
    />
  );
}

function TaskCard({ task, users, onOpen, onEdit, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: task.id,
      data: { type: "task", task },
    });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.7 : 1,
  };

  const assigneeName =
    task.assignee_name ||
    users.find((u) => u.id === task.assignee_id)?.name ||
    task.assignee ||
    "-";

  const statusTone =
    task.status === "done"
      ? "emerald"
      : task.status === "in_progress"
      ? "amber"
      : "slate";

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-3xl border bg-white shadow-sm p-3 transition",
        "hover:shadow-md hover:border-indigo-200",
        "cursor-grab active:cursor-grabbing"
      )}
      {...attributes}
      {...listeners}
      onDoubleClick={() => onOpen(task)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-extrabold text-slate-900 truncate">{task.title}</p>
          <p className="text-sm text-slate-600 mt-1 line-clamp-2">
            {task.description || "No description"}
          </p>
        </div>

        <div className="flex gap-1 shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(task);
            }}
            className="text-xs font-semibold px-2 py-1 rounded-2xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition"
          >
            Edit
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(task.id);
            }}
            className="text-xs font-semibold px-2 py-1 rounded-2xl bg-rose-50 text-rose-700 hover:bg-rose-100 transition"
          >
            Del
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-3">
        <Badge tone={statusTone}>
          {task.status === "todo"
            ? "Todo"
            : task.status === "in_progress"
            ? "In Progress"
            : "Done"}
        </Badge>

        <Badge tone="indigo">👤 {assigneeName}</Badge>

        <Badge tone="rose">⏳ {formatDate(task.deadline)}</Badge>
      </div>
    </div>
  );
}

function Column({ col, tasks, users, onOpen, onEdit, onDelete }) {
  const ids = tasks.map((t) => t.id);

  return (
    <div
      className={cn(
        "rounded-3xl border border-slate-200 bg-white/80 shadow-sm overflow-hidden backdrop-blur"
      )}
    >
      <div className={cn("px-4 py-3 border-b border-slate-200", col.color)}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={cn("w-2.5 h-2.5 rounded-full", col.dot)} />
            <p className="font-black text-slate-900">{col.title}</p>
            <span className="text-xs font-bold px-2 py-1 rounded-full bg-white/70 border border-slate-200 text-slate-700">
              {tasks.length}
            </span>
          </div>
        </div>
      </div>

      <div className="p-3 space-y-2 min-h-[520px]">
        <ColumnDropArea id={col.key} />

        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {tasks.map((t) => (
            <TaskCard
              key={t.id}
              task={t}
              users={users}
              onOpen={onOpen}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </SortableContext>

        {tasks.length === 0 ? (
          <div className="mt-3 text-sm text-slate-400 italic px-1">
            Kosong. Isi task dulu, jangan cuma semangat di awal.
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** ===========================
 *  List View
 *  =========================== */
function ListView({ tasks, users, onOpen, onUpdateStatus, onDelete }) {
  return (
    <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-200">
        <h2 className="text-lg font-black text-slate-900">List</h2>
        <p className="text-sm text-slate-500">View tabel biar gampang cek cepat.</p>
      </div>

      <div className="overflow-auto">
        <table className="min-w-[900px] w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="text-left px-4 py-3 font-black">Title</th>
              <th className="text-left px-4 py-3 font-black">Assignee</th>
              <th className="text-left px-4 py-3 font-black">Status</th>
              <th className="text-left px-4 py-3 font-black">Deadline</th>
              <th className="text-right px-4 py-3 font-black">Action</th>
            </tr>
          </thead>

          <tbody>
            {tasks.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Empty. Mungkin backend-mu belum nyala.
                </td>
              </tr>
            ) : (
              tasks.map((t) => {
                const assigneeName =
                  t.assignee_name ||
                  users.find((u) => u.id === t.assignee_id)?.name ||
                  "-";

                return (
                  <tr key={t.id} className="border-t hover:bg-slate-50 transition">
                    <td className="px-4 py-3">
                      <button
                        onClick={() => onOpen(t)}
                        className="font-black text-slate-900 hover:text-indigo-600 transition"
                      >
                        {t.title}
                      </button>
                      <p className="text-xs text-slate-500 line-clamp-1">
                        {t.description || "No description"}
                      </p>
                    </td>

                    <td className="px-4 py-3 text-slate-700">{assigneeName}</td>

                    <td className="px-4 py-3">
                      <select
                        className="px-3 py-2 rounded-2xl border border-slate-200 bg-white"
                        value={t.status}
                        onChange={(e) => onUpdateStatus(t, e.target.value)}
                      >
                        <option value="todo">Todo</option>
                        <option value="in_progress">In Progress</option>
                        <option value="done">Done</option>
                      </select>
                    </td>

                    <td className="px-4 py-3 text-slate-700">
                      {t.deadline ? formatDate(t.deadline) : "-"}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <IconButton tone="indigo" onClick={() => onOpen(t)}>
                          View
                        </IconButton>
                        <IconButton tone="rose" onClick={() => onDelete(t.id)}>
                          Delete
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** ===========================
 *  Sidebar
 *  =========================== */
function Sidebar({ view, setView, onLogout }) {
  const Item = ({ id, icon, label }) => (
    <button
      onClick={() => setView(id)}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2 rounded-2xl text-sm font-semibold transition",
        view === id ? "bg-white/15 text-white" : "text-white/80 hover:bg-white/10"
      )}
    >
      <span className="text-base">{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );

  return (
    <aside className="fixed left-0 top-0 h-screen w-[260px] bg-gradient-to-b from-indigo-700 to-indigo-900 text-white border-r border-white/10">
      <div className="h-full flex flex-col">
        <div className="p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 grid place-items-center font-black">
              M
            </div>
            <div className="min-w-0">
              <p className="font-black leading-tight">Management Tasks</p>
              <p className="text-xs text-white/70">
                Manage and track your tasks efficiently
              </p>
            </div>
          </div>
        </div>

        <div className="px-4">
          <p className="text-xs font-bold text-white/60 px-2 mb-2">MENU</p>
          <div className="space-y-1">
            <Item id="board" icon="🧩" label="Board" />
            <Item id="list" icon="📋" label="List" />
          </div>
        </div>

        <div className="mt-auto p-4">
          <button
            onClick={onLogout}
            className="w-full bg-rose-600 hover:bg-rose-700 text-white font-semibold py-3 rounded-2xl transition"
          >
            Logout
          </button>
          <p className="text-[11px] text-white/60 mt-3">
            Moonlay test. Jangan overthinking, gas submit.
          </p>
        </div>
      </div>
    </aside>
  );
}

/** ===========================
 *  Main page
 *  =========================== */
export default function TasksPage() {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const [view, setView] = useState("board");
  const [loading, setLoading] = useState(true);

  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);

  const [activeTask, setActiveTask] = useState(null);

  const [openCreate, setOpenCreate] = useState(false);
  const [openEdit, setOpenEdit] = useState(false);

  const [openDetail, setOpenDetail] = useState(false);
  const [detailTask, setDetailTask] = useState(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");

  const [form, setForm] = useState({
    id: "",
    title: "",
    description: "",
    status: "todo",
    deadline: "",
    assignee_id: "",
  });

  const [toasts, setToasts] = useState([]);
  const toast = (type, title, message = "") => {
    const id = crypto.randomUUID();
    setToasts((p) => [...p, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((p) => p.filter((x) => x.id !== id));
    }, 2600);
  };
  const removeToast = (id) => setToasts((p) => p.filter((x) => x.id !== id));

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmPayload, setConfirmPayload] = useState({
    title: "",
    message: "",
    onConfirm: null,
  });

  const askConfirm = ({ title, message, onConfirm }) => {
    setConfirmPayload({ title, message, onConfirm });
    setConfirmOpen(true);
  };

  const token = getToken();

  useEffect(() => {
    if (!token) window.location.href = "/login";
  }, [token]);

  const fetchUsers = async () => {
    const res = await fetch(`${API}/users`, { headers: authHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Gagal ambil users");
    setUsers(data || []);
    return data || [];
  };

  const fetchTasks = async () => {
    const res = await fetch(`${API}/tasks`, { headers: authHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Gagal ambil tasks");

    const normalized = (data || []).map((t) => ({
      ...t,
      status: t.status || "todo",
    }));

    setTasks(normalized);
    return normalized;
  };

  const init = async () => {
    try {
      setLoading(true);
      const u = await fetchUsers();
      await fetchTasks();

      if (u.length > 0) setForm((p) => ({ ...p, assignee_id: u[0].id }));
    } catch (e) {
      console.error(e);
      toast("error", "Fetch Failed", e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    init();
    // eslint-disable-next-line
  }, []);

  const tasksFiltered = useMemo(() => {
    let list = [...tasks];

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (t) =>
          String(t.title || "").toLowerCase().includes(q) ||
          String(t.description || "").toLowerCase().includes(q)
      );
    }

    if (statusFilter !== "all")
      list = list.filter((t) => t.status === statusFilter);

    if (assigneeFilter !== "all")
      list = list.filter((t) => t.assignee_id === assigneeFilter);

    return list;
  }, [tasks, search, statusFilter, assigneeFilter]);

  const tasksByStatus = useMemo(() => {
    const map = { todo: [], in_progress: [], done: [] };
    for (const t of tasksFiltered) {
      const st = map[t.status] ? t.status : "todo";
      map[st].push(t);
    }
    return map;
  }, [tasksFiltered]);

  const logout = () => {
    localStorage.removeItem("token");
    window.location.href = "/login";
  };

  const openCreateModal = () => {
    setForm({
      id: "",
      title: "",
      description: "",
      status: "todo",
      deadline: "",
      assignee_id: users?.[0]?.id || "",
    });
    setOpenCreate(true);
  };

  const openEditModal = (task) => {
    setForm({
      id: task.id,
      title: task.title || "",
      description: task.description || "",
      status: task.status || "todo",
      deadline: toISODateInput(task.deadline),
      assignee_id: task.assignee_id || users?.[0]?.id || "",
    });
    setOpenEdit(true);
  };

  const onOpenTask = (task) => {
    setDetailTask(task);
    setOpenDetail(true);
  };

  const createTask = async (e) => {
    e.preventDefault();

    if (!form.title.trim()) {
      toast("error", "Invalid", "Judul wajib diisi.");
      return;
    }

    const payload = {
      title: form.title,
      description: form.description,
      status: form.status,
      deadline: form.deadline || null,
      assignee_id: form.assignee_id || null,
    };

    try {
      const res = await fetch(`${API}/tasks`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal create task");

      setOpenCreate(false);
      toast("success", "Task Created", "Task baru berhasil dibuat.");
      await fetchTasks();
    } catch (err) {
      toast("error", "Create Failed", err.message);
    }
  };

  const updateTask = async (payloadTask) => {
    const payload = {
      title: payloadTask.title,
      description: payloadTask.description,
      status: payloadTask.status,
      deadline: payloadTask.deadline || null,
      assignee_id: payloadTask.assignee_id || null,
    };

    const res = await fetch(`${API}/tasks/${payloadTask.id}`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Gagal update task");
    return data;
  };

  const submitEdit = async (e) => {
    e.preventDefault();

    try {
      await updateTask({
        id: form.id,
        title: form.title,
        description: form.description,
        status: form.status,
        deadline: form.deadline || null,
        assignee_id: form.assignee_id || null,
      });

      setOpenEdit(false);
      toast("success", "Updated", "Perubahan tersimpan.");
      await fetchTasks();
    } catch (err) {
      toast("error", "Update Failed", err.message);
    }
  };

  const deleteTask = async (taskId) => {
    askConfirm({
      title: "Delete Task?",
      message: "Task ini bakal dihapus permanen. Yakin?",
      onConfirm: async () => {
        try {
          const res = await fetch(`${API}/tasks/${taskId}`, {
            method: "DELETE",
            headers: authHeaders(),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Gagal delete task");

          if (detailTask?.id === taskId) {
            setOpenDetail(false);
            setDetailTask(null);
          }

          toast("success", "Deleted", "Task berhasil dihapus.");
          await fetchTasks();
        } catch (err) {
          toast("error", "Delete Failed", err.message);
        }
      },
    });
  };

  const handleDragStart = (event) => {
    const t = event.active?.data?.current?.task;
    if (t) setActiveTask(t);
  };

  const handleDragEnd = async (event) => {
    setActiveTask(null);

    const { active, over } = event;
    if (!over) return;

    const activeTaskData = active.data.current?.task;
    const overId = over.id;
    if (!activeTaskData) return;

    const overTask = tasks.find((t) => t.id === overId);
    const newStatus = overTask ? overTask.status : overId;

    if (!["todo", "in_progress", "done"].includes(newStatus)) return;
    if (activeTaskData.status === newStatus) return;

    setTasks((prev) =>
      prev.map((t) =>
        t.id === activeTaskData.id ? { ...t, status: newStatus } : t
      )
    );

    try {
      await updateTask({ ...activeTaskData, status: newStatus });
      toast("success", "Moved", `Task pindah ke "${newStatus}".`);
      await fetchTasks();
    } catch (err) {
      toast("error", "Move Failed", err.message);
      await fetchTasks();
    }
  };

  const updateStatusFromList = async (task, newStatus) => {
    try {
      await updateTask({ ...task, status: newStatus });
      toast("success", "Updated", "Status berhasil diubah.");
      await fetchTasks();
    } catch (err) {
      toast("error", "Update Failed", err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-gradient-to-b from-slate-50 to-white">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
          <p className="font-black text-slate-900">Loading workspace...</p>
          <p className="text-sm text-slate-500 mt-1">
            Kalau lama, cek backend-mu. Jangan salahin takdir.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white text-slate-900">
        <ToastHost toasts={toasts} removeToast={removeToast} />

        <ConfirmDialog
          open={confirmOpen}
          title={confirmPayload.title}
          message={confirmPayload.message}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={async () => {
            setConfirmOpen(false);
            if (typeof confirmPayload.onConfirm === "function")
              await confirmPayload.onConfirm();
          }}
        />

        <Sidebar view={view} setView={setView} onLogout={logout} />

        <div className="pl-[260px]">
          {/* Topbar */}
          <div className="sticky top-0 z-40 bg-white/85 backdrop-blur border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-5 py-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h1 className="font-black text-2xl tracking-tight">Tasks</h1>
                  <p className="text-sm text-slate-500">
                    Atur dan lacak tugasmu dengan efisien.
                  </p>
                </div>

                <div className="flex gap-2">
                  <IconButton tone="indigo" onClick={openCreateModal}>
                    + New Task
                  </IconButton>
                </div>
              </div>

              {/* Controls */}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <TabButton
                    label="Board"
                    active={view === "board"}
                    onClick={() => setView("board")}
                  />
                  <TabButton
                    label="List"
                    active={view === "list"}
                    onClick={() => setView("list")}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    className="px-3 py-2 rounded-2xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200"
                    placeholder="Search title / description..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />

                  <select
                    className="px-3 py-2 rounded-2xl border border-slate-200 bg-white text-sm"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All Status</option>
                    <option value="todo">Todo</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                  </select>

                  <select
                    className="px-3 py-2 rounded-2xl border border-slate-200 bg-white text-sm"
                    value={assigneeFilter}
                    onChange={(e) => setAssigneeFilter(e.target.value)}
                  >
                    <option value="all">All Assignee</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="max-w-7xl mx-auto px-5 py-6">
            {view === "list" ? (
              <ListView
                tasks={tasksFiltered}
                users={users}
                onOpen={onOpenTask}
                onUpdateStatus={updateStatusFromList}
                onDelete={deleteTask}
              />
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCorners}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {COLUMNS.map((col) => (
                    <Column
                      key={col.key}
                      col={col}
                      tasks={tasksByStatus[col.key] || []}
                      users={users}
                      onOpen={onOpenTask}
                      onEdit={openEditModal}
                      onDelete={deleteTask}
                    />
                  ))}
                </div>

                <DragOverlay>
                  {activeTask ? (
                    <div className="bg-white rounded-3xl shadow-xl border border-slate-200 p-3 w-[340px]">
                      <p className="font-black text-slate-900">{activeTask.title}</p>
                      <p className="text-sm text-slate-600 mt-1 line-clamp-2">
                        {activeTask.description || "No description"}
                      </p>
                    </div>
                  ) : null}
                </DragOverlay>
              </DndContext>
            )}
          </div>

          {/* Drawer Detail */}
          <Drawer
            open={openDetail}
            onClose={() => {
              setOpenDetail(false);
              setDetailTask(null);
            }}
          >
            <div className="h-full flex flex-col">
              <div className="p-5 border-b border-slate-200 flex items-start justify-between">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Task Detail</p>
                  <h2 className="font-black text-xl text-slate-900 truncate">
                    {detailTask?.title || "-"}
                  </h2>
                </div>
                <button
                  onClick={() => {
                    setOpenDetail(false);
                    setDetailTask(null);
                  }}
                  className="px-3 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 transition text-slate-700"
                >
                  ✕
                </button>
              </div>

              <div className="p-5 space-y-4 overflow-auto">
                <div className="space-y-2">
                  <p className="text-sm font-black text-slate-800">Description</p>
                  <div className="p-4 rounded-3xl border border-slate-200 bg-slate-50 text-slate-700 text-sm">
                    {detailTask?.description || "No description"}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-3xl border border-slate-200 bg-white">
                    <p className="text-xs text-slate-500 font-semibold">Status</p>
                    <p className="font-black text-slate-900 mt-1">
                      {detailTask?.status || "-"}
                    </p>
                  </div>
                  <div className="p-4 rounded-3xl border border-slate-200 bg-white">
                    <p className="text-xs text-slate-500 font-semibold">Deadline</p>
                    <p className="font-black text-slate-900 mt-1">
                      {formatDate(detailTask?.deadline)}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <IconButton
                    tone="indigo"
                    onClick={() => {
                      if (!detailTask) return;
                      openEditModal(detailTask);
                    }}
                  >
                    Edit
                  </IconButton>
                  <IconButton
                    tone="rose"
                    onClick={() => {
                      if (!detailTask) return;
                      deleteTask(detailTask.id);
                    }}
                  >
                    Delete
                  </IconButton>
                </div>

                <div className="pt-2">
                  <p className="text-xs text-slate-500">
                    Tip: double click card untuk buka detail lebih cepat.
                  </p>
                </div>
              </div>
            </div>
          </Drawer>

          {/* Create Modal */}
          <Modal
            open={openCreate}
            title="Create Task"
            onClose={() => setOpenCreate(false)}
          >
            <form onSubmit={createTask} className="space-y-3">
              <Input
                label="Title"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                required
              />

              <Textarea
                label="Description"
                rows={4}
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
              />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Select
                  label="Status"
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                >
                  <option value="todo">Todo</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </Select>

                <Input
                  label="Deadline"
                  type="date"
                  value={form.deadline}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, deadline: e.target.value }))
                  }
                />

                <Select
                  label="Assignee"
                  value={form.assignee_id}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, assignee_id: e.target.value }))
                  }
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </Select>
              </div>

              <button className="w-full bg-indigo-600 text-white py-3 rounded-2xl font-semibold hover:bg-indigo-700 transition">
                Create
              </button>
            </form>
          </Modal>

          {/* Edit Modal */}
          <Modal open={openEdit} title="Edit Task" onClose={() => setOpenEdit(false)}>
            <form onSubmit={submitEdit} className="space-y-3">
              <Input
                label="Title"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                required
              />

              <Textarea
                label="Description"
                rows={4}
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
              />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Select
                  label="Status"
                  value={form.status}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, status: e.target.value }))
                  }
                >
                  <option value="todo">Todo</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </Select>

                <Input
                  label="Deadline"
                  type="date"
                  value={form.deadline}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, deadline: e.target.value }))
                  }
                />

                <Select
                  label="Assignee"
                  value={form.assignee_id}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, assignee_id: e.target.value }))
                  }
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </Select>
              </div>

              <button className="w-full bg-indigo-600 text-white py-3 rounded-2xl font-semibold hover:bg-indigo-700 transition">
                Save Changes
              </button>
            </form>
          </Modal>
        </div>
      </div>

      {/* Chatbot floating */}
      <ChatBot />
    </>
  );
}
