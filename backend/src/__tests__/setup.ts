// Test setup file
// This file runs before all tests

// Mock environment variables
process.env.JWT_SECRET = 'test-secret-key';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/testdb';
process.env.NODE_ENV = 'test';

// Increase timeout for database operations
jest.setTimeout(10000);
