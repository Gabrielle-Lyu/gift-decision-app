import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useAuthStore } from '../stores/authStore';
import { authApi } from '../services/api';

// Mock the API
vi.mock('../services/api', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    getProfile: vi.fn(),
  },
}));

describe('Auth Store', () => {
  beforeEach(() => {
    // Reset store state
    useAuthStore.setState({
      user: null,
      token: null,
      isLoading: false,
      error: null,
    });
    
    // Clear localStorage
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('login', () => {
    it('should successfully login and store token', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
      };
      const mockToken = 'mock-token-123';

      vi.mocked(authApi.login).mockResolvedValue({
        data: { user: mockUser, token: mockToken },
      } as any);

      const { login } = useAuthStore.getState();
      await login('test@example.com', 'password123');

      const state = useAuthStore.getState();
      expect(state.user).toEqual(mockUser);
      expect(state.token).toBe(mockToken);
      expect(state.isLoading).toBe(false);
      expect(state.error).toBe(null);
      expect(localStorage.setItem).toHaveBeenCalledWith('token', mockToken);
    });

    it('should set error on login failure', async () => {
      const errorMessage = 'Invalid credentials';
      vi.mocked(authApi.login).mockRejectedValue({
        response: { data: { error: errorMessage } },
      });

      const { login } = useAuthStore.getState();
      
      await expect(login('test@example.com', 'wrong')).rejects.toThrow();

      const state = useAuthStore.getState();
      expect(state.error).toBe(errorMessage);
      expect(state.isLoading).toBe(false);
      expect(state.user).toBe(null);
    });

    it('should set loading state during login', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
      };
      const mockToken = 'mock-token-123';

      vi.mocked(authApi.login).mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({
          data: { user: mockUser, token: mockToken },
        } as any), 100))
      );

      const { login } = useAuthStore.getState();
      const loginPromise = login('test@example.com', 'password123');

      // Check loading state immediately
      expect(useAuthStore.getState().isLoading).toBe(true);

      await loginPromise;
      
      // Check loading is false after completion
      expect(useAuthStore.getState().isLoading).toBe(false);
    });
  });

  describe('register', () => {
    it('should successfully register and store token', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'new@example.com',
        name: 'New User',
      };
      const mockToken = 'mock-token-456';

      vi.mocked(authApi.register).mockResolvedValue({
        data: { user: mockUser, token: mockToken },
      } as any);

      const { register } = useAuthStore.getState();
      await register('new@example.com', 'password123', 'New User');

      const state = useAuthStore.getState();
      expect(state.user).toEqual(mockUser);
      expect(state.token).toBe(mockToken);
      expect(state.isLoading).toBe(false);
      expect(state.error).toBe(null);
      expect(localStorage.setItem).toHaveBeenCalledWith('token', mockToken);
    });

    it('should set error on registration failure', async () => {
      const errorMessage = 'User already exists';
      vi.mocked(authApi.register).mockRejectedValue({
        response: { data: { error: errorMessage } },
      });

      const { register } = useAuthStore.getState();
      
      await expect(
        register('existing@example.com', 'password123', 'User')
      ).rejects.toThrow();

      const state = useAuthStore.getState();
      expect(state.error).toBe(errorMessage);
      expect(state.isLoading).toBe(false);
      expect(state.user).toBe(null);
    });
  });

  describe('logout', () => {
    it('should clear user and token', () => {
      // Set initial state
      useAuthStore.setState({
        user: { id: 'user-123', email: 'test@example.com', name: 'Test' },
        token: 'mock-token',
      });

      const { logout } = useAuthStore.getState();
      logout();

      const state = useAuthStore.getState();
      expect(state.user).toBe(null);
      expect(state.token).toBe(null);
      expect(localStorage.removeItem).toHaveBeenCalledWith('token');
    });
  });

  describe('loadUser', () => {
    it('should load user profile with valid token', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
      };
      const mockToken = 'valid-token';

      vi.mocked(localStorage.getItem).mockReturnValue(mockToken);
      vi.mocked(authApi.getProfile).mockResolvedValue({
        data: { user: mockUser },
      } as any);

      const { loadUser } = useAuthStore.getState();
      await loadUser();

      const state = useAuthStore.getState();
      expect(state.user).toEqual(mockUser);
      expect(state.token).toBe(mockToken);
    });

    it('should clear state if no token exists', async () => {
      vi.mocked(localStorage.getItem).mockReturnValue(null);

      const { loadUser } = useAuthStore.getState();
      await loadUser();

      const state = useAuthStore.getState();
      expect(state.user).toBe(null);
      expect(state.token).toBe(null);
    });

    it('should clear state on profile load failure', async () => {
      vi.mocked(localStorage.getItem).mockReturnValue('invalid-token');
      vi.mocked(authApi.getProfile).mockRejectedValue(new Error('Unauthorized'));

      const { loadUser } = useAuthStore.getState();
      await loadUser();

      const state = useAuthStore.getState();
      expect(state.user).toBe(null);
      expect(state.token).toBe(null);
      expect(localStorage.removeItem).toHaveBeenCalledWith('token');
    });
  });

  describe('Edge Cases', () => {
    it('should handle network errors gracefully', async () => {
      vi.mocked(authApi.login).mockRejectedValue(new Error('Network error'));

      const { login } = useAuthStore.getState();
      
      await expect(login('test@example.com', 'password')).rejects.toThrow();

      const state = useAuthStore.getState();
      expect(state.error).toBe('Login failed');
      expect(state.isLoading).toBe(false);
    });

    it('should clear previous error on new login attempt', async () => {
      // Set initial error state
      useAuthStore.setState({ error: 'Previous error' });

      vi.mocked(authApi.login).mockResolvedValue({
        data: { user: { id: '1', email: 'test@example.com', name: 'Test' }, token: 'token' },
      } as any);

      const { login } = useAuthStore.getState();
      await login('test@example.com', 'password');

      const state = useAuthStore.getState();
      expect(state.error).toBe(null);
    });
  });
});
