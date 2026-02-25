import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock axios before importing API
const mockAxiosInstance = {
  post: vi.fn(),
  get: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
  interceptors: {
    request: {
      use: vi.fn((callback: any) => callback),
    },
  },
};

vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => mockAxiosInstance),
  },
}));

// Import after mocking
const { authApi, groupApi, birthdayApi, giftApi, splitApi } = await import('../services/api');

describe('API Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('authApi', () => {
    it('should register a new user', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'password123',
        name: 'Test User',
      };
      const mockResponse = {
        data: {
          user: { id: '1', ...userData },
          token: 'mock-token',
        },
      };

      mockAxiosInstance.post.mockResolvedValue(mockResponse);

      const result = await authApi.register(userData);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/auth/register', userData);
      expect(result.data).toEqual(mockResponse.data);
    });

    it('should login a user', async () => {
      const credentials = {
        email: 'test@example.com',
        password: 'password123',
      };
      const mockResponse = {
        data: {
          user: { id: '1', email: credentials.email, name: 'Test User' },
          token: 'mock-token',
        },
      };

      mockAxiosInstance.post.mockResolvedValue(mockResponse);

      const result = await authApi.login(credentials);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/auth/login', credentials);
      expect(result.data).toEqual(mockResponse.data);
    });

    it('should get user profile', async () => {
      const mockResponse = {
        data: {
          user: { id: '1', email: 'test@example.com', name: 'Test User' },
        },
      };

      mockAxiosInstance.get.mockResolvedValue(mockResponse);

      const result = await authApi.getProfile();

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/auth/profile');
      expect(result.data).toEqual(mockResponse.data);
    });
  });

  describe('groupApi', () => {
    it('should create a group', async () => {
      const groupData = { name: 'Test Group', description: 'A test group' };
      const mockResponse = {
        data: {
          group: { id: 'group-1', ...groupData, inviteCode: 'ABC123' },
        },
      };

      mockAxiosInstance.post.mockResolvedValue(mockResponse);

      const result = await groupApi.create(groupData);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/groups', groupData);
      expect(result.data).toEqual(mockResponse.data);
    });

    it('should get all groups', async () => {
      const mockResponse = {
        data: {
          groups: [
            { id: 'group-1', name: 'Group 1' },
            { id: 'group-2', name: 'Group 2' },
          ],
        },
      };

      mockAxiosInstance.get.mockResolvedValue(mockResponse);

      const result = await groupApi.getAll();

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/groups');
      expect(result.data.groups).toHaveLength(2);
    });

    it('should get group by id', async () => {
      const groupId = 'group-123';
      const mockResponse = {
        data: {
          group: { id: groupId, name: 'Test Group' },
          memberRole: 'admin',
        },
      };

      mockAxiosInstance.get.mockResolvedValue(mockResponse);

      const result = await groupApi.getById(groupId);

      expect(mockAxiosInstance.get).toHaveBeenCalledWith(`/groups/${groupId}`);
      expect(result.data.group.id).toBe(groupId);
    });

    it('should join a group with invite code', async () => {
      const inviteCode = 'ABC123';
      const mockResponse = {
        data: {
          group: { id: 'group-1', name: 'Test Group', inviteCode },
        },
      };

      mockAxiosInstance.post.mockResolvedValue(mockResponse);

      const result = await groupApi.join(inviteCode);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/groups/join', { inviteCode });
      expect(result.data.group.inviteCode).toBe(inviteCode);
    });

    it('should update a group', async () => {
      const groupId = 'group-123';
      const updateData = { name: 'Updated Group' };
      const mockResponse = {
        data: {
          group: { id: groupId, ...updateData },
        },
      };

      mockAxiosInstance.put.mockResolvedValue(mockResponse);

      const result = await groupApi.update(groupId, updateData);

      expect(mockAxiosInstance.put).toHaveBeenCalledWith(`/groups/${groupId}`, updateData);
      expect(result.data.group.name).toBe('Updated Group');
    });

    it('should leave a group', async () => {
      const groupId = 'group-123';

      mockAxiosInstance.delete.mockResolvedValue({ data: { message: 'Success' } });

      await groupApi.leave(groupId);

      expect(mockAxiosInstance.delete).toHaveBeenCalledWith(`/groups/${groupId}/leave`);
    });
  });

  describe('birthdayApi', () => {
    it('should add a birthday', async () => {
      const groupId = 'group-123';
      const birthdayData = {
        friendName: 'John Doe',
        date: '2026-03-15T00:00:00.000Z',
        notes: 'Likes gaming',
      };
      const mockResponse = {
        data: {
          birthday: { id: 'birthday-1', ...birthdayData },
        },
      };

      mockAxiosInstance.post.mockResolvedValue(mockResponse);

      const result = await birthdayApi.add(groupId, birthdayData);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        `/birthdays/group/${groupId}`,
        birthdayData
      );
      expect(result.data.birthday.friendName).toBe('John Doe');
    });

    it('should get birthday by id', async () => {
      const birthdayId = 'birthday-123';
      const mockResponse = {
        data: {
          birthday: { id: birthdayId, friendName: 'John Doe' },
        },
      };

      mockAxiosInstance.get.mockResolvedValue(mockResponse);

      const result = await birthdayApi.getById(birthdayId);

      expect(mockAxiosInstance.get).toHaveBeenCalledWith(`/birthdays/${birthdayId}`);
      expect(result.data.birthday.id).toBe(birthdayId);
    });

    it('should get group birthdays', async () => {
      const groupId = 'group-123';
      const mockResponse = {
        data: {
          birthdays: [
            { id: 'b1', friendName: 'John' },
            { id: 'b2', friendName: 'Jane' },
          ],
        },
      };

      mockAxiosInstance.get.mockResolvedValue(mockResponse);

      const result = await birthdayApi.getGroupBirthdays(groupId);

      expect(mockAxiosInstance.get).toHaveBeenCalledWith(`/birthdays/group/${groupId}`);
      expect(result.data.birthdays).toHaveLength(2);
    });

    it('should get calendar data', async () => {
      const groupId = 'group-123';
      const mockResponse = {
        data: {
          calendar: [
            { id: 'b1', title: "John's Birthday", date: new Date() },
          ],
        },
      };

      mockAxiosInstance.get.mockResolvedValue(mockResponse);

      const result = await birthdayApi.getCalendar(groupId);

      expect(mockAxiosInstance.get).toHaveBeenCalledWith(
        `/birthdays/group/${groupId}/calendar`
      );
      expect(result.data.calendar).toHaveLength(1);
    });

    it('should update a birthday', async () => {
      const birthdayId = 'birthday-123';
      const updateData = { friendName: 'Updated Name' };
      const mockResponse = {
        data: {
          birthday: { id: birthdayId, ...updateData },
        },
      };

      mockAxiosInstance.put.mockResolvedValue(mockResponse);

      const result = await birthdayApi.update(birthdayId, updateData);

      expect(mockAxiosInstance.put).toHaveBeenCalledWith(
        `/birthdays/${birthdayId}`,
        updateData
      );
      expect(result.data.birthday.friendName).toBe('Updated Name');
    });

    it('should delete a birthday', async () => {
      const birthdayId = 'birthday-123';

      mockAxiosInstance.delete.mockResolvedValue({ data: { message: 'Success' } });

      await birthdayApi.delete(birthdayId);

      expect(mockAxiosInstance.delete).toHaveBeenCalledWith(`/birthdays/${birthdayId}`);
    });
  });

  describe('giftApi', () => {
    it('should generate gift suggestions', async () => {
      const birthdayId = 'birthday-123';
      const questionnaire = {
        interests: 'gaming, coffee',
        budgetMin: 20,
        budgetMax: 50,
        giftType: 'practical',
      };
      const mockResponse = {
        data: {
          gifts: [
            { id: 'gift-1', title: 'Gaming Mouse' },
            { id: 'gift-2', title: 'Coffee Maker' },
          ],
        },
      };

      mockAxiosInstance.post.mockResolvedValue(mockResponse);

      const result = await giftApi.generateSuggestions(birthdayId, questionnaire);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        `/gifts/birthday/${birthdayId}/generate`,
        questionnaire
      );
      expect(result.data.gifts).toHaveLength(2);
    });

    it('should add custom gift', async () => {
      const birthdayId = 'birthday-123';
      const giftData = {
        title: 'Custom Keyboard',
        description: 'Mechanical keyboard',
        price: 100,
      };
      const mockResponse = {
        data: {
          gift: { id: 'gift-1', ...giftData },
        },
      };

      mockAxiosInstance.post.mockResolvedValue(mockResponse);

      const result = await giftApi.addCustom(birthdayId, giftData);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        `/gifts/birthday/${birthdayId}`,
        giftData
      );
      expect(result.data.gift.title).toBe('Custom Keyboard');
    });

    it('should get birthday gifts', async () => {
      const birthdayId = 'birthday-123';
      const mockResponse = {
        data: {
          gifts: [
            { id: 'gift-1', title: 'Gift 1', voteCount: 2 },
            { id: 'gift-2', title: 'Gift 2', voteCount: 1 },
          ],
        },
      };

      mockAxiosInstance.get.mockResolvedValue(mockResponse);

      const result = await giftApi.getBirthdayGifts(birthdayId);

      expect(mockAxiosInstance.get).toHaveBeenCalledWith(`/gifts/birthday/${birthdayId}`);
      expect(result.data.gifts).toHaveLength(2);
    });

    it('should vote for a gift', async () => {
      const giftId = 'gift-123';
      const mockResponse = {
        data: {
          vote: { id: 'vote-1', giftId, userId: 'user-1' },
          voteCount: 3,
        },
      };

      mockAxiosInstance.post.mockResolvedValue(mockResponse);

      const result = await giftApi.vote(giftId);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith(`/gifts/${giftId}/vote`);
      expect(result.data.voteCount).toBe(3);
    });

    it('should remove vote', async () => {
      const giftId = 'gift-123';
      const mockResponse = {
        data: {
          message: 'Vote removed',
          voteCount: 2,
        },
      };

      mockAxiosInstance.delete.mockResolvedValue(mockResponse);

      const result = await giftApi.removeVote(giftId);

      expect(mockAxiosInstance.delete).toHaveBeenCalledWith(`/gifts/${giftId}/vote`);
      expect(result.data.voteCount).toBe(2);
    });

    it('should get voting results', async () => {
      const birthdayId = 'birthday-123';
      const mockResponse = {
        data: {
          results: [
            { id: 'gift-1', voteCount: 5 },
            { id: 'gift-2', voteCount: 3 },
          ],
        },
      };

      mockAxiosInstance.get.mockResolvedValue(mockResponse);

      const result = await giftApi.getVotingResults(birthdayId);

      expect(mockAxiosInstance.get).toHaveBeenCalledWith(
        `/gifts/birthday/${birthdayId}/results`
      );
      expect(result.data.results).toHaveLength(2);
    });
  });

  describe('splitApi', () => {
    it('should create a split', async () => {
      const giftId = 'gift-123';
      const splitData = {
        totalAmount: 100,
        participantIds: ['user-1', 'user-2'],
      };
      const mockResponse = {
        data: {
          split: {
            id: 'split-1',
            giftId,
            totalAmount: 100,
            payments: [
              { userId: 'user-1', amount: 50, isPaid: false },
              { userId: 'user-2', amount: 50, isPaid: false },
            ],
          },
        },
      };

      mockAxiosInstance.post.mockResolvedValue(mockResponse);

      const result = await splitApi.create(giftId, splitData);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        `/splits/gift/${giftId}`,
        splitData
      );
      expect(result.data.split.payments).toHaveLength(2);
    });

    it('should get split by id', async () => {
      const splitId = 'split-123';
      const mockResponse = {
        data: {
          split: { id: splitId, totalAmount: 100 },
          summary: {
            totalAmount: 100,
            totalPaid: 50,
            totalPending: 50,
          },
        },
      };

      mockAxiosInstance.get.mockResolvedValue(mockResponse);

      const result = await splitApi.getById(splitId);

      expect(mockAxiosInstance.get).toHaveBeenCalledWith(`/splits/${splitId}`);
      expect(result.data.summary.totalPaid).toBe(50);
    });

    it('should update payment status', async () => {
      const splitId = 'split-123';
      const userId = 'user-123';
      const isPaid = true;

      mockAxiosInstance.put.mockResolvedValue({
        data: { payment: { userId, isPaid, paidAt: new Date() } },
      });

      await splitApi.updatePaymentStatus(splitId, userId, isPaid);

      expect(mockAxiosInstance.put).toHaveBeenCalledWith(
        `/splits/${splitId}/payment/${userId}`,
        { isPaid }
      );
    });

    it('should get group split history', async () => {
      const groupId = 'group-123';
      const mockResponse = {
        data: {
          splits: [
            { splitId: 'split-1', giftTitle: 'Gift 1', totalAmount: 100 },
            { splitId: 'split-2', giftTitle: 'Gift 2', totalAmount: 150 },
          ],
        },
      };

      mockAxiosInstance.get.mockResolvedValue(mockResponse);

      const result = await splitApi.getGroupHistory(groupId);

      expect(mockAxiosInstance.get).toHaveBeenCalledWith(
        `/splits/group/${groupId}/history`
      );
      expect(result.data.splits).toHaveLength(2);
    });
  });
});
