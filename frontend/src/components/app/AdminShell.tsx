"use client"

import * as React from 'react'
import Link from 'next/link'
import {
    LayoutDashboard,
    FolderKanban,
    Layers,
    UploadCloud,
    Users,
    Star,
    Inbox,
    PanelLeftClose,
    PanelLeftOpen,
    Shield,
    Sparkles
} from 'lucide-react'

export type AdminView = 'OVERVIEW' | 'LIBRARY' | 'REGISTRY' | 'DEPLOYMENT'
export type AdminSection = AdminView | 'USERS' | 'FEEDBACKS' | 'INBOX'

interface ViewItem {
    id: AdminView;
    label: string;
    hash: string;
    icon: React.ElementType;
}

interface PageItem {
    id: AdminSection;
    label: string;
    href: string;
    icon: React.ElementType;
    badge?: string;
}

const VIEWS: ViewItem[] = [
    { id: 'OVERVIEW', label: 'Command Center', hash: '', icon: LayoutDashboard },
    { id: 'LIBRARY', label: 'Material Library', hash: '#library', icon: FolderKanban },
    { id: 'REGISTRY', label: 'Subjects & Terms', hash: '#registry', icon: Layers },
    { id: 'DEPLOYMENT', label: 'Deploy Material', hash: '#upload', icon: UploadCloud },
]

const PAGES: PageItem[] = [
    { id: 'USERS', label: 'Student Directory', href: '/admin/users', icon: Users },
    { id: 'FEEDBACKS', label: 'User Reviews', href: '/admin/feedbacks', icon: Star },
    { id: 'INBOX', label: 'Support Inbox', href: '/admin/inbox', icon: Inbox },
]

export const viewFromHash = (hash: string): AdminView =>
    VIEWS.find(v => v.hash && v.hash === hash)?.id ?? 'OVERVIEW'

export function AdminShell({
    active,
    onSelect,
    collapsed = false,
    onToggleCollapsed,
    children,
}: {
    active: AdminSection
    onSelect?: (view: AdminView) => void
    collapsed?: boolean
    onToggleCollapsed?: () => void
    children: React.ReactNode
}) {
    const itemClass = (on: boolean) =>
        `w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all ${
            on
                ? 'bg-primary text-primary-foreground shadow-xs font-semibold'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/80'
        }`

    const renderViewButton = (v: ViewItem, mobile = false) => {
        const on = active === v.id
        const Icon = v.icon

        const content = (
            <>
                <Icon className={`w-4 h-4 shrink-0 ${on ? 'text-primary-foreground' : 'text-muted-foreground'}`} />
                {(!collapsed || mobile) && <span className="truncate">{v.label}</span>}
            </>
        )

        if (mobile) {
            return (
                <button
                    key={v.id}
                    type="button"
                    onClick={() => onSelect && onSelect(v.id)}
                    className={`shrink-0 h-9 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        on ? 'bg-primary text-primary-foreground border-primary shadow-xs' : 'border-border bg-card text-muted-foreground'
                    }`}
                >
                    {content}
                </button>
            )
        }

        return onSelect ? (
            <button
                key={v.id}
                type="button"
                onClick={() => onSelect(v.id)}
                className={itemClass(on)}
                aria-current={on ? 'page' : undefined}
                title={v.label}
            >
                {content}
            </button>
        ) : (
            <Link key={v.id} href={`/admin${v.hash}`} className={itemClass(on)} title={v.label}>
                {content}
            </Link>
        )
    }

    const renderPageLink = (p: PageItem, mobile = false) => {
        const on = active === p.id
        const Icon = p.icon

        const content = (
            <>
                <Icon className={`w-4 h-4 shrink-0 ${on ? 'text-primary-foreground' : 'text-muted-foreground'}`} />
                {(!collapsed || mobile) && <span className="truncate">{p.label}</span>}
            </>
        )

        if (mobile) {
            return (
                <Link
                    key={p.id}
                    href={p.href}
                    className={`shrink-0 h-9 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        on ? 'bg-primary text-primary-foreground border-primary shadow-xs' : 'border-border bg-card text-muted-foreground'
                    }`}
                >
                    {content}
                </Link>
            )
        }

        return (
            <Link key={p.id} href={p.href} className={itemClass(on)} aria-current={on ? 'page' : undefined} title={p.label}>
                {content}
            </Link>
        )
    }

    return (
        <div className="flex min-h-[calc(100vh-80px)]">
            {/* Sidebar (Desktop) */}
            <aside
                className={`hidden lg:flex flex-col shrink-0 border-r border-border bg-card/60 backdrop-blur-md sticky top-[80px] h-[calc(100vh-80px)] transition-[width] duration-300 ${
                    collapsed ? 'w-[72px]' : 'w-[260px]'
                }`}
            >
                {/* Brand / Header */}
                <div className="flex items-center justify-between px-5 pt-4 pb-5 border-b border-border/60">
                    {!collapsed && (
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-xs border border-primary/20">
                                <Shield className="w-4 h-4" />
                            </div>
                            <div>
                                <p className="font-heading font-bold text-base leading-none text-foreground">
                                    Admin Suite
                                </p>
                                <span className="text-[11px] font-mono text-muted-foreground">v1.0 • Fireart Ops</span>
                            </div>
                        </div>
                    )}
                    {onToggleCollapsed && (
                        <button
                            type="button"
                            onClick={onToggleCollapsed}
                            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                            className="w-8 h-8 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors"
                        >
                            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
                        </button>
                    )}
                </div>

                {/* Navigation Links */}
                <nav aria-label="Admin" className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
                    {!collapsed && (
                        <p className="px-3 pb-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                            Content Ops
                        </p>
                    )}
                    {VIEWS.map(v => renderViewButton(v))}

                    <div className="py-3">
                        <div className="h-px bg-border/60" />
                    </div>

                    {!collapsed && (
                        <p className="px-3 pb-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                            People & Comms
                        </p>
                    )}
                    {PAGES.map(p => renderPageLink(p))}
                </nav>

                {/* Footer status card */}
                {!collapsed && (
                    <div className="p-4 m-3 rounded-2xl bg-muted/40 border border-border/60">
                        <div className="flex items-center gap-2 mb-1">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            <span className="text-xs font-semibold text-foreground">Cluster Healthy</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground leading-relaxed">
                            PostgreSQL & R2 storage synchronized. Real-time logging active.
                        </p>
                    </div>
                )}
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 min-w-0">
                {/* Mobile horizontal pill navigation */}
                <nav aria-label="Admin sections" className="lg:hidden flex gap-2 overflow-x-auto no-scrollbar px-4 sm:px-6 py-3 border-b border-border bg-card">
                    {VIEWS.map(v => renderViewButton(v, true))}
                    {PAGES.map(p => renderPageLink(p, true))}
                </nav>

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24">
                    {children}
                </div>
            </div>
        </div>
    )
}
