import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import {
  LayoutDashboard,
  BookOpen,
  Building2,
  GraduationCap,
  Moon,
  Sun,
  LogOut,
  Menu,
  Shield,
  ClipboardList,
  Trophy,
  Award,
  Settings,
  Eye,
  Check,
  ChevronDown,
  ClipboardCheck,
  BarChart3,
  ListChecks,
  CalendarCheck,
  TrendingUp,
  Calendar,
  EyeOff,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { clearSessionConfirmation } from "@/lib/session-confirm";
import { SPRING_PRESS, getPressProps } from "@/lib/motionPresets";

import { GlobalSearch } from "@/components/GlobalSearch";
import { NotificationCenter } from "@/components/NotificationCenter";
import { Wordmark } from "@/components/Wordmark";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { fetchMyInstitution, MY_INSTITUTION_KEY } from "@/lib/my-institution";
import { useViewRole } from "@/lib/viewRole";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { getPlanSummary } from "@/lib/onyx.features.functions";
import { useServerFn } from "@tanstack/react-start";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/classes", label: "Classes", icon: GraduationCap },
  { to: "/assignments", label: "Assignments", icon: BookOpen },
  { to: "/quizzes", label: "Quizzes", icon: ClipboardList },
  { to: "/calendar", label: "Calendar", icon: Calendar, feature: "calendar" },
  { to: "/attendance", label: "Attendance", icon: CalendarCheck, feature: "attendance" },
  { to: "/reports", label: "Reports", icon: BarChart3, feature: "progress_reports" },
  { to: "/rubrics", label: "Rubrics", icon: ListChecks, feature: "rubrics" },
  { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { to: "/achievements", label: "Achievements", icon: Award },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

const BOTTOM_NAV = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/classes", label: "Classes", icon: GraduationCap },
  { to: "/assignments", label: "Tasks", icon: BookOpen },
  { to: "/quizzes", label: "Quizzes", icon: ClipboardList },
] as const;

const PROGRESS_NAV = { to: "/progress", label: "My Progress", icon: TrendingUp } as const;
const GRADING_NAV = { to: "/grading", label: "Grading", icon: ClipboardCheck } as const;

const ADMIN_NAV = [{ to: "/admin", label: "Admin", icon: Shield }] as const;
const INSTITUTION_HUB_NAV = [
  { to: "/institution", label: "Institution", icon: Building2 },
] as const;
const INSTITUTION_ADMIN_NAV = [
  { to: "/institution-admin", label: "Institution", icon: Building2 },
] as const;
// Students and teachers who belong to an institution get a read-only page about it.
const MY_INSTITUTION_NAV = [
  { to: "/my-institution", label: "My Institution", icon: Building2 },
] as const;

const MotionLink = motion.create(Link);

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useRouterState({ select: (s) => s.location });
  const { theme, toggle } = useTheme();
  const { profile, role } = useAuth();
  const { effectiveRole, setViewRole, isOverridden } = useViewRole();
  const shouldReduceMotion = useReducedMotion();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const getPlan = useServerFn(getPlanSummary);
  const planQuery = useQuery({
    queryKey: ["app-shell-plan", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: () => getPlan(),
    staleTime: 60_000,
  });
  const branding = useQuery({
    queryKey: ["onyx-branding", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      const r = await (supabase as any).rpc("plan_remove_branding", { _user_id: profile!.id });
      if (r.error) throw r.error;
      return Boolean(r.data);
    },
    staleTime: 60_000,
  });
  const [open, setOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearSessionConfirmation();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const isInstitutionMember = role === "student" || role === "teacher";
  const myInstitution = useQuery({
    queryKey: [MY_INSTITUTION_KEY, profile?.id],
    enabled: Boolean(profile?.id) && isInstitutionMember,
    queryFn: fetchMyInstitution,
    staleTime: 60_000,
  });
  const institutionName = isInstitutionMember
    ? (myInstitution.data?.institution?.name ?? null)
    : null;

  const initials = (profile?.full_name || profile?.email || "U")
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  // Navigation items follow effectiveRole for previewing
  const canGrade = effectiveRole === "teacher" || effectiveRole === "admin";
  // Teachers and admins get a Grading tab right after Quizzes.
  const baseNav = canGrade
    ? [...NAV.slice(0, 4), GRADING_NAV, ...NAV.slice(4)]
    : effectiveRole === "student"
      ? [...NAV.slice(0, 4), PROGRESS_NAV, ...NAV.slice(4)]
      : [...NAV];
  const items =
    role === "institution_admin"
      ? [...NAV.slice(0, 4), GRADING_NAV, ...NAV.slice(4), ...INSTITUTION_ADMIN_NAV]
      : effectiveRole === "admin"
        ? [...baseNav.slice(0, 2), ...INSTITUTION_HUB_NAV, ...baseNav.slice(2), ...ADMIN_NAV]
        : institutionName
          ? [...baseNav.slice(0, 2), ...MY_INSTITUTION_NAV, ...baseNav.slice(2)]
          : baseNav;
  // Phone tab bar: grading replaces Quizzes for teachers (Quizzes stays in the More menu).
  const bottomItems = canGrade
    ? [BOTTOM_NAV[0], BOTTOM_NAV[1], GRADING_NAV, BOTTOM_NAV[2]]
    : BOTTOM_NAV;
  // Highlight "More" when the current page lives inside the More menu.
  const onBottomTab = bottomItems.some(
    ({ to }) => pathname === to || pathname.startsWith(to + "/"),
  );
  const moreActive = !onBottomTab;
  const canSwitchRole = role === "admin" || role === "teacher";
  const planFeatures = (planQuery.data?.plan?.features ?? {}) as Record<string, boolean>;
  const isAdmin = role === "admin";

  const roleLabel = (r: string | null | undefined) =>
    r === "institution_admin" ? "Inst. admin" : (r ?? "");

  const renderRoleSwitcher = (compact = false) => {
    const roleDotClass =
      effectiveRole === "admin" || effectiveRole === "institution_admin"
        ? "bg-primary"
        : effectiveRole === "teacher"
          ? "bg-info"
          : "bg-muted-foreground";

    if (!canSwitchRole) {
      return (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-secondary/80 px-2.5 py-0.5 text-[11px] font-medium capitalize tracking-wide text-muted-foreground shadow-2xs">
          <span className={cn("size-1.5 shrink-0 rounded-full", roleDotClass)} />
          <span className="whitespace-nowrap">{roleLabel(effectiveRole)}</span>
        </div>
      );
    }

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <motion.button
            type="button"
            {...getPressProps(shouldReduceMotion, { hoverScale: 1.02, tapScale: 0.96 })}
            className={cn(
              "group inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-secondary/80 px-2.5 py-0.5 text-[11px] font-medium capitalize tracking-wide text-muted-foreground shadow-2xs transition-colors duration-150 hover:border-border hover:bg-secondary hover:text-foreground cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-ring",
              compact && "px-2 py-0.5 text-[10px]",
            )}
            title={`View as: ${effectiveRole} (Click to change)`}
          >
            <span className={cn("size-1.5 shrink-0 rounded-full", roleDotClass)} />
            <span className="whitespace-nowrap">{roleLabel(effectiveRole)}</span>
            <ChevronDown className="size-3 text-muted-foreground transition-transform duration-200 group-hover:text-foreground group-hover:translate-y-px group-data-[state=open]:rotate-180" />
          </motion.button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel className="text-xs text-muted-foreground flex items-center gap-1.5">
            <Eye className="size-3.5 text-primary" /> View as (Preview)
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {role === "admin" && (
            <DropdownMenuItem
              onClick={() => setViewRole("admin")}
              className="flex items-center justify-between text-xs cursor-pointer"
            >
              <span>Admin view (Your Role)</span>
              {effectiveRole === "admin" && <Check className="size-3.5 text-primary" />}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onClick={() => setViewRole("teacher")}
            className="flex items-center justify-between text-xs cursor-pointer"
          >
            <span>Teacher view {role === "teacher" && "(Your Role)"}</span>
            {effectiveRole === "teacher" && <Check className="size-3.5 text-primary" />}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => setViewRole("student")}
            className="flex items-center justify-between text-xs cursor-pointer"
          >
            <span>Student view</span>
            {effectiveRole === "student" && <Check className="size-3.5 text-primary" />}
          </DropdownMenuItem>
          {isOverridden && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setViewRole(null)}
                className="text-xs text-muted-foreground justify-center font-medium cursor-pointer hover:text-foreground"
              >
                Reset to default ({roleLabel(role)})
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const navigationGroups = [
    {
      label: "Classroom",
      items: items.filter(
        ({ to }) =>
          ![
            "/calendar",
            "/attendance",
            "/rubrics",
            "/reports",
            "/leaderboard",
            "/achievements",
            "/settings",
            "/admin",
          ].includes(to),
      ),
    },
    {
      label: "Teaching tools",
      items: items.filter(({ to }) => ["/calendar", "/attendance", "/rubrics"].includes(to)),
    },
    {
      label: "Insights & community",
      items: items.filter(({ to }) => ["/reports", "/leaderboard", "/achievements"].includes(to)),
    },
    { label: "Account", items: items.filter(({ to }) => ["/settings", "/admin"].includes(to)) },
  ];

  const nav = (
    <nav
      className={cn("flex flex-col gap-1.5", sidebarCollapsed && "items-center")}
      aria-label="Main Navigation"
    >
      {navigationGroups
        .filter((group) => group.items.length > 0)
        .map((group, index) => (
          <div
            key={group.label}
            className={cn(
              "flex flex-col gap-1.5",
              index > 0 && "mt-3 border-t border-sidebar-border pt-3",
              sidebarCollapsed && "items-center",
            )}
          >
            {!sidebarCollapsed && (
              <p className="px-3.5 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/80">
                {group.label}
              </p>
            )}
            {group.items.map(({ to, label, icon: Icon, ...item }) => {
              const active = pathname === to || pathname.startsWith(to + "/");
              const feature = (item as { feature?: string }).feature;
              const locked =
                Boolean(feature) &&
                !isAdmin &&
                role !== "institution_admin" &&
                planQuery.isSuccess &&
                !planFeatures[feature!];

              if (locked) {
                return (
                  <div
                    key={to}
                    title="Included in a higher plan"
                    aria-disabled="true"
                    className={cn(
                      "group relative flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-muted-foreground/50 cursor-not-allowed select-none",
                      sidebarCollapsed && "w-10 justify-center px-0",
                    )}
                  >
                    <Icon className="size-4 shrink-0 opacity-60" />
                    {!sidebarCollapsed && <span className="truncate flex-1">{label}</span>}
                    {!sidebarCollapsed && <EyeOff className="size-3.5 opacity-70" />}
                  </div>
                );
              }

              return (
                <MotionLink
                  key={to}
                  to={to}
                  onClick={() => setOpen(false)}
                  {...getPressProps(shouldReduceMotion, { xHover: 2, tapScale: 0.98 })}
                  title={sidebarCollapsed ? label : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 ease-out",
                    sidebarCollapsed && "w-10 justify-center px-0",
                    active
                      ? "bg-primary/10 text-primary shadow-xs font-semibold"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active"
                      className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-primary"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 350, damping: 30 }
                      }
                    />
                  )}
                  <Icon
                    className={cn(
                      "size-4 shrink-0 transition-colors duration-150",
                      active ? "text-primary" : "text-muted-foreground group-hover:text-foreground",
                    )}
                  />
                  {!sidebarCollapsed && <span className="truncate">{label}</span>}
                </MotionLink>
              );
            })}
          </div>
        ))}
    </nav>
  );

  return (
    <div
      className={cn(
        "min-h-screen lg:grid bg-background transition-[grid-template-columns] duration-200",
        sidebarCollapsed ? "lg:grid-cols-[4.5rem_1fr]" : "lg:grid-cols-[16.5rem_1fr]",
      )}
    >
      <aside className="sticky top-0 z-30 hidden h-screen flex-col justify-between border-r border-sidebar-border bg-sidebar/95 backdrop-blur-xl lg:flex">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div
            className={cn(
              "flex items-center border-b border-sidebar-border",
              sidebarCollapsed
                ? "h-20 flex-col justify-center gap-2 px-2 py-2"
                : "h-16 justify-between px-5",
            )}
          >
            <Link to="/dashboard" className="transition-opacity hover:opacity-90">
              {sidebarCollapsed ? (
                <span className="text-sm font-bold">O</span>
              ) : branding.data ? (
                <span className="text-sm font-semibold">Workspace</span>
              ) : (
                <Wordmark size="sm" />
              )}
            </Link>
            <div className={cn("flex items-center gap-1", sidebarCollapsed && "flex-col")}>
              {!sidebarCollapsed && <NotificationCenter />}
              {!sidebarCollapsed && renderRoleSwitcher()}
              <button
                type="button"
                role="switch"
                aria-checked={sidebarCollapsed}
                aria-label={
                  sidebarCollapsed ? "Expand navigation sidebar" : "Collapse navigation sidebar"
                }
                title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                onClick={() => setSidebarCollapsed((value) => !value)}
                className={cn(
                  "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  sidebarCollapsed
                    ? "justify-end border-primary bg-primary"
                    : "justify-start border-border bg-muted",
                )}
              >
                <span className="sr-only">
                  {sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                </span>
                <span className="flex size-5 items-center justify-center rounded-full bg-background shadow-sm transition-transform">
                  {sidebarCollapsed ? (
                    <PanelLeftOpen className="size-3" />
                  ) : (
                    <PanelLeftClose className="size-3" />
                  )}
                </span>
              </button>
            </div>
          </div>

          <div
            className={cn(
              "sidebar-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-4",
              sidebarCollapsed ? "p-2" : "p-4",
            )}
          >
            {!sidebarCollapsed && <GlobalSearch />}
            <div className={cn("pt-1", sidebarCollapsed && "flex justify-center")}>{nav}</div>
          </div>
        </div>

        <div
          className={cn(
            "space-y-3 border-t border-sidebar-border bg-sidebar/40",
            sidebarCollapsed ? "p-2" : "p-4",
          )}
        >
          <div
            title={sidebarCollapsed ? profile?.full_name || "Account" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg border border-border/70 bg-card/60 p-2.5 shadow-2xs transition-colors hover:border-border",
              sidebarCollapsed && "justify-center p-1.5",
            )}
          >
            <Avatar className="size-9 border border-border/50">
              <AvatarImage
                src={profile?.avatar_url ?? undefined}
                alt={`${profile?.full_name || "User"} profile photo`}
              />
              <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">
                  {profile?.full_name || "Account"}
                </p>
                <p className="truncate text-[11px] capitalize text-muted-foreground">
                  {isOverridden ? `${roleLabel(effectiveRole)} (preview)` : roleLabel(role)}
                </p>
                {institutionName && (
                  <p
                    className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-primary"
                    title={institutionName}
                  >
                    <Building2 className="size-3 shrink-0" />
                    <span className="truncate">{institutionName}</span>
                  </p>
                )}
              </div>
            )}
          </div>
          <div className={cn("flex gap-2", sidebarCollapsed && "flex-col items-center")}>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "h-9 border-border/80 text-muted-foreground hover:text-foreground shadow-2xs",
                sidebarCollapsed ? "w-10 px-0" : "flex-1",
              )}
              onClick={toggle}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
              {!sidebarCollapsed && (
                <span className="ml-1.5 text-xs">{theme === "dark" ? "Light" : "Dark"}</span>
              )}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "h-9 border-border/80 text-muted-foreground hover:text-destructive hover:border-destructive/40 shadow-2xs",
                sidebarCollapsed ? "w-10 px-0" : "px-3",
              )}
              onClick={signOut}
              title="Sign out"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </aside>

      <header className="glass sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-border px-4 py-2.5 lg:hidden">
        <Link to="/dashboard" className="flex items-center gap-2">
          {branding.data ? (
            <span className="text-sm font-semibold">Workspace</span>
          ) : (
            <Wordmark size="sm" />
          )}
        </Link>
        {institutionName && (
          <Link
            to="/my-institution"
            className="flex min-w-0 max-w-[40%] items-center gap-1 rounded-full border border-primary/25 bg-primary/5 px-2 py-0.5 text-[10px] font-medium text-primary"
            title={institutionName}
          >
            <Building2 className="size-3 shrink-0" />
            <span className="truncate">{institutionName}</span>
          </Link>
        )}
        <div className="flex items-center gap-1">
          <NotificationCenter />
          {canSwitchRole && renderRoleSwitcher(true)}
        </div>
      </header>

      <nav
        aria-label="Primary"
        className="glass fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {bottomItems.map(({ to, label, icon: Icon }) => {
          const active = pathname === to || pathname.startsWith(to + "/");
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="size-5" />
              <span>{label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="More"
          aria-current={moreActive ? "page" : undefined}
          className={cn(
            "flex min-h-14 cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
            moreActive ? "text-primary" : "text-muted-foreground",
          )}
        >
          <Menu className="size-5" />
          <span>More</span>
        </button>
      </nav>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          className="flex w-[min(20rem,85vw)] flex-col gap-4 overflow-y-auto bg-sidebar p-5 border-l border-sidebar-border"
        >
          <SheetHeader className="text-left pb-2 border-b border-sidebar-border">
            <SheetTitle asChild>
              <div className="flex items-center justify-between">
                <Wordmark size="sm" />
              </div>
            </SheetTitle>
          </SheetHeader>
          <GlobalSearch />
          {nav}
          <div className="mt-auto pt-4 border-t border-sidebar-border space-y-3">
            <div className="flex items-center gap-3 rounded-lg border border-border/70 p-2.5">
              <Avatar className="size-9">
                <AvatarImage
                  src={profile?.avatar_url ?? undefined}
                  alt={`${profile?.full_name || "User"} profile photo`}
                />
                <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">
                  {profile?.full_name || "Account"}
                </p>
                <p className="truncate text-[11px] capitalize text-muted-foreground">
                  {isOverridden ? `${roleLabel(effectiveRole)} (preview)` : roleLabel(role)}
                </p>
                {institutionName && (
                  <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-primary">
                    <Building2 className="size-3 shrink-0" />
                    <span className="truncate">{institutionName}</span>
                  </p>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-10 flex-1 justify-center gap-2 border-border/80 text-muted-foreground"
                onClick={toggle}
              >
                {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
                {theme === "dark" ? "Light mode" : "Dark mode"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-10 justify-center gap-2 border-border/80 text-muted-foreground hover:text-destructive hover:border-destructive/40"
                onClick={signOut}
              >
                <LogOut className="size-4" /> Sign out
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <main className="min-w-0 px-4 pb-24 pt-5 sm:px-8 sm:pt-6 lg:py-8">
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto w-full max-w-6xl"
        >
          {isOverridden && (
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs text-foreground shadow-2xs">
              <div className="flex items-center gap-2 font-medium">
                <Eye className="size-4 shrink-0 text-warning" />
                <span>
                  Previewing as{" "}
                  <strong className="capitalize font-semibold text-foreground">
                    {effectiveRole}
                  </strong>{" "}
                  — your account's actual role is{" "}
                  <strong className="capitalize font-semibold text-foreground">
                    {roleLabel(role)}
                  </strong>
                  .{" "}
                  <span className="hidden sm:inline">
                    Real permissions remain protected by Supabase RLS.
                  </span>
                </span>
              </div>
              <motion.button
                type="button"
                {...getPressProps(shouldReduceMotion, { hoverScale: 1.02, tapScale: 0.96 })}
                onClick={() => setViewRole(null)}
                className="self-start sm:self-auto font-semibold text-primary underline underline-offset-2 hover:opacity-80 cursor-pointer"
              >
                Reset to {roleLabel(role)}
              </motion.button>
            </div>
          )}
          {children}
        </motion.div>
      </main>
    </div>
  );
}
