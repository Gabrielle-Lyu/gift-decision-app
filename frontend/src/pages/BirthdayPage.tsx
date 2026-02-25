import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { birthdayApi, giftApi, splitApi, groupApi } from '../services/api';
import { useAuthStore } from '../stores/authStore';
import type { Birthday, Gift, GiftQuestionnaire, GroupMember } from '../types';

export default function BirthdayPage() {
  const { birthdayId } = useParams<{ birthdayId: string }>();
  const { user } = useAuthStore();
  const [birthday, setBirthday] = useState<Birthday | null>(null);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [showQuestionnaireModal, setShowQuestionnaireModal] = useState(false);
  const [showCustomGiftModal, setShowCustomGiftModal] = useState(false);
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [selectedGift, setSelectedGift] = useState<Gift | null>(null);
  const [generatingAI, setGeneratingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [customGiftLoading, setCustomGiftLoading] = useState(false);
  const [customGiftError, setCustomGiftError] = useState<string | null>(null);
  const [votingGiftId, setVotingGiftId] = useState<string | null>(null);
  const [splitLoading, setSplitLoading] = useState(false);
  const [splitError, setSplitError] = useState<string | null>(null);

  const [questionnaire, setQuestionnaire] = useState<GiftQuestionnaire>({
    age: undefined,
    interests: '',
    budgetMin: 50,
    budgetMax: 100,
    giftType: 'physical',
    pastGifts: '',
  });

  const [customGift, setCustomGift] = useState({
    title: '',
    description: '',
    price: 0,
  });

  const [splitAmount, setSplitAmount] = useState(0);
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);

  useEffect(() => {
    loadData();
  }, [birthdayId]);

  const loadData = async () => {
    if (!birthdayId) return;
    setLoading(true);
    setError(null);

    try {
      const birthdayRes = await birthdayApi.getById(birthdayId);
      const birthdayData = birthdayRes.data.birthday;
      setBirthday(birthdayData);

      const [giftsRes] = await Promise.all([
        giftApi.getBirthdayGifts(birthdayId),
        birthdayData.groupId
          ? (async () => {
              setMembersLoading(true);
              setMembersError(null);
              try {
                const groupRes = await groupApi.getById(birthdayData.groupId);
                setMembers(groupRes.data.group.members);
              } catch (groupError) {
                console.error('Failed to load group members:', groupError);
                setMembersError('Failed to load group members. Split cost feature may not work correctly.');
              } finally {
                setMembersLoading(false);
              }
            })()
          : Promise.resolve(),
      ]);

      setGifts(giftsRes.data.gifts);
    } catch (err: any) {
      console.error('Failed to load data:', err);
      if (err.response?.status === 404) {
        setError('Birthday not found. It may have been deleted.');
      } else if (err.response?.status === 403) {
        setError('You do not have access to this birthday.');
      } else {
        setError('Failed to load birthday data. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateGifts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!birthdayId) return;
    setGeneratingAI(true);
    setAiError(null);
    try {
      const response = await giftApi.generateSuggestions(birthdayId, questionnaire);
      setGifts([...gifts, ...response.data.gifts]);
      setShowQuestionnaireModal(false);
    } catch (err: any) {
      setAiError(err.response?.data?.error || 'Failed to generate gift suggestions. Please try again.');
    } finally {
      setGeneratingAI(false);
    }
  };

  const handleAddCustomGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!birthdayId) return;
    setCustomGiftLoading(true);
    setCustomGiftError(null);
    try {
      const response = await giftApi.addCustom(birthdayId, customGift);
      setGifts([...gifts, response.data.gift]);
      setCustomGift({ title: '', description: '', price: 0 });
      setShowCustomGiftModal(false);
    } catch (err: any) {
      setCustomGiftError(err.response?.data?.error || 'Failed to add custom gift. Please try again.');
    } finally {
      setCustomGiftLoading(false);
    }
  };

  const handleVote = async (giftId: string, hasVoted: boolean) => {
    setVotingGiftId(giftId);
    try {
      if (hasVoted) {
        await giftApi.removeVote(giftId);
      } else {
        await giftApi.vote(giftId);
      }
      const giftsRes = await giftApi.getBirthdayGifts(birthdayId!);
      setGifts(giftsRes.data.gifts);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to vote. Please try again.');
    } finally {
      setVotingGiftId(null);
    }
  };

  const handleCreateSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGift) return;
    setSplitLoading(true);
    setSplitError(null);
    try {
      await splitApi.create(selectedGift.id, {
        totalAmount: splitAmount,
        participantIds: selectedParticipants,
      });
      setShowSplitModal(false);
      setSelectedGift(null);
      loadData();
    } catch (err: any) {
      setSplitError(err.response?.data?.error || 'Failed to create split. Please try again.');
    } finally {
      setSplitLoading(false);
    }
  };

  const openSplitModal = (gift: Gift) => {
    setSelectedGift(gift);
    setSplitAmount(gift.price || 0);
    setSplitError(null);
    const currentUserId = user?.id;
    const isCurrentUserMember = currentUserId && members.some(m => m.user.id === currentUserId);
    setSelectedParticipants(isCurrentUserMember ? [currentUserId] : []);
    setShowSplitModal(true);
  };

  const toggleParticipant = (userId: string) => {
    if (selectedParticipants.includes(userId)) {
      setSelectedParticipants(selectedParticipants.filter(id => id !== userId));
    } else {
      setSelectedParticipants([...selectedParticipants, userId]);
    }
  };

  const formatBirthdayDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white shadow">
          <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
            <Link to="/dashboard" className="text-blue-600 hover:text-blue-700 mb-2 inline-block">
              ← Back
            </Link>
            <div className="animate-pulse">
              <div className="h-8 bg-gray-200 rounded w-64 mb-2"></div>
              <div className="h-4 bg-gray-200 rounded w-40"></div>
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
          <div className="animate-pulse space-y-4">
            <div className="flex gap-4 mb-6">
              <div className="h-12 bg-gray-200 rounded w-48"></div>
              <div className="h-12 bg-gray-200 rounded w-40"></div>
            </div>
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-white rounded-lg shadow p-6">
                <div className="flex justify-between items-start">
                  <div className="flex-1 space-y-3">
                    <div className="h-6 bg-gray-200 rounded w-48"></div>
                    <div className="h-4 bg-gray-200 rounded w-full max-w-md"></div>
                    <div className="h-5 bg-gray-200 rounded w-20"></div>
                    <div className="h-4 bg-gray-200 rounded w-24"></div>
                  </div>
                  <div className="flex flex-col gap-2 ml-4">
                    <div className="h-9 bg-gray-200 rounded w-20"></div>
                    <div className="h-9 bg-gray-200 rounded w-24"></div>
                  </div>
                </div>
              </div>
            ))}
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
              ← Back
            </Link>
            <h1 className="text-2xl font-bold text-gray-900">Gift Planning</h1>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <div className="text-red-500 text-4xl mb-4">⚠️</div>
            <p className="text-red-600 text-lg mb-2">{error}</p>
            <p className="text-gray-500 mb-6">Something went wrong while loading this birthday.</p>
            <div className="flex justify-center gap-4">
              <button
                onClick={loadData}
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

  const sortedGifts = [...gifts].sort((a, b) => (b.voteCount || 0) - (a.voteCount || 0));

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/dashboard" className="text-blue-600 hover:text-blue-700 mb-2 inline-block">
            ← Back
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">
            {birthday?.friendName
              ? `${birthday.friendName}'s Birthday`
              : 'Gift Planning'}
            {birthday?.date && (
              <span className="text-lg font-normal text-gray-500 ml-2">
                — {formatBirthdayDate(birthday.date)}
              </span>
            )}
          </h1>
          {birthday?.notes && (
            <p className="text-gray-500 mt-1">{birthday.notes}</p>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex gap-4 flex-wrap">
          <button
            onClick={() => { setShowQuestionnaireModal(true); setAiError(null); }}
            className="bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700 font-medium"
          >
            ✨ AI Gift Suggestions
          </button>
          <button
            onClick={() => { setShowCustomGiftModal(true); setCustomGiftError(null); }}
            className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 font-medium"
          >
            + Add Custom Gift
          </button>
        </div>

        {/* Gifts List */}
        {gifts.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <div className="text-5xl mb-4">🎁</div>
            <p className="text-gray-800 font-medium text-lg mb-2">No gift ideas yet</p>
            <p className="text-gray-500">Use AI to generate suggestions or add your own ideas.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {sortedGifts.map((gift, index) => (
              <div key={gift.id} className="bg-white rounded-lg shadow p-6">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="text-xl font-bold text-gray-800">{gift.title}</h3>
                      {index < 3 && (
                        <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs rounded">
                          Top {index + 1}
                        </span>
                      )}
                      {gift.source === 'ai' && (
                        <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded">
                          AI
                        </span>
                      )}
                    </div>
                    {gift.description && (
                      <p className="text-gray-600 mb-2">{gift.description}</p>
                    )}
                    {gift.price && (
                      <p className="text-lg font-semibold text-green-600 mb-2">
                        ${gift.price.toFixed(2)}
                      </p>
                    )}
                    {gift.aiReasoning && (
                      <p className="text-sm text-gray-500 italic mb-2">
                        💡 {gift.aiReasoning}
                      </p>
                    )}
                    {gift.createdBy && (
                      <p className="text-sm text-gray-500">
                        Suggested by {gift.createdBy.name}
                      </p>
                    )}
                    <div className="mt-3 flex items-center gap-4">
                      <span className="text-lg font-semibold text-blue-600">
                        👍 {gift.voteCount || 0} votes
                      </span>
                      {gift.split && (
                        <span className="text-sm text-green-600">
                          ✅ Split created (${gift.split.totalAmount})
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 ml-4">
                    <button
                      onClick={() => handleVote(gift.id, gift.userHasVoted || false)}
                      disabled={votingGiftId === gift.id}
                      className={`px-4 py-2 rounded font-medium transition-colors ${
                        votingGiftId === gift.id
                          ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                          : gift.userHasVoted
                            ? 'bg-blue-600 text-white hover:bg-blue-700'
                            : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
                      }`}
                    >
                      {votingGiftId === gift.id ? (
                        <span className="inline-flex items-center gap-1">
                          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                          ...
                        </span>
                      ) : gift.userHasVoted ? '✓ Voted' : 'Vote'}
                    </button>
                    {gift.price && !gift.split && (
                      <button
                        onClick={() => openSplitModal(gift)}
                        className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 font-medium"
                      >
                        Split Cost
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* AI Questionnaire Modal */}
      {showQuestionnaireModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl my-8">
            <h2 className="text-2xl font-bold mb-4">AI Gift Questionnaire</h2>
            {aiError && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">
                {aiError}
              </div>
            )}
            {generatingAI && (
              <div className="bg-purple-50 border border-purple-200 text-purple-700 px-4 py-3 rounded mb-4 flex items-center gap-3">
                <svg className="animate-spin h-5 w-5 flex-shrink-0" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <span>Generating personalized gift suggestions... This may take a moment.</span>
              </div>
            )}
            <form onSubmit={handleGenerateGifts} className="space-y-4">
              <fieldset disabled={generatingAI}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Age (optional)
                    </label>
                    <input
                      type="number"
                      value={questionnaire.age || ''}
                      onChange={(e) => setQuestionnaire({...questionnaire, age: e.target.value ? Number(e.target.value) : undefined})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100 disabled:cursor-not-allowed"
                      placeholder="28"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Interests *
                    </label>
                    <input
                      type="text"
                      value={questionnaire.interests}
                      onChange={(e) => setQuestionnaire({...questionnaire, interests: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100 disabled:cursor-not-allowed"
                      placeholder="Gaming, cooking, hiking"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Min Budget ($)
                      </label>
                      <input
                        type="number"
                        value={questionnaire.budgetMin}
                        onChange={(e) => setQuestionnaire({...questionnaire, budgetMin: Number(e.target.value)})}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100 disabled:cursor-not-allowed"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Max Budget ($)
                      </label>
                      <input
                        type="number"
                        value={questionnaire.budgetMax}
                        onChange={(e) => setQuestionnaire({...questionnaire, budgetMax: Number(e.target.value)})}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100 disabled:cursor-not-allowed"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Gift Type
                    </label>
                    <select
                      value={questionnaire.giftType}
                      onChange={(e) => setQuestionnaire({...questionnaire, giftType: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100 disabled:cursor-not-allowed"
                    >
                      <option value="physical">Physical Item</option>
                      <option value="experience">Experience</option>
                      <option value="gift_card">Gift Card</option>
                      <option value="combination">Combination</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Past Gifts (to avoid duplicates)
                    </label>
                    <input
                      type="text"
                      value={questionnaire.pastGifts || ''}
                      onChange={(e) => setQuestionnaire({...questionnaire, pastGifts: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100 disabled:cursor-not-allowed"
                      placeholder="Kitchen knife set, board games"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={generatingAI}
                      className="flex-1 bg-purple-600 text-white py-2 rounded-lg hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                      {generatingAI ? (
                        <span className="inline-flex items-center justify-center gap-2">
                          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                          Generating...
                        </span>
                      ) : '✨ Generate Gift Ideas'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQuestionnaireModal(false)}
                      disabled={generatingAI}
                      className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg hover:bg-gray-300 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </fieldset>
            </form>
          </div>
        </div>
      )}

      {/* Custom Gift Modal */}
      {showCustomGiftModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-2xl font-bold mb-4">Add Custom Gift Idea</h2>
            {customGiftError && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">
                {customGiftError}
              </div>
            )}
            <form onSubmit={handleAddCustomGift} className="space-y-4">
              <fieldset disabled={customGiftLoading}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Gift Title *
                    </label>
                    <input
                      type="text"
                      value={customGift.title}
                      onChange={(e) => setCustomGift({...customGift, title: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100 disabled:cursor-not-allowed"
                      placeholder="Bluetooth Headphones"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Description
                    </label>
                    <textarea
                      value={customGift.description}
                      onChange={(e) => setCustomGift({...customGift, description: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100 disabled:cursor-not-allowed"
                      placeholder="High-quality wireless headphones with noise cancellation"
                      rows={3}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Price ($)
                    </label>
                    <input
                      type="number"
                      value={customGift.price}
                      onChange={(e) => setCustomGift({...customGift, price: Number(e.target.value)})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100 disabled:cursor-not-allowed"
                      step="0.01"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                      {customGiftLoading ? (
                        <span className="inline-flex items-center justify-center gap-2">
                          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                          Adding...
                        </span>
                      ) : 'Add Gift'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCustomGiftModal(false)}
                      className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg hover:bg-gray-300 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </fieldset>
            </form>
          </div>
        </div>
      )}

      {/* Split Cost Modal */}
      {showSplitModal && selectedGift && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-2xl font-bold mb-4">Split Cost</h2>
            <p className="text-gray-600 mb-4">Gift: {selectedGift.title}</p>
            {splitError && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">
                {splitError}
              </div>
            )}
            <form onSubmit={handleCreateSplit} className="space-y-4">
              <fieldset disabled={splitLoading}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Total Amount ($)
                    </label>
                    <input
                      type="number"
                      value={splitAmount}
                      onChange={(e) => setSplitAmount(Number(e.target.value))}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100 disabled:cursor-not-allowed"
                      step="0.01"
                      required
                    />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-700 mb-2">
                      Select participants ({selectedParticipants.length} of {members.length} selected)
                    </p>
                    <div className="border rounded-lg p-2 max-h-48 overflow-y-auto">
                      {membersLoading ? (
                        <div className="flex items-center gap-2 p-2 text-sm text-gray-500">
                          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                          Loading group members...
                        </div>
                      ) : membersError ? (
                        <p className="text-sm text-red-500 p-2">{membersError}</p>
                      ) : members.length > 0 ? (
                        members.map((member) => (
                          <label key={member.id} className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedParticipants.includes(member.user.id)}
                              onChange={() => toggleParticipant(member.user.id)}
                              className="h-4 w-4 text-green-600 rounded"
                            />
                            <span className="flex-1">
                              {member.user.name}
                              {member.user.id === user?.id ? ' (You)' : ''}
                            </span>
                            {selectedParticipants.includes(member.user.id) && selectedParticipants.length > 0 && splitAmount > 0 && (
                              <span className="text-sm text-green-600 font-medium">
                                ${(splitAmount / selectedParticipants.length).toFixed(2)}
                              </span>
                            )}
                          </label>
                        ))
                      ) : (
                        <p className="text-sm text-gray-500 p-2">No group members found. Make sure this birthday belongs to a group.</p>
                      )}
                    </div>
                  </div>
                  {selectedParticipants.length > 0 && splitAmount > 0 && (
                    <div className="bg-blue-50 p-3 rounded">
                      <p className="text-sm font-medium text-blue-900">
                        Splitting ${splitAmount.toFixed(2)} between {selectedParticipants.length} {selectedParticipants.length === 1 ? 'person' : 'people'}: <span className="text-lg">${(splitAmount / selectedParticipants.length).toFixed(2)}</span> each
                      </p>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={selectedParticipants.length === 0 || splitAmount <= 0 || splitLoading}
                      className="flex-1 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                      {splitLoading ? (
                        <span className="inline-flex items-center justify-center gap-2">
                          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                          Creating...
                        </span>
                      ) : selectedParticipants.length === 0 ? 'Select participants' : 'Create Split'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSplitModal(false)}
                      className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg hover:bg-gray-300 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </fieldset>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
