import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  const passwordHash = await bcrypt.hash('test123', 10);

  const user1 = await prisma.user.upsert({
    where: { email: 'testuser1@example.com' },
    update: {},
    create: {
      email: 'testuser1@example.com',
      name: 'Test User 1',
      passwordHash,
    },
  });

  const user2 = await prisma.user.upsert({
    where: { email: 'testuser2@example.com' },
    update: {},
    create: {
      email: 'testuser2@example.com',
      name: 'Test User 2',
      passwordHash,
    },
  });

  console.log(`Created users: ${user1.email}, ${user2.email}`);

  const group = await prisma.friendGroup.create({
    data: {
      name: 'Test Group',
      description: 'A test friend group for development',
      members: {
        create: [
          { userId: user1.id, role: 'admin' },
          { userId: user2.id, role: 'member' },
        ],
      },
    },
  });

  console.log(`Created group: ${group.name} (invite code: ${group.inviteCode})`);

  const now = new Date();
  const birthdays = await Promise.all([
    prisma.birthday.create({
      data: {
        friendName: 'Alice Johnson',
        date: new Date(now.getFullYear(), now.getMonth() + 1, 15),
        notes: 'Loves hiking and photography',
        groupId: group.id,
      },
    }),
    prisma.birthday.create({
      data: {
        friendName: 'Bob Smith',
        date: new Date(now.getFullYear(), now.getMonth() + 2, 8),
        notes: 'Into gaming and sci-fi movies',
        groupId: group.id,
      },
    }),
    prisma.birthday.create({
      data: {
        friendName: 'Carol Williams',
        date: new Date(now.getFullYear(), now.getMonth(), 28),
        notes: 'Enjoys cooking and gardening',
        groupId: group.id,
      },
    }),
  ]);

  console.log(`Created ${birthdays.length} birthdays:`);
  for (const b of birthdays) {
    console.log(`  - ${b.friendName} (${b.date.toISOString().split('T')[0]})`);
  }

  console.log('\nSeed completed successfully!');
  console.log('\nTest credentials:');
  console.log('  testuser1@example.com / test123');
  console.log('  testuser2@example.com / test123');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
