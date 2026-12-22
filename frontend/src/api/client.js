import axios from "axios";
import { supabase } from "../lib/supabase";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000",
  timeout: 45000,
});

api.interceptors.request.use(async (config) => {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

export const pingHealth = () => api.get("/health").catch(() => null);

export const sendChatMessage = (conversationId, message) =>
  api
    .post("/api/chat", {
      conversation_id: conversationId || null,
      message,
    })
    .then((res) => res.data);

export const createTicket = ({ conversationId, customerName, customerEmail }) =>
  api
    .post("/api/tickets", {
      conversation_id: conversationId,
      customer_name: customerName,
      customer_email: customerEmail,
    })
    .then((res) => res.data);

export const fetchTickets = (params) =>
  api.get("/api/tickets", { params }).then((res) => res.data);

export const fetchTicketDetail = (ticketId) =>
  api.get(`/api/tickets/${ticketId}`).then((res) => res.data);

export const updateTicket = (ticketId, payload) =>
  api.patch(`/api/tickets/${ticketId}`, payload).then((res) => res.data);

export const fetchAnalytics = () =>
  api.get("/api/analytics/summary").then((res) => res.data);

export const fetchDocuments = () =>
  api.get("/api/documents").then((res) => res.data);

export const uploadDocument = (file, title) => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("title", title || file.name);
  return api
    .post("/api/documents/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    .then((res) => res.data);
};

export const deleteDocument = (documentId) =>
  api.delete(`/api/documents/${documentId}`).then((res) => res.data);

export default api;
