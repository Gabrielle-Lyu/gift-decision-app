import axios from 'axios';
import { config } from '../config';
import type {
  User,
  FriendGroup,
  Birthday,
  Gift,
  Split,
  GiftQuestionnaire,
  AuthResponse,
  CalendarEvent,
} from '../types';

const api = axios.create({
  baseURL: config.apiUrl,
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth
export const authApi = {
  register: (data: { email: string; password: string; name: string }) =>
    api.post<AuthResponse>('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post<AuthResponse>('/auth/login', data),
  getProfile: () => api.get<{ user: User }>('/auth/profile'),
};

// Groups
export const groupApi = {
  create: (data: { name: string; description?: string }) =>
    api.post<{ group: FriendGroup }>('/groups', data),
  getAll: () => api.get<{ groups: FriendGroup[] }>('/groups'),
  getById: (id: string) => api.get<{ group: FriendGroup; memberRole: string }>(`/groups/${id}`),
  join: (inviteCode: string) => api.post<{ group: FriendGroup }>('/groups/join', { inviteCode }),
  update: (id: string, data: { name?: string; description?: string }) =>
    api.put<{ group: FriendGroup }>(`/groups/${id}`, data),
  leave: (id: string) => api.delete(`/groups/${id}/leave`),
};

// Birthdays
export const birthdayApi = {
  add: (groupId: string, data: { friendName: string; date: string; notes?: string }) =>
    api.post<{ birthday: Birthday }>(`/birthdays/group/${groupId}`, data),
  getById: (id: string) =>
    api.get<{ birthday: Birthday }>(`/birthdays/${id}`),
  getGroupBirthdays: (groupId: string) =>
    api.get<{ birthdays: Birthday[] }>(`/birthdays/group/${groupId}`),
  getCalendar: (groupId: string) =>
    api.get<{ calendar: CalendarEvent[] }>(`/birthdays/group/${groupId}/calendar`),
  update: (id: string, data: { friendName?: string; date?: string; notes?: string }) =>
    api.put<{ birthday: Birthday }>(`/birthdays/${id}`, data),
  delete: (id: string) => api.delete(`/birthdays/${id}`),
};

// Gifts
export const giftApi = {
  generateSuggestions: (birthdayId: string, questionnaire: GiftQuestionnaire) =>
    api.post<{ gifts: Gift[] }>(`/gifts/birthday/${birthdayId}/generate`, questionnaire),
  addCustom: (birthdayId: string, data: { title: string; description?: string; price?: number }) =>
    api.post<{ gift: Gift }>(`/gifts/birthday/${birthdayId}`, data),
  getBirthdayGifts: (birthdayId: string) =>
    api.get<{ gifts: Gift[] }>(`/gifts/birthday/${birthdayId}`),
  getVotingResults: (birthdayId: string) =>
    api.get<{ results: any[] }>(`/gifts/birthday/${birthdayId}/results`),
  vote: (giftId: string) => api.post<{ vote: any; voteCount: number }>(`/gifts/${giftId}/vote`),
  removeVote: (giftId: string) => api.delete<{ message: string; voteCount: number }>(`/gifts/${giftId}/vote`),
  update: (id: string, data: any) => api.put<{ gift: Gift }>(`/gifts/${id}`, data),
  delete: (id: string) => api.delete(`/gifts/${id}`),
};

// Splits
export const splitApi = {
  create: (giftId: string, data: { totalAmount: number; participantIds: string[] }) =>
    api.post<{ split: Split }>(`/splits/gift/${giftId}`, data),
  getById: (id: string) =>
    api.get<{ split: Split; summary: any }>(`/splits/${id}`),
  update: (id: string, data: { totalAmount?: number; participantIds?: string[] }) =>
    api.put<{ split: Split }>(`/splits/${id}`, data),
  updatePaymentStatus: (splitId: string, userId: string, isPaid: boolean) =>
    api.put(`/splits/${splitId}/payment/${userId}`, { isPaid }),
  getGroupHistory: (groupId: string) =>
    api.get<{ splits: any[] }>(`/splits/group/${groupId}/history`),
};

export default api;
