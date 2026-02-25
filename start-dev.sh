#!/bin/bash

# Gift Decision App - Development Starter Script
# This script helps set up and run both backend and frontend

echo "🎁 Gift Decision App - Development Setup"
echo "========================================"
echo ""

# Check if we're in the right directory
if [ ! -d "backend" ] || [ ! -d "frontend" ]; then
    echo "❌ Error: Please run this script from the gift-decision-app root directory"
    exit 1
fi

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

echo "✅ Node.js version: $(node --version)"

# Check PostgreSQL
if ! command -v psql &> /dev/null; then
    echo "⚠️  PostgreSQL not found. Please ensure PostgreSQL 14+ is installed."
    echo "   Continue anyway? (y/n)"
    read -r response
    if [[ ! "$response" =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

echo ""
echo "📦 Step 1: Installing Backend Dependencies"
echo "=========================================="
cd backend
if [ ! -d "node_modules" ]; then
    npm install
else
    echo "✅ Backend dependencies already installed"
fi

echo ""
echo "🔧 Step 2: Setting up Database"
echo "=============================="
if [ ! -f ".env" ]; then
    echo "⚠️  .env file not found. Please create one from .env.example"
    echo "   Copy .env.example to .env and update DATABASE_URL"
    exit 1
fi

# Generate Prisma client
echo "Generating Prisma client..."
npx prisma generate

echo ""
echo "🚀 Step 3: Database Migrations"
echo "============================="
echo "Run migrations? This will create database tables. (y/n)"
read -r response
if [[ "$response" =~ ^[Yy]$ ]]; then
    npx prisma migrate dev --name init
else
    echo "⏭️  Skipping migrations"
fi

cd ..

echo ""
echo "📦 Step 4: Installing Frontend Dependencies"
echo "==========================================="
cd frontend
if [ ! -d "node_modules" ]; then
    npm install
else
    echo "✅ Frontend dependencies already installed"
fi

cd ..

echo ""
echo "✅ Setup Complete!"
echo "=================="
echo ""
echo "To start the application:"
echo ""
echo "Terminal 1 (Backend):"
echo "  cd backend && npm run dev"
echo ""
echo "Terminal 2 (Frontend):"
echo "  cd frontend && npm run dev"
echo ""
echo "Optional - Database GUI:"
echo "  cd backend && npx prisma studio"
echo ""
echo "Then open: http://localhost:5173"
echo ""
echo "📖 See README.md for detailed instructions"
