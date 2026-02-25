# 🎁 Gift Decision App

A collaborative web application for friend groups to manage birthdays, decide on gifts through voting, and split costs fairly. Built with React, Node.js, PostgreSQL, and AI-powered gift suggestions.

## Features

### MVP (P0) Features ✅
- ✅ **User Authentication** - Register/login with email and password
- ✅ **Friend Group Management** - Create groups, invite members, share invite codes
- ✅ **Birthday Calendar** - Add birthdays, view calendar, track upcoming events
- ✅ **AI-Powered Gift Suggestions** - Questionnaire-based gift recommendations
- ✅ **Democratic Voting System** - Multi-vote on gift ideas, see real-time results
- ✅ **Automatic Cost Splitting** - Calculate per-person amounts, track payments

## Tech Stack

### Frontend
- **Framework:** React 18 + TypeScript + Vite
- **Routing:** React Router v6
- **State Management:** Zustand
- **Styling:** Tailwind CSS
- **HTTP Client:** Axios
- **Form Handling:** React Hook Form + Zod (validation)

### Backend
- **Framework:** Node.js + Express + TypeScript
- **Database:** PostgreSQL with Prisma ORM
- **Authentication:** JWT + bcrypt
- **AI Integration:** OpenAI API (with mock fallback)
- **Validation:** Zod schemas

## Project Structure

```
gift-decision-app/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma          # Database schema
│   ├── src/
│   │   ├── config/
│   │   │   └── prisma.ts          # Prisma client config
│   │   ├── controllers/
│   │   │   ├── auth.controller.ts
│   │   │   ├── group.controller.ts
│   │   │   ├── birthday.controller.ts
│   │   │   ├── gift.controller.ts
│   │   │   └── split.controller.ts
│   │   ├── middleware/
│   │   │   └── auth.middleware.ts # JWT authentication
│   │   ├── routes/
│   │   │   ├── auth.routes.ts
│   │   │   ├── group.routes.ts
│   │   │   ├── birthday.routes.ts
│   │   │   ├── gift.routes.ts
│   │   │   └── split.routes.ts
│   │   ├── services/
│   │   │   └── ai.service.ts      # AI gift generation
│   │   └── index.ts               # Main server file
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
│
└── frontend/
    ├── src/
    │   ├── pages/
    │   │   ├── LoginPage.tsx
    │   │   ├── RegisterPage.tsx
    │   │   ├── DashboardPage.tsx
    │   │   ├── GroupPage.tsx
    │   │   ├── BirthdayPage.tsx
    │   │   └── CalendarPage.tsx
    │   ├── services/
    │   │   └── api.ts             # API client
    │   ├── stores/
    │   │   └── authStore.ts       # Zustand auth state
    │   ├── types/
    │   │   └── index.ts           # TypeScript types
    │   ├── App.tsx
    │   ├── main.tsx
    │   └── index.css
    ├── package.json
    └── tailwind.config.js
```

## Installation & Setup

### Prerequisites
- Node.js 18+ and npm
- PostgreSQL 14+
- OpenAI API key (optional, has mock fallback)

### 1. Clone and Navigate
```bash
cd gift-decision-app
```

### 2. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your database URL and secrets
# Required:
#   DATABASE_URL="postgresql://user:password@localhost:5432/giftdecision"
#   JWT_SECRET="your-secret-key"
# Optional:
#   OPENAI_API_KEY="sk-..." (for real AI suggestions)

# Generate Prisma client
npx prisma generate

# Run database migrations (creates tables)
npx prisma migrate dev --name init

# Start development server
npm run dev
```

Backend will run on `http://localhost:3000`

### 3. Frontend Setup

```bash
cd ../frontend

# Install dependencies
npm install

# Configure API URL (optional)
# Create .env file if backend is not on localhost:3000
echo "VITE_API_URL=http://localhost:3000/api" > .env

# Start development server
npm run dev
```

Frontend will run on `http://localhost:5173`

