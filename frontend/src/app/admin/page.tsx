"use client"

import * as React from 'react'
import { useState, useRef, useEffect, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import { DashboardSkeleton } from '@/components/skeletons/dashboard-skeleton'
import {
    Loader2,
    Trash2,
    Edit3,
    Check,
    FileUp,
    Search,
    TrendingUp,
    Users,
    Layers,
    BookOpen,
    Eye,
    Plus,
    Calendar,
    ArrowUpRight,
    Youtube,
    FileText,
    CheckCircle2,
    AlertCircle,
    Activity,
    Clock,
    X,
    Filter
} from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { AdminShell, AdminView, viewFromHash } from '@/components/app/AdminShell'
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    Tooltip as RechartsTooltip,
    ResponsiveContainer,
    CartesianGrid
} from 'recharts'

interface TelemetryStats {
    totalUsers: number;
    totalMaterials: number;
    totalViews: number;
    activeUsers: number;
    flaggedUsers: number;
    visitsToday: number;
    visitsYesterday: number;
    totalUniqueVisitors: number;
    totalTraffic: number;
    trafficToday: number;
    totalSessions: number;
}

interface TrafficDay {
    date: string;
    totalHits: number;
    uniqueVisitors: number;
    newUsers: number;
}

interface Material {
    id: string;
    semester_number?: number;
    subject_name?: string;
    category?: string;
    unit?: string;
    title: string;
    description?: string;
    total_views?: string | number;
    viewCount?: number;
    created_at?: string;
    createdAt?: string;
    youtube_url?: string;
}

interface Subject {
    id: string;
    name: string;
    slug: string;
    semester_number: number;
}

interface Semester {
    number: number;
    is_active: boolean;
}

