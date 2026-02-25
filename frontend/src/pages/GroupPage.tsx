import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { groupApi, birthdayApi } from '../services/api';
import type { FriendGroup, Birthday } from '../types';

function SkeletonBirthdayCard() {
  return (
    <div className="border border-gray-200 rounded-lg p-4 animate-pulse">
      <div className="flex justify-between items-start">
        <div className="flex-1 space-y-2">
          <div className="h-5 bg-gray-200 rounded w-40"></div>
          <div className="h-4 bg-gray-200 rounded w-32"></div>
        </div>
        <div className="h-9 bg-gray-200 rounded w-24 ml-4"></div>
      </div>
    </div>
  );
}

export default function GroupPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const [group, setGroup] = useState<FriendGroup | null>(null);
  const [birthdays, setBirthdays] = useState<Birthday[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [friendName, setFriendName] = useState('');
  const [date, setDate] = useState('');
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  useEffect(() => {
    loadGroupData();
  }, [groupId]);

  const loadGroupData = async () => {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    try {
      const [groupRes, birthdaysRes] = await Promise.all([
        groupApi.getById(groupId),
        birthdayApi.getGroupBirthdays(groupId),
      ]);
      setGroup(groupRes.data.group);
      setBirthdays(birthdaysRes.data.birthdays);
    } catch (err: any) {
      if (err.response?.status === 404) {
        setError('Group not found. It may have been deleted.');
      } else if (err.response?.status === 403) {
        setError('You do not have access to this group.');
      } else {
        setError(err.response?.data?.error || 'Failed to load group details. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAddBirthday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupId) return;
    setAddLoading(true);
    setAddError(null);
    try {
      await birthdayApi.add(groupId, { friendName, date: new Date(date).toISOString() });
      setFriendName('');
      setDate('');
      setShowAddModal(false);
      loadGroupData();
    } catch (err: any) {
      setAddError(err.response?.data?.error || 'Failed to add birthday. Please try again.');
    } finally {
      setAddLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  };

  const isUpcoming = (dateString: string) => {
    const bday = new Date(dateString);
    const now = new Date();
    const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    return bday >= now && bday <= thirtyDays;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white shadow">
          <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
            <Link to="/dashboard" className="text-blue-600 hover:text-blue-700 mb-2 inline-block">
              ← Back to Dashboard
            </Link>
            <div className="animate-pulse">
              <div className="h-8 bg-gray-200 rounded w-48 mb-2"></div>
              <div className="h-4 bg-gray-200 rounded w-24"></div>
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
          <div className="animate-pulse mb-6 flex gap-4">
            <div className="h-12 bg-gray-200 rounded w-36"></div>
            <div className="h-12 bg-gray-200 rounded w-36"></div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="h-6 bg-gray-200 rounded w-48 mb-4"></div>
            <div className="space-y-4">
              <SkeletonBirthdayCard />
              <SkeletonBirthdayCard />
              <SkeletonBirthdayCard />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white shadow">
          <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
            <Link to="/dashboard" className="text-blue-600 hover:text-blue-700 mb-2 inline-block">
              ← Back to Dashboard
            </Link>
            <h1 className="text-2xl font-bold text-gray-900">Group Details</h1>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <div className="text-red-500 text-4xl mb-4">⚠️</div>
            <p className="text-red-600 text-lg mb-2">{error}</p>
            <p className="text-gray-500 mb-6">Something went wrong while loading this group.</p>
            <div className="flex justify-center gap-4">
              <button
                onClick={loadGroupData}
                className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-medium"
              >
                Try Again
              </button>
              <Link
                to="/dashboard"
                className="bg-gray-200 text-gray-800 px-6 py-2 rounded-lg hover:bg-gray-300 font-medium"
              >
                Back to Dashboard
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!group) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 text-lg mb-4">Group not found</p>
          <Link to="/dashboard" className="text-blue-600 hover:text-blue-700 font-medium">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/dashboard" className="text-blue-600 hover:text-blue-700 mb-2 inline-block">
            ← Back to Dashboard
          </Link>
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{group.name}</h1>
              <p className="text-gray-600">👥 {group.members.length} members</p>
            </div>
            <div className="text-sm text-gray-600">
              <p><strong>Invite Code:</strong> {group.inviteCode}</p>
              <p className="text-xs mt-1">Share this code with friends to invite them</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex gap-4">
          <button
            onClick={() => { setShowAddModal(true); setAddError(null); }}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 font-medium"
          >
            + Add Birthday
          </button>
          <Link
            to={`/group/${groupId}/calendar`}
            className="bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700 font-medium"
          >
            📅 Calendar View
          </Link>
        </div>

        {/* Birthdays List */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-bold mb-4">Upcoming Birthdays</h2>
          {birthdays.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-4xl mb-3">🎂</div>
              <p className="text-gray-800 font-medium mb-1">No birthdays added yet</p>
              <p className="text-gray-500 text-sm">Add a friend's birthday to start planning gifts.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {birthdays.map(birthday => (
                <div
                  key={birthday.id}
                  className={`border rounded-lg p-4 ${
                    isUpcoming(birthday.date) ? 'border-orange-400 bg-orange-50' : 'border-gray-200'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-800">
                        {birthday.friendName} 🎂
                      </h3>
                      <p className="text-gray-600">{formatDate(birthday.date)}</p>
                      {birthday.notes && (
                        <p className="text-sm text-gray-500 mt-1">{birthday.notes}</p>
                      )}
                      {birthday.gifts && birthday.gifts.length > 0 && (
                        <p className="text-sm text-blue-600 mt-2">
                          {birthday.gifts.length} gift idea{birthday.gifts.length !== 1 ? 's' : ''}
                        </p>
                      )}
                    </div>
                    <Link
                      to={`/birthday/${birthday.id}`}
                      className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                    >
                      Plan Gift
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Members List */}
        <div className="mt-8 bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-bold mb-4">Members</h2>
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {group.members.map(member => (
              <div key={member.id} className="flex items-center gap-2 p-2 border rounded">
                <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center">
                  {member.user.name[0].toUpperCase()}
                </div>
                <div className="flex-1">
                  <p className="font-medium">{member.user.name}</p>
                  <p className="text-xs text-gray-500">{member.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Add Birthday Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-2xl font-bold mb-4">Add Birthday</h2>
            {addError && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">
                {addError}
              </div>
            )}
            <form onSubmit={handleAddBirthday}>
              <fieldset disabled={addLoading}>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Friend's Name
                  </label>
                  <input
                    type="text"
                    value={friendName}
                    onChange={(e) => setFriendName(e.target.value)}
                    placeholder="Alex"
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100 disabled:cursor-not-allowed"
                  />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Birthday Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100 disabled:cursor-not-allowed"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                  >
                    {addLoading ? (
                      <span className="inline-flex items-center justify-center gap-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Adding...
                      </span>
                    ) : 'Add Birthday'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg hover:bg-gray-300 disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>
                </div>
              </fieldset>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