## Usage Guide

### 1. Create an Account
1. Navigate to `http://localhost:5173`
2. Click "Sign up"
3. Enter your name, email, and password
4. You'll be automatically logged in

### 2. Create a Friend Group
1. On the dashboard, click "+ Create New Group"
2. Enter a group name (e.g., "College Friends")
3. Copy the **invite code** displayed in the group
4. Share this code with friends to invite them

### 3. Join a Group (for invited members)
1. Click "Join Group" on dashboard
2. Paste the invite code
3. You're now a member!

### 4. Add Birthdays
1. Click on your friend group
2. Click "+ Add Birthday"
3. Enter friend's name and birthday date
4. Birthday appears in the list

### 5. Plan a Gift
1. Click "Plan Gift" next to a birthday
2. Choose one of two options:
   - **✨ AI Gift Suggestions**: Fill out questionnaire (interests, budget, etc.)
   - **+ Add Custom Gift**: Manually add your own gift idea

### 6. Vote on Gifts
1. View all gift ideas (AI-generated and custom)
2. Click "Vote" on gifts you like (can vote for multiple)
3. Vote count updates in real-time
4. Top 3 gifts are highlighted

### 7. Split the Cost
1. Once voting is done, click "Split Cost" on the winning gift
2. Enter the total amount
3. Select who's contributing (check boxes)
4. App calculates per-person amount automatically
5. Members can mark themselves as "Paid"

### 8. View Calendar
1. Click "📅 Calendar View" in a group
2. See all birthdays organized by month
3. Upcoming birthdays (next 30 days) are highlighted

## API Endpoints

### Authentication
- `POST /api/auth/register` - Create new user
- `POST /api/auth/login` - Login and get JWT token
- `GET /api/auth/profile` - Get current user profile

### Friend Groups
- `POST /api/groups` - Create new group
- `GET /api/groups` - Get all user's groups
- `GET /api/groups/:id` - Get group details
- `POST /api/groups/:id/join` - Join group with invite code
- `PUT /api/groups/:id` - Update group (admin only)
- `DELETE /api/groups/:id/leave` - Leave group

### Birthdays
- `POST /api/birthdays/group/:groupId` - Add birthday
- `GET /api/birthdays/group/:groupId` - List group birthdays
- `GET /api/birthdays/group/:groupId/calendar` - Calendar view
- `PUT /api/birthdays/:id` - Update birthday
- `DELETE /api/birthdays/:id` - Delete birthday (admin only)

### Gifts
- `POST /api/gifts/birthday/:birthdayId/generate` - AI generate gift suggestions
- `POST /api/gifts/birthday/:birthdayId` - Add custom gift
- `GET /api/gifts/birthday/:birthdayId` - List all gifts
- `GET /api/gifts/birthday/:birthdayId/results` - Voting results
- `POST /api/gifts/:id/vote` - Vote for gift
- `DELETE /api/gifts/:id/vote` - Remove vote
- `PUT /api/gifts/:id` - Update gift
- `DELETE /api/gifts/:id` - Delete gift

### Splits
- `POST /api/splits/gift/:giftId` - Create split
- `GET /api/splits/:id` - Get split details
- `PUT /api/splits/:id` - Update split (admin only)
- `PUT /api/splits/:splitId/payment/:userId` - Mark payment status
- `GET /api/splits/group/:groupId/history` - Split history

## Database Schema

See `backend/prisma/schema.prisma` for full schema. Key models:

- **User** - Authentication and profile
- **FriendGroup** - Groups with invite codes
- **GroupMember** - User-group relationship (admin/member roles)
- **Birthday** - Birthday entries
- **Gift** - Gift ideas (AI-generated or custom)
- **Vote** - User votes on gifts
- **Split** - Cost splitting for gifts
- **SplitPayment** - Individual payment tracking

## Environment Variables