const CATEGORY_MAP: Record<string, { label: string; tone: string }> = {
    notes: { label: 'Notes', tone: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20' },
    pyqs: { label: 'End-term / PYQs', tone: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20' },
    midterm: { label: 'Mid-term', tone: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' },
    ca: { label: 'CA Assignment', tone: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' },
    ppt: { label: 'Lecture Slides', tone: 'bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-500/20' },
    syllabus: { label: 'Syllabus', tone: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20' },
    other: { label: 'Other', tone: 'bg-muted text-muted-foreground border-border' },
}

export default function AdminDashboard() {
    const queryClient = useQueryClient()
    const fileInputRef = useRef<HTMLInputElement>(null)

    const [activeView, setActiveView] = useState<AdminView>('OVERVIEW')
    const [isNavCollapsed, setIsNavCollapsed] = useState(false)
    const [isAdvancedAnalyticsOpen, setIsAnalyticsOpen] = useState(false)

    // Sync active view from URL hash
    useEffect(() => {
        const sync = () => setActiveView(viewFromHash(window.location.hash))
        sync()
        window.addEventListener('hashchange', sync)
        return () => window.removeEventListener('hashchange', sync)
    }, [])

    const selectView = (view: AdminView) => {
        setActiveView(view)
        const hash = view === 'OVERVIEW' ? '' : view === 'LIBRARY' ? '#library' : view === 'REGISTRY' ? '#registry' : '#upload'
        window.history.replaceState(null, '', `/admin${hash}`)
    }

    // --- State: Upload Form ---
    const [uploadForm, setUploadForm] = useState({
        title: '',
        description: '',
        youtube_url: '',
        semester: '1',
        subject: '',
        category: 'notes',
        unit: ''
    })
    const [file, setFile] = useState<File | null>(null)

    // --- State: Subject Creation ---
    const [newSubjectName, setNewSubjectName] = useState('')
    const [newSubjectSem, setNewSubjectSem] = useState('1')

    // --- State: Edit Material ---
    const [editingMaterial, setEditingMaterial] = useState<Material | null>(null)
    const [editData, setEditData] = useState({ title: '', description: '' })

    // --- State: Delete Confirmation ---
    const [deletingMaterial, setDeletingMaterial] = useState<Material | null>(null)
    const [deleteConfirmText, setDeleteConfirmText] = useState('')

    // --- State: Library Filters & Search ---
    const [librarySearch, setLibrarySearch] = useState('')
    const [librarySemFilter, setLibrarySemFilter] = useState<string>('all')
    const [libraryCategoryFilter, setLibraryCategoryFilter] = useState<string>('all')

    // --- Queries ---
    const { data: stats, isLoading: statsLoading } = useQuery({
        queryKey: ["admin", "analytics"],
        queryFn: () => apiClient<TelemetryStats>('/admin/telemetry'),
        refetchInterval: 15000 // 15s real-time pulse
    })

    const { data: trafficHistory = [] } = useQuery({
        queryKey: ["admin", "traffic"],
        queryFn: () => apiClient<TrafficDay[]>('/admin/traffic?days=30'),
        refetchInterval: 60000 // 1 min refresh
    })

    const { data: allMaterials = [], isLoading: materialsLoading } = useQuery({
        queryKey: ["admin", "materials", "all"],
        queryFn: () => apiClient<Material[]>('/materials?admin=true')
    })

    const { data: subjects = [], isLoading: subjectsLoading } = useQuery({
        queryKey: ["admin", "subjects"],
        queryFn: () => apiClient<Subject[]>('/admin/subjects').then(res => res || [])
    })

    const { data: semesters = [] } = useQuery({
        queryKey: ["admin", "semesters"],
        queryFn: () => apiClient<Semester[]>('/admin/subjects/semesters').then(res => res || [])
    })

    // --- Mutations ---
    const toggleSemesterMutation = useMutation({
        mutationFn: async ({ number, isActive }: { number: number, isActive: boolean }) => {
            return await apiClient(`/admin/subjects/semesters/${number}/status`, {
                method: 'PATCH',
                body: JSON.stringify({ isActive })
            })
        },
        onSuccess: () => {
            toast.success('Semester status updated')
            queryClient.invalidateQueries({ queryKey: ["admin", "semesters"] })
        },
        onError: (err: any) => toast.error(err.message || 'Failed to update semester')
    })

    const createSubjectMutation = useMutation({
        mutationFn: async (data: { name: string, semesterNumber: number }) => {
            return await apiClient('/admin/subjects', {
                method: 'POST',
                body: JSON.stringify(data)
            })
        },
        onSuccess: () => {
            toast.success('Subject registered successfully!')
            queryClient.invalidateQueries({ queryKey: ["admin", "subjects"] })
            queryClient.invalidateQueries({ queryKey: ["math-special"] })
            setNewSubjectName('')
        },
        onError: (err: any) => toast.error(err.message || 'Failed to add subject')
    })

    const handleCreateSubject = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const trimmed = newSubjectName.trim();
        if (!trimmed) {
            toast.error('Please enter a subject name');
            return;
        }
        if (trimmed.length < 2) {
            toast.error('Subject name must be at least 2 characters');
            return;
        }
        const semNum = parseInt(newSubjectSem, 10);
        const exists = subjects.some((s: Subject) =>
            s.name.toLowerCase() === trimmed.toLowerCase() &&
            s.semester_number === semNum
        );
        if (exists) {
            toast.error(`"${trimmed}" already exists in Semester ${semNum}`);
            return;
        }
        createSubjectMutation.mutate({ name: trimmed, semesterNumber: semNum });
    };

    const deleteSubjectMutation = useMutation({
        mutationFn: async (id: string) => {
            return await apiClient(`/admin/subjects/${id}`, { method: 'DELETE' })
        },
        onSuccess: () => {
            toast.success('Subject removed')
            queryClient.invalidateQueries({ queryKey: ["admin", "subjects"] })
            queryClient.invalidateQueries({ queryKey: ["admin", "materials", "all"] })
        },
        onError: (err: any) => toast.error(err.message || 'Failed to remove subject')
    })

    const uploadMutation = useMutation({
        mutationFn: async (formData: FormData) => {
            return await apiClient('/admin/materials', {
                method: 'POST',
                body: formData
            })
        },
        onSuccess: () => {
            toast.success('Material deployed successfully!')
            queryClient.invalidateQueries({ queryKey: ["admin", "materials", "all"] })
            queryClient.invalidateQueries({ queryKey: ["admin", "analytics"] })
            setUploadForm(prev => ({ ...prev, title: '', description: '', youtube_url: '', unit: '' }))
            setFile(null)
            if (fileInputRef.current) fileInputRef.current.value = ''
            selectView('LIBRARY')
        },
        onError: (err: any) => toast.error(err.message || 'Deployment failed')
    })

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            return await apiClient(`/admin/materials/${id}`, { method: 'DELETE' })
        },
        onSuccess: () => {
            toast.success('Material purged from database & storage')
            queryClient.invalidateQueries({ queryKey: ["admin", "materials", "all"] })
            queryClient.invalidateQueries({ queryKey: ["admin", "analytics"] })
            setDeletingMaterial(null)
            setDeleteConfirmText('')
        },
        onError: (err: any) => toast.error(err.message || 'Purge failed')
    })

    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string, data: any }) => {
            return await apiClient(`/admin/materials/${id}`, {
                method: 'PATCH',
                body: JSON.stringify(data)
            })
        },
        onSuccess: () => {
            toast.success('Metadata updated successfully')
            queryClient.invalidateQueries({ queryKey: ["admin", "materials", "all"] })
            queryClient.invalidateQueries({ queryKey: ["admin", "analytics"] })
            setEditingMaterial(null)
        },
        onError: (err: any) => toast.error(err.message || 'Update failed')
    })

    const handleUploadSubmit = (e: React.FormEvent) => {
        e.preventDefault()

        if (!uploadForm.title || uploadForm.title.length < 5) {
            toast.error('Material title must be at least 5 characters')
            return
        }

        if (!file && !uploadForm.youtube_url) {
            toast.error('You must provide either a PDF Document or a YouTube URL')
            return
        }

        const formData = new FormData()
        formData.append('title', uploadForm.title)
        formData.append('description', uploadForm.description)
        formData.append('semester', uploadForm.semester)
        formData.append('subject', uploadForm.subject)
        formData.append('category', uploadForm.category)
        if (uploadForm.unit) formData.append('unit', uploadForm.unit)
        if (uploadForm.youtube_url) formData.append('youtube_url', uploadForm.youtube_url)
        if (file) formData.append('file', file)

        uploadMutation.mutate(formData)
    }

    // Filter subjects for the upload form based on chosen semester
    const availableSubjectsForUpload = useMemo(() => {
        const sem = parseInt(uploadForm.semester)
        return subjects.filter((s: Subject) => s.semester_number === sem)
    }, [subjects, uploadForm.semester])

    // Automatically pick the first subject when semester changes
    useEffect(() => {
        if (availableSubjectsForUpload.length > 0 && !availableSubjectsForUpload.some(s => s.id === uploadForm.subject)) {
            setUploadForm(prev => ({ ...prev, subject: availableSubjectsForUpload[0].id }))
        }
    }, [availableSubjectsForUpload, uploadForm.subject])

    // Filter library materials
    const filteredMaterials = useMemo(() => {
        const list = Array.isArray(allMaterials) ? allMaterials : []
        return list.filter((mat: Material) => {
            const matchesSearch = !librarySearch || 
                mat.title.toLowerCase().includes(librarySearch.toLowerCase()) ||
                (mat.subject_name && mat.subject_name.toLowerCase().includes(librarySearch.toLowerCase()))

            const matchesSem = librarySemFilter === 'all' || 
                String(mat.semester_number) === librarySemFilter

            const matchesCategory = libraryCategoryFilter === 'all' || 
                (mat.category || 'notes').toLowerCase() === libraryCategoryFilter.toLowerCase()

            return matchesSearch && matchesSem && matchesCategory
        })
    }, [allMaterials, librarySearch, librarySemFilter, libraryCategoryFilter])

    if (statsLoading || materialsLoading) {
        return <div className="page-container"><DashboardSkeleton /></div>
    }

    const trafficDays = (trafficHistory || []) as TrafficDay[]
    const todayHits = stats?.visitsToday || 0
    const yesterdayHits = stats?.visitsYesterday || 0
    const hitDelta = yesterdayHits > 0 ? Math.round(((todayHits - yesterdayHits) / yesterdayHits) * 100) : 0

    return (
        <AdminShell
            active={activeView}
            onSelect={selectView}
            collapsed={isNavCollapsed}
            onToggleCollapsed={() => setIsNavCollapsed(prev => !prev)}
        >
            {/* Top Workspace Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                <div>
                    <div className="flex items-center gap-2.5 mb-1.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            Live Telemetry Pulse
                        </span>
                        <span className="text-xs font-mono text-muted-foreground">
                            15s Refresh
                        </span>
                    </div>
                    <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                        {activeView === 'OVERVIEW' && 'Platform Command Center'}
                        {activeView === 'LIBRARY' && 'Material Library & Content'}
                        {activeView === 'REGISTRY' && 'Academic Terms & Subject Registry'}
                        {activeView === 'DEPLOYMENT' && 'Deploy Study Material'}
                    </h1>
                </div>

                <div className="flex items-center gap-2.5 self-start sm:self-auto">
                    {activeView !== 'DEPLOYMENT' && (
                        <button
                            type="button"
                            onClick={() => selectView('DEPLOYMENT')}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-xs shadow-xs hover:opacity-90 transition-opacity"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            Deploy Material
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => setIsAnalyticsOpen(true)}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border bg-card text-foreground font-medium text-xs hover:bg-muted/60 transition-colors"
                    >
                        <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                        30-Day Audit
                    </button>
                </div>
            </div>

            {/* ============================================================== */}
            {/* VIEW 1: OVERVIEW (Command Center)                             */}
            {/* ============================================================== */}
            {activeView === 'OVERVIEW' && (
                <div className="space-y-8">
                    {/* 4-KPI Metric Grid */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* KPI 1: Live Hits */}
                        <div className="p-5 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between">
                            <div className="flex items-center justify-between text-muted-foreground mb-3">
                                <span className="text-xs font-semibold uppercase tracking-wider">Visits Today</span>
                                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                    <Activity className="w-4 h-4" />
                                </div>
                            </div>
                            <div>
                                <div className="text-2xl sm:text-3xl font-heading font-bold text-foreground">
                                    {todayHits.toLocaleString('en-IN')}
                                </div>
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                                    <TrendingUp className={`w-3.5 h-3.5 ${hitDelta >= 0 ? 'text-emerald-500' : 'text-amber-500'}`} />
                                    <span>{hitDelta >= 0 ? `+${hitDelta}%` : `${hitDelta}%`} vs yesterday ({yesterdayHits})</span>
                                </div>
                            </div>
                        </div>

                        {/* KPI 2: Total Users */}
                        <div className="p-5 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between">
                            <div className="flex items-center justify-between text-muted-foreground mb-3">
                                <span className="text-xs font-semibold uppercase tracking-wider">Students Roster</span>
                                <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                                    <Users className="w-4 h-4" />
                                </div>
                            </div>
                            <div>
                                <div className="text-2xl sm:text-3xl font-heading font-bold text-foreground">
                                    {(stats?.totalUsers || 0).toLocaleString('en-IN')}
                                </div>
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                    <span>{stats?.activeUsers || 0} active • {stats?.flaggedUsers || 0} flagged</span>
                                </div>
                            </div>
                        </div>

                        {/* KPI 3: Materials & Views */}
                        <div className="p-5 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between">
                            <div className="flex items-center justify-between text-muted-foreground mb-3">
                                <span className="text-xs font-semibold uppercase tracking-wider">Total Materials</span>
                                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                    <BookOpen className="w-4 h-4" />
                                </div>
                            </div>
                            <div>
                                <div className="text-2xl sm:text-3xl font-heading font-bold text-foreground">
                                    {(stats?.totalMaterials || 0).toLocaleString('en-IN')}
                                </div>
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                                    <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                                    <span>{(stats?.totalViews || 0).toLocaleString('en-IN')} total reads</span>
                                </div>
                            </div>
                        </div>

                        {/* KPI 4: Unique Visitors */}
                        <div className="p-5 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between">
                            <div className="flex items-center justify-between text-muted-foreground mb-3">
                                <span className="text-xs font-semibold uppercase tracking-wider">Total Traffic</span>
                                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                    <TrendingUp className="w-4 h-4" />
                                </div>
                            </div>
                            <div>
                                <div className="text-2xl sm:text-3xl font-heading font-bold text-foreground">
                                    {(stats?.totalUniqueVisitors || 0).toLocaleString('en-IN')}
                                </div>
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                                    <span className="font-mono">{(stats?.totalTraffic || 0).toLocaleString('en-IN')} hits</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Traffic Velocity Area Chart */}
                    <div className="p-6 rounded-2xl border border-border bg-card shadow-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                            <div>
                                <h2 className="font-heading font-bold text-lg text-foreground">
                                    Traffic Velocity (Past 30 Days)
                                </h2>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    Daily aggregate page hits compared to unique visitor IP footprints.
                                </p>
                            </div>
                            <div className="flex items-center gap-4 text-xs font-medium">
                                <div className="flex items-center gap-1.5">
                                    <span className="w-3 h-3 rounded-sm bg-primary" />
                                    <span>Page Hits</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <span className="w-3 h-3 rounded-sm bg-emerald-500" />
                                    <span>Unique Visitors</span>
                                </div>
                            </div>
                        </div>

                        <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={trafficDays} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="hitsGradient" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0.0} />
                                        </linearGradient>
                                        <linearGradient id="uniqueGradient" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" opacity={0.5} />
                                    <XAxis
                                        dataKey="date"
                                        axisLine={false}
                                        tickLine={false}
                                        tickFormatter={(str) => {
                                            const d = new Date(str)
                                            return isNaN(d.getTime()) ? str : `${d.getDate()} ${d.toLocaleString('default', { month: 'short' })}`
                                        }}
                                        tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }}
                                    />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} />
                                    <RechartsTooltip
                                        contentStyle={{
                                            backgroundColor: 'var(--color-card)',
                                            borderColor: 'var(--color-border)',
                                            borderRadius: '12px',
                                            fontSize: '12px'
                                        }}
                                    />
                                    <Area type="monotone" dataKey="totalHits" name="Total Hits" stroke="var(--color-primary)" strokeWidth={2} fillOpacity={1} fill="url(#hitsGradient)" />
                                    <Area type="monotone" dataKey="uniqueVisitors" name="Unique Visitors" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#uniqueGradient)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Quick Operation Hub */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div
                            onClick={() => selectView('LIBRARY')}
                            className="p-5 rounded-2xl border border-border bg-card hover:border-primary/50 transition-all cursor-pointer group shadow-xs"
                        >
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">Inventory</span>
                                <ArrowUpRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                            </div>
                            <h3 className="font-heading font-bold text-base text-foreground group-hover:text-primary transition-colors">
                                Material Library
                            </h3>
                            <p className="text-xs text-muted-foreground mt-1">
                                Search, audit view counts, edit titles and purge outdated PDFs.
                            </p>
                        </div>

                        <div
                            onClick={() => selectView('REGISTRY')}
                            className="p-5 rounded-2xl border border-border bg-card hover:border-primary/50 transition-all cursor-pointer group shadow-xs"
                        >
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">Curriculum</span>
                                <ArrowUpRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                            </div>
                            <h3 className="font-heading font-bold text-base text-foreground group-hover:text-primary transition-colors">
                                Terms & Subjects
                            </h3>
                            <p className="text-xs text-muted-foreground mt-1">
                                Toggle active semester switches and register course codes.
                            </p>
                        </div>

                        <div
                            onClick={() => selectView('DEPLOYMENT')}
                            className="p-5 rounded-2xl border border-border bg-card hover:border-primary/50 transition-all cursor-pointer group shadow-xs"
                        >
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">Pipeline</span>
                                <Plus className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:scale-110 transition-transform" />
                            </div>
                            <h3 className="font-heading font-bold text-base text-foreground group-hover:text-primary transition-colors">
                                Upload New Material
                            </h3>
                            <p className="text-xs text-muted-foreground mt-1">
                                Publish handwritten notes, mid-term papers or YouTube lectures.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* ============================================================== */}
            {/* VIEW 2: LIBRARY (Material Content Manager)                    */}
            {/* ============================================================== */}
            {activeView === 'LIBRARY' && (
                <div className="space-y-6">
                    {/* Controls & Filter Bar */}
                    <div className="p-4 rounded-2xl border border-border bg-card shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
                        <div className="relative w-full md:w-80">
                            <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                placeholder="Search by title or subject..."
                                value={librarySearch}
                                onChange={e => setLibrarySearch(e.target.value)}
                                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                            {librarySearch && (
                                <button type="button" onClick={() => setLibrarySearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                            {/* Semester Filter */}
                            <select
                                value={librarySemFilter}
                                onChange={e => setLibrarySemFilter(e.target.value)}
                                className="px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground font-medium focus:outline-none"
                            >
                                <option value="all">All Semesters</option>
                                {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                                    <option key={n} value={String(n)}>Semester {n}</option>
                                ))}
                            </select>

                            {/* Category Filter */}
                            <select
                                value={libraryCategoryFilter}
                                onChange={e => setLibraryCategoryFilter(e.target.value)}
                                className="px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground font-medium focus:outline-none"
                            >
                                <option value="all">All Categories</option>
                                <option value="notes">Notes</option>
                                <option value="pyqs">End-term / PYQs</option>
                                <option value="midterm">Mid-term</option>
                                <option value="ca">CA Assignments</option>
                                <option value="ppt">Slides</option>
                                <option value="syllabus">Syllabus</option>
                            </select>

                            <span className="text-xs font-mono text-muted-foreground ml-auto md:ml-2">
                                {filteredMaterials.length} Items
                            </span>
                        </div>
                    </div>

                    {/* Materials Table */}
                    <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
                        {filteredMaterials.length === 0 ? (
                            <div className="p-12 text-center text-muted-foreground">
                                <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                <p className="text-sm font-semibold text-foreground">No materials found</p>
                                <p className="text-xs text-muted-foreground mt-0.5">Try adjusting your search terms or filters.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-muted/50 border-b border-border text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                                        <tr>
                                            <th className="py-3 px-4">Title & Details</th>
                                            <th className="py-3 px-4">Subject</th>
                                            <th className="py-3 px-4">Term</th>
                                            <th className="py-3 px-4">Category</th>
                                            <th className="py-3 px-4 text-right">Views</th>
                                            <th className="py-3 px-4 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        {filteredMaterials.map((mat: Material) => {
                                            const catBadge = CATEGORY_MAP[mat.category || 'notes'] || CATEGORY_MAP.other
                                            return (
                                                <tr key={mat.id} className="hover:bg-muted/30 transition-colors">
                                                    <td className="py-3 px-4">
                                                        <div className="font-semibold text-foreground line-clamp-1 max-w-sm">
                                                            {mat.title}
                                                        </div>
                                                        <div className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                                                            {mat.description || 'No description provided'}
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-4 font-mono font-medium">
                                                        {mat.subject_name || 'General'}
                                                    </td>
                                                    <td className="py-3 px-4 font-mono">
                                                        Sem {mat.semester_number || '-'}
                                                    </td>
                                                    <td className="py-3 px-4">
                                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${catBadge.tone}`}>
                                                            {catBadge.label}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-foreground">
                                                        {Number(mat.total_views || mat.viewCount || 0).toLocaleString('en-IN')}
                                                    </td>
                                                    <td className="py-3 px-4 text-right">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setEditingMaterial(mat)
                                                                    setEditData({ title: mat.title, description: mat.description || '' })
                                                                }}
                                                                className="p-1.5 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                                                title="Edit Metadata"
                                                            >
                                                                <Edit3 className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setDeletingMaterial(mat)}
                                                                className="p-1.5 rounded-lg border border-red-500/20 bg-red-500/5 hover:bg-red-500/10 text-red-600 dark:text-red-400 transition-colors"
                                                                title="Purge Material"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ============================================================== */}
            {/* VIEW 3: REGISTRY (Semesters & Subjects)                       */}
            {/* ============================================================== */}
            {activeView === 'REGISTRY' && (
                <div className="space-y-8">
                    {/* Semesters Control Matrix */}
                    <section className="space-y-4">
                        <div>
                            <h2 className="font-heading font-bold text-lg text-foreground">
                                Semester Access Gates
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Toggle semester switches to show or lock them on the student dashboard.
                            </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                            {[1, 2, 3, 4, 5, 6, 7, 8].map(num => {
                                const sem = semesters.find(s => s.number === num)
                                const active = sem?.is_active ?? false
                                return (
                                    <div
                                        key={num}
                                        className={`p-4 rounded-2xl border text-center transition-all ${
                                            active
                                                ? 'bg-card border-border shadow-xs'
                                                : 'bg-muted/30 border-dashed border-border/80 opacity-70'
                                        }`}
                                    >
                                        <div className="text-2xl font-heading font-bold text-foreground mb-1">
                                            0{num}
                                        </div>
                                        <div className="text-[11px] font-mono text-muted-foreground mb-3">
                                            Sem {num}
                                        </div>
                                        <button
                                            type="button"
                                            disabled={toggleSemesterMutation.isPending}
                                            onClick={() => toggleSemesterMutation.mutate({ number: num, isActive: !active })}
                                            className={`w-full py-1.5 px-2 rounded-xl text-[11px] font-semibold transition-all ${
                                                active
                                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                                    : 'bg-muted hover:bg-muted/80 text-muted-foreground'
                                            }`}
                                        >
                                            {active ? 'Active' : 'Locked'}
                                        </button>
                                    </div>
                                )
                            })}
                        </div>
                    </section>

                    {/* Subject Directory */}
                    <section className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="font-heading font-bold text-lg text-foreground">
                                    Subject Registry by Semester
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Registered courses and code slugs mapped to academic terms.
                                </p>
                            </div>
                            <form onSubmit={handleCreateSubject} className="flex flex-wrap items-center gap-2">
                                <input
                                    type="text"
                                    placeholder="e.g. Operating Systems"
                                    value={newSubjectName}
                                    onChange={e => setNewSubjectName(e.target.value)}
                                    className="px-3.5 py-1.5 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-medium w-48 sm:w-56"
                                />
                                <select
                                    value={newSubjectSem}
                                    onChange={e => setNewSubjectSem(e.target.value)}
                                    className="px-2.5 py-1.5 text-xs rounded-xl border border-border bg-background text-foreground font-medium focus:outline-none"
                                >
                                    {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                                        <option key={n} value={String(n)}>Semester {n}</option>
                                    ))}
                                </select>
                                <button
                                    type="submit"
                                    disabled={createSubjectMutation.isPending}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground font-semibold text-xs shadow-xs hover:opacity-90 disabled:opacity-50 transition-opacity"
                                >
                                    {createSubjectMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                                    Add Subject
                                </button>
                            </form>
                        </div>

                        {/* Subject Cards Grouped by Semester */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {[1, 2, 3, 4, 5, 6, 7, 8].map(semNum => {
                                const semSubs = subjects.filter((s: Subject) => s.semester_number === semNum)
                                return (
                                    <div key={semNum} className="p-5 rounded-2xl border border-border bg-card shadow-xs">
                                        <div className="flex items-center justify-between mb-3 pb-2 border-b border-border/60">
                                            <div className="flex items-center gap-2">
                                                <span className="w-2 h-2 rounded-full bg-primary" />
                                                <h3 className="font-heading font-bold text-sm text-foreground">
                                                    Semester {semNum}
                                                </h3>
                                            </div>
                                            <span className="text-[11px] font-mono text-muted-foreground">
                                                {semSubs.length} Subjects
                                            </span>
                                        </div>

                                        {semSubs.length === 0 ? (
                                            <p className="text-xs text-muted-foreground py-2 text-center">
                                                No subjects registered for this semester.
                                            </p>
                                        ) : (
                                            <div className="space-y-2">
                                                {semSubs.map((sub: Subject) => (
                                                    <div key={sub.id} className="flex items-center justify-between p-2 rounded-xl bg-muted/40 hover:bg-muted/70 transition-colors">
                                                        <div className="flex items-center gap-2.5">
                                                            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-background text-foreground border border-border">
                                                                {sub.slug}
                                                            </span>
                                                            <span className="text-xs font-semibold text-foreground">
                                                                {sub.name}
                                                            </span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                if (confirm(`Remove ${sub.name}?`)) {
                                                                    deleteSubjectMutation.mutate(sub.id)
                                                                }
                                                            }}
                                                            className="p-1 text-muted-foreground hover:text-red-500 transition-colors"
                                                            title="Delete Subject"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    </section>
                </div>
            )}

            {/* ============================================================== */}
            {/* VIEW 4: DEPLOYMENT (Upload Workspace)                         */}
            {/* ============================================================== */}
            {activeView === 'DEPLOYMENT' && (
                <div className="max-w-2xl mx-auto">
                    <form onSubmit={handleUploadSubmit} className="p-6 sm:p-8 rounded-3xl border border-border bg-card shadow-sm space-y-6">
                        <div>
                            <h2 className="font-heading font-bold text-xl text-foreground">
                                Deploy Study Material
                            </h2>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Upload verified PDF notes, previous papers, or link lecture video streams.
                            </p>
                        </div>

                        {/* Title */}
                        <div className="space-y-1.5">
                            <Label htmlFor="upload-title" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Document Title *
                            </Label>
                            <input
                                id="upload-title"
                                type="text"
                                placeholder="e.g. Unit 1 Handwritten Revision Notes (MTH165)"
                                value={uploadForm.title}
                                onChange={e => setUploadForm({ ...uploadForm, title: e.target.value })}
                                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-medium"
                                required
                            />
                        </div>

                        {/* Description */}
                        <div className="space-y-1.5">
                            <Label htmlFor="upload-desc" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Description & Highlights
                            </Label>
                            <textarea
                                id="upload-desc"
                                rows={3}
                                placeholder="Key formulas, important CA tips, or topic breakdown..."
                                value={uploadForm.description}
                                onChange={e => setUploadForm({ ...uploadForm, description: e.target.value })}
                                className="w-full px-3.5 py-2 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                        </div>

                        {/* Cascading Semester & Subject Pickers */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Semester *
                                </Label>
                                <select
                                    value={uploadForm.semester}
                                    onChange={e => setUploadForm({ ...uploadForm, semester: e.target.value })}
                                    className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground font-medium focus:outline-none"
                                >
                                    {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                                        <option key={n} value={String(n)}>Semester {n}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Subject *
                                </Label>
                                <select
                                    value={uploadForm.subject}
                                    onChange={e => setUploadForm({ ...uploadForm, subject: e.target.value })}
                                    className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground font-medium focus:outline-none"
                                    required
                                >
                                    {availableSubjectsForUpload.map(s => (
                                        <option key={s.id} value={s.id}>{s.name} ({s.slug.toUpperCase()})</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Category & Unit */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Category *
                                </Label>
                                <select
                                    value={uploadForm.category}
                                    onChange={e => setUploadForm({ ...uploadForm, category: e.target.value })}
                                    className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground font-medium focus:outline-none"
                                >
                                    <option value="notes">Notes</option>
                                    <option value="pyqs">End-term / PYQs</option>
                                    <option value="midterm">Mid-term Papers</option>
                                    <option value="ca">CA Assignment</option>
                                    <option value="ppt">Lecture PPT</option>
                                    <option value="syllabus">Syllabus</option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Unit Number (Optional)
                                </Label>
                                <input
                                    type="text"
                                    placeholder="e.g. Unit 1"
                                    value={uploadForm.unit}
                                    onChange={e => setUploadForm({ ...uploadForm, unit: e.target.value })}
                                    className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground"
                                />
                            </div>
                        </div>

                        {/* File Upload Zone */}
                        <div className="space-y-2">
                            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                PDF Document Asset
                            </Label>
                            <div
                                onClick={() => fileInputRef.current?.click()}
                                className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                                    file ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 bg-muted/20'
                                }`}
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="application/pdf"
                                    onChange={e => setFile(e.target.files?.[0] || null)}
                                    className="hidden"
                                />
                                <FileUp className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                                {file ? (
                                    <div>
                                        <p className="text-xs font-semibold text-foreground">{file.name}</p>
                                        <p className="text-[11px] text-muted-foreground mt-0.5">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                                    </div>
                                ) : (
                                    <div>
                                        <p className="text-xs font-semibold text-foreground">Click to browse or drop PDF here</p>
                                        <p className="text-[11px] text-muted-foreground mt-0.5">PDF documents up to 50MB</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* YouTube URL Option */}
                        <div className="space-y-1.5">
                            <Label htmlFor="upload-yt" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Or YouTube Video URL
                            </Label>
                            <div className="relative">
                                <Youtube className="w-4 h-4 text-red-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    id="upload-yt"
                                    type="url"
                                    placeholder="https://youtube.com/watch?v=..."
                                    value={uploadForm.youtube_url}
                                    onChange={e => setUploadForm({ ...uploadForm, youtube_url: e.target.value })}
                                    className="w-full pl-9 pr-3.5 py-2.5 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none"
                                />
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="pt-4 flex items-center justify-end gap-3 border-t border-border/60">
                            <button
                                type="button"
                                onClick={() => selectView('LIBRARY')}
                                className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={uploadMutation.isPending}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-xs shadow-xs hover:opacity-90 disabled:opacity-50"
                            >
                                {uploadMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileUp className="w-4 h-4" />}
                                Deploy to Storage
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ============================================================== */}
            {/* MODALS                                                         */}
            {/* ============================================================== */}

            {/* Edit Material Dialog */}
            <Dialog open={!!editingMaterial} onOpenChange={open => !open && setEditingMaterial(null)}>
                <DialogContent className="max-w-md rounded-2xl border border-border bg-card p-6">
                    <DialogHeader>
                        <DialogTitle className="font-heading font-bold text-lg text-foreground">
                            Edit Material Metadata
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Update the visible title and description for students.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-semibold uppercase text-muted-foreground">Title</Label>
                            <input
                                type="text"
                                value={editData.title}
                                onChange={e => setEditData({ ...editData, title: e.target.value })}
                                className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-xs font-semibold uppercase text-muted-foreground">Description</Label>
                            <textarea
                                rows={3}
                                value={editData.description}
                                onChange={e => setEditData({ ...editData, description: e.target.value })}
                                className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2.5 pt-2">
                        <button type="button" onClick={() => setEditingMaterial(null)} className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground">
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={updateMutation.isPending}
                            onClick={() => editingMaterial && updateMutation.mutate({ id: editingMaterial.id, data: editData })}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-xs shadow-xs"
                        >
                            {updateMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            Save Changes
                        </button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog open={!!deletingMaterial} onOpenChange={open => !open && setDeletingMaterial(null)}>
                <DialogContent className="max-w-md rounded-2xl border border-border bg-card p-6">
                    <DialogHeader>
                        <DialogTitle className="font-heading font-bold text-lg text-red-600 dark:text-red-400">
                            Purge Study Material
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            <span className="font-semibold text-foreground">"{deletingMaterial?.title}"</span> will be permanently deleted from the database and Cloudflare R2 bucket.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3 py-2">
                        <p className="text-xs text-muted-foreground">Type <span className="font-mono font-bold text-red-600">DELETE</span> to confirm:</p>
                        <input
                            type="text"
                            placeholder="DELETE"
                            value={deleteConfirmText}
                            onChange={e => setDeleteConfirmText(e.target.value.toUpperCase())}
                            className="w-full px-3 py-2 text-center font-mono tracking-widest text-xs rounded-xl border border-border bg-background text-foreground"
                        />
                    </div>

                    <div className="flex justify-end gap-2.5 pt-2">
                        <button type="button" onClick={() => setDeletingMaterial(null)} className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground">
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={deleteConfirmText !== 'DELETE' || deleteMutation.isPending}
                            onClick={() => deletingMaterial && deleteMutation.mutate(deletingMaterial.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white font-semibold text-xs disabled:opacity-40"
                        >
                            {deleteMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            Purge Forever
                        </button>
                    </div>
                </DialogContent>
            </Dialog>



            {/* 30-Day Audit Dialog */}
            <Dialog open={isAdvancedAnalyticsOpen} onOpenChange={setIsAnalyticsOpen}>
                <DialogContent className="max-w-2xl rounded-2xl border border-border bg-card p-6 max-h-[85vh] flex flex-col">
                    <DialogHeader>
                        <DialogTitle className="font-heading font-bold text-lg text-foreground">
                            30-Day Traffic Audit
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Day-by-day logs of total hits, unique visitors, and new student sign-ups.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex-1 overflow-y-auto mt-4 pr-1">
                        <table className="w-full text-xs text-left">
                            <thead className="bg-muted/50 border-b border-border text-[11px] font-mono uppercase tracking-wider text-muted-foreground sticky top-0">
                                <tr>
                                    <th className="py-2.5 px-3">Date</th>
                                    <th className="py-2.5 px-3 text-right">Page Hits</th>
                                    <th className="py-2.5 px-3 text-right">Unique Visitors</th>
                                    <th className="py-2.5 px-3 text-right">New Signups</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                                {[...trafficDays].reverse().map((day, idx) => (
                                    <tr key={idx} className="hover:bg-muted/30">
                                        <td className="py-2 px-3 font-medium">
                                            {new Date(day.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                                            {day.totalHits.toLocaleString('en-IN')}
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                                            {day.uniqueVisitors.toLocaleString('en-IN')}
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                                            {day.newUsers}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </DialogContent>
            </Dialog>
        </AdminShell>
    )
}
