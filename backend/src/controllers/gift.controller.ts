import { Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middleware/auth.middleware';
import prisma from '../config/prisma';
import aiService from '../services/ai.service';

const questionnaireSchema = z.object({
  age: z.number().optional(),
  interests: z.string().min(1),
  budgetMin: z.number().min(0),
  budgetMax: z.number().min(0),
  giftType: z.string(),
  pastGifts: z.string().optional(),
});

const customGiftSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  price: z.number().min(0).optional(),
});

export const generateGiftSuggestions = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const birthdayId = req.params.birthdayId;
    const questionnaire = questionnaireSchema.parse(req.body);

    // Get birthday to check group membership
    const birthday = await prisma.birthday.findUnique({
      where: { id: birthdayId },
      include: { group: true },
    });

    if (!birthday) {
      return res.status(404).json({ error: 'Birthday not found' });
    }

    // Check if user is a member
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId: birthday.groupId },
      },
    });

    if (!membership) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    // Generate AI suggestions
    const suggestions = await aiService.generateGiftSuggestions(questionnaire);

    // Save suggestions to database
    const gifts = await Promise.all(
      suggestions.map(suggestion =>
        prisma.gift.create({
          data: {
            birthdayId,
            title: suggestion.title,
            description: suggestion.description,
            price: suggestion.price,
            source: 'ai',
            aiReasoning: suggestion.reasoning,
          },
        })
      )
    );

    res.status(201).json({ gifts });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: error.errors });
    }
    console.error('Generate gifts error:', error);
    res.status(500).json({ error: 'Failed to generate gift suggestions' });
  }
};

export const addCustomGift = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const birthdayId = req.params.birthdayId;
    const { title, description, price } = customGiftSchema.parse(req.body);

    // Get birthday to check group membership
    const birthday = await prisma.birthday.findUnique({
      where: { id: birthdayId },
    });

    if (!birthday) {
      return res.status(404).json({ error: 'Birthday not found' });
    }

    // Check if user is a member
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId: birthday.groupId },
      },
    });

    if (!membership) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    const gift = await prisma.gift.create({
      data: {
        birthdayId,
        title,
        description,
        price,
        source: 'custom',
        createdById: userId,
      },
      include: {
        createdBy: {
          select: { id: true, name: true },
        },
      },
    });

    res.status(201).json({ gift });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: error.errors });
    }
    console.error('Add custom gift error:', error);
    res.status(500).json({ error: 'Failed to add custom gift' });
  }
};

export const getBirthdayGifts = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const birthdayId = req.params.birthdayId;

    // Get birthday to check group membership
    const birthday = await prisma.birthday.findUnique({
      where: { id: birthdayId },
    });

    if (!birthday) {
      return res.status(404).json({ error: 'Birthday not found' });
    }

    // Check if user is a member
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId: birthday.groupId },
      },
    });

    if (!membership) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    const gifts = await prisma.gift.findMany({
      where: { birthdayId },
      include: {
        votes: {
          include: {
            user: {
              select: { id: true, name: true },
            },
          },
        },
        createdBy: {
          select: { id: true, name: true },
        },
        split: {
          include: {
            payments: {
              include: {
                user: {
                  select: { id: true, name: true },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Add vote count to each gift
    const giftsWithVoteCounts = gifts.map(gift => ({
      ...gift,
      voteCount: gift.votes.length,
      userHasVoted: gift.votes.some(v => v.userId === userId),
    }));

    res.json({ gifts: giftsWithVoteCounts });
  } catch (error) {
    console.error('Get birthday gifts error:', error);
    res.status(500).json({ error: 'Failed to get gifts' });
  }
};

export const voteForGift = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const giftId = req.params.id;

    // Get gift to check group membership
    const gift = await prisma.gift.findUnique({
      where: { id: giftId },
      include: {
        birthday: true,
      },
    });

    if (!gift) {
      return res.status(404).json({ error: 'Gift not found' });
    }

    if (gift.votingClosed) {
      return res.status(400).json({ error: 'Voting is closed for this gift' });
    }

    // Check if user is a member
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId: gift.birthday.groupId },
      },
    });

    if (!membership) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    // Check if already voted
    const existingVote = await prisma.vote.findUnique({
      where: {
        userId_giftId: { userId, giftId },
      },
    });

    if (existingVote) {
      return res.status(400).json({ error: 'You have already voted for this gift' });
    }

    const vote = await prisma.vote.create({
      data: {
        userId,
        giftId,
      },
    });

    // Get updated vote count
    const voteCount = await prisma.vote.count({
      where: { giftId },
    });

    res.status(201).json({ vote, voteCount });
  } catch (error) {
    console.error('Vote for gift error:', error);
    res.status(500).json({ error: 'Failed to vote for gift' });
  }
};