### Backend (.env)
```env
DATABASE_URL="postgresql://user:password@localhost:5432/giftdecision?schema=public"
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"
PORT=3000
NODE_ENV=development

# Optional: AI configuration
OPENAI_API_KEY="sk-your-openai-api-key"
```

### Frontend (.env)
```env
VITE_API_URL=http://localhost:3000/api
```

## AI Gift Suggestions

The app supports AI-powered gift recommendations. You have two options:

### Option 1: Use OpenAI API (Real AI)
1. Get an API key from [OpenAI](https://platform.openai.com/)
2. Add to backend `.env`:
   ```
   OPENAI_API_KEY=sk-your-key-here
   ```
3. AI will generate personalized gift suggestions

### Option 2: Mock Suggestions (No API Key Required)
- If `OPENAI_API_KEY` is not set, the app uses mock suggestions
- Mock suggestions are contextual and based on the questionnaire
- Perfect for testing and demo purposes

## Development Scripts

### Backend
```bash
npm run dev        # Start dev server with hot reload
npm run build      # Compile TypeScript
npm start          # Run compiled code
npx prisma studio  # Open database GUI
npx prisma migrate dev  # Create new migration
```

### Frontend
```bash
npm run dev        # Start dev server
npm run build      # Build for production
npm run preview    # Preview production build
```

## Testing

### Manual Testing Workflow
1. **Auth Flow**
   - Register new user
   - Login with credentials
   - Logout and re-login

2. **Group Flow**
   - Create group
   - Copy invite code
   - Open incognito window, register second user
   - Join group with invite code
   - Verify both users see each other in group

3. **Birthday & Gift Flow**
   - Add birthday
   - Generate AI suggestions (or use mock)
   - Add custom gift
   - Vote on multiple gifts (from both users)
   - Verify vote counts update

4. **Split Flow**
   - Create split for a gift
   - Select participants
   - Verify per-person calculation is correct
   - Mark payment as paid
   - Verify status updates

## Deployment

### Backend (Railway/Render)
1. Push code to GitHub
2. Connect Railway/Render to your repo
3. Add environment variables in platform dashboard
4. Set build command: `npm install && npx prisma generate && npm run build`
5. Set start command: `npm start`

### Frontend (Vercel/Netlify)
1. Push code to GitHub
2. Connect Vercel/Netlify to your repo
3. Set build command: `npm run build`
4. Set output directory: `dist`
5. Add environment variable: `VITE_API_URL=https://your-backend.com/api`

## Known Limitations (MVP)
- No email notifications (scheduled for P1)
- No direct payment integration (Venmo/PayPal)
- Split participant selection limited to current user (needs group member loading)
- No image uploads for gifts
- Calendar is list-based (not visual month grid)

## Future Enhancements (P1/P2)
- Email notifications for voting deadlines
- Price comparison links (Amazon/Target)
- Gift purchase status tracking
- Gift wrapping coordination
- Surprise mode (hide gift from birthday person)
- Mobile native apps
- Payment integration (Venmo/PayPal API)
- Gift photo uploads

## Troubleshooting

### "Database connection failed"
- Check PostgreSQL is running
- Verify `DATABASE_URL` in `.env` is correct
- Run `npx prisma migrate dev` to create tables

### "Invalid token" or auth errors
- Check `JWT_SECRET` is set in backend `.env`
- Logout and login again to get fresh token
- Clear browser localStorage

### Frontend can't reach backend
- Verify backend is running on port 3000
- Check `VITE_API_URL` in frontend `.env`
- Check CORS is enabled in backend

### "Prisma generate failed"
- Ensure Prisma is installed: `npm install prisma @prisma/client`
- Run `npx prisma generate` manually
- Check `schema.prisma` syntax

## Contributing

This is an MVP demonstration project. Key areas for contribution:
1. Add automated tests (Jest/Vitest)
2. Improve AI prompt engineering
3. Add email notification system
4. Implement calendar grid view
5. Add gift purchase tracking

## License

MIT License - Free to use and modify

---

**Built with ❤️ for making gift-giving easier!**
