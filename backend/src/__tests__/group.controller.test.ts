import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import {
  createGroup,
  getUserGroups,
  getGroup,
  joinGroup,
  updateGroup,
  leaveGroup,
} from '../controllers/group.controller';
import prisma from '../config/prisma';

jest.mock('../config/prisma', () => ({
  __esModule: true,
  default: {
    friendGroup: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    groupMember: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
  },
}));

describe('Group Controller', () => {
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

  describe('createGroup', () => {
    it('should successfully create a group', async () => {
      const groupData = {
        name: 'Test Friends',
        description: 'A test group',
      };

      mockRequest.body = groupData;

      const mockGroup = {
        id: 'group-123',
        name: groupData.name,
        description: groupData.description,
        inviteCode: 'ABC123',
        members: [
          {
            id: 'member-123',
            userId: 'user-123',
            role: 'admin',
            user: {
              id: 'user-123',
              name: 'Test User',
              email: 'test@example.com',
              avatarUrl: null,
            },
          },
        ],
      };

      (prisma.friendGroup.create as jest.Mock).mockResolvedValue(mockGroup);

      await createGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.friendGroup.create).toHaveBeenCalledWith({
        data: {
          name: groupData.name,
          description: groupData.description,
          members: {
            create: {
              userId: 'user-123',
              role: 'admin',
            },
          },
        },
        include: {
          members: {
            include: {
              user: {
                select: { id: true, name: true, email: true, avatarUrl: true },
              },
            },
          },
        },
      });
      expect(mockStatus).toHaveBeenCalledWith(201);
      expect(mockJson).toHaveBeenCalledWith({ group: mockGroup });
    });

    it('should return 401 if user is not authenticated', async () => {
      mockRequest.userId = undefined;

      await createGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Unauthorized' });
    });

    it('should return 400 for empty group name', async () => {
      mockRequest.body = {
        name: '',
        description: 'Test',
      };

      await createGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Validation error',
        })
      );
    });

    it('should create group without description', async () => {
      mockRequest.body = {
        name: 'Test Group',
      };

      const mockGroup = {
        id: 'group-123',
        name: 'Test Group',
        description: null,
        inviteCode: 'ABC123',
        members: [],
      };

      (prisma.friendGroup.create as jest.Mock).mockResolvedValue(mockGroup);

      await createGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.friendGroup.create).toHaveBeenCalled();
      expect(mockStatus).toHaveBeenCalledWith(201);
    });
  });

  describe('getUserGroups', () => {
    it('should return all groups for a user', async () => {
      const mockMemberships = [
        {
          id: 'member-1',
          userId: 'user-123',
          role: 'admin',
          group: {
            id: 'group-1',
            name: 'Group 1',
            inviteCode: 'ABC123',
            members: [],
            birthdays: [],
          },
        },
        {
          id: 'member-2',
          userId: 'user-123',
          role: 'member',
          group: {
            id: 'group-2',
            name: 'Group 2',
            inviteCode: 'DEF456',
            members: [],
            birthdays: [],
          },
        },
      ];

      (prisma.groupMember.findMany as jest.Mock).mockResolvedValue(mockMemberships);

      await getUserGroups(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.groupMember.findMany).toHaveBeenCalledWith({
        where: { userId: 'user-123' },
        include: {
          group: {
            include: {
              members: {
                include: {
                  user: {
                    select: { id: true, name: true, email: true, avatarUrl: true },
                  },
                },
              },
              birthdays: {
                orderBy: { date: 'asc' },
              },
            },
          },
        },
      });
      expect(mockJson).toHaveBeenCalledWith({
        groups: [
          { ...mockMemberships[0].group, memberRole: 'admin' },
          { ...mockMemberships[1].group, memberRole: 'member' },
        ],
      });
    });

    it('should return empty array if user has no groups', async () => {
      (prisma.groupMember.findMany as jest.Mock).mockResolvedValue([]);

      await getUserGroups(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockJson).toHaveBeenCalledWith({ groups: [] });
    });

    it('should return 401 if user is not authenticated', async () => {
      mockRequest.userId = undefined;

      await getUserGroups(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Unauthorized' });
    });
  });

  describe('getGroup', () => {
    it('should return group details for a member', async () => {
      mockRequest.params = { id: 'group-123' };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      const mockGroup = {
        id: 'group-123',
        name: 'Test Group',
        inviteCode: 'ABC123',
        members: [
          {
            id: 'member-1',
            userId: 'user-123',
            role: 'member',
            user: {
              id: 'user-123',
              name: 'Test User',
              email: 'test@example.com',
              avatarUrl: null,
            },
          },
        ],
        birthdays: [],
      };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.friendGroup.findUnique as jest.Mock).mockResolvedValue(mockGroup);

      await getGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.friendGroup.findUnique).toHaveBeenCalledWith({
        where: { id: 'group-123' },
        include: expect.any(Object),
      });
      expect(mockJson).toHaveBeenCalledWith({
        group: mockGroup,
        memberRole: 'member',
      });
    });

    it('should return 403 if user is not a member', async () => {
      mockRequest.params = { id: 'group-123' };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(null);

      await getGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Not a member of this group',
      });
    });

    it('should return 404 if group not found', async () => {
      mockRequest.params = { id: 'non-existent' };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'non-existent',
        role: 'member',
      };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.friendGroup.findUnique as jest.Mock).mockResolvedValue(null);

      await getGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Group not found' });
    });
  });

  describe('joinGroup', () => {
    it('should successfully join a group with valid invite code', async () => {
      mockRequest.body = { inviteCode: 'ABC123' };

      const mockGroup = {
        id: 'group-123',
        name: 'Test Group',
        inviteCode: 'ABC123',
      };

      const mockMembership = {
        id: 'member-123',
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
        group: {
          ...mockGroup,
          members: [],
        },
      };

      (prisma.friendGroup.findUnique as jest.Mock).mockResolvedValue(mockGroup);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.groupMember.create as jest.Mock).mockResolvedValue(mockMembership);

      await joinGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.friendGroup.findUnique).toHaveBeenCalledWith({
        where: { inviteCode: 'ABC123' },
      });
      expect(prisma.groupMember.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-123',
          groupId: 'group-123',
          role: 'member',
        },
        include: expect.any(Object),
      });
      expect(mockStatus).toHaveBeenCalledWith(201);
      expect(mockJson).toHaveBeenCalledWith({ group: mockMembership.group });
    });

    it('should return 400 if invite code is missing', async () => {
      mockRequest.body = {};

      await joinGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Invite code required' });
    });

    it('should return 404 for invalid invite code', async () => {
      mockRequest.body = { inviteCode: 'INVALID' };

      (prisma.friendGroup.findUnique as jest.Mock).mockResolvedValue(null);

      await joinGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({ error: 'Invalid invite code' });
    });

    it('should return 400 if already a member', async () => {
      mockRequest.body = { inviteCode: 'ABC123' };

      const mockGroup = {
        id: 'group-123',
        name: 'Test Group',
        inviteCode: 'ABC123',
      };

      const existingMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      (prisma.friendGroup.findUnique as jest.Mock).mockResolvedValue(mockGroup);
      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(existingMembership);

      await joinGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Already a member of this group',
      });
    });
  });

  describe('updateGroup', () => {
    it('should allow admin to update group', async () => {
      mockRequest.params = { id: 'group-123' };
      mockRequest.body = {
        name: 'Updated Group Name',
        description: 'Updated description',
      };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'admin',
      };

      const mockUpdatedGroup = {
        id: 'group-123',
        name: 'Updated Group Name',
        description: 'Updated description',
        inviteCode: 'ABC123',
        members: [],
      };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.friendGroup.update as jest.Mock).mockResolvedValue(mockUpdatedGroup);

      await updateGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.friendGroup.update).toHaveBeenCalledWith({
        where: { id: 'group-123' },
        data: {
          name: 'Updated Group Name',
          description: 'Updated description',
        },
        include: expect.any(Object),
      });
      expect(mockJson).toHaveBeenCalledWith({ group: mockUpdatedGroup });
    });

    it('should return 403 if user is not an admin', async () => {
      mockRequest.params = { id: 'group-123' };
      mockRequest.body = { name: 'Updated Name' };

      const mockMembership = {
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);

      await updateGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Only group admins can update group details',
      });
    });

    it('should return 403 if user is not a member', async () => {
      mockRequest.params = { id: 'group-123' };
      mockRequest.body = { name: 'Updated Name' };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(null);

      await updateGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Only group admins can update group details',
      });
    });
  });

  describe('leaveGroup', () => {
    it('should allow member to leave group', async () => {
      mockRequest.params = { id: 'group-123' };

      const mockMembership = {
        id: 'member-123',
        userId: 'user-123',
        groupId: 'group-123',
        role: 'member',
      };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.groupMember.delete as jest.Mock).mockResolvedValue(mockMembership);

      await leaveGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.groupMember.delete).toHaveBeenCalledWith({
        where: { id: 'member-123' },
      });
      expect(mockJson).toHaveBeenCalledWith({
        message: 'Successfully left group',
      });
    });

    it('should allow admin to leave if not the last admin', async () => {
      mockRequest.params = { id: 'group-123' };

      const mockMembership = {
        id: 'member-123',
        userId: 'user-123',
        groupId: 'group-123',
        role: 'admin',
      };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.groupMember.count as jest.Mock).mockResolvedValue(2);
      (prisma.groupMember.delete as jest.Mock).mockResolvedValue(mockMembership);

      await leaveGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(prisma.groupMember.count).toHaveBeenCalledWith({
        where: { groupId: 'group-123', role: 'admin' },
      });
      expect(prisma.groupMember.delete).toHaveBeenCalled();
      expect(mockJson).toHaveBeenCalledWith({
        message: 'Successfully left group',
      });
    });

    it('should return 400 if last admin tries to leave', async () => {
      mockRequest.params = { id: 'group-123' };

      const mockMembership = {
        id: 'member-123',
        userId: 'user-123',
        groupId: 'group-123',
        role: 'admin',
      };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(mockMembership);
      (prisma.groupMember.count as jest.Mock).mockResolvedValue(1);

      await leaveGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Cannot leave: you are the last admin. Delete the group or promote another member first.',
      });
    });

    it('should return 404 if user is not a member', async () => {
      mockRequest.params = { id: 'group-123' };

      (prisma.groupMember.findUnique as jest.Mock).mockResolvedValue(null);

      await leaveGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Not a member of this group',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle database errors gracefully during group creation', async () => {
      mockRequest.body = {
        name: 'Test Group',
      };

      (prisma.friendGroup.create as jest.Mock).mockRejectedValue(
        new Error('Database error')
      );

      await createGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Failed to create group',
      });
    });

    it('should handle database errors gracefully during join', async () => {
      mockRequest.body = { inviteCode: 'ABC123' };

      (prisma.friendGroup.findUnique as jest.Mock).mockRejectedValue(
        new Error('Database error')
      );

      await joinGroup(mockRequest as AuthRequest, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith({
        error: 'Failed to join group',
      });
    });
  });
});