export const removeVote = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const giftId = req.params.id;

    // Get gift to check voting status
    const gift = await prisma.gift.findUnique({
      where: { id: giftId },
    });

    if (!gift) {
      return res.status(404).json({ error: 'Gift not found' });
    }

    if (gift.votingClosed) {
      return res.status(400).json({ error: 'Voting is closed, cannot remove vote' });
    }

    const vote = await prisma.vote.findUnique({
      where: {
        userId_giftId: { userId, giftId },
      },
    });

    if (!vote) {
      return res.status(404).json({ error: 'Vote not found' });
    }

    await prisma.vote.delete({
      where: { id: vote.id },
    });

    const voteCount = await prisma.vote.count({
      where: { giftId },
    });

    res.json({ message: 'Vote removed', voteCount });
  } catch (error) {
    console.error('Remove vote error:', error);
    res.status(500).json({ error: 'Failed to remove vote' });
  }
};

export const getVotingResults = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const birthdayId = req.params.birthdayId;

    // Get birthday to check group membership
    const birthday = await prisma.birthday.findUnique({
      where: { id: birthdayId },
    });

    if (!birthday) {
      return res.status(404).json({ error: 'Birthday not found' });
    }

    // Check if user is a member
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId: birthday.groupId },
      },
    });

    if (!membership) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    const gifts = await prisma.gift.findMany({
      where: { birthdayId },
      include: {
        votes: {
          include: {
            user: {
              select: { id: true, name: true },
            },
          },
        },
      },
    });

    // Sort by vote count
    const results = gifts
      .map(gift => ({
        id: gift.id,
        title: gift.title,
        description: gift.description,
        price: gift.price,
        voteCount: gift.votes.length,
        votes: gift.votes,
      }))
      .sort((a, b) => b.voteCount - a.voteCount);

    res.json({ results });
  } catch (error) {
    console.error('Get voting results error:', error);
    res.status(500).json({ error: 'Failed to get voting results' });
  }
};

export const updateGift = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const giftId = req.params.id;
    const { title, description, price, votingDeadline, votingClosed } = req.body;

    // Get gift to check permissions
    const gift = await prisma.gift.findUnique({
      where: { id: giftId },
      include: {
        birthday: true,
      },
    });

    if (!gift) {
      return res.status(404).json({ error: 'Gift not found' });
    }

    // Check if user is admin or gift creator
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId: gift.birthday.groupId },
      },
    });

    if (!membership) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    const canEdit = membership.role === 'admin' || gift.createdById === userId;
    if (!canEdit) {
      return res.status(403).json({ error: 'Only admins or gift creators can edit gifts' });
    }

    const updatedGift = await prisma.gift.update({
      where: { id: giftId },
      data: {
        ...(title && { title }),
        ...(description !== undefined && { description }),
        ...(price !== undefined && { price }),
        ...(votingDeadline && { votingDeadline: new Date(votingDeadline) }),
        ...(votingClosed !== undefined && { votingClosed }),
      },
    });

    res.json({ gift: updatedGift });
  } catch (error) {
    console.error('Update gift error:', error);
    res.status(500).json({ error: 'Failed to update gift' });
  }
};

export const deleteGift = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const giftId = req.params.id;

    // Get gift to check permissions
    const gift = await prisma.gift.findUnique({
      where: { id: giftId },
      include: {
        birthday: true,
      },
    });

    if (!gift) {
      return res.status(404).json({ error: 'Gift not found' });
    }

    // Check if user is admin or gift creator
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId: gift.birthday.groupId },
      },
    });

    if (!membership) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    const canDelete = membership.role === 'admin' || gift.createdById === userId;
    if (!canDelete) {
      return res.status(403).json({ error: 'Only admins or gift creators can delete gifts' });
    }

    await prisma.gift.delete({
      where: { id: giftId },
    });

    res.json({ message: 'Gift deleted successfully' });
  } catch (error) {
    console.error('Delete gift error:', error);
    res.status(500).json({ error: 'Failed to delete gift' });
  }
};
