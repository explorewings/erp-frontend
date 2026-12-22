import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  LuArrowRightLeft,
  LuChevronLeft,
  LuChevronRight,
  LuCreditCard,
  LuChevronDown,
  LuLayers,
  LuListChecks,
  LuMonitor,
  LuPlus,
  LuSearch,
  LuSettings2,
  LuUsers,
  LuX,
} from 'react-icons/lu'
import { useAuth } from '../../authetication/auth-context.js'
import Alert from '../../appcomponents/alert.jsx'
import Loader from '../../appcomponents/loader.jsx'
import AddDeal from '../components/add-deal.jsx'
import AssignUsersDrawer from '../components/assign-users-drawer.jsx'
import DealDetailsDrawer from '../components/deal-details-drawer.jsx'
import DealTransferDrawer from '../components/deal-transfer-drawer.jsx'
import CrmSearchModal from '../components/crm-search-modal.jsx'
import InlineError from '../components/inline-error.jsx'
import KanbanBoard from '../components/kanban-board.jsx'
import ManagePipelineDrawer from '../components/manage-pipeline-drawer.jsx'
import ManageStageDrawer from '../components/manage-stage-drawer.jsx'
import PipelineSelect from '../components/pipeline-select.jsx'
import PipelineTag from '../components/pipeline-tag.jsx'
import SlidingTabs from '../components/sliding-tabs.jsx'
import { scrollBoardByColumns } from '../board-scroll.js'
import { deleteCrmDeal, deleteCrmDeals, fetchCrmDeal, fetchCrmDealIds } from '../api.js'
import { isSuperRole } from '../utils.js'
import useCrmDeals from '../hooks/use-crm-deals.js'
import useCrmPipelines from '../hooks/use-crm-pipelines.js'

const TABS = [
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'actions', label: 'Actions' },
]
const EMPTY_LIST = []

/** Remembers the CRM tab and selected pipeline per user across reloads. */
const crmStorageKey = (userId, name) => `ew:crm:${userId ?? 'guest'}:${name}`

const readCrmStorage = (key, fallback) => {
  try {
    const value = window.localStorage.getItem(key)
    return value === null ? fallback : value
  } catch {
    return fallback
  }
}

const writeCrmStorage = (key, value) => {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Storage can be unavailable (private mode); the selection just resets.
  }
}

/**
 * Actions tab cards. `scope: 'all'` cards apply to every pipeline and are
 * shown to everyone who can create one; `scope: 'pipeline'` cards need a selected pipeline and show
 * its name as a tag. `managersOnly` cards are hidden from people who only work
 * on their own deals.
 */
const ACTIONS = [
  {
    id: 'manage-pipelines',
    scope: 'all',
    title: 'Manage pipeline',
    description: 'Create, edit, or delete pipelines.',
    Icon: LuSettings2,
  },
  {
    id: 'manage-stages',
    scope: 'pipeline',
    managersOnly: true,
    title: 'Manage stages',
    description: 'Create, edit, or delete stages in the current pipeline.',
    Icon: LuLayers,
  },
  {
    id: 'assign-users',
    scope: 'pipeline',
    managersOnly: true,
    title: 'Assign users',
    description: 'Manage pipeline access and choose a deal assignment method.',
    Icon: LuUsers,
  },
  {
    id: 'deal-transfer',
    scope: 'pipeline',
    managersOnly: true,
    title: 'Deal transfer',
    description: 'Move deals to another pipeline, or add them to one more.',
    Icon: LuArrowRightLeft,
  },
  {
    id: 'payment-actions',
    scope: 'pipeline',
    title: 'Payment actions',
    description: 'Enable payment-related actions in the current pipeline.',
    Icon: LuCreditCard,
  },
  {
    id: 'qualification-actions',
    scope: 'pipeline',
    title: 'Qualification actions',
    description: 'Set up how deals are qualified in the current pipeline.',
    Icon: LuListChecks,
  },
]

const toolbarButton =
  'box-border flex shrink-0 items-center justify-center rounded-xs bg-[#cc785c] text-white transition-colors hover:bg-[#b36a4e]'

