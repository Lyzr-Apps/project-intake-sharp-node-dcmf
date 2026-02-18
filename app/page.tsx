'use client'

import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { callAIAgent, uploadFiles, AIAgentResponse } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { useLyzrAgentEvents } from '@/lib/lyzrAgentEvents'
import { AgentActivityPanel } from '@/components/AgentActivityPanel'
import { FiUpload, FiFile, FiX, FiCheck, FiAlertTriangle, FiDownload, FiCopy, FiArrowLeft, FiPlus, FiSearch, FiChevronDown, FiChevronUp, FiEdit3, FiFolder, FiClock, FiUser, FiTarget, FiDollarSign, FiShield, FiBarChart2 } from 'react-icons/fi'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Progress } from '@/components/ui/progress'

// --- Constants ---
const CONTENT_SYNTHESIS_AGENT_ID = '69960ebd5f53eff9118e8e9e'
const INTAKE_FINALIZER_AGENT_ID = '69960ece38a2e51b28f6b5b6'

const AGENTS = [
  { id: CONTENT_SYNTHESIS_AGENT_ID, name: 'Content Synthesis Agent', purpose: 'Extracts and structures intake form fields from unstructured documents' },
  { id: INTAKE_FINALIZER_AGENT_ID, name: 'Intake Finalizer Agent', purpose: 'Polishes drafts and generates final PDF intake documents' },
]

const STORAGE_KEY = 'onboarding-hub-projects'

// --- Types ---
interface Flag {
  section: string
  flag_type: string
  description: string
  resolved?: boolean
}

interface SynthesisData {
  problem_statement_and_goals: string
  technical_requirements: string
  stakeholders: string
  timeline_and_budget: string
  success_metrics: string
  risk_factors: string
  flags: Flag[]
}

interface FinalizedData {
  executive_summary: string
  problem_statement_and_goals: string
  technical_requirements: string
  stakeholders: string
  timeline_and_budget: string
  success_metrics: string
  risk_factors: string
}

interface Project {
  id: string
  name: string
  client: string
  status: 'Draft' | 'Finalized'
  lastUpdated: string
  synthesis?: SynthesisData
  finalized?: FinalizedData
  pdfUrl?: string
  notes?: string
}

type Screen = 'dashboard' | 'upload' | 'review' | 'final'

// --- Section Config ---
const SECTIONS: { key: keyof Omit<SynthesisData, 'flags'>; label: string; icon: React.ReactNode }[] = [
  { key: 'problem_statement_and_goals', label: 'Problem Statement & Goals', icon: <FiTarget className="h-4 w-4" /> },
  { key: 'technical_requirements', label: 'Technical Requirements', icon: <FiEdit3 className="h-4 w-4" /> },
  { key: 'stakeholders', label: 'Stakeholders', icon: <FiUser className="h-4 w-4" /> },
  { key: 'timeline_and_budget', label: 'Timeline & Budget', icon: <FiDollarSign className="h-4 w-4" /> },
  { key: 'success_metrics', label: 'Success Metrics', icon: <FiBarChart2 className="h-4 w-4" /> },
  { key: 'risk_factors', label: 'Risk Factors', icon: <FiShield className="h-4 w-4" /> },
]

// --- Sample Data ---
const SAMPLE_PROJECTS: Project[] = [
  {
    id: 'sample-1',
    name: 'E-Commerce Platform Redesign',
    client: 'Meridian Retail Co.',
    status: 'Finalized',
    lastUpdated: '2026-02-15',
    finalized: {
      executive_summary: 'A comprehensive redesign of the Meridian Retail e-commerce platform to improve user experience, increase conversion rates by 25%, and modernize the technology stack from legacy PHP to a React/Node.js architecture.',
      problem_statement_and_goals: '## Problem Statement\nThe current e-commerce platform suffers from poor mobile responsiveness, slow page load times (averaging 4.2s), and a checkout abandonment rate of 72%. The legacy PHP codebase makes it difficult to implement new features.\n\n## Goals\n- Reduce page load time to under 2 seconds\n- Decrease checkout abandonment by 30%\n- Achieve mobile-first responsive design\n- Migrate to modern React/Node.js stack',
      technical_requirements: '**Frontend:** React 18 with Next.js, Tailwind CSS\n**Backend:** Node.js with Express, PostgreSQL\n**Infrastructure:** AWS (ECS, RDS, CloudFront)\n**Integrations:** Stripe payments, Algolia search, SendGrid email\n**Performance:** Core Web Vitals compliance, 99.9% uptime SLA',
      stakeholders: '- **Sarah Chen** - VP of Digital (Executive Sponsor)\n- **Marcus Williams** - CTO (Technical Oversight)\n- **Emily Rodriguez** - Head of UX (Design Lead)\n- **Development Team** - 6 engineers (Backend: 3, Frontend: 3)\n- **QA Team** - 2 testers',
      timeline_and_budget: '**Timeline:** 16 weeks (4 phases)\n- Phase 1: Discovery & Design (Weeks 1-4)\n- Phase 2: Core Development (Weeks 5-10)\n- Phase 3: Integration & Testing (Weeks 11-14)\n- Phase 4: Launch & Stabilization (Weeks 15-16)\n\n**Budget:** $480,000\n- Development: $320,000\n- Design: $80,000\n- Infrastructure: $40,000\n- Contingency: $40,000',
      success_metrics: '1. **Page Load Time:** < 2 seconds (currently 4.2s)\n2. **Checkout Abandonment:** Reduce from 72% to 50%\n3. **Mobile Conversion:** Increase by 35%\n4. **Uptime:** 99.9% SLA\n5. **Customer Satisfaction:** NPS score > 60',
      risk_factors: '- **Data Migration Risk:** Legacy database schema differences may cause data loss\n- **Timeline Risk:** Third-party API integration delays\n- **Resource Risk:** Key developer availability during holiday season\n- **Mitigation:** Parallel run of old and new systems for 30 days post-launch',
    },
    pdfUrl: '',
  },
  {
    id: 'sample-2',
    name: 'Internal HR Portal',
    client: 'Northwind Industries',
    status: 'Draft',
    lastUpdated: '2026-02-17',
    synthesis: {
      problem_statement_and_goals: 'Northwind Industries needs a centralized HR portal to replace disparate spreadsheets and manual processes currently used for employee onboarding, leave management, and performance reviews.',
      technical_requirements: 'Web application with SSO integration (Azure AD), role-based access control, and a mobile-responsive interface. Must integrate with existing payroll system (ADP).',
      stakeholders: 'HR Director: Jane Foster, IT Lead: Tom Richards, Employee Representatives from each department.',
      timeline_and_budget: '12 weeks, budget of $150,000. Phase 1 focuses on employee directory and leave management.',
      success_metrics: 'Reduce HR processing time by 40%, achieve 80% employee adoption within 3 months, eliminate manual spreadsheet tracking.',
      risk_factors: 'SSO integration complexity, data migration from legacy spreadsheets, change management resistance from long-tenured employees.',
      flags: [
        { section: 'timeline_and_budget', flag_type: 'warning', description: 'Budget may be insufficient for ADP integration complexity' },
        { section: 'stakeholders', flag_type: 'missing', description: 'No executive sponsor identified beyond HR Director' },
      ],
    },
  },
  {
    id: 'sample-3',
    name: 'IoT Monitoring Dashboard',
    client: 'Cascade Manufacturing',
    status: 'Draft',
    lastUpdated: '2026-02-16',
    synthesis: {
      problem_statement_and_goals: 'Real-time monitoring dashboard for 500+ IoT sensors across 3 manufacturing plants. Current monitoring is manual with delayed alerts causing production downtime averaging 4 hours per incident.',
      technical_requirements: 'Real-time data ingestion via MQTT, time-series database (InfluxDB), React dashboard with D3.js visualizations, automated alerting system via SMS and email.',
      stakeholders: 'Plant Manager: Robert Kim, Operations VP: Diana Cruz, IoT Engineering Lead: Amir Patel.',
      timeline_and_budget: '20 weeks, $280,000 budget. Phased rollout starting with Plant A.',
      success_metrics: 'Reduce alert response time from 4 hours to 15 minutes. Achieve 95% sensor data capture rate. Decrease unplanned downtime by 60%.',
      risk_factors: 'Network reliability at remote plant locations. Sensor compatibility issues across different manufacturers. Data volume may exceed initial storage estimates.',
      flags: [
        { section: 'technical_requirements', flag_type: 'warning', description: 'No mention of data retention policy or archival strategy' },
      ],
    },
  },
]

