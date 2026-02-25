import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import {
  generateGiftSuggestions,
  addCustomGift,
  getBirthdayGifts,
  voteForGift,
  removeVote,
  getVotingResults,
  updateGift,
  deleteGift,
} from '../controllers/gift.controller';
import prisma from '../config/prisma';
import aiService from '../services/ai.service';

jest.mock('../config/prisma', () => ({
  __esModule: true,
  default: {
    groupMember: {
      findUnique: jest.fn(),
    },
    birthday: {
      findUnique: jest.fn(),
    },
    gift: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    vote: {
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
  },
}));

jest.mock('../services/ai.service', () => ({
  __esModule: true,
  default: {
    generateGiftSuggestions: jest.fn(),
  },
}));

describe('Gift Controller', () => {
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

  describe('generateGiftSuggestions', () => {
    it('should successfully generate AI gift suggestions', async () => {
      const questionnaire = {
        age: 25,
        interests: 'gaming, coffee',
        budgetMin: 20,
        budgetMax: 50,
        giftType: 'practical',
        pastGifts: 'mug',
      };

      mockRequest.body = questionnaire;
      mockRequest.params = { birthdayId: 'birthday-123' };

      const mockBirthday = {
        id: 'birthday-123',
        groupId: 'group-123',
        friendName: 'John',
        date: new Date('2026-03-15'),
        group: { id: 'group-123', name: 'Friends' },
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      const mockSuggestions = [
        {
          title: 'Gaming Mouse',
          description: 'High-quality gaming mouse',
          price: 45,
          reasoning: 'Perfect for gaming enthusiast',
        },
        {
          title: 'Coffee Maker',
          description: 'Premium coffee maker',
          price: 50,
          reasoning: 'Great for coffee lovers',
        },
      ];

      const mockGifts = mockSuggestions.map((s, i) => ({
        id: `gift-${i}`,
        birthdayId: 'birthday-123',
        ...s,
        source: 'ai',
        aiReasoning: s.reasoning,
      }));

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(mockBirthday);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (aiService.generateGiftSuggestions as jest.Mock).mockResolvedValue(mockSuggestions);
      (prisma.gift.create as jest.Mock)
        .mockResolvedValueOnce(mockGifts[0])
        .mockResolvedValueOnce(mockGifts[1]);

      await generateGiftSuggestions(mockRequest as AuthRequest, mockResponse as Response);

      expect(aiService.generateGiftSuggestions).toHaveBeenCalledWith(questionnaire);
      expect(prisma.gift.create).toHaveBeenCalledTimes(2);
      expect(mockStatus).toHaveBeenCalledWith(201);
      expect(mockJson).toHaveBeenCalledWith({ gifts: mockGifts });
    });

    it('should return 401 if user is not authenticated', async () => {
      mockRequest.userId = undefined;

      await generateGiftSuggestions(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Unauthorized' });
    });

    it('should return 404 if birthday not found', async () => {
      mockRequest.body = {
        interests: 'gaming',
        budgetMin: 20,
        budgetMax: 50,
        giftType: 'practical',
      };
      mockRequest.params = { birthdayId: 'non-existent' };

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(null);

      await generateGiftSuggestions(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Birthday not found' });
    });

    it('should return 403 if user is not a group member', async () => {
      mockRequest.body = {
        interests: 'gaming',
        budgetMin: 20,
        budgetMax: 50,
        giftType: 'practical',
      };
      mockRequest.params = { birthdayId: 'birthday-123' };

      const mockBirthday = {
        id: 'birthday-123',
        groupId: 'group-123',
        friendName: 'John',
        group: { id: 'group-123' },
      };

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(mockBirthday);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(null);

      await generateGiftSuggestions(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Not a member of this group',
      });
    });

    it('should return 400 for invalid questionnaire data', async () => {
      mockRequest.body = {
        interests: '',
        budgetMin: -10,
        budgetMax: 50,
        giftType: 'practical',
      };
      mockRequest.params = { birthdayId: 'birthday-123' };

      await generateGiftSuggestions(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Validation error',
        })
      );
    });
  });

  describe('addCustomGift', () => {
    it('should successfully add a custom gift', async () => {
      const giftData = {
        title: 'Custom Keyboard',
        description: 'Mechanical keyboard',
        price: 100,
      };

      mockRequest.body = giftData;
      mockRequest.params = { birthdayId: 'birthday-123' };

      const mockBirthday = {
        id: 'birthday-123',
        groupId: 'group-123',
        friendName: 'John',
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        ...giftData,
        source: 'custom',
        createdById: 'user-123',
        createdBy: { id: 'user-123', name: 'Test User' },
      };

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(mockBirthday);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.gift.create as jest.Mock).mockResolvedValue(mockGift);

      await addCustomGift(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.gift.create).toHaveBeenCalledWith({
        data: {
          birthdayId: 'birthday-123',
          title: giftData.title,
          description: giftData.description,
          price: giftData.price,
          source: 'custom',
          createdById: 'user-123',
        },
        include: {
          createdBy: {
            select: { id: true, name: true },
          },
        },
      });
      expect(mockStatus).toHaveBeenCalledWith(201);
      expect(mockJson).toHaveBeenCalledWith({ gift: mockGift });
    });

    it('should return 400 for empty title', async () => {
      mockRequest.body = {
        title: '',
        description: 'Test',
      };
      mockRequest.params = { birthdayId: 'birthday-123' };

      await addCustomGift(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Validation error',
        })
      );
    });

    it('should return 400 for negative price', async () => {
      mockRequest.body = {
        title: 'Test Gift',
        price: -10,
      };
      mockRequest.params = { birthdayId: 'birthday-123' };

      await addCustomGift(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Validation error',
        })
      );
    });
  });

  describe('getBirthdayGifts', () => {
    it('should return all gifts for a birthday with vote counts', async () => {
      mockRequest.params = { birthdayId: 'birthday-123' };

      const mockBirthday = {
        id: 'birthday-123',
        groupId: 'group-123',
        friendName: 'John',
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      const mockGifts = [
        {
          id: 'gift-1',
          birthdayId: 'birthday-123',
          title: 'Gift 1',
          votes: [
            { id: 'vote-1', userId: 'user-123', user: { id: 'user-123', name: 'User 1' } },
            { id: 'vote-2', userId: 'user-456', user: { id: 'user-456', name: 'User 2' } },
          ],
          createdBy: { id: 'user-123', name: 'User 1' },
          split: null,
          createdAt: new Date(),
        },
        {
          id: 'gift-2',
          birthdayId: 'birthday-123',
          title: 'Gift 2',
          votes: [],
          createdBy: { id: 'user-456', name: 'User 2' },
          split: null,
          createdAt: new Date(),
        },
      ];

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(mockBirthday);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.gift.findMany as jest.Mock).mockResolvedValue(mockGifts);

      await getBirthdayGifts(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockJson).toHaveBeenCalledWith({
        gifts: [
          { ...mockGifts[0], voteCount: 2, userHasVoted: true },
          { ...mockGifts[1], voteCount: 0, userHasVoted: false },
        ],
      });
    });

    it('should return 404 if birthday not found', async () => {
      mockRequest.params = { birthdayId: 'non-existent' };

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(null);

      await getBirthdayGifts(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Birthday not found' });
    });
  });

  describe('voteForGift', () => {
    it('should successfully vote for a gift', async () => {
      mockRequest.params = { id: 'gift-123' };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        votingClosed: false,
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

      const mockVote = {
        id: 'vote-123',
        userId: 'user-123',
        giftId: 'gift-123',
      };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.vote.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.vote.create as jest.Mock).mockResolvedValue(mockVote);
      (prisma.vote.count as jest.Mock).mockResolvedValue(1);

      await voteForGift(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.vote.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-123',
          giftId: 'gift-123',
        },
      });
      expect(mockStatus).toHaveBeenCalledWith(201);
      expect(mockJson).toHaveBeenCalledWith({ vote: mockVote, voteCount: 1 });
    });

    it('should return 400 if already voted', async () => {
      mockRequest.params = { id: 'gift-123' };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        votingClosed: false,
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

      const existingVote = {
        id: 'vote-123',
        userId: 'user-123',
        giftId: 'gift-123',
      };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.vote.findUnique as jest.Mock).mockResolvedValue(existingVote);

      await voteForGift(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'You have already voted for this gift',
      });
    });

    it('should return 400 if voting is closed', async () => {
      mockRequest.params = { id: 'gift-123' };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        votingClosed: true,
        birthday: {
          id: 'birthday-123',
          groupId: 'group-123',
        },
      };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);

      await voteForGift(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Voting is closed for this gift',
      });
    });

    it('should return 404 if gift not found', async () => {
      mockRequest.params = { id: 'non-existent' };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(null);

      await voteForGift(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Gift not found' });
    });
  });

  describe('removeVote', () => {
    it('should successfully remove a vote', async () => {
      mockRequest.params = { id: 'gift-123' };

      const mockGift = {
        id: 'gift-123',
        votingClosed: false,
      };

      const mockVote = {
        id: 'vote-123',
        userId: 'user-123',
        giftId: 'gift-123',
      };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);
      (prisma.vote.findUnique as jest.Mock).mockResolvedValue(mockVote);
      (prisma.vote.delete as jest.Mock).mockResolvedValue(mockVote);
      (prisma.vote.count as jest.Mock).mockResolvedValue(0);

      await removeVote(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.vote.delete).toHaveBeenCalledWith({
        where: { id: 'vote-123' },
      });
      expect(mockJson).toHaveBeenCalledWith({
        message: 'Vote removed',
        voteCount: 0,
      });
    });

    it('should return 400 if voting is closed', async () => {
      mockRequest.params = { id: 'gift-123' };

      const mockGift = {
        id: 'gift-123',
        votingClosed: true,
      };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);

      await removeVote(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Voting is closed, cannot remove vote',
      });
    });

    it('should return 404 if vote not found', async () => {
      mockRequest.params = { id: 'gift-123' };

      const mockGift = {
        id: 'gift-123',
        votingClosed: false,
      };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);
      (prisma.vote.findUnique as jest.Mock).mockResolvedValue(null);

      await removeVote(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Vote not found' });
    });
  });

  describe('getVotingResults', () => {
    it('should return gifts sorted by vote count', async () => {
      mockRequest.params = { birthdayId: 'birthday-123' };

      const mockBirthday = {
        id: 'birthday-123',
        groupId: 'group-123',
        friendName: 'John',
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      const mockGifts = [
        {
          id: 'gift-1',
          title: 'Gift 1',
          description: 'Description 1',
          price: 50,
          votes: [{ id: 'v1', user: { id: 'u1', name: 'User 1' } }],
        },
        {
          id: 'gift-2',
          title: 'Gift 2',
          description: 'Description 2',
          price: 60,
          votes: [
            { id: 'v2', user: { id: 'u1', name: 'User 1' } },
            { id: 'v3', user: { id: 'u2', name: 'User 2' } },
          ],
        },
        {
          id: 'gift-3',
          title: 'Gift 3',
          description: 'Description 3',
          price: 40,
          votes: [],
        },
      ];

      (prisma.birthday.findUnique as jest.Mock).mockResolvedValue(mockBirthday);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.gift.findMany as jest.Mock).mockResolvedValue(mockGifts);

      await getVotingResults(mockRequest as AuthRequest, mockResponse as Response);

      const results = mockJson.mock.calls[0][0].results;
      expect(results[0].voteCount).toBe(2);
      expect(results[1].voteCount).toBe(1);
      expect(results[2].voteCount).toBe(0);
    });
  });

  describe('updateGift', () => {
    it('should allow admin to update gift', async () => {
      mockRequest.params = { id: 'gift-123' };
      mockRequest.body = {
        title: 'Updated Gift',
        price: 75,
      };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        createdById: 'other-user',
        birthday: {
          id: 'birthday-123',
          groupId: 'group-123',
        },
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'admin',
      };

      const mockUpdatedGift = {
        ...mockGift,
        title: 'Updated Gift',
        price: 75,
      };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.gift.update as jest.Mock).mockResolvedValue(mockUpdatedGift);

      await updateGift(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.gift.update).toHaveBeenCalled();
      expect(mockJson).toHaveBeenCalledWith({ gift: mockUpdatedGift });
    });

    it('should allow creator to update their own gift', async () => {
      mockRequest.params = { id: 'gift-123' };
      mockRequest.body = { title: 'Updated Gift' };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        createdById: 'user-123',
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

      const mockUpdatedGift = {
        ...mockGift,
        title: 'Updated Gift',
      };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.gift.update as jest.Mock).mockResolvedValue(mockUpdatedGift);

      await updateGift(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.gift.update).toHaveBeenCalled();
      expect(mockJson).toHaveBeenCalledWith({ gift: mockUpdatedGift });
    });

    it('should return 403 if user is not admin or creator', async () => {
      mockRequest.params = { id: 'gift-123' };
      mockRequest.body = { title: 'Updated Gift' };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        createdById: 'other-user',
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

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);

      await updateGift(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Only admins or gift creators can edit gifts',
      });
    });
  });

  describe('deleteGift', () => {
    it('should allow admin to delete gift', async () => {
      mockRequest.params = { id: 'gift-123' };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        createdById: 'other-user',
        birthday: {
          id: 'birthday-123',
          groupId: 'group-123',
        },
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'admin',
      };

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.gift.delete as jest.Mock).mockResolvedValue(mockGift);

      await deleteGift(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.gift.delete).toHaveBeenCalledWith({
        where: { id: 'gift-123' },
      });
      expect(mockJson).toHaveBeenCalledWith({
        message: 'Gift deleted successfully',
      });
    });

    it('should return 403 if user is not admin or creator', async () => {
      mockRequest.params = { id: 'gift-123' };

      const mockGift = {
        id: 'gift-123',
        birthdayId: 'birthday-123',
        createdById: 'other-user',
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

      (prisma.gift.findUnique as jest.Mock).mockResolvedValue(mockGift);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);

      await deleteGift(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Only admins or gift creators can delete gifts',
      });
    });
  });
});
