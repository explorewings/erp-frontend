import { API_BASE_URL, getApiErrorMessage } from '../authetication/api.js'

async function readResponse(response, fallback) {
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(getApiErrorMessage(response, data, fallback))
    error.status = response.status
    throw error
  }
  return data
}

function authHeaders(token, includeJson = false) {
  return {
    Authorization: `Bearer ${token}`,
    ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
  }
}

export async function fetchCrmPipelines(token) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines`, { headers: authHeaders(token) })
  return readResponse(response, 'Unable to load pipelines.')
}

export async function createCrmPipeline(token, payload) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify(payload),
  })
  return readResponse(response, 'Unable to create pipeline.')
}

export async function fetchCrmUsers(token) {
  const response = await fetch(`${API_BASE_URL}/settings/users`, { headers: authHeaders(token) })
  return readResponse(response, 'Unable to load users.')
}

export async function fetchCrmEligibleUsers(token) {
  const response = await fetch(`${API_BASE_URL}/crm/users/eligible`, { headers: authHeaders(token) })
  return readResponse(response, 'Unable to load users with CRM access.')
}

export async function fetchCrmPipelineUsers(token, pipelineId) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/users`, {
    headers: authHeaders(token),
  })
  return readResponse(response, 'Unable to load pipeline users.')
}

/** What saving this member list would change: added/removed users, deals that would be unassigned. */
export async function previewCrmPipelineUsers(token, pipelineId, userIds) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/users/preview`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({ userIds }),
  })
  return readResponse(response, 'Unable to check the changes.')
}

/** Replaces the pipeline's member list. `confirmUnassign` is needed when removed users own deals. */
export async function saveCrmPipelineUsers(token, pipelineId, userIds, confirmUnassign = false) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/users`, {
    method: 'PUT',
    headers: authHeaders(token, true),
    body: JSON.stringify({ userIds, confirmUnassign }),
  })
  return readResponse(response, 'Unable to save pipeline access.')
}

export async function createCrmStage(token, pipelineId, name) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/stages`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({ name }),
  })
  return readResponse(response, 'Unable to add stage.')
}

export async function deleteCrmStage(token, pipelineId, stageId) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/stages/${stageId}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  })
  return readResponse(response, 'Unable to delete stage.')
}

export async function renameCrmStage(token, pipelineId, stageId, name) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/stages/${stageId}`, {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify({ name }),
  })
  return readResponse(response, 'Unable to rename stage.')
}

export async function reorderCrmStages(token, pipelineId, stageIds) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/stages/order`, {
    method: 'PUT',
    headers: authHeaders(token, true),
    body: JSON.stringify({ stageIds }),
  })
  return readResponse(response, 'Unable to save stage order.')
}

export async function renameCrmPipeline(token, pipelineId, name) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}`, {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify({ name }),
  })
  return readResponse(response, 'Unable to rename pipeline.')
}

export async function fetchCrmPipelineDeleteImpact(token, pipelineId) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/delete-impact`, {
    headers: authHeaders(token),
  })
  return readResponse(response, 'Unable to load what will be deleted.')
}

export async function deleteCrmPipeline(token, pipelineId) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  })
  return readResponse(response, 'Unable to delete pipeline.')
}

export async function fetchCrmDeals(token, pipelineId) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/deals`, {
    headers: authHeaders(token),
  })
  return readResponse(response, 'Unable to load deals.')
}

/** Kanban board: newest 100 deals of every stage + each stage's total. `q` searches clients. */
export async function fetchCrmBoard(token, pipelineId, q) {
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  const query = params.toString()
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/board${query ? `?${query}` : ''}`, {
    headers: authHeaders(token),
  })
  return readResponse(response, 'Unable to load deals.')
}

/** Next 100 deals of one stage, older than `cursor`. */
export async function fetchCrmStageDeals(token, pipelineId, stageId, { cursor, q } = {}) {
  const params = new URLSearchParams()
  if (cursor) params.set('cursor', cursor)
  if (q) params.set('q', q)
  const response = await fetch(
    `${API_BASE_URL}/crm/pipelines/${pipelineId}/stages/${stageId}/deals?${params.toString()}`,
    { headers: authHeaders(token) },
  )
  return readResponse(response, 'Unable to load more deals.')
}

/** Ids of every deal in the given stages (Deal transfer). */
export async function fetchCrmDealIds(token, pipelineId, stageIds) {
  const params = new URLSearchParams({ stageIds: stageIds.join(',') })
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/deal-ids?${params.toString()}`, {
    headers: authHeaders(token),
  })
  return readResponse(response, 'Unable to load the deals to transfer.')
}

export async function fetchCrmAssignees(token, pipelineId) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/assignees`, {
    headers: authHeaders(token),
  })
  return readResponse(response, 'Unable to load eligible users.')
}

/** Creates a new client and adds it to the pipeline's first stage as a deal. */
export async function createCrmDeal(token, pipelineId, client) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/deals`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({ client }),
  })
  return readResponse(response, 'Unable to add deal.')
}