function ActionCard({ action, pipeline, onOpen }) {
  const { title, description, Icon, scope } = action
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpen()
    }
  }
  return (
    <article
      role={onOpen ? 'button' : undefined}
      tabIndex={onOpen ? 0 : undefined}
      onClick={onOpen || undefined}
      onKeyDown={onOpen ? handleKeyDown : undefined}
      className={`flex flex-col rounded-lg border p-5 ${onOpen ? 'cursor-pointer transition-shadow hover:shadow-md' : ''}`}
      style={{ borderColor: 'var(--ew-line)', background: 'var(--ew-surface)' }}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#cc785c]">
          <Icon className="h-5 w-5 text-white" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[var(--ew-ink)]">{title}</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--ew-muted)]">{description}</p>
        </div>
      </div>
      {scope === 'pipeline' && pipeline ? (
        <div className="mt-auto flex justify-end pt-3">
          <PipelineTag name={pipeline.name} />
        </div>
      ) : null}
    </article>
  )
}

export default function Crm() {
  const { token, user } = useAuth()
  const {
    pipelines,
    isLoading,
    error: loadError,
    reload,
    addPipeline,
    updatePipeline,
    removePipeline,
  } = useCrmPipelines(token)

  const [activeTab, setActiveTab] = useState(() => {
    const saved = readCrmStorage(crmStorageKey(user?.id, 'tab'), 'pipeline')
    return TABS.some((tab) => tab.id === saved) ? saved : 'pipeline'
  })
  const [selectedPipelineId, setSelectedPipelineId] = useState(() =>
    readCrmStorage(crmStorageKey(user?.id, 'pipeline'), ''),
  )
  useEffect(() => {
    writeCrmStorage(crmStorageKey(user?.id, 'tab'), activeTab)
  }, [user?.id, activeTab])
  useEffect(() => {
    writeCrmStorage(crmStorageKey(user?.id, 'pipeline'), selectedPipelineId)
  }, [user?.id, selectedPipelineId])
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [pipelineDrawerTab, setPipelineDrawerTab] = useState(null)
  const [isStageDrawerOpen, setIsStageDrawerOpen] = useState(false)
  const [isAssignUsersDrawerOpen, setIsAssignUsersDrawerOpen] = useState(false)
  const [isDealTransferOpen, setIsDealTransferOpen] = useState(false)
  const [transferRequest, setTransferRequest] = useState(null)
  const [isAddDealOpen, setIsAddDealOpen] = useState(false)
  const [detailsDeal, setDetailsDeal] = useState(null)
  const [dealPendingDelete, setDealPendingDelete] = useState(null)
  const [isDeletingDeal, setIsDeletingDeal] = useState(false)
  const [dealDeleteError, setDealDeleteError] = useState('')
  const [isSelectingDeals, setIsSelectingDeals] = useState(false)
  const [selectedDealIds, setSelectedDealIds] = useState(() => new Set())
  const [selectedStageIds, setSelectedStageIds] = useState(() => new Set())
  const [pendingStageIds, setPendingStageIds] = useState(() => new Set())
  const [selectionError, setSelectionError] = useState('')
  const [selectionMessage, setSelectionMessage] = useState('')
  const [bulkActionMenuOpen, setBulkActionMenuOpen] = useState(false)
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false)
  const [isDeletingBulk, setIsDeletingBulk] = useState(false)
  const [bulkDeleteProgress, setBulkDeleteProgress] = useState({ done: 0, total: 0 })
  const [bulkDeleteError, setBulkDeleteError] = useState('')
  const bulkDeleteRunRef = useRef(null)
  const bulkActionMenuRef = useRef(null)
  const boardScrollerRef = useRef(null)
  const selectionGenerationRef = useRef(0)
  const selectedPipelineIdRef = useRef(selectedPipelineId)

  // Fall back to the first pipeline when nothing (or a deleted pipeline) is selected.
  const selectedPipeline =
    pipelines.find((pipeline) => String(pipeline.id) === selectedPipelineId) ?? pipelines[0] ?? null
  useEffect(() => {
    const nextPipelineId = selectedPipeline?.id == null ? '' : String(selectedPipeline.id)
    if (String(selectedPipelineIdRef.current ?? '') !== nextPipelineId) {
      selectionGenerationRef.current += 1
      selectedPipelineIdRef.current = nextPipelineId
      setIsSelectingDeals(false)
      setSelectedDealIds(new Set())
      setSelectedStageIds(new Set())
      setPendingStageIds(new Set())
      setBulkActionMenuOpen(false)
    }
  }, [selectedPipeline?.id])
  const stages = selectedPipeline?.stages ?? EMPTY_LIST
  const {
    deals,
    stageTotals,
    stageCursors,
    loadingStages,
    stageErrors,
    isLoading: isLoadingDeals,
    error: dealsError,
    moveError,
    clearMoveError,
    reload: reloadDeals,
    loadMore,
    addDeal,
    updateDeal,
    removeDeal,
    moveDeal,
  } = useCrmDeals(token, selectedPipeline?.id ?? null, searchQuery)
  // The server decides who manages a pipeline (super roles and admins on it);
  // everyone else sees and works on their own deals only.
  const canManage = Boolean(selectedPipeline?.canManage)
  const canCreatePipeline = isSuperRole(user?.role) || user?.role === 'admin'
  const hasStages = Boolean(selectedPipeline) && stages.length > 0
  const canAddDeal = hasStages && Boolean(selectedPipeline?.canAddDeals)
  const addDealTitle = isSelectingDeals
    ? 'Exit selection to add a deal'
    : !hasStages
      ? 'Select a pipeline with stages to add deals'
      : canAddDeal
        ? 'Add deal'
        : 'Adding deals is off: this pipeline doesn’t assign new deals to the person who adds them'
  const hasNoOwnDeals =
    hasStages && !canManage && !isLoadingDeals && !dealsError && !searchQuery && deals.length === 0

  useEffect(() => {
    if (!bulkActionMenuOpen) return undefined
    const closeOnOutsideClick = (event) => {
      if (!bulkActionMenuRef.current?.contains(event.target)) setBulkActionMenuOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setBulkActionMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [bulkActionMenuOpen])

  const selectPipeline = (id) => {
    selectionGenerationRef.current += 1
    selectedPipelineIdRef.current = String(id ?? '')
    setSelectedPipelineId(id)
    setSearchQuery('')
    setIsSelectingDeals(false)
    setSelectedDealIds(new Set())
    setSelectedStageIds(new Set())
    setPendingStageIds(new Set())
    setSelectionError('')
    setSelectionMessage('')
  }

  // Deep link from a booking ("Open in CRM"): /erp/crm?pipeline=<id>&deal=<id>.
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedDealId = searchParams.get('deal')
  const linkedPipelineId = searchParams.get('pipeline')
  const selectPipelineRef = useRef(selectPipeline)
  selectPipelineRef.current = selectPipeline
  useEffect(() => {
    if (!linkedDealId) return
    setSearchParams({}, { replace: true })
    setActiveTab('pipeline')
    if (linkedPipelineId) selectPipelineRef.current(linkedPipelineId)
    fetchCrmDeal(token, linkedDealId)
      .then((deal) => setDetailsDeal(deal))
      .catch((error) => setSelectionError(error?.message || 'Unable to open that deal.'))
  }, [token, linkedDealId, linkedPipelineId, setSearchParams])

  const toggleSelectionMode = () => {
    selectionGenerationRef.current += 1
    const next = !isSelectingDeals
    setIsSelectingDeals(next)
    setSelectedDealIds(new Set())
    setSelectedStageIds(new Set())
    setPendingStageIds(new Set())
    setBulkActionMenuOpen(false)
    setSelectionError('')
    setSelectionMessage('')
    if (next && searchQuery) setSearchQuery('')
  }

  const toggleDealSelection = (deal) => {
    setSelectedDealIds((current) => {
      const next = new Set(current)
      if (next.has(deal.id)) next.delete(deal.id)
      else next.add(deal.id)
      return next
    })
    setSelectedStageIds((current) => {
      const next = new Set(current)
      next.delete(deal.stageId)
      return next
    })
  }

  const toggleStageSelection = async (stageId) => {
    if (!selectedPipeline || !isSelectingDeals || pendingStageIds.has(stageId)) return
    const requestGeneration = selectionGenerationRef.current
    const requestPipelineId = String(selectedPipeline.id)
    setPendingStageIds((current) => new Set(current).add(stageId))
    setSelectionError('')
    try {
      const response = await fetchCrmDealIds(token, selectedPipeline.id, [stageId])
      if (!Array.isArray(response?.ids)) {
        throw new Error('The server returned an invalid list of deals for this stage.')
      }
      if (
        requestGeneration !== selectionGenerationRef.current ||
        requestPipelineId !== String(selectedPipelineIdRef.current ?? '')
      ) {
        return
      }
      const { ids } = response
      const shouldDeselect = selectedStageIds.has(stageId)
      setSelectedDealIds((current) => {
        const next = new Set(current)
        ids.forEach((id) => (shouldDeselect ? next.delete(id) : next.add(id)))
        return next
      })
      setSelectedStageIds((current) => {
        const next = new Set(current)
        if (shouldDeselect) next.delete(stageId)
        else next.add(stageId)
        return next
      })
    } catch (err) {
      if (requestGeneration === selectionGenerationRef.current) {
        setSelectionError(err?.message || 'Unable to select deals in this stage.')
      }
    } finally {
      if (requestGeneration === selectionGenerationRef.current) {
        setPendingStageIds((current) => {
          const next = new Set(current)
          next.delete(stageId)
          return next
        })
      }
    }
  }

  /**
   * Catches up after a bulk action that stopped midway: reloads the board and
   * drops deals that are no longer in this pipeline from the selection.
   */
  const syncAfterInterruption = async (goneIds) => {
    reloadDeals()
    if (!selectedPipeline || selectedDealIds.size === 0) return
    const keepSelected = (keep) => setSelectedDealIds((current) => new Set([...current].filter(keep)))
    const gone = new Set(goneIds)
    keepSelected((id) => !gone.has(id))
    const generation = selectionGenerationRef.current
    try {
      const { ids = [] } = await fetchCrmDealIds(token, selectedPipeline.id, stages.map((stage) => stage.id))
      if (generation !== selectionGenerationRef.current) return
      const existing = new Set(ids)
      keepSelected((id) => existing.has(id))
    } catch {
      // Still offline: the board shows its own error with Retry.
    }
  }

  const requestSingleTransfer = useCallback((deal, mode) => {
    setTransferRequest({ singleDeal: deal, mode })
    setIsDealTransferOpen(false)
  }, [])

  const requestBulkTransfer = (mode) => {
    if (selectedDealIds.size === 0 || pendingStageIds.size > 0) return
    setBulkActionMenuOpen(false)
    setTransferRequest({ dealIds: [...selectedDealIds], mode })
    setIsDealTransferOpen(false)
  }

  const requestBulkDelete = () => {
    if (selectedDealIds.size === 0 || pendingStageIds.size > 0) return
    setBulkActionMenuOpen(false)
    bulkDeleteRunRef.current = null
    setBulkDeleteProgress({ done: 0, total: selectedDealIds.size })
    setBulkDeleteError('')
    setIsBulkDeleteOpen(true)
  }

  const confirmBulkDelete = async () => {
    if (!selectedPipeline || isDeletingBulk) return
    const run =
      bulkDeleteRunRef.current ??
      {
        ids: [...selectedDealIds],
        offset: 0,
        deleted: 0,
        missing: 0,
      }
    if (run.ids.length === 0) return
    bulkDeleteRunRef.current = run
    setIsDeletingBulk(true)
    setBulkDeleteError('')
    setBulkDeleteProgress({ done: run.offset, total: run.ids.length })
    try {
      for (let offset = run.offset; offset < run.ids.length; offset += 100) {
        const chunk = run.ids.slice(offset, offset + 100)
        const response = await deleteCrmDeals(token, selectedPipeline.id, chunk)
        if (
          !Number.isInteger(response?.deletedCount) ||
          !Number.isInteger(response?.missingCount) ||
          response.deletedCount < 0 ||
          response.missingCount < 0 ||
          response.deletedCount + response.missingCount !== chunk.length
        ) {
          throw new Error('The server returned an invalid bulk-delete result.')
        }
        run.deleted += response.deletedCount
        run.missing += response.missingCount
        run.offset = offset + chunk.length
        setBulkDeleteProgress({ done: run.offset, total: run.ids.length })
      }
      run.ids.forEach(removeDeal)
      reloadDeals()
      selectionGenerationRef.current += 1
      setIsSelectingDeals(false)
      setSelectedDealIds(new Set())
      setSelectedStageIds(new Set())
      setPendingStageIds(new Set())
      setSelectionMessage(
        `${run.deleted} ${run.deleted === 1 ? 'deal' : 'deals'} deleted.${run.missing ? ` ${run.missing} no longer existed.` : ''}`,
      )
      setIsBulkDeleteOpen(false)
      bulkDeleteRunRef.current = null
    } catch (err) {
      setBulkDeleteError(err?.message || 'Unable to delete selected deals.')
    } finally {
      setIsDeletingBulk(false)
    }
  }

  const cancelBulkDelete = () => {
    if (isDeletingBulk) return
    const run = bulkDeleteRunRef.current
    if (run) void syncAfterInterruption(run.ids.slice(0, run.offset))
    setIsBulkDeleteOpen(false)
    setBulkDeleteError('')
    bulkDeleteRunRef.current = null
  }

  const requestDeleteDeal = useCallback((deal) => {
    setDealDeleteError('')
    setDealPendingDelete(deal)
  }, [])

  const confirmDeleteDeal = useCallback(async () => {
    if (!dealPendingDelete || isDeletingDeal) return
    setIsDeletingDeal(true)
    setDealDeleteError('')
    try {
      await deleteCrmDeal(token, dealPendingDelete.id)
      removeDeal(dealPendingDelete.id)
      setDetailsDeal((current) => (current?.id === dealPendingDelete.id ? null : current))
      setDealPendingDelete(null)
    } catch (err) {
      setDealDeleteError(err?.message || 'Unable to delete deal.')
    } finally {
      setIsDeletingDeal(false)
    }
  }, [dealPendingDelete, isDeletingDeal, token, removeDeal])

  const scrollBoard = (direction) => scrollBoardByColumns(boardScrollerRef.current, direction)

  const actionHandlers = {
    'manage-pipelines': () => setPipelineDrawerTab('manage'),
    'manage-stages': () => setIsStageDrawerOpen(true),
    'assign-users': () => setIsAssignUsersDrawerOpen(true),
    'deal-transfer': () => setIsDealTransferOpen(true),
  }

  const handlePipelineDeleted = (pipelineId) => {
    removePipeline(pipelineId)
    if (selectedPipeline?.id === pipelineId) {
      setIsStageDrawerOpen(false)
      setSearchQuery('')
    }
  }

  return (
    <>
      <section className="flex min-h-0 flex-1 flex-col items-center justify-center px-5 text-center md:hidden">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#cc785c]/10 text-[#b76c4f]">
          <LuMonitor className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-title font-semibold text-[var(--ew-ink)]">Switch to desktop view</h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--ew-muted)]">
          The CRM page isn't compatible with mobile view. Please switch your browser to desktop view to continue.
        </p>
      </section>

      <section className="relative hidden min-h-0 flex-1 flex-col gap-4 md:flex">
        <div className="mx-auto flex w-full max-w-6xl shrink-0 flex-wrap items-center justify-between gap-3 md:px-4">
          <SlidingTabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} ariaLabel="CRM views" idPrefix="crm" />

          {activeTab === 'pipeline' && (
            <div className="flex min-w-0 flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                disabled={isSelectingDeals}
                aria-label="Search current pipeline"
                title={isSelectingDeals ? 'Exit selection to search' : 'Search current pipeline'}
                className={`${toolbarButton} h-9 min-h-9 w-9 disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <LuSearch className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsAddDealOpen(true)}
                disabled={!canAddDeal || isSelectingDeals}
                aria-label="Add deal"
                title={addDealTitle}
                className={`${toolbarButton} h-9 min-h-9 w-9 disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <LuPlus className="h-4 w-4" />
              </button>
              <div className="relative" ref={bulkActionMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    if (!isSelectingDeals) {
                      toggleSelectionMode()
                      setBulkActionMenuOpen(true)
                    } else {
                      setBulkActionMenuOpen((open) => !open)
                    }
                  }}
                  aria-pressed={isSelectingDeals}
                  aria-haspopup={isSelectingDeals ? 'menu' : undefined}
                  aria-expanded={isSelectingDeals ? bulkActionMenuOpen : undefined}
                  className={`${toolbarButton} h-9 min-h-9 gap-1.5 px-3 text-sm font-medium`}
                >
                  {isSelectingDeals ? (
                    <span className="text-xs tabular-nums">({selectedDealIds.size})</span>
                  ) : null}
                  Select
                  <LuChevronDown className={`h-4 w-4 transition-transform ${bulkActionMenuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
                {isSelectingDeals && bulkActionMenuOpen ? (
                  <div
                    role="menu"
                    aria-label="Selected deal actions"
                    className="absolute right-0 top-full z-30 mt-1 w-52 overflow-hidden rounded-[6px] border border-[var(--ew-line)] bg-[var(--ew-surface)] py-1 text-[var(--ew-ink)] shadow-[0_8px_24px_-8px_rgba(27,26,24,0.35)]"
                  >
                    {canManage ? (
                      <>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => requestBulkTransfer('move')}
                          disabled={selectedDealIds.size === 0 || pendingStageIds.size > 0}
                          className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-ground/70 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Move to pipeline
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => requestBulkTransfer('copy')}
                          disabled={selectedDealIds.size === 0 || pendingStageIds.size > 0}
                          className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-ground/70 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Add to another pipeline
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={requestBulkDelete}
                      disabled={selectedDealIds.size === 0 || pendingStageIds.size > 0}
                      className="w-full px-3 py-2 text-left text-xs font-medium text-danger hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Delete
                    </button>
                    <div role="separator" className="my-1 border-t border-[var(--ew-line)]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={toggleSelectionMode}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-[var(--ew-muted)] hover:bg-ground/70 hover:text-[var(--ew-ink)]"
                    >
                      <LuX className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel selection
                    </button>
                  </div>
                ) : null}
              </div>

              <PipelineSelect
                pipelines={pipelines}
                value={selectedPipeline ? String(selectedPipeline.id) : ''}
                onChange={selectPipeline}
              />

              <button
                type="button"
                onClick={() => scrollBoard(-1)}
                aria-label="Scroll pipeline left"
                className={`${toolbarButton} h-10 min-h-10 w-10`}
              >
                <LuChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollBoard(1)}
                aria-label="Scroll pipeline right"
                className={`${toolbarButton} h-10 min-h-10 w-10`}
              >
                <LuChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Switch pipelines without going back to the board; pipeline cards follow the selection. */}
          {activeTab === 'actions' && pipelines.length > 0 ? (
            <PipelineSelect
              pipelines={pipelines}
              value={selectedPipeline ? String(selectedPipeline.id) : ''}
              onChange={selectPipeline}
            />
          ) : null}
        </div>

        {activeTab === 'pipeline' ? (
          <div id="crm-panel-pipeline" role="tabpanel" aria-labelledby="crm-tab-pipeline" className="flex min-h-0 flex-1 flex-col">
            {selectionError ? (
              <div className="mx-auto w-full max-w-6xl md:px-4">
                <InlineError>{selectionError}</InlineError>
              </div>
            ) : null}
            {selectionMessage ? (
              <p role="status" className="mx-auto w-full max-w-6xl px-4 text-xs text-[var(--ew-muted)]">
                {selectionMessage}
              </p>
            ) : null}
            {isLoading ? (
              <div
                className="flex min-h-[22rem] flex-1 items-center justify-center rounded-control border border-dashed bg-ground/60"
                style={{ borderColor: 'var(--ew-line)' }}
              >
                <Loader size={1.8} />
              </div>
            ) : loadError && pipelines.length === 0 ? (
              <div className="mx-auto w-full max-w-6xl md:px-4">
                <InlineError>
                  {loadError}
                  <button type="button" onClick={reload} className="ml-2 font-medium underline">
                    Retry
                  </button>
                </InlineError>
              </div>
            ) : (
              <>
                {(dealsError || moveError) && (
                  <div className="mx-auto w-full max-w-6xl md:px-4">
                    {dealsError ? (
                      <InlineError>
                        {dealsError}
                        <button type="button" onClick={reloadDeals} className="ml-2 font-medium underline">
                          Retry
                        </button>
                      </InlineError>
                    ) : (
                      <InlineError>
                        {moveError}
                        <button type="button" onClick={clearMoveError} className="ml-2 font-medium underline">
                          Dismiss
                        </button>
                      </InlineError>
                    )}
                  </div>
                )}
                {hasNoOwnDeals ? (
                  <p role="status" className="mx-auto mb-3 w-full max-w-6xl text-sm text-[var(--ew-muted)] md:px-4">
                    No deals are assigned to you in this pipeline.
                  </p>
                ) : null}
                {isLoadingDeals ? (
                  <div
                    className="flex min-h-[22rem] flex-1 items-center justify-center rounded-control border border-dashed bg-ground/60"
                    style={{ borderColor: 'var(--ew-line)' }}
                  >
                    <Loader size={1.8} />
                  </div>
                ) : (
                  <KanbanBoard
                    scrollerRef={boardScrollerRef}
                    stages={stages}
                    deals={deals}
                    stageTotals={stageTotals}
                    stageCursors={stageCursors}
                    loadingStages={loadingStages}
                    stageErrors={stageErrors}
                    onLoadMore={loadMore}
                    hasPipeline={Boolean(selectedPipeline)}
                    onDealMove={dealsError || isSelectingDeals ? undefined : moveDeal}
                    onViewDeal={setDetailsDeal}
                    onRequestDeleteDeal={requestDeleteDeal}
                    onRequestTransferDeal={canManage ? requestSingleTransfer : undefined}
                    selectionMode={isSelectingDeals}
                    selectedDealIds={selectedDealIds}
                    selectedStageIds={selectedStageIds}
                    pendingStageIds={pendingStageIds}
                    onToggleDeal={toggleDealSelection}
                    onSelectStage={toggleStageSelection}
                    onCreatePipeline={canCreatePipeline ? () => setPipelineDrawerTab('create') : undefined}
                  />
                )}
              </>
            )}
          </div>
        ) : (
          <div
            id="crm-panel-actions"
            role="tabpanel"
            aria-labelledby="crm-tab-actions"
            className="mx-auto grid w-full max-w-6xl flex-1 auto-rows-min grid-cols-1 gap-4 md:px-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {ACTIONS.filter((action) =>
              action.scope === 'all' ? canCreatePipeline : selectedPipeline && (canManage || !action.managersOnly),
            ).map((action) => (
              <ActionCard
                key={action.id}
                action={action}
                pipeline={selectedPipeline}
                onOpen={actionHandlers[action.id]}
              />
            ))}
          </div>
        )}

        <CrmSearchModal
          open={searchOpen}
          query={searchQuery}
          onSearch={setSearchQuery}
          onClose={() => setSearchOpen(false)}
        />
        <AddDeal
          open={isAddDealOpen && canAddDeal}
          token={token}
          pipeline={selectedPipeline}
          onClose={() => setIsAddDealOpen(false)}
          onCreated={(deal) => {
            addDeal(deal)
            setSelectionMessage(
              deal.existingClient
                ? `${deal.client?.name || 'This person'} was already in your clients, so that client was used.`
                : '',
            )
          }}
        />
        <DealDetailsDrawer
          open={Boolean(detailsDeal)}
          token={token}
          deal={detailsDeal}
          pipeline={selectedPipeline}
          stages={stages}
          onClose={() => setDetailsDeal(null)}
          onDealUpdated={(updated) => {
            updateDeal(updated)
            setDetailsDeal(updated)
          }}
          onDeleted={(dealId) => {
            removeDeal(dealId)
            setDetailsDeal(null)
          }}
        />
        <ManageStageDrawer
          open={isStageDrawerOpen && canManage}
          token={token}
          pipeline={selectedPipeline}
          onClose={() => setIsStageDrawerOpen(false)}
          onStagesChange={(pipelineId, nextStages) => updatePipeline(pipelineId, { stages: nextStages })}
        />
        <AssignUsersDrawer
          open={isAssignUsersDrawerOpen && canManage}
          token={token}
          user={user}
          pipeline={selectedPipeline}
          onClose={() => setIsAssignUsersDrawerOpen(false)}
          onAccessChange={(pipelineId, userIds) => updatePipeline(pipelineId, { allowedUserIds: userIds })}
          onRuleChange={(pipelineId, method) => updatePipeline(pipelineId, { dealAssignmentMethod: method })}
          onDealsChange={reloadDeals}
        />
        {(isDealTransferOpen || transferRequest) && canManage ? (
          <DealTransferDrawer
            token={token}
            pipeline={selectedPipeline}
            pipelines={pipelines}
            selectedDealIds={transferRequest?.dealIds}
            singleDeal={transferRequest?.singleDeal}
            initialMode={transferRequest?.mode}
            onClose={() => {
              setIsDealTransferOpen(false)
              setTransferRequest(null)
            }}
            onInterrupted={syncAfterInterruption}
            onTransferred={() => {
              // The source board loses moved deals and the target gains copies.
              reloadDeals()
              reload()
              if (transferRequest) {
                selectionGenerationRef.current += 1
                setIsSelectingDeals(false)
                setSelectedDealIds(new Set())
                setSelectedStageIds(new Set())
                setPendingStageIds(new Set())
              }
            }}
          />
        ) : null}
        <ManagePipelineDrawer
          open={pipelineDrawerTab !== null}
          initialTab={pipelineDrawerTab ?? 'manage'}
          token={token}
          user={user}
          pipelines={pipelines}
          isLoading={isLoading}
          loadError={loadError}
          onRetry={reload}
          onClose={() => setPipelineDrawerTab(null)}
          onCreated={(created) => {
            addPipeline(created)
            selectPipeline(String(created.id))
          }}
          onRenamed={(renamed) => updatePipeline(renamed.id, { name: renamed.name })}
          onDeleted={handlePipelineDeleted}
        />
        <Alert
          open={Boolean(dealPendingDelete) || isBulkDeleteOpen}
          title={isBulkDeleteOpen ? `Delete ${selectedDealIds.size} selected deals?` : 'Delete deal?'}
          description={
            isBulkDeleteOpen
              ? `The selected deals will be removed from "${selectedPipeline?.name || 'this pipeline'}". Their clients and deals in other pipelines will remain.`
              : dealPendingDelete
                ? `"${dealPendingDelete.client?.name || 'This client'}" will be removed from "${selectedPipeline?.name || 'this pipeline'}". The client and any deals in other pipelines will remain.`
                : ''
          }
          confirmLabel={
            isBulkDeleteOpen
              ? bulkDeleteError
                ? 'Try again'
                : 'Delete selected deals'
              : 'Delete deal'
          }
          isConfirming={isDeletingDeal || isDeletingBulk}
          progress={
            isBulkDeleteOpen && (isDeletingBulk || bulkDeleteError)
              ? {
                  label: `Deleted ${bulkDeleteProgress.done} of ${bulkDeleteProgress.total} selected deals.`,
                  value: bulkDeleteProgress.total
                    ? Math.round((bulkDeleteProgress.done / bulkDeleteProgress.total) * 100)
                    : 0,
                  ariaLabel: 'Bulk delete progress',
                }
              : undefined
          }
          feedback={isBulkDeleteOpen ? bulkDeleteError : dealDeleteError}
          confirmingLabel={isBulkDeleteOpen ? 'Deleting deals...' : 'Deleting...'}
          onConfirm={isBulkDeleteOpen ? confirmBulkDelete : confirmDeleteDeal}
          onCancel={() => {
            if (isBulkDeleteOpen) {
              cancelBulkDelete()
            } else if (!isDeletingDeal) {
              setDealPendingDelete(null)
              setDealDeleteError('')
            }
          }}
        />
      </section>
    </>
  )
}
