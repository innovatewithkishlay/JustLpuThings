"use client"

import * as React from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
    ArrowRight,
    ArrowUpRight,
    BookOpen,
    Clock,
    Flame,
    GraduationCap,
    Lock,
    Search,
    Sparkles,
    Trophy,
    TrendingUp,
    MessageSquare,
    ExternalLink,
    Play,
    CheckCircle2
} from 'lucide-react'
import { WHATSAPP_COMMUNITY_LINK } from '@/lib/constants'
import { useAuth } from '@/contexts/AuthContext'
import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import { FeedbackModal } from '@/components/modals/FeedbackModal'
import {
    BarChart,
    Bar,
    XAxis,
    Tooltip as RechartsTooltip,
    ResponsiveContainer,
    Cell
} from 'recharts'

interface Semester {
    number: number;
    is_active: boolean;
}

interface MathSubject {
    id: string;
    name: string;
    slug: string;
    semester_number: number;
}

interface AnalyticsData {
    total_time_spent: number;
    total_materials_opened: number;
    avg_completion_rate: number;
    most_studied_subject?: string;
    daily_activity?: {
        date: string;
        time_spent: number;
        materials_opened: number;
    }[];
    in_progress_materials?: {
        id: string;
        title: string;
        slug: string;
        last_page: number;
        total_pages: number;
        completion_percentage: number;
    }[];
}

interface LeaderboardData {
    leaderboard?: Array<{
        rank: number;
        name: string;
        email: string;
        totalTimeSpent: number;
        avatarUrl?: string | null;
    }>;
    currentUserRank?: {
        rank: number;
        totalTimeSpent: number;
        percentile: number;
    } | null;
}

function formatDuration(seconds: number): string {
    if (!seconds || seconds <= 0) return '0m'
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    if (h > 0) return `${h}h ${m}m`
    return `${m}m`
}

