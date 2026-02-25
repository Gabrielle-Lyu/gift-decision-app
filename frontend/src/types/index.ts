export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface FriendGroup {
  id: string;
  name: string;
  description?: string;
  inviteCode: string;
  createdAt: string;
  members: GroupMember[];
  birthdays?: Birthday[];
  memberRole?: string;
}

export interface GroupMember {
  id: string;
  role: string;
  joinedAt: string;
  user: User;
}

export interface Birthday {
  id: string;
  friendName: string;
  date: string;
  notes?: string;
  createdAt: string;
  groupId: string;
  gifts?: Gift[];
}

export interface Gift {
  id: string;
  title: string;
  description?: string;
  price?: number;
  source: 'ai' | 'custom';
  aiReasoning?: string;
  createdById?: string;
  createdBy?: { id: string; name: string };
  votingDeadline?: string;
  votingClosed: boolean;
  createdAt: string;
  birthdayId: string;
  votes: Vote[];
  voteCount?: number;
  userHasVoted?: boolean;
  split?: Split;
}

export interface Vote {
  id: string;
  votedAt: string;
  userId: string;
  user: { id: string; name: string };
  giftId: string;
}

export interface Split {
  id: string;
  totalAmount: number;
  createdAt: string;
  giftId: string;
  payments: SplitPayment[];
}

export interface SplitPayment {
  id: string;
  amount: number;
  isPaid: boolean;
  paidAt?: string;
  userId: string;
  user: { id: string; name: string };
}

export interface GiftQuestionnaire {
  age?: number;
  interests: string;
  budgetMin: number;
  budgetMax: number;
  giftType: string;
  pastGifts?: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  friendName: string;
  notes?: string;
}
