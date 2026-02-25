import { Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middleware/auth.middleware';
import prisma from '../config/prisma';

const createSplitSchema = z.object({
  totalAmount: z.number().min(0),
  participantIds: z.array(z.string()).min(1),
});

export const createSplit = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const giftId = req.params.giftId;
    const { totalAmount, participantIds } = createSplitSchema.parse(req.body);

    // Get gift to check group membership
    const gift = await prisma.gift.findUnique({
      where: { id: giftId },
      include: {
        birthday: true,
        split: true,
      },
    });

    if (!gift) {
      return res.status(404).json({ error: 'Gift not found' });
    }

    if (gift.split) {
      return res.status(400).json({ error: 'Split already exists for this gift' });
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

    // Verify all participants are group members
    const members = await prisma.groupMember.findMany({
      where: {
        groupId: gift.birthday.groupId,
        userId: { in: participantIds },
      },
    });

    if (members.length !== participantIds.length) {
      return res.status(400).json({ error: 'Some participants are not group members' });
    }

    // Calculate split amount per person
    const amountPerPerson = totalAmount / participantIds.length;

    // Create split with payments
    const split = await prisma.split.create({
      data: {
        giftId,
        totalAmount,
        payments: {
          create: participantIds.map(participantId => ({
            userId: participantId,
            amount: amountPerPerson,
            isPaid: false,
          })),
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

    res.status(201).json({ split });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: error.errors });
    }
    console.error('Create split error:', error);
    res.status(500).json({ error: 'Failed to create split' });
  }
};

export const getSplit = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const splitId = req.params.id;

    const split = await prisma.split.findUnique({
      where: { id: splitId },
      include: {
        gift: {
          include: {
            birthday: true,
          },
        },
        payments: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
        },
      },
    });

    if (!split) {
      return res.status(404).json({ error: 'Split not found' });
    }

    // Check if user is a member
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId: split.gift.birthday.groupId },
      },
    });

    if (!membership) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    // Calculate summary
    const totalPaid = split.payments
      .filter(p => p.isPaid)
      .reduce((sum, p) => sum + p.amount, 0);
    const paidCount = split.payments.filter(p => p.isPaid).length;
    const pendingCount = split.payments.filter(p => !p.isPaid).length;

    res.json({
      split,
      summary: {
        totalAmount: split.totalAmount,
        totalPaid,
        totalPending: split.totalAmount - totalPaid,
        paidCount,
        pendingCount,
        participantCount: split.payments.length,
      },
    });
  } catch (error) {
    console.error('Get split error:', error);
    res.status(500).json({ error: 'Failed to get split' });
  }
};

export const updatePaymentStatus = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { splitId, paymentUserId } = req.params;
    const { isPaid } = req.body;

    if (isPaid === undefined) {
      return res.status(400).json({ error: 'isPaid field is required' });
    }

    // Get split to check permissions
    const split = await prisma.split.findUnique({
      where: { id: splitId },
      include: {
        gift: {
          include: {
            birthday: true,
          },
        },
        payments: true,
      },
    });

    if (!split) {
      return res.status(404).json({ error: 'Split not found' });
    }

    // Check if user is a member
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId: split.gift.birthday.groupId },
      },
    });

    if (!membership) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    // Only admin or the payment owner can update payment status
    const canUpdate = membership.role === 'admin' || userId === paymentUserId;
    if (!canUpdate) {
      return res.status(403).json({ error: 'Only admins or payment owners can update payment status' });
    }

    // Find the specific payment
    const payment = split.payments.find(p => p.userId === paymentUserId);
    if (!payment) {
      return res.status(404).json({ error: 'Payment not found for this user' });
    }

    const updatedPayment = await prisma.splitPayment.update({
      where: { id: payment.id },
      data: {
        isPaid,
        paidAt: isPaid ? new Date() : null,
      },
      include: {
        user: {
          select: { id: true, name: true },
        },
      },
    });

    res.json({ payment: updatedPayment });
  } catch (error) {
    console.error('Update payment status error:', error);
    res.status(500).json({ error: 'Failed to update payment status' });
  }
};

export const updateSplit = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const splitId = req.params.id;
    const { totalAmount, participantIds } = req.body;

    // Get split to check permissions
    const split = await prisma.split.findUnique({
      where: { id: splitId },
      include: {
        gift: {
          include: {
            birthday: true,
          },
        },
        payments: true,
      },
    });

    if (!split) {
      return res.status(404).json({ error: 'Split not found' });
    }

    // Check if user is admin
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId: split.gift.birthday.groupId },
      },
    });

    if (!membership || membership.role !== 'admin') {
      return res.status(403).json({ error: 'Only group admins can update splits' });
    }

    // If updating participants or amount, recreate payments
    if (participantIds && Array.isArray(participantIds)) {
      const amount = totalAmount || split.totalAmount;
      const amountPerPerson = amount / participantIds.length;

      // Delete existing payments
      await prisma.splitPayment.deleteMany({
        where: { splitId },
      });

      // Create new payments
      await prisma.splitPayment.createMany({
        data: participantIds.map((participantId: string) => ({
          splitId,
          userId: participantId,
          amount: amountPerPerson,
          isPaid: false,
        })),
      });
    }

    // Update split amount if provided
    const updatedSplit = await prisma.split.update({
      where: { id: splitId },
      data: {
        ...(totalAmount && { totalAmount }),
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

    res.json({ split: updatedSplit });
  } catch (error) {
    console.error('Update split error:', error);
    res.status(500).json({ error: 'Failed to update split' });
  }
};

export const getGroupSplitHistory = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const groupId = req.params.groupId;

    // Check if user is a member
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId },
      },
    });

    if (!membership) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    const birthdays = await prisma.birthday.findMany({
      where: { groupId },
      include: {
        gifts: {
          include: {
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
        },
      },
    });

    // Extract all splits
    const splits = birthdays.flatMap(birthday =>
      birthday.gifts
        .filter(gift => gift.split)
        .map(gift => ({
          splitId: gift.split!.id,
          giftTitle: gift.title,
          friendName: birthday.friendName,
          birthdayDate: birthday.date,
          totalAmount: gift.split!.totalAmount,
          payments: gift.split!.payments,
          createdAt: gift.split!.createdAt,
        }))
    );

    res.json({ splits });
  } catch (error) {
    console.error('Get split history error:', error);
    res.status(500).json({ error: 'Failed to get split history' });
  }
};