// --- Markdown Renderer ---
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2" style={{ lineHeight: '1.65' }}>
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1 font-serif tracking-wide">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1 font-serif tracking-wide">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2 font-serif tracking-wide">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// --- Inline Status Banner ---
function StatusBanner({ type, message, onDismiss }: { type: 'success' | 'error' | 'info'; message: string; onDismiss?: () => void }) {
  const styles = {
    success: 'bg-green-50 border-green-300 text-green-800',
    error: 'bg-red-50 border-red-300 text-red-800',
    info: 'bg-amber-50 border-amber-300 text-amber-800',
  }
  const icons = {
    success: <FiCheck className="h-4 w-4 flex-shrink-0" />,
    error: <FiAlertTriangle className="h-4 w-4 flex-shrink-0" />,
    info: <FiClock className="h-4 w-4 flex-shrink-0 animate-spin" />,
  }
  return (
    <div className={`flex items-center gap-3 px-4 py-3 rounded-lg border ${styles[type]}`}>
      {icons[type]}
      <span className="text-sm flex-1">{message}</span>
      {onDismiss && (
        <button onClick={onDismiss} className="hover:opacity-70">
          <FiX className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

// --- Loading Spinner ---
function LoadingSpinner({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-4">
      <div className="relative">
        <div className="h-12 w-12 rounded-full border-4 border-muted animate-spin" style={{ borderTopColor: 'hsl(27 61% 26%)' }} />
      </div>
      <p className="text-sm text-muted-foreground font-serif tracking-wide">{text}</p>
    </div>
  )
}

// --- Collapsible Section Component ---
function CollapsibleSection({
  sectionKey,
  label,
  icon,
  content,
  onContentChange,
  flags,
  onResolveFlag,
  isEditing,
}: {
  sectionKey: string
  label: string
  icon: React.ReactNode
  content: string
  onContentChange: (value: string) => void
  flags: Flag[]
  onResolveFlag: (index: number) => void
  isEditing: boolean
}) {
  const [open, setOpen] = useState(false)
  const sectionFlags = flags.filter((f) => f.section === sectionKey)
  const unresolvedCount = sectionFlags.filter((f) => !f.resolved).length

  return (
    <div className="border border-border/50 rounded-lg overflow-hidden bg-card shadow-sm">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-secondary/50 transition-colors text-left"
      >
        <div className="flex items-center gap-3">
          <span className="text-primary">{icon}</span>
          <span className="font-serif text-sm font-semibold tracking-wide text-card-foreground">{label}</span>
          {unresolvedCount > 0 && (
            <Badge variant="destructive" className="text-[10px] px-2 py-0.5">
              {unresolvedCount} {unresolvedCount === 1 ? 'flag' : 'flags'}
            </Badge>
          )}
        </div>
        {open ? <FiChevronUp className="h-4 w-4 text-muted-foreground" /> : <FiChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>
      {open && (
        <div className="px-5 pb-5 space-y-4">
          {sectionFlags.length > 0 && (
            <div className="space-y-2">
              {sectionFlags.map((flag, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-3 p-3 rounded-lg border text-sm ${flag.resolved ? 'bg-green-50/50 border-green-200 text-green-700' : 'bg-amber-50/50 border-amber-200 text-amber-800'}`}
                >
                  {flag.resolved ? <FiCheck className="h-4 w-4 mt-0.5 flex-shrink-0" /> : <FiAlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />}
                  <div className="flex-1">
                    <span className="font-medium capitalize">{flag.flag_type}:</span> {flag.description}
                  </div>
                  {!flag.resolved && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        onResolveFlag(idx)
                      }}
                      className="text-xs flex-shrink-0"
                    >
                      Resolve
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
          {isEditing ? (
            <Textarea
              value={content}
              onChange={(e) => onContentChange(e.target.value)}
              className="min-h-[160px] text-sm bg-background border-input font-sans"
              style={{ lineHeight: '1.65' }}
            />
          ) : (
            <div className="text-card-foreground">{renderMarkdown(content)}</div>
          )}
        </div>
      )}
    </div>
  )
}

// --- Agent Status Indicator ---
function AgentStatusCard({ activeAgentId }: { activeAgentId: string | null }) {
  return (
    <Card className="bg-card border-border/40 shadow-sm">
      <CardHeader className="py-3 px-4">
        <CardTitle className="text-xs font-serif tracking-widest uppercase text-muted-foreground">Agents</CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-3 space-y-2">
        {AGENTS.map((agent) => (
          <div key={agent.id} className="flex items-center gap-2">
            <div className={`h-2 w-2 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
            <div className="min-w-0">
              <p className="text-xs font-medium truncate text-card-foreground">{agent.name}</p>
              <p className="text-[10px] text-muted-foreground truncate">{agent.purpose}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

// --- Main Page ---
export default function Page() {
  // --- State ---
  const [screen, setScreen] = useState<Screen>('dashboard')
  const [projects, setProjects] = useState<Project[]>([])
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'Draft' | 'Finalized'>('all')
  const [showSampleData, setShowSampleData] = useState(false)
  const [showActivityPanel, setShowActivityPanel] = useState(false)

  // Upload form state
  const [projectName, setProjectName] = useState('')
  const [clientName, setClientName] = useState('')
  const [additionalNotes, setAdditionalNotes] = useState('')
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingMessage, setProcessingMessage] = useState('')
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Review state
  const [editableData, setEditableData] = useState<SynthesisData | null>(null)
  const [isEditing, setIsEditing] = useState(true)

  // Final state
  const [finalData, setFinalData] = useState<FinalizedData | null>(null)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [copiedText, setCopiedText] = useState(false)

  // Progress for synthesis
  const [synthProgress, setSynthProgress] = useState(0)

  // Agent activity tracking
  const [sessionId, setSessionId] = useState<string | null>(null)
  const agentActivity = useLyzrAgentEvents(sessionId)

  // --- Load projects from localStorage ---
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setProjects(parsed)
        }
      }
    } catch {
      // ignore
    }
  }, [])

  // --- Save projects to localStorage ---
  const saveProjects = useCallback((updated: Project[]) => {
    setProjects(updated)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    } catch {
      // ignore
    }
  }, [])

  // --- Current project ---
  const currentProject = useMemo(() => {
    const displayProjects = showSampleData ? [...projects, ...SAMPLE_PROJECTS.filter((sp) => !projects.some((p) => p.id === sp.id))] : projects
    return displayProjects.find((p) => p.id === currentProjectId) ?? null
  }, [projects, currentProjectId, showSampleData])

  // --- Filtered projects ---
  const filteredProjects = useMemo(() => {
    const all = showSampleData ? [...projects, ...SAMPLE_PROJECTS.filter((sp) => !projects.some((p) => p.id === sp.id))] : projects
    return all.filter((p) => {
      const matchesSearch = !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.client.toLowerCase().includes(searchQuery.toLowerCase())
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [projects, searchQuery, statusFilter, showSampleData])

  // --- Drag and Drop ---
  const [isDragging, setIsDragging] = useState(false)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const files = Array.from(e.dataTransfer.files).filter((f) => {
      const ext = f.name.split('.').pop()?.toLowerCase()
      return ['txt', 'pdf', 'docx', 'doc'].includes(ext ?? '')
    })
    setUploadedFiles((prev) => [...prev, ...files])
  }, [])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    setUploadedFiles((prev) => [...prev, ...files])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [])

  const removeFile = useCallback((index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index))
  }, [])

  // --- Synthesize Intake ---
  const handleSynthesize = useCallback(async () => {
    if (!projectName.trim() || !clientName.trim()) {
      setStatusBanner({ type: 'error', message: 'Please fill in project name and client name.' })
      return
    }
    if (uploadedFiles.length === 0 && !additionalNotes.trim()) {
      setStatusBanner({ type: 'error', message: 'Please upload files or provide additional notes.' })
      return
    }

    setIsProcessing(true)
    setProcessingMessage('Uploading documents...')
    setStatusBanner(null)
    setActiveAgentId(CONTENT_SYNTHESIS_AGENT_ID)
    setSynthProgress(10)

    let assetIds: string[] = []

    // Upload files if present
    if (uploadedFiles.length > 0) {
      try {
        const uploadResult = await uploadFiles(uploadedFiles)
        if (uploadResult.success) {
          assetIds = uploadResult.asset_ids ?? []
          setSynthProgress(30)
        } else {
          setStatusBanner({ type: 'error', message: `Upload failed: ${uploadResult.error ?? 'Unknown error'}` })
          setIsProcessing(false)
          setSynthProgress(0)
          return
        }
      } catch (err) {
        setStatusBanner({ type: 'error', message: 'Failed to upload files. Please try again.' })
        setIsProcessing(false)
        setSynthProgress(0)
        return
      }
    } else {
      setSynthProgress(30)
    }

    setProcessingMessage('Analyzing your documents...')
    setSynthProgress(50)

    // Call Content Synthesis Agent
    const message = `Project: ${projectName}\nClient: ${clientName}\n\n${additionalNotes ? `Additional Notes:\n${additionalNotes}` : 'Please analyze the uploaded documents and extract structured intake form information.'}`

    try {
      agentActivity.setProcessing(true)
      const result: AIAgentResponse = await callAIAgent(message, CONTENT_SYNTHESIS_AGENT_ID, {
        ...(assetIds.length > 0 ? { assets: assetIds } : {}),
      })
      agentActivity.setProcessing(false)

      if (result?.session_id) {
        setSessionId(result.session_id)
      }

      setSynthProgress(90)

      if (result?.success) {
        const data = result?.response?.result
        const synthesis: SynthesisData = {
          problem_statement_and_goals: data?.problem_statement_and_goals ?? '',
          technical_requirements: data?.technical_requirements ?? '',
          stakeholders: data?.stakeholders ?? '',
          timeline_and_budget: data?.timeline_and_budget ?? '',
          success_metrics: data?.success_metrics ?? '',
          risk_factors: data?.risk_factors ?? '',
          flags: Array.isArray(data?.flags) ? data.flags.map((f: any) => ({ ...f, resolved: false })) : [],
        }

        const newProject: Project = {
          id: `proj-${Date.now()}`,
          name: projectName,
          client: clientName,
          status: 'Draft',
          lastUpdated: new Date().toISOString().split('T')[0],
          synthesis,
          notes: additionalNotes,
        }

        const updated = [...projects, newProject]
        saveProjects(updated)
        setCurrentProjectId(newProject.id)
        setEditableData(synthesis)
        setSynthProgress(100)

        // Reset form
        setProjectName('')
        setClientName('')
        setAdditionalNotes('')
        setUploadedFiles([])

        setStatusBanner({ type: 'success', message: 'Intake form synthesized successfully!' })
        setTimeout(() => {
          setScreen('review')
          setStatusBanner(null)
          setSynthProgress(0)
        }, 1000)
      } else {
        setStatusBanner({ type: 'error', message: result?.error ?? 'Failed to synthesize intake form.' })
        setSynthProgress(0)
      }
    } catch (err) {
      agentActivity.setProcessing(false)
      setStatusBanner({ type: 'error', message: 'An unexpected error occurred. Please try again.' })
      setSynthProgress(0)
    }

    setIsProcessing(false)
    setActiveAgentId(null)
  }, [projectName, clientName, additionalNotes, uploadedFiles, projects, saveProjects, agentActivity])

  // --- Finalize Intake ---
  const handleFinalize = useCallback(async () => {
    if (!editableData || !currentProjectId) return

    setIsProcessing(true)
    setProcessingMessage('Generating final intake form...')
    setStatusBanner(null)
    setActiveAgentId(INTAKE_FINALIZER_AGENT_ID)

    const message = `Please finalize the following project intake form:\n\nProblem Statement & Goals:\n${editableData.problem_statement_and_goals}\n\nTechnical Requirements:\n${editableData.technical_requirements}\n\nStakeholders:\n${editableData.stakeholders}\n\nTimeline & Budget:\n${editableData.timeline_and_budget}\n\nSuccess Metrics:\n${editableData.success_metrics}\n\nRisk Factors:\n${editableData.risk_factors}`

    try {
      agentActivity.setProcessing(true)
      const result: AIAgentResponse = await callAIAgent(message, INTAKE_FINALIZER_AGENT_ID)
      agentActivity.setProcessing(false)

      if (result?.session_id) {
        setSessionId(result.session_id)
      }

      if (result?.success) {
        const data = result?.response?.result
        const finalized: FinalizedData = {
          executive_summary: data?.executive_summary ?? '',
          problem_statement_and_goals: data?.problem_statement_and_goals ?? '',
          technical_requirements: data?.technical_requirements ?? '',
          stakeholders: data?.stakeholders ?? '',
          timeline_and_budget: data?.timeline_and_budget ?? '',
          success_metrics: data?.success_metrics ?? '',
          risk_factors: data?.risk_factors ?? '',
        }

        // Check for PDF in module_outputs (TOP LEVEL)
        const artifactFiles = result?.module_outputs?.artifact_files
        let downloadUrl: string | null = null
        if (Array.isArray(artifactFiles) && artifactFiles.length > 0) {
          downloadUrl = artifactFiles[0]?.file_url ?? null
        }

        setFinalData(finalized)
        setPdfUrl(downloadUrl)

        // Update project
        const updated = projects.map((p) => {
          if (p.id === currentProjectId) {
            return { ...p, status: 'Finalized' as const, finalized, pdfUrl: downloadUrl ?? undefined, lastUpdated: new Date().toISOString().split('T')[0] }
          }
          return p
        })
        saveProjects(updated)

        setStatusBanner({ type: 'success', message: 'Intake form finalized successfully!' })
        setTimeout(() => {
          setScreen('final')
          setStatusBanner(null)
        }, 800)
      } else {
        setStatusBanner({ type: 'error', message: result?.error ?? 'Failed to finalize intake form.' })
      }
    } catch (err) {
      agentActivity.setProcessing(false)
      setStatusBanner({ type: 'error', message: 'An unexpected error occurred. Please try again.' })
    }

    setIsProcessing(false)
    setActiveAgentId(null)
  }, [editableData, currentProjectId, projects, saveProjects, agentActivity])

  // --- Save Draft ---
  const handleSaveDraft = useCallback(() => {
    if (!editableData || !currentProjectId) return
    const updated = projects.map((p) => {
      if (p.id === currentProjectId) {
        return { ...p, synthesis: editableData, lastUpdated: new Date().toISOString().split('T')[0] }
      }
      return p
    })
    saveProjects(updated)
    setStatusBanner({ type: 'success', message: 'Draft saved successfully.' })
    setTimeout(() => setStatusBanner(null), 3000)
  }, [editableData, currentProjectId, projects, saveProjects])

  // --- Resolve Flag ---
  const handleResolveFlag = useCallback((sectionKey: string, flagIndex: number) => {
    if (!editableData) return
    const sectionFlags = editableData.flags.filter((f) => f.section === sectionKey)
    const flag = sectionFlags[flagIndex]
    if (!flag) return
    const globalIndex = editableData.flags.indexOf(flag)
    if (globalIndex === -1) return
    const updatedFlags = [...editableData.flags]
    updatedFlags[globalIndex] = { ...updatedFlags[globalIndex], resolved: true }
    setEditableData((prev) => (prev ? { ...prev, flags: updatedFlags } : prev))
  }, [editableData])

  // --- Copy All Text ---
  const handleCopyAll = useCallback(async () => {
    if (!finalData) return
    const text = `EXECUTIVE SUMMARY\n${finalData.executive_summary}\n\nPROBLEM STATEMENT & GOALS\n${finalData.problem_statement_and_goals}\n\nTECHNICAL REQUIREMENTS\n${finalData.technical_requirements}\n\nSTAKEHOLDERS\n${finalData.stakeholders}\n\nTIMELINE & BUDGET\n${finalData.timeline_and_budget}\n\nSUCCESS METRICS\n${finalData.success_metrics}\n\nRISK FACTORS\n${finalData.risk_factors}`
    const ok = await copyToClipboard(text)
    if (ok) {
      setCopiedText(true)
      setTimeout(() => setCopiedText(false), 2000)
    }
  }, [finalData])

  // --- Open Project ---
  const openProject = useCallback((project: Project) => {
    setCurrentProjectId(project.id)
    if (project.status === 'Finalized' && project.finalized) {
      setFinalData(project.finalized)
      setPdfUrl(project.pdfUrl ?? null)
      setScreen('final')
    } else if (project.synthesis) {
      setEditableData(project.synthesis)
      setScreen('review')
    }
  }, [])

  // --- Navigate to new project ---
  const startNewProject = useCallback(() => {
    setCurrentProjectId(null)
    setProjectName('')
    setClientName('')
    setAdditionalNotes('')
    setUploadedFiles([])
    setEditableData(null)
    setFinalData(null)
    setPdfUrl(null)
    setStatusBanner(null)
    setScreen('upload')
  }, [])

  const goToDashboard = useCallback(() => {
    setStatusBanner(null)
    setScreen('dashboard')
  }, [])

  // --- Check flags for finalize button ---
  const unresolvedFlagCount = useMemo(() => {
    if (!editableData) return 0
    return editableData.flags.filter((f) => !f.resolved).length
  }, [editableData])

  // --- Render Screens ---

  // ===== DASHBOARD SCREEN =====
  function renderDashboard() {
    return (
      <div className="flex h-screen bg-background">
        {/* Sidebar */}
        <aside className="w-72 border-r border-border/40 flex flex-col" style={{ backgroundColor: 'hsl(35 25% 90%)' }}>
          <div className="p-5 border-b border-border/30">
            <h1 className="font-serif text-lg font-bold tracking-wide text-foreground">Project Onboarding</h1>
            <p className="text-xs text-muted-foreground mt-1 tracking-wide">Intake Management Hub</p>
          </div>

          <div className="p-4">
            <Button onClick={startNewProject} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-serif tracking-wide">
              <FiPlus className="mr-2 h-4 w-4" /> New Project
            </Button>
          </div>

          <ScrollArea className="flex-1 px-3">
            <div className="space-y-1 pb-4">
              {filteredProjects.map((project) => (
                <button
                  key={project.id}
                  onClick={() => openProject(project)}
                  className="w-full text-left px-3 py-3 rounded-lg hover:bg-secondary/70 transition-colors group"
                >
                  <div className="flex items-center gap-2">
                    <FiFolder className="h-4 w-4 text-primary flex-shrink-0" />
                    <span className="text-sm font-medium truncate text-foreground">{project.name}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-1 ml-6">
                    <span className="text-[10px] text-muted-foreground truncate">{project.client}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${project.status === 'Finalized' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                      {project.status}
                    </span>
                  </div>
                </button>
              ))}
              {filteredProjects.length === 0 && (
                <div className="text-center py-8 px-4">
                  <FiFolder className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                  <p className="text-xs text-muted-foreground">No projects found</p>
                </div>
              )}
            </div>
          </ScrollArea>

          <div className="p-4 border-t border-border/30">
            <AgentStatusCard activeAgentId={activeAgentId} />
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Top Bar */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border/30 bg-card/50">
            <div className="flex items-center gap-4">
              <div className="relative">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search projects..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 w-64 bg-background text-sm"
                />
              </div>
              <div className="flex gap-1">
                {(['all', 'Draft', 'Finalized'] as const).map((f) => (
                  <Button
                    key={f}
                    variant={statusFilter === f ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setStatusFilter(f)}
                    className="text-xs font-serif tracking-wide capitalize"
                  >
                    {f}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground font-serif tracking-wide">Sample Data</Label>
              <Switch id="sample-toggle" checked={showSampleData} onCheckedChange={setShowSampleData} />
            </div>
          </div>

          {/* Project Grid */}
          <ScrollArea className="flex-1 p-6">
            {filteredProjects.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full min-h-[400px]">
                <div className="w-20 h-20 rounded-full bg-secondary flex items-center justify-center mb-4">
                  <FiFolder className="h-8 w-8 text-muted-foreground" />
                </div>
                <h2 className="font-serif text-xl font-semibold text-foreground mb-2 tracking-wide">No Projects Yet</h2>
                <p className="text-sm text-muted-foreground mb-6 max-w-md text-center" style={{ lineHeight: '1.65' }}>
                  Start by creating a new project. Upload meeting notes, transcripts, or conversation logs and our AI will synthesize them into a structured intake form.
                </p>
                <Button onClick={startNewProject} className="bg-primary text-primary-foreground hover:bg-primary/90 font-serif tracking-wide">
                  <FiPlus className="mr-2 h-4 w-4" /> Create Your First Project
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProjects.map((project) => (
                  <Card
                    key={project.id}
                    className="cursor-pointer hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 bg-card border-border/40"
                    onClick={() => openProject(project)}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0 mr-3">
                          <CardTitle className="text-base font-serif tracking-wide truncate">{project.name}</CardTitle>
                          <CardDescription className="text-xs mt-1 truncate">{project.client}</CardDescription>
                        </div>
                        <Badge
                          variant={project.status === 'Finalized' ? 'default' : 'secondary'}
                          className={`text-[10px] flex-shrink-0 ${project.status === 'Finalized' ? 'bg-green-700 text-white' : ''}`}
                        >
                          {project.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <FiClock className="h-3 w-3" />
                        <span>Updated {project.lastUpdated}</span>
                      </div>
                      {project.synthesis && (
                        <div className="mt-3">
                          <p className="text-xs text-muted-foreground line-clamp-2" style={{ lineHeight: '1.65' }}>
                            {project.synthesis.problem_statement_and_goals?.substring(0, 120) ?? 'No summary available'}
                            {(project.synthesis.problem_statement_and_goals?.length ?? 0) > 120 ? '...' : ''}
                          </p>
                        </div>
                      )}
                      {project.finalized && (
                        <div className="mt-3">
                          <p className="text-xs text-muted-foreground line-clamp-2" style={{ lineHeight: '1.65' }}>
                            {project.finalized.executive_summary?.substring(0, 120) ?? 'No summary available'}
                            {(project.finalized.executive_summary?.length ?? 0) > 120 ? '...' : ''}
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </ScrollArea>
        </main>
      </div>
    )
  }

  // ===== UPLOAD SCREEN =====
  function renderUpload() {
    return (
      <div className="flex h-screen bg-background">
        {/* Sidebar */}
        <aside className="w-72 border-r border-border/40 flex flex-col" style={{ backgroundColor: 'hsl(35 25% 90%)' }}>
          <div className="p-5 border-b border-border/30">
            <button onClick={goToDashboard} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-3">
              <FiArrowLeft className="h-4 w-4" /> Back to Dashboard
            </button>
            <h1 className="font-serif text-lg font-bold tracking-wide text-foreground">New Project</h1>
            <p className="text-xs text-muted-foreground mt-1 tracking-wide">Upload documents to begin</p>
          </div>

          <div className="flex-1 p-4">
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-card/80 border border-border/30">
                <h3 className="text-xs font-serif font-semibold tracking-widest uppercase text-muted-foreground mb-3">How It Works</h3>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold flex-shrink-0">1</div>
                    <p className="text-xs text-muted-foreground" style={{ lineHeight: '1.65' }}>Upload meeting notes, transcripts, or conversation logs</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold flex-shrink-0">2</div>
                    <p className="text-xs text-muted-foreground" style={{ lineHeight: '1.65' }}>AI extracts and organizes information into structured sections</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold flex-shrink-0">3</div>
                    <p className="text-xs text-muted-foreground" style={{ lineHeight: '1.65' }}>Review, edit, and finalize into a polished intake document</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 border-t border-border/30">
            <AgentStatusCard activeAgentId={activeAgentId} />
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-2xl mx-auto py-10 px-6">
            <div className="mb-8">
              <h2 className="font-serif text-2xl font-bold tracking-wide text-foreground">Create New Project</h2>
              <p className="text-sm text-muted-foreground mt-2" style={{ lineHeight: '1.65' }}>
                Fill in the project details and upload your documents. Our AI will analyze them and create a structured intake form.
              </p>
            </div>

            {statusBanner && (
              <div className="mb-6">
                <StatusBanner type={statusBanner.type} message={statusBanner.message} onDismiss={() => setStatusBanner(null)} />
              </div>
            )}

            {isProcessing ? (
              <Card className="bg-card border-border/40">
                <CardContent className="py-12">
                  <LoadingSpinner text={processingMessage} />
                  {synthProgress > 0 && (
                    <div className="max-w-xs mx-auto mt-6">
                      <Progress value={synthProgress} className="h-2" />
                      <p className="text-xs text-muted-foreground text-center mt-2">{synthProgress}% complete</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                {/* Project Details */}
                <Card className="bg-card border-border/40 shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-base font-serif tracking-wide">Project Details</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="project-name" className="text-sm font-serif tracking-wide">Project Name *</Label>
                      <Input
                        id="project-name"
                        placeholder="e.g., E-Commerce Platform Redesign"
                        value={projectName}
                        onChange={(e) => setProjectName(e.target.value)}
                        className="mt-1.5 bg-background"
                      />
                    </div>
                    <div>
                      <Label htmlFor="client-name" className="text-sm font-serif tracking-wide">Client Name *</Label>
                      <Input
                        id="client-name"
                        placeholder="e.g., Meridian Retail Co."
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        className="mt-1.5 bg-background"
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* File Upload */}
                <Card className="bg-card border-border/40 shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-base font-serif tracking-wide">Upload Documents</CardTitle>
                    <CardDescription className="text-xs">Accepted formats: .txt, .pdf, .docx</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all duration-200 ${isDragging ? 'border-primary bg-primary/5 scale-[1.01]' : 'border-border/60 hover:border-primary/50 hover:bg-secondary/30'}`}
                    >
                      <FiUpload className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
                      <p className="text-sm font-medium text-foreground font-serif tracking-wide">
                        {isDragging ? 'Drop files here' : 'Drag & drop files or click to browse'}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">Meeting notes, transcripts, conversation logs</p>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".txt,.pdf,.docx,.doc"
                      onChange={handleFileSelect}
                      className="hidden"
                    />

                    {uploadedFiles.length > 0 && (
                      <div className="space-y-2">
                        {uploadedFiles.map((file, idx) => (
                          <div key={idx} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-secondary/50 border border-border/30">
                            <FiFile className="h-4 w-4 text-primary flex-shrink-0" />
                            <span className="text-sm flex-1 truncate">{file.name}</span>
                            <span className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</span>
                            <button onClick={() => removeFile(idx)} className="text-muted-foreground hover:text-destructive transition-colors">
                              <FiX className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Additional Notes */}
                <Card className="bg-card border-border/40 shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-base font-serif tracking-wide">Additional Notes</CardTitle>
                    <CardDescription className="text-xs">Optional: Paste meeting notes or context here</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Textarea
                      placeholder="Paste meeting notes, key discussion points, or any additional context that will help structure the intake form..."
                      value={additionalNotes}
                      onChange={(e) => setAdditionalNotes(e.target.value)}
                      className="min-h-[140px] bg-background"
                      style={{ lineHeight: '1.65' }}
                    />
                  </CardContent>
                </Card>

                {/* Submit */}
                <Button
                  onClick={handleSynthesize}
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-serif tracking-wide py-6 text-base"
                  disabled={!projectName.trim() || !clientName.trim()}
                >
                  <FiTarget className="mr-2 h-5 w-5" /> Synthesize Intake Form
                </Button>
              </div>
            )}
          </div>
        </main>
      </div>
    )
  }

  // ===== REVIEW SCREEN =====
  function renderReview() {
    if (!editableData) {
      return (
        <div className="flex items-center justify-center h-screen bg-background">
          <div className="text-center">
            <p className="text-muted-foreground font-serif">No data to review.</p>
            <Button onClick={goToDashboard} variant="outline" className="mt-4 font-serif tracking-wide">
              <FiArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard
            </Button>
          </div>
        </div>
      )
    }

    return (
      <div className="flex h-screen bg-background">
        {/* Sidebar - Flags Panel */}
        <aside className="w-80 border-r border-border/40 flex flex-col" style={{ backgroundColor: 'hsl(35 25% 90%)' }}>
          <div className="p-5 border-b border-border/30">
            <button onClick={goToDashboard} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-3">
              <FiArrowLeft className="h-4 w-4" /> Back to Dashboard
            </button>
            <h1 className="font-serif text-lg font-bold tracking-wide text-foreground">Review & Edit</h1>
            <p className="text-xs text-muted-foreground mt-1 tracking-wide">
              {currentProject?.name ?? 'Untitled Project'}
            </p>
          </div>

          {/* Flags Summary */}
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-4">
              <Card className="bg-card border-border/40 shadow-sm">
                <CardHeader className="py-3 px-4">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xs font-serif tracking-widest uppercase text-muted-foreground">Flags Summary</CardTitle>
                    <Badge variant={unresolvedFlagCount > 0 ? 'destructive' : 'secondary'} className="text-[10px]">
                      {unresolvedFlagCount} unresolved
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-3 space-y-2">
                  {Array.isArray(editableData.flags) && editableData.flags.length > 0 ? (
                    editableData.flags.map((flag, idx) => (
                      <div key={idx} className={`p-3 rounded-lg border text-xs ${flag.resolved ? 'bg-green-50/50 border-green-200 text-green-700' : 'bg-amber-50/50 border-amber-200 text-amber-800'}`}>
                        <div className="flex items-center gap-2 mb-1">
                          {flag.resolved ? <FiCheck className="h-3 w-3" /> : <FiAlertTriangle className="h-3 w-3" />}
                          <span className="font-medium capitalize">{flag.flag_type}</span>
                        </div>
                        <p style={{ lineHeight: '1.65' }}>{flag.description}</p>
                        <p className="text-[10px] mt-1 opacity-70">Section: {flag.section?.replace(/_/g, ' ')}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground text-center py-4">No flags found. All sections look good.</p>
                  )}
                </CardContent>
              </Card>

              {/* Editing Toggle */}
              <div className="flex items-center justify-between px-1">
                <Label className="text-xs font-serif tracking-wide text-muted-foreground">Edit Mode</Label>
                <Switch checked={isEditing} onCheckedChange={setIsEditing} />
              </div>

              <AgentStatusCard activeAgentId={activeAgentId} />
            </div>
          </ScrollArea>

          {/* Action Buttons */}
          <div className="p-4 border-t border-border/30 space-y-2">
            <Button
              onClick={handleFinalize}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-serif tracking-wide"
              disabled={isProcessing || unresolvedFlagCount > 0}
            >
              {isProcessing ? (
                <>
                  <div className="h-4 w-4 mr-2 rounded-full border-2 border-primary-foreground/30 animate-spin" style={{ borderTopColor: 'white' }} />
                  Finalizing...
                </>
              ) : (
                <>
                  <FiCheck className="mr-2 h-4 w-4" /> Finalize & Share
                </>
              )}
            </Button>
            {unresolvedFlagCount > 0 && (
              <p className="text-[10px] text-amber-600 text-center">Resolve all flags before finalizing</p>
            )}
            <Button
              onClick={handleSaveDraft}
              variant="outline"
              className="w-full font-serif tracking-wide"
              disabled={isProcessing}
            >
              Save Draft
            </Button>
          </div>
        </aside>

        {/* Main Content - Sections */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Status Banner */}
          {statusBanner && (
            <div className="px-6 pt-4">
              <StatusBanner type={statusBanner.type} message={statusBanner.message} onDismiss={() => setStatusBanner(null)} />
            </div>
          )}

          {isProcessing ? (
            <div className="flex-1 flex items-center justify-center">
              <LoadingSpinner text={processingMessage} />
            </div>
          ) : (
            <ScrollArea className="flex-1 p-6">
              <div className="max-w-3xl mx-auto space-y-4 pb-8">
                {SECTIONS.map((section) => (
                  <CollapsibleSection
                    key={section.key}
                    sectionKey={section.key}
                    label={section.label}
                    icon={section.icon}
                    content={(editableData as any)?.[section.key] ?? ''}
                    onContentChange={(val) => setEditableData((prev) => (prev ? { ...prev, [section.key]: val } : prev))}
                    flags={Array.isArray(editableData.flags) ? editableData.flags : []}
                    onResolveFlag={(idx) => handleResolveFlag(section.key, idx)}
                    isEditing={isEditing}
                  />
                ))}
              </div>
            </ScrollArea>
          )}
        </main>

        {/* Agent Activity Panel */}
        {showActivityPanel && (
          <aside className="w-80 border-l border-border/40">
            <AgentActivityPanel {...agentActivity} />
          </aside>
        )}
      </div>
    )
  }

  // ===== FINAL SCREEN =====
  function renderFinal() {
    const displayData = finalData ?? currentProject?.finalized ?? null

    if (!displayData) {
      return (
        <div className="flex items-center justify-center h-screen bg-background">
          <div className="text-center">
            <p className="text-muted-foreground font-serif">No finalized data available.</p>
            <Button onClick={goToDashboard} variant="outline" className="mt-4 font-serif tracking-wide">
              <FiArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard
            </Button>
          </div>
        </div>
      )
    }

    const displayPdfUrl = pdfUrl ?? currentProject?.pdfUrl ?? null

    return (
      <div className="flex h-screen bg-background">
        {/* Sidebar */}
        <aside className="w-72 border-r border-border/40 flex flex-col" style={{ backgroundColor: 'hsl(35 25% 90%)' }}>
          <div className="p-5 border-b border-border/30">
            <button onClick={goToDashboard} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-3">
              <FiArrowLeft className="h-4 w-4" /> Back to Dashboard
            </button>
            <h1 className="font-serif text-lg font-bold tracking-wide text-foreground">Final Intake</h1>
            <p className="text-xs text-muted-foreground mt-1 tracking-wide">
              {currentProject?.name ?? 'Project Intake Document'}
            </p>
          </div>

          <div className="flex-1 p-4 space-y-3">
            {/* Table of Contents */}
            <Card className="bg-card/80 border-border/30 shadow-sm">
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-xs font-serif tracking-widest uppercase text-muted-foreground">Contents</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-3 space-y-1.5">
                <p className="text-xs text-foreground/80 font-medium">Executive Summary</p>
                {SECTIONS.map((s) => (
                  <p key={s.key} className="text-xs text-foreground/80 font-medium">{s.label}</p>
                ))}
              </CardContent>
            </Card>

            <AgentStatusCard activeAgentId={activeAgentId} />
          </div>

          {/* Action Buttons */}
          <div className="p-4 border-t border-border/30 space-y-2">
            {displayPdfUrl && (
              <a href={displayPdfUrl} target="_blank" rel="noopener noreferrer" className="block">
                <Button className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-serif tracking-wide">
                  <FiDownload className="mr-2 h-4 w-4" /> Download PDF
                </Button>
              </a>
            )}
            <Button
              onClick={handleCopyAll}
              variant="outline"
              className="w-full font-serif tracking-wide"
            >
              {copiedText ? (
                <><FiCheck className="mr-2 h-4 w-4" /> Copied!</>
              ) : (
                <><FiCopy className="mr-2 h-4 w-4" /> Copy to Clipboard</>
              )}
            </Button>
            <Button onClick={goToDashboard} variant="outline" className="w-full font-serif tracking-wide">
              <FiArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard
            </Button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto py-10 px-6 space-y-6 pb-16">
            {/* Document Header */}
            <div className="text-center pb-6 border-b border-border/30">
              <h1 className="font-serif text-2xl font-bold tracking-wide text-foreground">
                {currentProject?.name ?? 'Project Intake Document'}
              </h1>
              <p className="text-sm text-muted-foreground mt-2">
                {currentProject?.client ?? ''} {currentProject?.lastUpdated ? `| ${currentProject.lastUpdated}` : ''}
              </p>
              <Badge variant="default" className="mt-3 bg-green-700 text-white text-xs">Finalized</Badge>
            </div>

            {/* Executive Summary - Highlighted */}
            <Card className="border-2 shadow-md" style={{ borderColor: 'hsl(43 75% 38%)', backgroundColor: 'hsl(43 75% 38% / 0.05)' }}>
              <CardHeader>
                <CardTitle className="font-serif text-lg tracking-wide flex items-center gap-2" style={{ color: 'hsl(27 61% 26%)' }}>
                  <FiTarget className="h-5 w-5" /> Executive Summary
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-card-foreground">{renderMarkdown(displayData.executive_summary ?? '')}</div>
              </CardContent>
            </Card>

            {/* Other Sections */}
            {SECTIONS.map((section) => (
              <Card key={section.key} className="bg-card border-border/40 shadow-sm">
                <CardHeader>
                  <CardTitle className="font-serif text-base tracking-wide flex items-center gap-2 text-foreground">
                    <span className="text-primary">{section.icon}</span> {section.label}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-card-foreground">
                    {renderMarkdown((displayData as any)?.[section.key] ?? '')}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </main>

        {/* Agent Activity Panel */}
        {showActivityPanel && (
          <aside className="w-80 border-l border-border/40">
            <AgentActivityPanel {...agentActivity} />
          </aside>
        )}
      </div>
    )
  }

  // --- Activity Panel Toggle (floating button) ---
  function renderActivityToggle() {
    if (screen === 'dashboard') return null
    return (
      <button
        onClick={() => setShowActivityPanel((prev) => !prev)}
        className="fixed bottom-6 right-6 z-50 w-12 h-12 rounded-full bg-primary text-primary-foreground shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-200 flex items-center justify-center"
        title={showActivityPanel ? 'Hide Agent Activity' : 'Show Agent Activity'}
      >
        {agentActivity.isProcessing ? (
          <div className="h-5 w-5 rounded-full border-2 border-primary-foreground/30 animate-spin" style={{ borderTopColor: 'white' }} />
        ) : (
          <FiBarChart2 className="h-5 w-5" />
        )}
        {agentActivity.isConnected && (
          <span className="absolute top-0 right-0 h-3 w-3 rounded-full bg-green-400 border-2 border-primary" />
        )}
      </button>
    )
  }

  // --- Render ---
  return (
    <>
      {screen === 'dashboard' && renderDashboard()}
      {screen === 'upload' && renderUpload()}
      {screen === 'review' && renderReview()}
      {screen === 'final' && renderFinal()}
      {renderActivityToggle()}
    </>
  )
}