export async function addExistingCrmDeals(token, pipelineId, clientIds) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/deals/existing/bulk`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({ clientIds }),
  })
  return readResponse(response, 'Unable to add selected clients to the pipeline.')
}

export async function moveCrmDeal(token, dealId, stageId) {
  const response = await fetch(`${API_BASE_URL}/crm/deals/${dealId}`, {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify({ stageId }),
  })
  return readResponse(response, 'Unable to move deal.')
}

export async function assignCrmDeal(token, dealId, assignedUserId) {
  const response = await fetch(`${API_BASE_URL}/crm/deals/${dealId}/assignment`, {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify({ assignedUserId }),
  })
  return readResponse(response, 'Unable to assign deal.')
}

export async function deleteCrmDeal(token, dealId) {
  const response = await fetch(`${API_BASE_URL}/crm/deals/${dealId}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  })
  return readResponse(response, 'Unable to delete deal.')
}

/** Deletes one chunk (≤ 100 deals) from a pipeline without deleting clients. */
export async function deleteCrmDeals(token, pipelineId, dealIds) {
  const response = await fetch(`${API_BASE_URL}/crm/deals/delete`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({ pipelineId, dealIds }),
  })
  return readResponse(response, 'Unable to delete selected deals.')
}

/** Saved assignment rule, deal totals and per-user load of a pipeline. */
export async function fetchCrmAssignmentOverview(token, pipelineId) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/assignment`, {
    headers: authHeaders(token),
  })
  return readResponse(response, 'Unable to load deal assignment.')
}

/** Saves the pipeline's rule: round_robin | single_user (needs userId) | creator | manual. */
export async function saveCrmAssignmentRule(token, pipelineId, method, userId) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/deal-assignment`, {
    method: 'PATCH',
    headers: authHeaders(token, true),
    body: JSON.stringify(method === 'single_user' ? { method, userId } : { method }),
  })
  return readResponse(response, 'Unable to save the assignment rule.')
}

/**
 * Bulk tool: assigns the next chunk (≤ 100) of unassigned deals by `method`
 * ('round_robin' = share equally, 'single_user' = all to `userId`). Never changes the rule.
 */
export async function distributeCrmUnassignedDeals(token, pipelineId, method, userId, runId) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/assignments/distribute`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({
      method,
      ...(method === 'single_user' ? { userId } : {}),
      ...(runId ? { runId } : {}),
    }),
  })
  return readResponse(response, 'Unable to assign deals.')
}

/** Unassigns the next chunk (≤ 100) of deals assigned by `source` (e.g. 'round_robin'); `userId` limits it to one owner. */
export async function unassignCrmDealsBySource(token, pipelineId, source, userId, runId) {
  const response = await fetch(`${API_BASE_URL}/crm/pipelines/${pipelineId}/assignments/unassign`, {
    method: 'POST',
    headers: authHeaders(token, true),
    // No source + userId = every deal that user owns in the pipeline.
    body: JSON.stringify({ ...(source ? { source } : {}), ...(userId ? { userId } : {}), ...(runId ? { runId } : {}) }),
  })
  return readResponse(response, 'Unable to unassign deals.')
}

/** Assign users drawer history, newest first; chunked runs come back as one item. */
export async function fetchCrmPipelineActivity(token, pipelineId, { cursor, action } = {}) {
  const params = new URLSearchParams({ limit: '50' })
  if (cursor) params.set('cursor', cursor)
  if (action) params.set('action', action)
  const query = params.toString()
  const response = await fetch(
    `${API_BASE_URL}/crm/pipelines/${pipelineId}/activity${query ? `?${query}` : ''}`,
    { headers: authHeaders(token) },
  )
  return readResponse(response, 'Unable to load the history.')
}

/**
 * One chunk (≤ 100 deals) of a move/copy run. `mode: 'move'` re-points the
 * deals; `mode: 'copy'` creates new deals in the target pipeline.
 */
export async function transferCrmDeals(token, { mode, dealIds, targetPipelineId, targetStageId }) {
  const response = await fetch(`${API_BASE_URL}/crm/deals/transfer`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({
      mode,
      dealIds,
      targetPipelineId,
      ...(targetStageId ? { targetStageId } : {}),
    }),
  })
  return readResponse(response, 'Unable to transfer deals.')
}

/** Moves or adds one deal to another pipeline using the target's assignment rule. */
export async function transferCrmDeal(
  token,
  dealId,
  { mode, targetPipelineId, targetStageId },
) {
  const response = await fetch(`${API_BASE_URL}/crm/deals/${dealId}/transfer`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({
      mode,
      targetPipelineId,
      ...(targetStageId ? { targetStageId } : {}),
    }),
  })
  return readResponse(response, 'Unable to transfer deal.')
}

/** One deal in the card shape (opened from a booking's "From CRM deal" link). */
export async function fetchCrmDeal(token, dealId) {
  const response = await fetch(`${API_BASE_URL}/crm/deals/${dealId}`, { headers: authHeaders(token) })
  return readResponse(response, 'Unable to load this deal.')
}

/** A deal's history, latest first, 20 per page. */
export async function fetchCrmDealHistory(token, dealId, page = 1) {
  const response = await fetch(`${API_BASE_URL}/crm/deals/${dealId}/history?page=${page}`, {
    headers: authHeaders(token),
  })
  return readResponse(response, 'Unable to load the deal history.')
}

/** Adds a remark to a deal; returns the first page of its refreshed history. */
export async function addCrmDealRemark(token, dealId, text) {
  const response = await fetch(`${API_BASE_URL}/crm/deals/${dealId}/remarks`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify({ text }),
  })
  return readResponse(response, 'Unable to add the remark.')
}
