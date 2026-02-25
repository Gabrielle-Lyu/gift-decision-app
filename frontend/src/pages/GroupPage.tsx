import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { groupApi, birthdayApi } from '../services/api';
import type { FriendGroup, Birthday } from '../types';

export default function GroupPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const [group, setGroup] = useState<FriendGroup | null>(null);
  const [birthdays, setBirthdays] = useState<Birthday[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [friendName, setFriendName] = useState('');
  const [date, setDate] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    loadGroupData();
  }, [groupId]);

  const loadGroupData = async () => {
    if (!groupId) return;
    try {
      const [groupRes, birthdaysRes] = await Promise.all([
        groupApi.getById(groupId),
        birthdayApi.getGroupBirthdays(groupId),
      ]);
      setGroup(groupRes.data.group);
      setBirthdays(birthdaysRes.data.birthdays);
    } catch (error) {
      console.error('Failed to load group:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddBirthday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupId) return;
    try {
      await birthdayApi.add(groupId, { friendName, date: new Date(date).toISOString() });
      setFriendName('');
      setDate('');
      setShowAddModal(false);
      loadGroupData();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to add birthday');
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
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">Loading...</div>;
  }

  if (!group) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">Group not found</div>;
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
            onClick={() => setShowAddModal(true)}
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
            <p className="text-gray-600">No birthdays added yet</p>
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
            <form onSubmit={handleAddBirthday}>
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
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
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
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700"
                >
                  Add Birthday
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg hover:bg-gray-300"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