export default function DashboardPage() {
    const router = useRouter()
    const { user } = useAuth()
    const [isFeedbackOpen, setIsFeedbackOpen] = React.useState(false)
    const [activeFilter, setActiveFilter] = React.useState<'all' | 'active'>('all')

    // 1. Fetch Semesters
    const { data: semesters = [], isLoading: isSemLoading } = useQuery({
        queryKey: ["semesters"],
        queryFn: () => apiClient<Semester[]>('/materials/semesters').then(res => res || [])
    })

    // 2. Fetch Math Specials
    const { data: mathSpecial = [], isLoading: isMathLoading } = useQuery({
        queryKey: ["math-special"],
        queryFn: () => apiClient<MathSubject[]>('/materials/subjects/math-special').then(res => res || [])
    })

    // 3. Fetch User Study Analytics
    const { data: analytics } = useQuery<AnalyticsData>({
        queryKey: ["my-analytics"],
        queryFn: () => apiClient<AnalyticsData>('/users/me/analytics').catch(() => ({} as AnalyticsData)),
        staleTime: 60 * 1000
    })

    // 4. Fetch Leaderboard Top Snippet
    const { data: leaderboardData } = useQuery<LeaderboardData>({
        queryKey: ["leaderboard-summary"],
        queryFn: () => apiClient<LeaderboardData>('/leaderboard').catch(() => ({} as LeaderboardData)),
        staleTime: 5 * 60 * 1000
    })

    const handleSemesterClick = (id: number, active: boolean) => {
        if (!active) return
        router.push(`/dashboard/semester/${id}`)
    }

    const handleSubjectClick = (semesterId: number, subjectSlug: string) => {
        router.push(`/dashboard/semester/${semesterId}/subject/${subjectSlug}`)
    }

    const firstName = (user?.name || user?.email?.split('@')[0] || 'Scholar').split(' ')[0]
    const openCount = semesters.filter((s: Semester) => s.is_active).length
    const displayedSemesters = activeFilter === 'active' 
        ? semesters.filter((s: Semester) => s.is_active) 
        : semesters

    // Format daily activity data for miniature Fireart bar chart
    const chartData = React.useMemo(() => {
        if (!analytics?.daily_activity || analytics.daily_activity.length === 0) {
            return [
                { day: 'Mon', mins: 15 },
                { day: 'Tue', mins: 35 },
                { day: 'Wed', mins: 20 },
                { day: 'Thu', mins: 45 },
                { day: 'Fri', mins: 30 },
                { day: 'Sat', mins: 55 },
                { day: 'Sun', mins: 40 }
            ]
        }
        return analytics.daily_activity.map(item => {
            const dateObj = new Date(item.date)
            const dayName = isNaN(dateObj.getTime()) ? item.date : dateObj.toLocaleDateString('en-US', { weekday: 'short' })
            return {
                day: dayName,
                mins: Math.round(item.time_spent / 60)
            }
        })
    }, [analytics])

    const totalSeconds = analytics?.total_time_spent || 0
    const inProgressList = analytics?.in_progress_materials || []
    const userRank = leaderboardData?.currentUserRank?.rank
    const topChampions = (leaderboardData?.leaderboard || []).slice(0, 3)

    return (
        <div className="min-h-screen pb-24 page-container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            
            {/* 1. Fireart Top Header Banner */}
            <motion.div 
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-r from-card/90 via-card to-card/60 p-6 sm:p-8 mb-8 backdrop-blur-md shadow-sm"
            >
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div>
                        <div className="flex items-center gap-2.5 mb-2.5">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                                <Sparkles className="w-3.5 h-3.5 text-primary" />
                                Student Workspace
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                                <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                                Active Streak
                            </span>
                        </div>
                        <h1 className="font-heading text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                            Welcome back, {firstName} 👋
                        </h1>
                        <p className="text-sm sm:text-base text-muted-foreground mt-1.5 max-w-xl">
                            Track your study velocity, revision tasks, notes and semester roadmaps all in one workspace.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <Link
                            href="/search"
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-background hover:bg-muted/80 text-foreground text-sm font-medium transition-all shadow-xs"
                        >
                            <Search className="w-4 h-4 text-muted-foreground" />
                            <span>Quick Search</span>
                            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono rounded bg-muted text-muted-foreground border border-border">⌘K</kbd>
                        </Link>
                        <a
                            href={WHATSAPP_COMMUNITY_LINK}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-all shadow-xs"
                        >
                            <span className="w-2 h-2 rounded-full bg-emerald-200 animate-pulse" />
                            WhatsApp Channel
                            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                        </a>
                    </div>
                </div>
            </motion.div>

            {/* 2. KPI / Metric Cards (Fireart 4-Stat Grid) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {/* Stat 1: Time Spent */}
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 }}
                    className="p-5 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between hover:border-primary/40 transition-colors"
                >
                    <div className="flex items-center justify-between text-muted-foreground mb-3">
                        <span className="text-xs font-semibold uppercase tracking-wider">Study Time</span>
                        <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                            <Clock className="w-4 h-4" />
                        </div>
                    </div>
                    <div>
                        <div className="text-2xl sm:text-3xl font-heading font-bold text-foreground">
                            {formatDuration(totalSeconds)}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                            <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Total tracked study</span>
                        </div>
                    </div>
                </motion.div>

                {/* Stat 2: In-Progress Tasks */}
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="p-5 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between hover:border-primary/40 transition-colors"
                >
                    <div className="flex items-center justify-between text-muted-foreground mb-3">
                        <span className="text-xs font-semibold uppercase tracking-wider">In Progress</span>
                        <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            <BookOpen className="w-4 h-4" />
                        </div>
                    </div>
                    <div>
                        <div className="text-2xl sm:text-3xl font-heading font-bold text-foreground">
                            {inProgressList.length}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-amber-500" />
                            <span>Active documents</span>
                        </div>
                    </div>
                </motion.div>

                {/* Stat 3: Semesters Ready */}
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="p-5 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between hover:border-primary/40 transition-colors"
                >
                    <div className="flex items-center justify-between text-muted-foreground mb-3">
                        <span className="text-xs font-semibold uppercase tracking-wider">Semesters</span>
                        <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                            <GraduationCap className="w-4 h-4" />
                        </div>
                    </div>
                    <div>
                        <div className="text-2xl sm:text-3xl font-heading font-bold text-foreground">
                            {openCount} / {semesters.length || 8}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            <span>Available now</span>
                        </div>
                    </div>
                </motion.div>

                {/* Stat 4: Leaderboard Standing */}
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="p-5 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between hover:border-primary/40 transition-colors cursor-pointer group"
                    onClick={() => router.push('/dashboard/leaderboard')}
                >
                    <div className="flex items-center justify-between text-muted-foreground mb-3">
                        <span className="text-xs font-semibold uppercase tracking-wider">Campus Rank</span>
                        <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform">
                            <Trophy className="w-4 h-4" />
                        </div>
                    </div>
                    <div>
                        <div className="text-2xl sm:text-3xl font-heading font-bold text-foreground">
                            {userRank ? `#${userRank}` : 'Top Tier'}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-primary font-medium mt-1">
                            <span>Open leaderboard</span>
                            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                    </div>
                </motion.div>
            </div>

            {/* 3. Main Workspace Grid (Two Column Layout) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                
                {/* LEFT MAIN AREA (8 Cols) */}
                <div className="lg:col-span-8 space-y-8">
                    
                    {/* A. Continue Reading (Active Study Tasks) */}
                    {inProgressList.length > 0 && (
                        <section aria-labelledby="in-progress-heading" className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-primary" />
                                    <h2 id="in-progress-heading" className="font-heading text-lg sm:text-xl font-bold text-foreground">
                                        Continue Where You Left Off
                                    </h2>
                                </div>
                                <span className="text-xs text-muted-foreground font-mono">
                                    {inProgressList.length} Ongoing
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {inProgressList.map((item) => (
                                    <div
                                        key={item.id}
                                        onClick={() => router.push(`/viewer/${item.slug}`)}
                                        className="group relative p-4 rounded-xl border border-border bg-card hover:border-primary/50 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between"
                                    >
                                        <div>
                                            <div className="flex items-start justify-between gap-2 mb-2">
                                                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-muted text-muted-foreground uppercase">
                                                    Study Doc
                                                </span>
                                                <span className="p-1.5 rounded-lg bg-primary/10 text-primary opacity-80 group-hover:opacity-100 group-hover:scale-105 transition-all">
                                                    <Play className="w-3 h-3 fill-primary text-primary" />
                                                </span>
                                            </div>
                                            <h3 className="font-medium text-sm text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                                                {item.title}
                                            </h3>
                                            <p className="text-xs text-muted-foreground mt-1">
                                                Page {item.last_page || 1} of {item.total_pages || '?'}
                                            </p>
                                        </div>

                                        <div className="mt-4 pt-3 border-t border-border/60">
                                            <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground mb-1.5">
                                                <span>Progress</span>
                                                <span>{Math.round(item.completion_percentage || 0)}%</span>
                                            </div>
                                            <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                                                <div 
                                                    className="h-full bg-primary rounded-full transition-all duration-500"
                                                    style={{ width: `${Math.min(100, Math.max(5, item.completion_percentage || 0))}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    {/* B. Semesters Hub (Kanban / Module Cards) */}
                    <section aria-labelledby="semesters-heading" className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border">
                            <div>
                                <h2 id="semesters-heading" className="font-heading text-xl sm:text-2xl font-bold text-foreground">
                                    Semester Roadmaps
                                </h2>
                                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                                    Curated syllabus, verified handwritten notes, PYQs and CA assignments.
                                </p>
                            </div>

                            {/* View Switcher Pills */}
                            <div className="flex items-center p-1 rounded-xl bg-muted/80 border border-border text-xs font-medium self-start sm:self-auto">
                                <button
                                    type="button"
                                    onClick={() => setActiveFilter('all')}
                                    className={`px-3 py-1 rounded-lg transition-all ${activeFilter === 'all' ? 'bg-card text-foreground shadow-xs font-semibold' : 'text-muted-foreground hover:text-foreground'}`}
                                >
                                    All (8)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveFilter('active')}
                                    className={`px-3 py-1 rounded-lg transition-all ${activeFilter === 'active' ? 'bg-card text-foreground shadow-xs font-semibold' : 'text-muted-foreground hover:text-foreground'}`}
                                >
                                    Active ({openCount})
                                </button>
                            </div>
                        </div>

                        {/* Semester Card Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
                            {isSemLoading ? (
                                Array.from({ length: 8 }).map((_, i) => (
                                    <div key={i} className="h-44 rounded-2xl bg-muted/60 animate-pulse" />
                                ))
                            ) : (
                                displayedSemesters.map((sem: Semester) => (
                                    <div
                                        key={sem.number}
                                        onClick={() => handleSemesterClick(sem.number, sem.is_active)}
                                        className={`group relative h-44 rounded-2xl p-5 flex flex-col justify-between transition-all select-none ${
                                            sem.is_active
                                                ? 'bg-card border border-border hover:border-primary/60 hover:-translate-y-1 hover:shadow-md cursor-pointer'
                                                : 'border border-dashed border-border/80 bg-muted/30 text-muted-foreground cursor-not-allowed opacity-75'
                                        }`}
                                    >
                                        <div className="flex items-start justify-between">
                                            <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                                                Term
                                            </span>
                                            {sem.is_active ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                                    Active
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-muted text-muted-foreground border border-border">
                                                    <Lock className="w-3 h-3" />
                                                    Soon
                                                </span>
                                            )}
                                        </div>

                                        <div>
                                            <div className="text-4xl font-heading font-extrabold tracking-tight text-foreground group-hover:text-primary transition-colors">
                                                0{sem.number}
                                            </div>
                                            <div className="text-xs font-medium text-foreground mt-1">
                                                Semester {sem.number}
                                            </div>
                                            <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                                                {sem.is_active ? 'Notes, PYQs, Papers' : 'Opening in batch roll'}
                                            </p>
                                        </div>

                                        <div className="pt-2 border-t border-border/50 flex items-center justify-between text-xs text-muted-foreground">
                                            <span className="font-mono text-[10px]">
                                                {sem.is_active ? 'Explore ->' : 'Locked'}
                                            </span>
                                            {sem.is_active && (
                                                <ArrowRight className="w-3.5 h-3.5 text-primary opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </section>

                    {/* C. Quick Exam Prep Subjects */}
                    {(mathSpecial.length > 0 || isMathLoading) && (
                        <section aria-labelledby="special-subjects-heading" className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h2 id="special-subjects-heading" className="font-heading text-lg sm:text-xl font-bold text-foreground">
                                        High-Yield Subjects
                                    </h2>
                                    <p className="text-xs text-muted-foreground">
                                        Direct shortcuts to heavy-weightage university subjects.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {isMathLoading ? (
                                    Array.from({ length: 2 }).map((_, i) => (
                                        <div key={i} className="h-20 rounded-xl bg-muted/60 animate-pulse" />
                                    ))
                                ) : (
                                    mathSpecial.map((sub: MathSubject) => (
                                        <div
                                            key={sub.id}
                                            onClick={() => handleSubjectClick(sub.semester_number, sub.slug)}
                                            className="group p-4 rounded-xl border border-border bg-card hover:border-primary/50 hover:shadow-xs transition-all cursor-pointer flex items-center justify-between"
                                        >
                                            <div className="flex items-center gap-3.5">
                                                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-mono font-bold text-xs uppercase">
                                                    {sub.slug.slice(0, 3)}
                                                </div>
                                                <div>
                                                    <div className="font-heading font-semibold text-sm sm:text-base text-foreground group-hover:text-primary transition-colors">
                                                        {sub.name}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground font-mono">
                                                        Sem {sub.semester_number} • {sub.slug.toUpperCase()}
                                                    </div>
                                                </div>
                                            </div>
                                            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                                        </div>
                                    ))
                                )}
                            </div>
                        </section>
                    )}
                </div>

                {/* RIGHT SIDEBAR WIDGETS (4 Cols - Fireart Productivity Column) */}
                <div className="lg:col-span-4 space-y-6">
                    
                    {/* Widget 1: Weekly Study Velocity Mini-Chart */}
                    <div className="p-5 rounded-2xl border border-border bg-card shadow-xs">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="font-heading font-bold text-base text-foreground">Study Velocity</h3>
                                <p className="text-xs text-muted-foreground">Minutes studied past 7 days</p>
                            </div>
                            <span className="p-2 rounded-xl bg-primary/10 text-primary">
                                <TrendingUp className="w-4 h-4" />
                            </span>
                        </div>

                        <div className="h-36 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData} margin={{ top: 5, right: 0, left: -25, bottom: 0 }}>
                                    <XAxis 
                                        dataKey="day" 
                                        axisLine={false} 
                                        tickLine={false} 
                                        tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} 
                                    />
                                    <RechartsTooltip 
                                        formatter={(val: any) => [`${val} mins`, 'Study Time']}
                                        contentStyle={{
                                            backgroundColor: 'var(--color-card)',
                                            borderColor: 'var(--color-border)',
                                            borderRadius: '8px',
                                            fontSize: '12px'
                                        }}
                                    />
                                    <Bar dataKey="mins" radius={[6, 6, 2, 2]}>
                                        {chartData.map((_, index) => (
                                            <Cell 
                                                key={`cell-${index}`} 
                                                fill={index === chartData.length - 1 ? 'var(--color-primary)' : 'var(--color-input)'} 
                                            />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Widget 2: Study Champions Leaderboard Preview */}
                    <div className="p-5 rounded-2xl border border-border bg-card shadow-xs">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Trophy className="w-4 h-4 text-amber-500" />
                                <h3 className="font-heading font-bold text-base text-foreground">Top Champions</h3>
                            </div>
                            <Link 
                                href="/dashboard/leaderboard" 
                                className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                            >
                                All ranks <ArrowRight className="w-3 h-3" />
                            </Link>
                        </div>

                        {topChampions.length === 0 ? (
                            <div className="p-4 rounded-xl bg-muted/40 text-center text-xs text-muted-foreground">
                                Be the first champion this week! Start studying to earn your spot.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {topChampions.map((champ, idx) => (
                                    <div key={champ.rank || idx} className="flex items-center justify-between p-2.5 rounded-xl bg-muted/40 hover:bg-muted/70 transition-colors">
                                        <div className="flex items-center gap-3">
                                            <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${
                                                idx === 0 ? 'bg-amber-400 text-amber-950' : idx === 1 ? 'bg-slate-300 text-slate-800' : 'bg-amber-700/80 text-white'
                                            }`}>
                                                {idx + 1}
                                            </span>
                                            <div>
                                                <div className="text-xs font-semibold text-foreground line-clamp-1">
                                                    {champ.name || champ.email.split('@')[0]}
                                                </div>
                                                <div className="text-[10px] text-muted-foreground font-mono">
                                                    {formatDuration(champ.totalTimeSpent)}
                                                </div>
                                            </div>
                                        </div>
                                        <span className="text-xs">
                                            {idx === 0 ? '👑' : idx === 1 ? '🥈' : '🥉'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Widget 3: Quick Action & Community Cards */}
                    <div className="space-y-3">
                        {/* WhatsApp Community Card */}
                        <a
                            href={WHATSAPP_COMMUNITY_LINK}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group block p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 hover:border-emerald-500/50 transition-all shadow-xs"
                        >
                            <div className="flex items-start justify-between">
                                <div className="space-y-1">
                                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                        Community Broadcast
                                    </span>
                                    <h4 className="font-heading font-bold text-sm text-foreground">
                                        Just LPU Things (25-29)
                                    </h4>
                                    <p className="text-xs text-muted-foreground">
                                        Exam alerts, instant PDF drops and answer leaks.
                                    </p>
                                </div>
                                <ArrowUpRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                            </div>
                        </a>

                        {/* Request Missing Notes */}
                        <Link
                            href="/dashboard/requests"
                            className="group block p-4 rounded-2xl border border-border bg-card hover:border-primary/40 transition-all shadow-xs"
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 rounded-xl bg-primary/10 text-primary">
                                        <MessageSquare className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <div className="font-heading font-semibold text-sm text-foreground">
                                            Ask the Admin
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            Missing notes or broken links? Report here.
                                        </div>
                                    </div>
                                </div>
                                <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-transform" />
                            </div>
                        </Link>

                        {/* Leave Feedback Modal Button */}
                        <button
                            type="button"
                            onClick={() => setIsFeedbackOpen(true)}
                            className="w-full text-left p-4 rounded-2xl border border-border bg-card hover:border-primary/40 transition-all shadow-xs group"
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                        <Sparkles className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <div className="font-heading font-semibold text-sm text-foreground">
                                            Rate Your Experience
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            Help us make JustLPUThings even better.
                                        </div>
                                    </div>
                                </div>
                                <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-transform" />
                            </div>
                        </button>
                    </div>

                </div>
            </div>

            {/* Feedback Modal */}
            <FeedbackModal
                isOpen={isFeedbackOpen}
                onClose={() => setIsFeedbackOpen(false)}
            />
        </div>
    )
}
