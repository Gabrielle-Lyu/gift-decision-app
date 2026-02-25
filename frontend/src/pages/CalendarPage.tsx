import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { birthdayApi } from '../services/api';
import type { CalendarEvent } from '../types';

export default function CalendarPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCalendar();
  }, [groupId]);

  const loadCalendar = async () => {
    if (!groupId) return;
    try {
      const response = await birthdayApi.getCalendar(groupId);
      setEvents(response.data.calendar);
    } catch (error) {
      console.error('Failed to load calendar:', error);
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

  // Group events by month
  const eventsByMonth = events.reduce((acc, event) => {
    const monthYear = getMonthYear(event.date);
    if (!acc[monthYear]) {
      acc[monthYear] = [];
    }
    acc[monthYear].push(event);
    return acc;
  }, {} as Record<string, CalendarEvent[]>);

  if (loading) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">Loading...</div>;
  }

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
        {events.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <p className="text-gray-600">No birthdays in calendar yet</p>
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
