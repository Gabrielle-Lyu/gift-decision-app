import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { birthdayApi } from '../services/api';
import type { CalendarEvent } from '../types';

function SkeletonMonthBlock() {
  return (
    <div className="bg-white rounded-lg shadow p-6 animate-pulse">
      <div className="h-6 bg-gray-200 rounded w-40 mb-4"></div>
      <div className="space-y-3">
        {[1, 2].map(i => (
          <div key={i} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="space-y-2 flex-1">
              <div className="h-5 bg-gray-200 rounded w-32"></div>
              <div className="h-4 bg-gray-200 rounded w-48"></div>
            </div>
            <div className="h-9 bg-gray-200 rounded w-24 ml-4"></div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CalendarPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadCalendar();
  }, [groupId]);

  const loadCalendar = async () => {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await birthdayApi.getCalendar(groupId);
      setEvents(response.data.calendar);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load calendar. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      weekday: 'short',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getMonthYear = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const isUpcoming = (dateString: string) => {
    const eventDate = new Date(dateString);
    const now = new Date();
    const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    return eventDate >= now && eventDate <= thirtyDays;
  };

  const eventsByMonth = events.reduce((acc, event) => {
    const monthYear = getMonthYear(event.date);
    if (!acc[monthYear]) {
      acc[monthYear] = [];
    }
    acc[monthYear].push(event);
    return acc;
  }, {} as Record<string, CalendarEvent[]>);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <Link to={`/group/${groupId}`} className="text-blue-600 hover:text-blue-700 mb-2 inline-block">
            ← Back to Group
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">📅 Birthday Calendar</h1>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="space-y-8">
            <SkeletonMonthBlock />
            <SkeletonMonthBlock />
          </div>
        ) : error ? (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <div className="text-red-500 text-4xl mb-4">⚠️</div>
            <p className="text-red-600 text-lg mb-2">{error}</p>
            <p className="text-gray-500 mb-6">Something went wrong while loading the calendar.</p>
            <div className="flex justify-center gap-4">
              <button
                onClick={loadCalendar}
                className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-medium"
              >
                Try Again
              </button>
              <Link
                to={`/group/${groupId}`}
                className="bg-gray-200 text-gray-800 px-6 py-2 rounded-lg hover:bg-gray-300 font-medium"
              >
                Back to Group
              </Link>
            </div>
          </div>
        ) : events.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <div className="text-5xl mb-4">📅</div>
            <p className="text-gray-800 font-medium text-lg mb-2">No birthdays in calendar yet</p>
            <p className="text-gray-500 mb-6">Add birthdays to your group to see them here.</p>
            <Link
              to={`/group/${groupId}`}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-medium inline-block"
            >
              Go to Group
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {Object.entries(eventsByMonth).map(([monthYear, monthEvents]) => (
              <div key={monthYear} className="bg-white rounded-lg shadow p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-4">{monthYear}</h2>
                <div className="space-y-3">
                  {monthEvents.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()).map(event => (
                    <div
                      key={event.id}
                      className={`flex items-center justify-between p-4 rounded-lg ${
                        isUpcoming(event.date) 
                          ? 'bg-orange-50 border-2 border-orange-400' 
                          : 'bg-gray-50 border border-gray-200'
                      }`}
                    >
                      <div>
                        <h3 className="font-semibold text-gray-800">
                          🎂 {event.friendName}
                        </h3>
                        <p className="text-sm text-gray-600">{formatDate(event.date)}</p>
                        {event.notes && (
                          <p className="text-sm text-gray-500 mt-1">{event.notes}</p>
                        )}
                        {isUpcoming(event.date) && (
                          <span className="inline-block mt-2 px-2 py-1 bg-orange-100 text-orange-700 text-xs rounded">
                            Coming up soon!
                          </span>
                        )}
                      </div>
                      <Link
                        to={`/birthday/${event.id}`}
                        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 font-medium"
                      >
                        Plan Gift
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
