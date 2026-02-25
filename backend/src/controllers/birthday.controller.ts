import { Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middleware/auth.middleware';
import prisma from '../config/prisma';

const birthdaySchema = z.object({
  friendName: z.string().min(1),
  date: z.string().datetime(),
  notes: z.string().optional(),
});

export const addBirthday = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const groupId = req.params.groupId;
    const { friendName, date, notes } = birthdaySchema.parse(req.body);

    // Check if user is a member
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId },
      },
    });

    if (!membership) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    const birthday = await prisma.birthday.create({
      data: {
        groupId,
        friendName,
        date: new Date(date),
        notes,
      },
    });

    res.status(201).json({ birthday });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: error.errors });
    }
    console.error('Add birthday error:', error);
    res.status(500).json({ error: 'Failed to add birthday' });
  }
};

export const getGroupBirthdays = async (req: AuthRequest, res: Response) => {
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

    res.json({ birthdays });
  } catch (error) {
    console.error('Get birthdays error:', error);
    res.status(500).json({ error: 'Failed to get birthdays' });
  }
};

export const getBirthday = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const birthdayId = req.params.id;

    const birthday = await prisma.birthday.findUnique({
      where: { id: birthdayId },
    });

    if (!birthday) {
      return res.status(404).json({ error: 'Birthday not found' });
    }

    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId: birthday.groupId },
      },
    });

    if (!membership) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    res.json({ birthday });
  } catch (error) {
    console.error('Get birthday error:', error);
    res.status(500).json({ error: 'Failed to get birthday' });
  }
};

export const updateBirthday = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const birthdayId = req.params.id;
    const { friendName, date, notes } = req.body;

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

    const updatedBirthday = await prisma.birthday.update({
      where: { id: birthdayId },
      data: {
        ...(friendName && { friendName }),
        ...(date && { date: new Date(date) }),
        ...(notes !== undefined && { notes }),
      },
    });

    res.json({ birthday: updatedBirthday });
  } catch (error) {
    console.error('Update birthday error:', error);
    res.status(500).json({ error: 'Failed to update birthday' });
  }
};

export const deleteBirthday = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const birthdayId = req.params.id;

    // Get birthday to check group membership
    const birthday = await prisma.birthday.findUnique({
      where: { id: birthdayId },
    });

    if (!birthday) {
      return res.status(404).json({ error: 'Birthday not found' });
    }

    // Check if user is admin
    const membership = await prisma.groupMember.findUnique({
      where: {
        userId_groupId: { userId, groupId: birthday.groupId },
      },
    });

    if (!membership || membership.role !== 'admin') {
      return res.status(403).json({ error: 'Only group admins can delete birthdays' });
    }

    await prisma.birthday.delete({
      where: { id: birthdayId },
    });

    res.json({ message: 'Birthday deleted successfully' });
  } catch (error) {
    console.error('Delete birthday error:', error);
    res.status(500).json({ error: 'Failed to delete birthday' });
  }
};

export const getCalendar = async (req: AuthRequest, res: Response) => {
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
      orderBy: { date: 'asc' },
    });

    // Format for calendar view
    const calendarData = birthdays.map(b => ({
      id: b.id,
      title: `${b.friendName}'s Birthday`,
      date: b.date,
      friendName: b.friendName,
      notes: b.notes,
    }));

    res.json({ calendar: calendarData });
  } catch (error) {
    console.error('Get calendar error:', error);
    res.status(500).json({ error: 'Failed to get calendar' });
  }
};
