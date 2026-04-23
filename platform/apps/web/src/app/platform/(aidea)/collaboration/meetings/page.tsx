import { Card } from '../_components/ui/card';
import { Button } from '../_components/ui/button';
import { Badge } from '../_components/ui/badge';

export default function MeetingsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Meetings</h1>
          <p className="text-slate-400">Schedule and manage team meetings</p>
        </div>
        <Button>
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Schedule Meeting
        </Button>
      </div>

      {/* Meetings Timeline */}
      <div className="space-y-4">
        {[
          { title: 'Sprint Planning', time: '09:00 AM', duration: '1h', attendees: 8, status: 'upcoming' },
          { title: 'Design Review', time: '11:00 AM', duration: '45m', attendees: 5, status: 'upcoming' },
          { title: 'Client Presentation', time: '02:00 PM', duration: '2h', attendees: 12, status: 'in-progress' },
          { title: 'Team Standup', time: '04:00 PM', duration: '15m', attendees: 10, status: 'upcoming' },
        ].map((meeting, i) => (
          <Card key={i} className="p-6 hover:border-blue-500/50 transition-all">
            <div className="flex items-start justify-between">
              <div className="flex gap-6">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-400">{meeting.time.split(':')[0]}</div>
                  <div className="text-sm text-slate-500">{meeting.time.split(' ')[1]}</div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-semibold text-white">{meeting.title}</h3>
                    <Badge variant={meeting.status === 'in-progress' ? 'success' : 'default'}>
                      {meeting.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-slate-400">
                    <span className="flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {meeting.duration}
                    </span>
                    <span className="flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                      </svg>
                      {meeting.attendees} attendees
                    </span>
                  </div>
                </div>
              </div>
              <Button variant="ghost" size="sm">
                Join
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
