import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import {
  addBirthday,
  getGroupBirthdays,
  getBirthday,
  updateBirthday,
  deleteBirthday,
  getCalendar,
} from '../controllers/birthday.controller';
import prisma from '../config/prisma';

jest.mock('../config/prisma', () => ({
  __esModule: true,
  default: {
    groupMember: {
      findUnique: jest.fn(),
      count: jest.fn(),
    },
    birthday: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  },
}));

describe('Birthday Controller', () => {
  let mockRequest: Partial<AuthRequest>;
  let mockResponse: Partial<Response>;
  let mockJson: jest.Mock;
  let mockStatus: jest.Mock;

  beforeEach(() => {
    mockJson = jest.fn();
    mockStatus = jest.fn().mockReturnValue({ json: mockJson });
    mockRequest = {
      body: {},
      params: {},
      userId: 'user-123',
    };
    mockResponse = {
      status: mockStatus,
      json: mockJson,
    };
    jest.clearAllMocks();
  });

  describe('addBirthday', () => {
    it('should successfully add a birthday', async () => {
      const birthdayData = {
        friendName: 'John Doe',
        date: '2026-03-15T00:00:00.000Z',
        notes: 'Likes gaming',
      };

      mockRequest.body = birthdayData;
      mockRequest.params = { groupId: 'group-123' };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      const mockBirthday = {
        id: 'birthday-123',
        groupId: 'group-123',
        friendName: birthdayData.friendName,
        date: new Date(birthdayData.date),
        notes: birthdayData.notes,
      };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.birthday.create as jest.Mock).mockResolvedValue(mockBirthday);

      await addBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.groupMember.findUnique).toHaveBeenCalledWith({
        where: {
          userId_groupId: { userId: 'user-123', groupId: 'group-123' },
        },
      });
      expect(prisma.birthday.create).toHaveBeenCalledWith({
        data: {
          groupId: 'group-123',
          friendName: birthdayData.friendName,
          date: new Date(birthdayData.date),
          notes: birthdayData.notes,
        },
      });
      expect(mockStatus).toHaveBeenCalledWith(201);
      expect(mockJson).toHaveBeenCalledWith({ birthday: mockBirthday });
    });

    it('should return 401 if user is not authenticated', async () => {
      mockRequest.userId = undefined;

      await addBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Unauthorized' });
    });

    it('should return 403 if user is not a group member', async () => {
      mockRequest.body = {
        friendName: 'John Doe',
        date: '2026-03-15T00:00:00.000Z',
      };
      mockRequest.params = { groupId: 'group-123' };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(null);

      await addBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Not a member of this group',
      });
    });

    it('should return 400 for invalid date format', async () => {
      mockRequest.body = {
        friendName: 'John Doe',
        date: 'invalid-date',
      };
      mockRequest.params = { groupId: 'group-123' };

      await addBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Validation error',
        })
      );
    });

    it('should return 400 for empty friendName', async () => {
      mockRequest.body = {
        friendName: '',
        date: '2026-03-15T00:00:00.000Z',
      };
      mockRequest.params = { groupId: 'group-123' };

      await addBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Validation error',
        })
      );
    });
  });

  describe('getGroupBirthdays', () => {
    it('should return all birthdays for a group', async () => {
      mockRequest.params = { groupId: 'group-123' };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      const mockBirthdays = [
        {
          id: 'birthday-1',
          groupId: 'group-123',
          friendName: 'John',
          date: new Date('2026-03-15'),
          gifts: [],
        },
        {
          id: 'birthday-2',
          groupId: 'group-123',
          friendName: 'Jane',
          date: new Date('2026-04-20'),
          gifts: [],
        },
      ];

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.birthday.findMany as jest.Mock).mockResolvedValue(mockBirthdays);

      await getGroupBirthdays(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.birthday.findMany).toHaveBeenCalledWith({
        where: { groupId: 'group-123' },
        orderBy: { date: 'asc' },
        include: {
          gifts: {
            include: {
              votes: true,
              split: true,
            },
          },
        },
      });
      expect(mockJson).toHaveBeenCalledWith({ birthdays: mockBirthdays });
    });

    it('should return 403 if user is not a group member', async () => {
      mockRequest.params = { groupId: 'group-123' };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(null);

      await getGroupBirthdays(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Not a member of this group',
      });
    });
  });

  describe('getBirthday', () => {
    it('should return a specific birthday', async () => {
      mockRequest.params = { id: 'birthday-123' };

      const mockBirthday = {
        id: 'birthday-123',
        groupId: 'group-123',
        friendName: 'John Doe',
        date: new Date('2026-03-15'),
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(mockBirthday);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);

      await getBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.birthday.findUnique).toHaveBeenCalledWith({
        where: { id: 'birthday-123' },
      });
      expect(mockJson).toHaveBeenCalledWith({ birthday: mockBirthday });
    });

    it('should return 404 if birthday not found', async () => {
      mockRequest.params = { id: 'non-existent' };

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(null);

      await getBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Birthday not found' });
    });

    it('should return 403 if user is not a group member', async () => {
      mockRequest.params = { id: 'birthday-123' };

      const mockBirthday = {
        id: 'birthday-123',
        groupId: 'group-123',
        friendName: 'John Doe',
        date: new Date('2026-03-15'),
      };

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(mockBirthday);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(null);

      await getBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Not a member of this group',
      });
    });
  });

  describe('updateBirthday', () => {
    it('should successfully update a birthday', async () => {
      mockRequest.params = { id: 'birthday-123' };
      mockRequest.body = {
        friendName: 'John Updated',
        notes: 'Updated notes',
      };

      const mockBirthday = {
        id: 'birthday-123',
        groupId: 'group-123',
        friendName: 'John Doe',
        date: new Date('2026-03-15'),
      };

      const mockUpdatedBirthday = {
        ...mockBirthday,
        friendName: 'John Updated',
        notes: 'Updated notes',
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(mockBirthday);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.birthday.update as jest.Mock).mockResolvedValue(mockUpdatedBirthday);

      await updateBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.birthday.update).toHaveBeenCalled();
      expect(mockJson).toHaveBeenCalledWith({ birthday: mockUpdatedBirthday });
    });

    it('should return 404 if birthday not found', async () => {
      mockRequest.params = { id: 'non-existent' };
      mockRequest.body = { friendName: 'Updated' };

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(null);

      await updateBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Birthday not found' });
    });

    it('should return 403 if user is not a group member', async () => {
      mockRequest.params = { id: 'birthday-123' };
      mockRequest.body = { friendName: 'Updated' };

      const mockBirthday = {
        id: 'birthday-123',
        groupId: 'group-123',
        friendName: 'John Doe',
        date: new Date('2026-03-15'),
      };

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(mockBirthday);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(null);

      await updateBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Not a member of this group',
      });
    });
  });

  describe('deleteBirthday', () => {
    it('should successfully delete a birthday as admin', async () => {
      mockRequest.params = { id: 'birthday-123' };

      const mockBirthday = {
        id: 'birthday-123',
        groupId: 'group-123',
        friendName: 'John Doe',
        date: new Date('2026-03-15'),
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'admin',
      };

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(mockBirthday);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.birthday.delete as jest.Mock).mockResolvedValue(mockBirthday);

      await deleteBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.birthday.delete).toHaveBeenCalledWith({
        where: { id: 'birthday-123' },
      });
      expect(mockJson).toHaveBeenCalledWith({
        message: 'Birthday deleted successfully',
      });
    });

    it('should return 403 if user is not an admin', async () => {
      mockRequest.params = { id: 'birthday-123' };

      const mockBirthday = {
        id: 'birthday-123',
        groupId: 'group-123',
        friendName: 'John Doe',
        date: new Date('2026-03-15'),
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(mockBirthday);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);

      await deleteBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Only group admins can delete birthdays',
      });
    });
  });

  describe('getCalendar', () => {
    it('should return formatted calendar data', async () => {
      mockRequest.params = { groupId: 'group-123' };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      const mockBirthdays = [
        {
          id: 'birthday-1',
          groupId: 'group-123',
          friendName: 'John',
          date: new Date('2026-03-15'),
          notes: 'Likes gaming',
        },
        {
          id: 'birthday-2',
          groupId: 'group-123',
          friendName: 'Jane',
          date: new Date('2026-04-20'),
          notes: null,
        },
      ];

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.birthday.findMany as jest.Mock).mockResolvedValue(mockBirthdays);

      await getCalendar(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockJson).toHaveBeenCalledWith({
        calendar: [
          {
            id: 'birthday-1',
            title: "John's Birthday",
            date: mockBirthdays[0].date,
            friendName: 'John',
            notes: 'Likes gaming',
          },
          {
            id: 'birthday-2',
            title: "Jane's Birthday",
            date: mockBirthdays[1].date,
            friendName: 'Jane',
            notes: null,
          },
        ],
      });
    });

    it('should return 403 if user is not a group member', async () => {
      mockRequest.params = { groupId: 'group-123' };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(null);

      await getCalendar(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Not a member of this group',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle database errors gracefully', async () => {
      mockRequest.body = {
        friendName: 'John Doe',
        date: '2026-03-15T00:00:00.000Z',
      };
      mockRequest.params = { groupId: 'group-123' };

      (prisma.groupMember.findUnique as jest.Mock).mockRejectedValue(
        new Error('Database error')
      );

      await addBirthday(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Failed to add birthday',
      });
    });
  });
});
