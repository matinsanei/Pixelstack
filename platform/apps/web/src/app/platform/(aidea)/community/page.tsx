// community/page.tsx
'use client';

import Link from 'next/link';
import {
  TrendingUp, MessageSquare, Users, Lightbulb,
  Compass, ArrowRight, Flame, Clock, Star, Zap,
} from 'lucide-react';
import {
  MOCK_STATS, MOCK_SPACES, MOCK_DISCUSSIONS,
  MOCK_MEMBERS, MOCK_ACTIVITY,
  type Discussion, type Space, type Member, type ActivityItem,
} from './_components/types';

// ─── Stat Card ───────────────────────────────────────────────
function StatCard({ label, value, sub, icon: Icon, color }: {
  label: string; value: string; sub?: string;
  icon: React.ElementType; color: string;
}) {
  return (
    // رنگ پس‌زمینه: خاکستری تیره (مشابه نوار کناری)
    <div className="bg-[#141419] border border-white/10 rounded-xl p-5 flex items-start gap-4">
      <div className={`p-2.5 rounded-lg ${color}`}>
        <Icon size={18} className="text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-white">{value}</p>
        <p className="text-sm text-gray-300">{label}</p> {/* رنگ متن کمی روشن‌تر */}
        {sub && <p className="text-xs text-emerald-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

// ─── Discussion Row ───────────────────────────────────────────
function DiscussionRow({ d }: { d: Discussion }) {
  const statusColors: Record<string, string> = {
    // رنگ‌ها باید با تم تیره هماهنگ باشند
    featured: 'bg-amber-500/20 text-amber-400', // amber-400 خوب است
    pinned: 'bg-purple-500/20 text-purple-400', // بنفش متناسب با تم
    open: 'bg-emerald-500/20 text-emerald-400', // سبز خوب است
    closed: 'bg-gray-500/20 text-gray-400', // خاکستری خوب است
  };
  return (
    // رنگ پس‌زمینه هاور: کمی روشن‌تر از پس‌زمینه اصلی
    <Link
      href={`/community/discussions/${d.id}`}
      className="flex items-start gap-4 p-4 rounded-xl hover:bg-gray-800/60 transition-colors group"
    >
      <img
        src={d.author.avatar ?? `https://api.dicebear.com/7.x/initials/svg?seed=${d.author.name}`}
        alt={d.author.name}
        className="w-9 h-9 rounded-full flex-shrink-0 mt-0.5"
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[d.status]}`}>
            {d.status}
          </span>
          {/* رنگ متن آیکن و نام اسپیس: خاکستری */}
          <span className="text-xs text-gray-500">{d.space.icon} {d.space.name}</span>
        </div>
        {/* رنگ متن عنوان: سفید/خاکستری روشن */}
        <p className="text-sm font-medium text-gray-200 group-hover:text-white truncate">{d.title}</p>
        {/* رنگ متن خلاصه: خاکستری */}
        <p className="text-xs text-gray-500 mt-0.5 truncate">{d.excerpt}</p>
        <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
          <span>👍 {d.stats.upvotes}</span>
          <span>💬 {d.stats.replies}</span>
          <span>👁 {d.stats.views.toLocaleString()}</span><span className="ml-auto">{new Date(d.lastReplyAt).toLocaleDateString()}</span>
        </div>
      </div>
    </Link>
  );
}

// ─── Space Card ───────────────────────────────────────────────
function SpaceCard({ s }: { s: Space }) {
  return (
    // پس‌زمینه کارت: خاکستری تیره، حاشیه: خاکستری تیره، هاور: بنفش
    <Link
      href={`/community/${s.slug}`}
      className="bg-[#141419] border border-white/10 rounded-xl p-5 hover:border-purple-500/50 transition-all group"
    >
      <div className="flex items-start justify-between mb-3">
        {/* رنگ آیکن: کمی روشن‌تر */}
        <span className="text-3xl text-gray-300">{s.icon}</span>
        {s.isFeatured && (
          // رنگ Featured: مشابه قبل (amber-400)
          <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full">Featured</span>
        )}
      </div>
      {/* رنگ نام: سفید/خاکستری روشن، هاور: بنفش */}
      <p className="font-semibold text-white group-hover:text-purple-300 transition-colors">{s.name}</p>
      {/* رنگ توضیحات: خاکستری */}
      <p className="text-xs text-gray-500 mt-1 line-clamp-2">{s.description}</p>
      <div className="flex items-center gap-3 mt-4 text-xs text-gray-500">
        <span>👥 {s.memberCount.toLocaleString()}</span>
        <span>📝 {s.postCount.toLocaleString()}</span>
        {s.isJoined
          ? <span className="ml-auto text-emerald-400 font-medium">Joined ✓</span>
          : <span className="ml-auto text-purple-400 font-medium">Join →</span> // رنگ Join: بنفش
        }
      </div>
    </Link>
  );
}

// ─── Member Row ───────────────────────────────────────────────
function MemberRow({ m }: { m: Member }) {
  const statusDot: Record<string, string> = {
    online: 'bg-emerald-400',
    away: 'bg-amber-400',
    offline: 'bg-gray-600', // رنگ آفلاین: خاکستری تیره
  };
  return (
    // هاور: کمی روشن‌تر از پس‌زمینه اصلی
    <div className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-800/60 transition-colors">
      <div className="relative">
        <img
          src={m.avatar ?? `https://api.dicebear.com/7.x/initials/svg?seed=${m.name}`}
          alt={m.name}
          className="w-9 h-9 rounded-full"
        />
        {/* رنگ نقطه وضعیت: سبز، زرد، خاکستری تیره */}
        <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-gray-900 ${statusDot[m.status]}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-200 truncate">{m.name}</p> {/* نام: خاکستری روشن */}
        <p className="text-xs text-gray-500">@{m.username}</p> {/* نام کاربری: خاکستری */}
      </div>
      <div className="text-right">
        {/* رنگ امتیاز: بنفش */}
        <p className="text-xs font-semibold text-purple-400">{m.reputation.toLocaleString()}</p>
        <p className="text-xs text-gray-600">rep</p> {/* لیبل rep: خاکستری */}
      </div>
    </div>
  );
}

// ─── Activity Row ─────────────────────────────────────────────
function ActivityRow({ item }: { item: ActivityItem }) {
  const icons: Record<string, string> = {
    new_member: '👋', new_post: '📝', new_idea: '💡',
    milestone: '🏆', achievement: '⭐',
  };
  const labels: Record<string, string> = {
    new_member: 'joined the community',
    new_post: 'posted in',
    new_idea: 'submitted an idea',
    milestone: 'reached a milestone',
    achievement: 'earned an achievement',
  };
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="text-base mt-0.5">{icons[item.type]}</span>
      <div className="flex-1 min-w-0">
        {/* رنگ متن فعالیت: خاکستری روشن، نام کاربر: سفید، لینک: بنفش */}
        <p className="text-xs text-gray-300"><span className="font-medium text-white">{item.actor.name}</span>
          {' '}{labels[item.type]}
          {item.target && (
            <> <Link href={item.target.href} className="text-purple-400 hover:underline">{item.target.label}</Link></>
          )}
        </p>
        {/* رنگ زمان: خاکستری */}
        <p className="text-xs text-gray-600 mt-0.5">
          {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </div>
  );
}

// ─── Quick Action Link ────────────────────────────────────────
function QuickLink({ label, href, icon: Icon }: { label: string; href: string; icon: React.ElementType }) {
  return (
    // هاور: خاکستری تیره
    <Link
      href={href}
      className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-gray-800 transition-colors group"
    >
      {/* رنگ آیکن: خاکستری، هاور: بنفش */}
      <Icon size={15} className="text-gray-500 group-hover:text-purple-400 transition-colors" />
      {/* رنگ لیبل: خاکستری، هاور: خاکستری روشن */}
      <span className="text-sm text-gray-400 group-hover:text-gray-200 transition-colors">{label}</span>
      {/* رنگ فلش: خاکستری، هاور: خاکستری */}
      <ArrowRight size={13} className="ml-auto text-gray-600 group-hover:text-gray-400 transition-colors" />
    </Link>
  );
}

// ─── Page ─────────────────────────────────────────────────────
export default function CommunityHubPage() {
  return (
    // پس‌زمینه کلی: مشکی تیره، متن: خاکستری روشن
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-10 bg-[#0c0c0e] text-gray-300">

      {/* Hero */}
      {/* پس‌زمینه هیرو: گرادیانت تیره با حاشیه بنفش */}
      <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-purple-900/40 via-indigo-900/30 to-[#141419] border border-purple-500/20 p-8">
        {/* افکت گرادیانت داخلی: بنفش */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-purple-600/10 via-transparent to-transparent" />
        <div className="relative">
          <div className="flex items-center gap-2 mb-3">
            {/* رنگ آیکن Zap: بنفش */}
            <Zap size={16} className="text-purple-400" />
            <span className="text-sm text-purple-400 font-medium">Community Hub</span>
          </div>
          {/* رنگ عنوان: سفید */}
          <h1 className="text-3xl font-bold text-white mb-2">Welcome back 👋</h1>
          {/* رنگ متن توضیحات: خاکستری */}
          <p className="text-gray-400 max-w-xl">
            Connect with {MOCK_STATS.totalMembers.toLocaleString()} innovators, share ideas, and shape the future together.
          </p>
          <div className="flex items-center gap-3 mt-5">
            {/* دکمه اصلی: بنفش */}
            <Link
              href="/community/discussions/new"
              className="px-5 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors"
            >
              Start a Discussion
            </Link>
            {/* دکمه ثانویه: خاکستری/بنفش */}
            <Link
              href="/community/spaces"
              className="px-5 py-2.5 rounded-lg border border-gray-700 hover:border-purple-500/50 text-gray-300 text-sm font-medium transition-colors"
            >
              Explore Spaces
            </Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      {/* پس‌زمینه آمار: خاکستری تیره، حاشیه: خاکستری تیره */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Members" value={MOCK_STATS.totalMembers.toLocaleString()}
          sub={`+${MOCK_STATS.weeklyGrowth}% this week`} icon={Users} color="bg-purple-600" // رنگ آیکون: بنفش
        />
        <StatCard label="Active Today" value={MOCK_STATS.activeToday.toLocaleString()} icon={Zap} color="bg-emerald-600" /> {/* رنگ آیکون: سبز */}
        <StatCard label="Discussions" value={MOCK_STATS.totalPosts.toLocaleString()} icon={MessageSquare} color="bg-blue-600" /> {/* رنگ آیکون: آبی */}
        <StatCard label="Ideas Submitted" value={MOCK_STATS.totalIdeas.toLocaleString()} icon={Lightbulb} color="bg-amber-600" /> {/* رنگ آیکون: کهربایی */}
      </div>

      {/* Main Grid */}
      {/* پس‌زمینه گرید: مشکی تیره */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Left col */}
        <div className="lg:col-span-2 space-y-8">

          {/* Hot Discussions */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                {/* رنگ آیکن Flame: نارنجی */}
                <Flame size={18} className="text-orange-400" />
                <h2 className="font-semibold text-white">Hot Discussions</h2>
              </div>
              {/* لینک View all: بنفش */}
              <Link href="/community/discussions" className="text-sm text-purple-400 hover:underline flex items-center gap-1">
                View all <ArrowRight size={14} />
              </Link>
            </div>
            {/* پس‌زمینه بخش: خاکستری تیره، حاشیه: خاکستری تیره */}
            <div className="bg-[#141419] border border-white/10 rounded-xl divide-y divide-white/10">
              {MOCK_DISCUSSIONS.map(d => <DiscussionRow key={d.id} d={d} />)}
            </div>
          </section>

          {/* Featured Spaces */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                {/* رنگ آیکن Compass: آبی */}
                <Compass size={18} className="text-blue-400" />
                <h2 className="font-semibold text-white">Featured Spaces</h2>
              </div>
              {/* لینک All spaces: بنفش */}
              <Link href="/community/spaces" className="text-sm text-purple-400 hover:underline flex items-center gap-1">
                All spaces <ArrowRight size={14} />
              </Link>
            </div>
            {/* فضای بین کارت‌ها */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {MOCK_SPACES.map(s => <SpaceCard key={s.id} s={s} />)}
            </div>
          </section>
        </div>

        {/* Right col */}
        <div className="space-y-6">

          {/* Top Members */}
          {/* پس‌زمینه کارت: خاکستری تیره، حاشیه: خاکستری تیره */}
          <section className="bg-[#141419] border border-white/10 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                {/* رنگ آیکن Star: کهربایی */}
                <Star size={16} className="text-amber-400" />
                <h3 className="font-semibold text-white text-sm">Top Members</h3>
              </div>
              {/* لینک See all: بنفش */}
              <Link href="/community/members" className="text-xs text-purple-400 hover:underline">See all</Link>
            </div>
            <div className="space-y-1">
              {MOCK_MEMBERS.map(m => <MemberRow key={m.id} m={m} />)}
            </div>
          </section>

          {/* Live Activity */}
          {/* پس‌زمینه کارت: خاکستری تیره، حاشیه: خاکستری تیره */}
          <section className="bg-[#141419] border border-white/10 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              {/* نقطه متحرک: سبز */}
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <h3 className="font-semibold text-white text-sm">Live Activity</h3>
            </div>
            <div className="divide-y divide-white/10">
              {MOCK_ACTIVITY.map(item => <ActivityRow key={item.id} item={item} />)}
            </div>
          </section>

          {/* Quick Actions */}
          {/* پس‌زمینه کارت: خاکستری تیره، حاشیه: خاکستری تیره */}
          <section className="bg-[#141419] border border-white/10 rounded-xl p-5">
            <h3 className="font-semibold text-white text-sm mb-3">Quick Actions</h3>
            <div className="space-y-1">
              <QuickLink label="Browse all Spaces"    href="/community/spaces"       icon={Compass} />
              <QuickLink label="View Leaderboard"     href="/community/members"      icon={TrendingUp} />
              <QuickLink label="Submit an Idea"       href="/community/ideas/new"    icon={Lightbulb} />
              <QuickLink label="Recent Discussions"   href="/community/discussions"  icon={Clock} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
