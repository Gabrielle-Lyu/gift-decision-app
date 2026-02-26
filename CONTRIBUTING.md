# Contributing to Gift Decision App

Thank you for your interest in contributing to the Gift Decision App! 🎁

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- PostgreSQL database

### Setup

1. Fork the repository
2. Clone your fork:
   ```bash
   git clone https://github.com/YOUR_USERNAME/gift-decision-app.git
   cd gift-decision-app
   ```

3. Install dependencies:
   ```bash
   # Backend
   cd backend
   npm install
   
   # Frontend
   cd ../frontend
   npm install
   ```

4. Set up environment variables:
   ```bash
   # Copy example env files
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   
   # Edit with your values
   ```

5. Initialize database:
   ```bash
   cd backend
   npx prisma generate
   npx prisma migrate dev
   ```

6. Start development servers:
   ```bash
   # Terminal 1 - Backend
   cd backend && npm run dev
   
   # Terminal 2 - Frontend
   cd frontend && npm run dev
   ```

## Development Workflow

### Branch Naming

- `feature/` - New features (e.g., `feature/email-notifications`)
- `fix/` - Bug fixes (e.g., `fix/split-modal-loading`)
- `docs/` - Documentation updates (e.g., `docs/update-readme`)
- `refactor/` - Code refactoring (e.g., `refactor/auth-controller`)
- `test/` - Test additions (e.g., `test/add-e2e-tests`)

### Commit Messages

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add email notification feature
fix: resolve split modal member loading issue
docs: update API documentation
style: format code with prettier
refactor: improve gift controller logic
test: add unit tests for auth service
chore: update dependencies
```

### Code Style

- **TypeScript**: We use TypeScript for type safety
- **Formatting**: Run `npm run format` before committing
- **Linting**: Run `npm run lint` to check code quality
- **Testing**: Add tests for new features (when test suite is available)

### Pull Request Process

1. Create a feature branch from `master`:
   ```bash
   git checkout master
   git pull origin master
   git checkout -b feature/your-feature-name
   ```

2. Make your changes and commit:
   ```bash
   git add .
   git commit -m "feat: your feature description"
   ```

3. Push to your fork:
   ```bash
   git push origin feature/your-feature-name
   ```

4. Open a Pull Request on GitHub:
   - Provide a clear title and description
   - Reference any related issues
   - Add screenshots for UI changes
   - Wait for review

5. Address review feedback:
   - Make requested changes
   - Push additional commits
   - Request re-review when ready

## Testing

### Manual Testing Checklist

Before submitting a PR, test these workflows:

- [ ] User registration and login
- [ ] Create and join friend groups
- [ ] Add birthdays to groups
- [ ] Generate AI gift suggestions
- [ ] Add custom gift ideas
- [ ] Vote for gifts
- [ ] Create cost splits
- [ ] Mark payments as paid/pending

### Automated Testing (Future)

We plan to add:
- Unit tests with Jest
- Integration tests for API endpoints
- E2E tests with Playwright

## Project Structure

```
gift-decision-app/
├── backend/          # Node.js + Express + Prisma
│   ├── src/
│   │   ├── controllers/   # Business logic
│   │   ├── routes/        # API routes
│   │   ├── middleware/    # Auth, validation
│   │   ├── services/      # External integrations
│   │   └── index.ts       # Server entry
│   └── prisma/
│       └── schema.prisma  # Database schema
│
└── frontend/         # React + TypeScript + Vite
    ├── src/
    │   ├── pages/         # React components (pages)
    │   ├── services/      # API client
    │   ├── stores/        # Zustand state management
    │   └── types/         # TypeScript interfaces
    └── tailwind.config.js
```

## API Development

### Adding New Endpoints

1. Define route in `backend/src/routes/`
2. Implement controller in `backend/src/controllers/`
3. Update Prisma schema if needed (run `npx prisma migrate dev`)
4. Add TypeScript types in `frontend/src/types/`
5. Create API client method in `frontend/src/services/api.ts`
6. Update documentation

### Database Changes

```bash
# After modifying schema.prisma
cd backend
npx prisma migrate dev --name describe_your_change
npx prisma generate
```

## UI Development

### Adding New Pages

1. Create component in `frontend/src/pages/`
2. Add route in `frontend/src/App.tsx`
3. Update navigation if needed
4. Use Tailwind CSS for styling
5. Ensure responsive design (mobile-first)

### Design System

We use Tailwind CSS with these conventions:
- **Colors**: Indigo for primary actions, gray for neutral
- **Spacing**: Consistent padding/margin (p-4, p-6, etc.)
- **Shadows**: Use `shadow-md` for cards, `shadow-lg` for modals
- **Rounded**: `rounded-lg` for most components

## Common Issues

### Database Connection Error
```bash
# Check PostgreSQL is running
sudo systemctl status postgresql

# Verify DATABASE_URL in backend/.env
# Should be: postgresql://USER:PASSWORD@localhost:5432/gift_decision_app
```

### Port Already in Use
```bash
# Backend (3000)
lsof -ti:3000 | xargs kill -9

# Frontend (5173)
lsof -ti:5173 | xargs kill -9
```

### Prisma Client Issues
```bash
cd backend
npx prisma generate
npm run dev
```

## Questions or Problems?

- Check existing issues on GitHub
- Read the README.md for setup help
- Review BUILD-REPORT.md for implementation details
- Ask questions in a new GitHub issue

## Code of Conduct

- Be respectful and inclusive
- Provide constructive feedback
- Help others learn and grow
- Celebrate contributions of all sizes

## License

By contributing, you agree that your contributions will be licensed under the same license as the project.

---

**Happy coding! 🎉**
