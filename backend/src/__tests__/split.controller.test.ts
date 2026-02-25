import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import {
  createSplit,
  getSplit,
  updatePaymentStatus,
  updateSplit,
  getGroupSplitHistory,
} from '../controllers/split.controller';
import prisma from '../config/prisma';

jest.mock('../config/prisma', () => ({
  __esModule: true,
  default: {
    groupMember: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    gift: {
      findUnique: jest.fn(),
    },
    split: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    splitPayment: {
      update: jest.fn(),
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    birthday: {
      findMany: jest.fn(),
    },
  },
}));

describe('Split Controller', () => {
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

  describe('createSplit', () => {
    it('should successfully create a split', async () => {
      const splitData = {
        totalAmount: 100,
        participantIds: ['user-123', 'user-456'],
      };

      mockRequest.body = splitData;
      mockRequest.params = { giftId: 'gift-123' };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        split: null,
        birthday: {
          id: 'birthday-123',
          groupId: 'group-123',
        },
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      const mockMembers = [
        { userId: 'user-123', groupId: 'group-123' },
        { userId: 'user-456', groupId: 'group-123' },
      ];

      const mockSplit = {
        id: 'split-123',
        giftId: 'gift-123',
        totalAmount: 100,
        payments: [
          {
            id: 'payment-1',
            userId: 'user-123',
            amount: 50,
            isPaid: false,
            user: { id: 'user-123', name: 'User 1', email: 'user1@example.com' },
          },
          {
            id: 'payment-2',
            userId: 'user-456',
            amount: 50,
            isPaid: false,
            user: { id: 'user-456', name: 'User 2', email: 'user2@example.com' },
          },
        ],
      };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.groupMember.findMany as jest.Mock).mockResolvedValue(mockMembers);
      (prisma.split.create as jest.Mock).mockResolvedValue(mockSplit);

      await createSplit(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.split.create).toHaveBeenCalledWith({
        data: {
          giftId: 'gift-123',
          totalAmount: 100,
          payments: {
            create: [
              { userId: 'user-123', amount: 50, isPaid: false },
              { userId: 'user-456', amount: 50, isPaid: false },
            ],
          },
        },
        include: {
          payments: {
            include: {
              user: {
                select: { id: true, name: true, email: true },
              },
            },
          },
        },
      });
      expect(mockStatus).toHaveBeenCalledWith(201);
      expect(mockJson).toHaveBeenCalledWith({ split: mockSplit });
    });

    it('should return 401 if user is not authenticated', async () => {
      mockRequest.userId = undefined;

      await createSplit(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Unauthorized' });
    });

    it('should return 404 if gift not found', async () => {
      mockRequest.body = {
        totalAmount: 100,
        participantIds: ['user-123'],
      };
      mockRequest.params = { giftId: 'non-existent' };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(null);

      await createSplit(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Gift not found' });
    });

    it('should return 400 if split already exists', async () => {
      mockRequest.body = {
        totalAmount: 100,
        participantIds: ['user-123'],
      };
      mockRequest.params = { giftId: 'gift-123' };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        split: { id: 'existing-split' },
        birthday: {
          id: 'birthday-123',
          groupId: 'group-123',
        },
      };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);

      await createSplit(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Split already exists for this gift',
      });
    });

    it('should return 403 if user is not a group member', async () => {
      mockRequest.body = {
        totalAmount: 100,
        participantIds: ['user-123'],
      };
      mockRequest.params = { giftId: 'gift-123' };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        split: null,
        birthday: {
          id: 'birthday-123',
          groupId: 'group-123',
        },
      };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(null);

      await createSplit(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Not a member of this group',
      });
    });

    it('should return 400 if some participants are not group members', async () => {
      mockRequest.body = {
        totalAmount: 100,
        participantIds: ['user-123', 'user-456', 'user-789'],
      };
      mockRequest.params = { giftId: 'gift-123' };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        split: null,
        birthday: {
          id: 'birthday-123',
          groupId: 'group-123',
        },
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      const mockMembers = [
        { userId: 'user-123', groupId: 'group-123' },
        { userId: 'user-456', groupId: 'group-123' },
      ];

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.groupMember.findMany as jest.Mock).mockResolvedValue(mockMembers);

      await createSplit(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Some participants are not group members',
      });
    });

    it('should return 400 for invalid split data', async () => {
      mockRequest.body = {
        totalAmount: -10,
        participantIds: [],
      };
      mockRequest.params = { giftId: 'gift-123' };

      await createSplit(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Validation error',
        })
      );
    });

    it('should correctly calculate split for 3 participants', async () => {
      mockRequest.body = {
        totalAmount: 90,
        participantIds: ['user-1', 'user-2', 'user-3'],
      };
      mockRequest.params = { giftId: 'gift-123' };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        split: null,
        birthday: {
          id: 'birthday-123',
          groupId: 'group-123',
        },
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      const mockMembers = [
        { userId: 'user-1', groupId: 'group-123' },
        { userId: 'user-2', groupId: 'group-123' },
        { userId: 'user-3', groupId: 'group-123' },
      ];

      const mockSplit = {
        id: 'split-123',
        giftId: 'gift-123',
        totalAmount: 90,
        payments: [
          { id: 'p1', userId: 'user-1', amount: 30, isPaid: false, user: {} },
          { id: 'p2', userId: 'user-2', amount: 30, isPaid: false, user: {} },
          { id: 'p3', userId: 'user-3', amount: 30, isPaid: false, user: {} },
        ],
      };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.groupMember.findMany as jest.Mock).mockResolvedValue(mockMembers);
      (prisma.split.create as jest.Mock).mockResolvedValue(mockSplit);

      await createSplit(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(201);
      expect(mockJson).toHaveBeenCalledWith({ split: mockSplit });
    });
  });

  describe('getSplit', () => {
    it('should return split details with summary', async () => {
      mockRequest.params = { id: 'split-123' };

      const mockSplit = {
        id: 'split-123',
        giftId: 'gift-123',
        totalAmount: 100,
        gift: {
          id: 'gift-123',
          birthdayId: 'birthday-123',
          birthday: {
            id: 'birthday-123',
            groupId: 'group-123',
          },
        },
        payments: [
          {
            id: 'payment-1',
            userId: 'user-123',
            amount: 50,
            isPaid: true,
            user: { id: 'user-123', name: 'User 1', email: 'user1@example.com' },
          },
          {
            id: 'payment-2',
            userId: 'user-456',
            amount: 50,
            isPaid: false,
            user: { id: 'user-456', name: 'User 2', email: 'user2@example.com' },
          },
        ],
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      (prisma.split.findUnique as jest.Mock).mockResolvedValue(mockSplit);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);

      await getSplit(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockJson).toHaveBeenCalledWith({
        split: mockSplit,
        summary: {
          totalAmount: 100,
          totalPaid: 50,
          totalPending: 50,
          paidCount: 1,
          pendingCount: 1,
          participantCount: 2,
        },
      });
    });

    it('should return 404 if split not found', async () => {
      mockRequest.params = { id: 'non-existent' };

      (prisma.split.findUnique as jest.Mock).mockResolvedValue(null);

      await getSplit(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Split not found' });
    });

    it('should return 403 if user is not a group member', async () => {
      mockRequest.params = { id: 'split-123' };

      const mockSplit = {
        id: 'split-123',
        giftId: 'gift-123',
        totalAmount: 100,
        gift: {
          id: 'gift-123',
          birthdayId: 'birthday-123',
          birthday: {
            id: 'birthday-123',
            groupId: 'group-123',
          },
        },
        payments: [],
      };

      (prisma.split.findUnique as jest.Mock).mockResolvedValue(mockSplit);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(null);

      await getSplit(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Not a member of this group',
      });
    });
  });

  describe('updatePaymentStatus', () => {
    it('should allow user to mark their own payment as paid', async () => {
      mockRequest.params = {
        splitId: 'split-123',
        paymentUserId: 'user-123',
      };
      mockRequest.body = { isPaid: true };

      const mockSplit = {
        id: 'split-123',
        giftId: 'gift-123',
        totalAmount: 100,
        gift: {
          id: 'gift-123',
          birthdayId: 'birthday-123',
          birthday: {
            id: 'birthday-123',
            groupId: 'group-123',
          },
        },
        payments: [
          {
            id: 'payment-1',
            userId: 'user-123',
            amount: 50,
            isPaid: false,
          },
        ],
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      const mockUpdatedPayment = {
        id: 'payment-1',
        userId: 'user-123',
        amount: 50,
        isPaid: true,
        paidAt: new Date(),
        user: { id: 'user-123', name: 'User 1' },
      };

      (prisma.split.findUnique as jest.Mock).mockResolvedValue(mockSplit);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.splitPayment.update as jest.Mock).mockResolvedValue(mockUpdatedPayment);

      await updatePaymentStatus(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.splitPayment.update).toHaveBeenCalledWith({
        where: { id: 'payment-1' },
        data: {
          isPaid: true,
          paidAt: expect.any(Date),
        },
        include: {
          user: {
            select: { id: true, name: true },
          },
        },
      });
      expect(mockJson).toHaveBeenCalledWith({ payment: mockUpdatedPayment });
    });

    it('should allow admin to update any payment', async () => {
      mockRequest.params = {
        splitId: 'split-123',
        paymentUserId: 'user-456',
      };
      mockRequest.body = { isPaid: true };

      const mockSplit = {
        id: 'split-123',
        giftId: 'gift-123',
        totalAmount: 100,
        gift: {
          id: 'gift-123',
          birthdayId: 'birthday-123',
          birthday: {
            id: 'birthday-123',
            groupId: 'group-123',
          },
        },
        payments: [
          {
            id: 'payment-2',
            userId: 'user-456',
            amount: 50,
            isPaid: false,
          },
        ],
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'admin',
      };

      const mockUpdatedPayment = {
        id: 'payment-2',
        userId: 'user-456',
        amount: 50,
        isPaid: true,
        paidAt: new Date(),
        user: { id: 'user-456', name: 'User 2' },
      };

      (prisma.split.findUnique as jest.Mock).mockResolvedValue(mockSplit);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.splitPayment.update as jest.Mock).mockResolvedValue(mockUpdatedPayment);

      await updatePaymentStatus(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.splitPayment.update).toHaveBeenCalled();
      expect(mockJson).toHaveBeenCalledWith({ payment: mockUpdatedPayment });
    });

    it('should return 403 if non-admin tries to update another user payment', async () => {
      mockRequest.params = {
        splitId: 'split-123',
        paymentUserId: 'user-456',
      };
      mockRequest.body = { isPaid: true };

      const mockSplit = {
        id: 'split-123',
        giftId: 'gift-123',
        totalAmount: 100,
        gift: {
          id: 'gift-123',
          birthdayId: 'birthday-123',
          birthday: {
            id: 'birthday-123',
            groupId: 'group-123',
          },
        },
        payments: [
          {
            id: 'payment-2',
            userId: 'user-456',
            amount: 50,
            isPaid: false,
          },
        ],
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      (prisma.split.findUnique as jest.Mock).mockResolvedValue(mockSplit);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);

      await updatePaymentStatus(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Only admins or payment owners can update payment status',
      });
    });

    it('should return 400 if isPaid field is missing', async () => {
      mockRequest.params = {
        splitId: 'split-123',
        paymentUserId: 'user-123',
      };
      mockRequest.body = {};

      await updatePaymentStatus(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'isPaid field is required',
      });
    });

    it('should return 404 if payment not found for user', async () => {
      mockRequest.params = {
        splitId: 'split-123',
        paymentUserId: 'user-999',
      };
      mockRequest.body = { isPaid: true };

      const mockSplit = {
        id: 'split-123',
        giftId: 'gift-123',
        totalAmount: 100,
        gift: {
          id: 'gift-123',
          birthdayId: 'birthday-123',
          birthday: {
            id: 'birthday-123',
            groupId: 'group-123',
          },
        },
        payments: [
          {
            id: 'payment-1',
            userId: 'user-123',
            amount: 50,
            isPaid: false,
          },
        ],
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'admin',
      };

      (prisma.split.findUnique as jest.Mock).mockResolvedValue(mockSplit);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);

      await updatePaymentStatus(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Payment not found for this user',
      });
    });

    it('should set paidAt to null when marking as unpaid', async () => {
      mockRequest.params = {
        splitId: 'split-123',
        paymentUserId: 'user-123',
      };
      mockRequest.body = { isPaid: false };

      const mockSplit = {
        id: 'split-123',
        giftId: 'gift-123',
        totalAmount: 100,
        gift: {
          id: 'gift-123',
          birthdayId: 'birthday-123',
          birthday: {
            id: 'birthday-123',
            groupId: 'group-123',
          },
        },
        payments: [
          {
            id: 'payment-1',
            userId: 'user-123',
            amount: 50,
            isPaid: true,
            paidAt: new Date(),
          },
        ],
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      const mockUpdatedPayment = {
        id: 'payment-1',
        userId: 'user-123',
        amount: 50,
        isPaid: false,
        paidAt: null,
        user: { id: 'user-123', name: 'User 1' },
      };

      (prisma.split.findUnique as jest.Mock).mockResolvedValue(mockSplit);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.splitPayment.update as jest.Mock).mockResolvedValue(mockUpdatedPayment);

      await updatePaymentStatus(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.splitPayment.update).toHaveBeenCalledWith({
        where: { id: 'payment-1' },
        data: {
          isPaid: false,
          paidAt: null,
        },
        include: {
          user: {
            select: { id: true, name: true },
          },
        },
      });
    });
  });

  describe('getGroupSplitHistory', () => {
    it('should return all splits for a group', async () => {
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
          gifts: [
            {
              id: 'gift-1',
              title: 'Gift 1',
              split: {
                id: 'split-1',
                totalAmount: 100,
                payments: [],
                createdAt: new Date(),
              },
            },
          ],
        },
        {
          id: 'birthday-2',
          groupId: 'group-123',
          friendName: 'Jane',
          date: new Date('2026-04-20'),
          gifts: [
            {
              id: 'gift-2',
              title: 'Gift 2',
              split: {
                id: 'split-2',
                totalAmount: 150,
                payments: [],
                createdAt: new Date(),
              },
            },
          ],
        },
      ];

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.birthday.findMany as jest.Mock).mockResolvedValue(mockBirthdays);

      await getGroupSplitHistory(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockJson).toHaveBeenCalledWith({
        splits: [
          {
            splitId: 'split-1',
            giftTitle: 'Gift 1',
            friendName: 'John',
            birthdayDate: mockBirthdays[0].date,
            totalAmount: 100,
            payments: [],
            createdAt: expect.any(Date),
          },
          {
            splitId: 'split-2',
            giftTitle: 'Gift 2',
            friendName: 'Jane',
            birthdayDate: mockBirthdays[1].date,
            totalAmount: 150,
            payments: [],
            createdAt: expect.any(Date),
          },
        ],
      });
    });

    it('should return 403 if user is not a group member', async () => {
      mockRequest.params = { groupId: 'group-123' };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(null);

      await getGroupSplitHistory(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Not a member of this group',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle database errors gracefully', async () => {
      mockRequest.body = {
        totalAmount: 100,
        participantIds: ['user-123'],
      };
      mockRequest.params = { giftId: 'gift-123' };

      (prisma.gift.findUnique as jest.Mock).mockRejectedValue(
        new Error('Database error')
      );

      await createSplit(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Failed to create split',
      });
    });
  });
});
