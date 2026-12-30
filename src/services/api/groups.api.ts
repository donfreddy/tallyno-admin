import type { MaybeRefOrGetter } from 'vue'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import { ADMIN_REASON_HEADER, toHeaderValue } from '@/utils/admin-reason'

import type { PaginationMeta } from '../types/response.type'
import type { CountryCode } from './stats.api'

import { http } from '../http'

/** One decision of a tontine, as GET /admin/groups/:id/journal answers it (same as the app). */
export interface JournalEntry {
  id: string
  at: string
  type: string
  actor_name: string | null
  member_name: string | null
  amount: number | null
  round_number: number | null
  /** A swap's other meeting (TONTINE.md §31). Absent from an older API. */
  other_round_number?: number | null
  cycle_number: number | null
  count: number | null
  detail: string | null
  /** The name is null because that person left. Absent from an older API. */
  actor_gone?: boolean
  member_gone?: boolean
  detail_gone?: boolean
}

export interface JournalPage {
  entries: JournalEntry[]
  next_before: string | null
}

/** One member's punctuality on a cycle, as the bureau sees it. */
export interface BureauMember {
  member_id: string
  name: string
  due: number
  on_time: number
  late: number
  missed: number
  follow_up: boolean
  /** Shares past their day and not said paid; absent from an older API. */
  owed?: number
  /** The day of the oldest share still owed. */
  owed_since?: string | null
}

export interface BureauRound {
  round_id: string
  meeting: number
  beneficiary_name: string
  due_date: string | null
  status: string
  expected: number
  collected: number
  /** The pot went to its beneficiary; null when members pay them directly. */
  handed_over?: boolean | null
}

export interface PayBucket {
  count: number
  amount: number
}

/** A cycle in six figures: money of the rounds opened, meetings counted over all members. */
export interface BureauSummary {
  expected: number
  collected: number
  due: number
  on_time: number
  late: number
  missed: number
}

/** How a cycle meets: a tontine where only some gather counts as IN_PERSON. */
export type MeetingMode = 'IN_PERSON' | 'REMOTE'

/** GET /admin/groups/:id/bureau: the bureau's dashboard, same as the app's. */
export interface BureauDashboard {
  cycle_number: number | null
  /** Null without a cycle. Absent from an older API. */
  meeting_mode?: MeetingMode | null
  cycle_status?: string | null
  collection_type: string | null
  /** Every cycle of the group: a closed one can be read too. */
  cycles?: { cycle_number: number, status: string }[]
  summary?: BureauSummary | null
  previous?: (BureauSummary & { cycle_number: number }) | null
  members: BureauMember[]
  rounds: BureauRound[]
  next_round?: {
    round_id: string
    meeting: number
    beneficiary_name: string
    due_date: string | null
    /** The meeting's pot once its round is open; null before. */
    expected?: number | null
    /** Shares said paid ahead of the meeting, names masked. */
    paid?: { member_id: string, name: string, amount: number }[]
  } | null
  methods: { mobile_money: PayBucket, cash: PayBucket, other: PayBucket } | null
  avg_confirmation_hours: number | null
  /** With a treasurer only. `fund`: fines paid over every cycle. */
  fines?: { issued: PayBucket, paid: PayBucket, due: PayBucket, waived: PayBucket, fund: number } | null
  pending?: { count: number, oldest_at: string | null }
  /** `followed`: reminders the member followed with a payment within 48 hours. */
  reminders?: { sent: number, followed: number }
  contract?: { accepted: number, total: number, missing: string[] } | null
}

export type GroupType = 'SPLIT_BILL' | 'TONTINE'
export type GroupSort = 'created_at:desc' | 'created_at:asc' | 'last_activity:desc'
export type CycleStatus = 'ACTIVE' | 'PAUSED' | 'COMPLETED'
/** HELD_BEFORE_TALLYNO: a round held in the paper book before the group came to Tallyno. */
export type RoundStatus = 'PENDING' | 'OPEN' | 'SETTLED' | 'SETTLED_WITH_DEFAULT' | 'HELD_BEFORE_TALLYNO'

export interface PersonRef {
  id: string
  name: string | null
}

/** Item of GET /admin/groups. created_by is null when the creator deleted their account. */
export interface AdminGroupListItem {
  id: string
  name: string
  type: GroupType
  base_currency: string
  members_count: number
  created_by: PersonRef | null
  created_at: string
  last_activity: string
  is_founder: boolean
  is_archived: boolean
  /** Hidden from its members (deleted), as opposed to archived. */
  is_deleted?: boolean
  active_cycle: { id: string, cycle_number: number } | null
  has_active_debt: boolean
}

export interface GroupsQuery {
  q?: string
  type?: GroupType
  country?: CountryCode
  is_founder?: boolean
  is_archived?: boolean
  dormant_days?: 7 | 30 | 90
  has_active_debt?: boolean
  sort: GroupSort
  page: number
  page_size: number
}

export interface GroupsPage {
  items: AdminGroupListItem[]
  pagination: PaginationMeta | undefined
}

export interface AdminGroupDetail {
  id: string
  name: string
  description: string | null
  category: string | null
  type: GroupType
  base_currency: string
  created_by: PersonRef | null
  created_at: string
  last_activity: string
  is_founder: boolean
  is_archived: boolean
  archived_at: string | null
  /** Hidden from its members (deleted), as opposed to archived (read only). */
  deleted_at: string | null
  counters: {
    members_count: number
    ghosts_count: number
    expenses_count: number
    cycles_count: number
    active_invite_tokens: number
    sms_sent: number
    /** Attestations of regularity the group printed, every cycle. */
    attestations_issued: number
  }
  /** The Pass of a tontine's latest cycle; null for any other group. */
  pass: GroupPass | null
}

export type PassState = 'FOUNDER' | 'PASS' | 'TRIAL' | 'FREE' | 'NOT_SOLD'

/** Where a cycle stands with its Pass, and the payment that bought it. */
export interface GroupPass {
  cycle_number: number
  state: PassState
  /** Pricing switched on: FREE really locks the Pass features. */
  enforced: boolean
  trial_ends_at: string | null
  /** What there is to pay now; null when nothing is for sale. */
  price: number | null
  list_price: number
  messages: { used: number, quota: number, level: 'OK' | 'LOW' | 'SPENT' }
  paid_at: string | null
  /** 0 when a credit or a voucher covered it. */
  amount: number | null
  /** The payment's reference, as the payments page searches it. */
  reference: string | null
}

export interface GroupMember {
  membership_id: string
  kind: 'USER' | 'GHOST'
  user_id: string | null
  display_name: string | null
  phone_masked: string | null
  role: 'ADMIN' | 'MEMBER'
  tontine_role: 'PRESIDENT' | 'TREASURER' | 'MEMBER' | null
  tontine_member_status: 'ACTIVE' | 'BANNED' | 'LEFT' | null
  joined_at: string
}

export interface ExpensesSummary {
  /** The group's base currency: `by_status` only counts expenses in this currency. */
  currency: string
  by_status: { status: 'OPEN' | 'LOCKED' | 'CANCELLED', count: number, total_amount: number }[]
  /** Expenses recorded in another currency (a group can change currency): never added to the totals above. */
  other_currencies: { currency: string, status: 'OPEN' | 'LOCKED' | 'CANCELLED', count: number, total_amount: number }[]
  amendments_count: number
}

export interface GroupExpense {
  id: string
  description: string
  category: string
  total_amount: number
  currency: string
  status: 'OPEN' | 'LOCKED' | 'CANCELLED'
  created_at: string
  /** The day the money was spent, chosen in the app; created_at is the entry. */
  occurred_at: string
  payer_label: string | null
  /** Who typed it when not the payer (noted for a member); null otherwise. */
  created_by_label: string | null
  participants_count: number
  settled_count: number
}

export type SettlementStatus = 'PENDING_CONFIRMATION' | 'CONFIRMED' | 'CANCELLED'

/** A payment a member declared to another ("I paid you"), confirmed or not by the payee. */
export interface GroupSettlement {
  id: string
  target_type: 'EXPENSE' | 'AMENDMENT' | 'GROUP_BALANCE'
  amount: number
  method: 'CASH' | 'MANUAL_MOBILE_MONEY' | 'OTHER'
  status: SettlementStatus
  settled_at: string
  /** Null for a deleted account. */
  payer_label: string | null
  payee_label: string | null
  /** Mobile Money fee the payer said they sent on top of a tontine share; never in amount. Absent from an older API. */
  transfer_fee?: number
  /** Cancelled by the payee ("pas reçu") rather than withdrawn by the payer. Absent from an older API. */
  refused?: boolean
  /** Noted received by the creditor, then undone by them. Absent from an older API. */
  undone?: boolean
}

export interface SettlementTotals {
  pending_count: number
  pending_amount: number
  confirmed_count: number
  cancelled_count: number
}

export interface CycleListItem {
  id: string
  cycle_number: number
  status: CycleStatus
  collection_type: 'DIRECT_P2P' | 'MAMBO'
  cycle_amount: number
  frequency_type: string
  start_date: string
  ended_at: string | null
  closed_with_strategy: string | null
  secured_order: boolean
  /** Taken over at this round, the earlier ones held in the paper book; null for most cycles. */
  resumed_at_meeting: number | null
  /** RECIPROCAL: everyone gives at least cycle_amount, given back at the giver's round. Absent from an older API. */
  contribution_mode?: 'FIXED' | 'RECIPROCAL'
  /** RECIPROCAL: the most a member declares alone; null: no cap. */
  max_contribution?: number | null
  rounds_total: number
  rounds_settled: number
  rounds_settled_with_default: number
  /** Held in the paper book before the group came to Tallyno: behind the group too. */
  rounds_held_before_tallyno: number
}

export interface CycleRound {
  id: string
  round_number: number
  beneficiary_label: string | null
  due_date: string
  pot_amount: number
  status: RoundStatus
  paid_count: number
  expected_count: number
  /** Mobile Money fees said with the shares received, outside the pot. Absent from an older API. */
  transfer_fees?: number
}

export type SwapKind = 'DIRECT' | 'OPEN'
export type SwapStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED'

/** A round swap between two members (TONTINE.md §31), read only. */
export interface CycleSwap {
  id: string
  kind: SwapKind
  status: SwapStatus
  /** Null for a deleted account. */
  requester_label: string | null
  /** DIRECT: the member asked. OPEN: the taker, once taken. */
  counterpart_label: string | null
  from_due_date: string
  to_due_date: string | null
  /** OPEN: the latest meeting the requester accepts to land on. */
  latest_meeting: number | null
  created_at: string
  decided_at: string | null
  expires_at: string
}

/** An amount typed from the paper book of a reciprocal cycle taken over (TONTINE.md §29.6). */
export interface CycleBookGift {
  meeting_number: number
  /** Null for a deleted account. */
  giver_label: string | null
  receiver_label: string | null
  amount: number
}

export interface CycleDetail extends Omit<CycleListItem, 'rounds_total' | 'rounds_settled' | 'rounds_settled_with_default' | 'rounds_held_before_tallyno'> {
  group_id: string
  day_of_week: number | null
  week_order: string | null
  day_of_month: number | null
  grace_period_days: number
  late_fine_amount: number | null
  /** The late fine of a member already served (a pot reached them); null: one amount. */
  late_fine_served_amount?: number | null
  /** -1: before the due day (needs early opening); 0: on it, the fine falls the next day. */
  late_fine_delay_days: number
  open_days_before: number
  /** Each round opens the day after the previous meeting. Absent from an older API. */
  opens_after_previous_round?: boolean
  /** The réunion sends shares with the withdrawal fee: a reminder in the payment sheet. Absent from an older API. */
  send_with_fees?: boolean
  /** The meeting hour, "HH:mm" in Douala time; the late fine falls at it. Null: all day. Absent from an older API. */
  meeting_time?: string | null
  /** Members gather, or everything is sent (TONTINE.md §34). Absent from an older API: read as gathering. */
  meeting_mode?: MeetingMode
  treasurer: PersonRef | null
  rounds: CycleRound[]
  /** Swaps asked or offered in the cycle, latest first. Absent from an older API. */
  swaps?: CycleSwap[]
  /** Only the typed amounts, any other is the base. Absent from an older API. */
  book_gifts?: CycleBookGift[]
  /** True when there are more typed amounts than the API returns (cap of 500). */
  book_gifts_truncated?: boolean
  debts: {
    /** Unsettled debts that count against this cycle: born here and not carried away, or carried in. */
    active_count: number
    active_amount: number
    /** Subset of active: debts carried over from an earlier cycle. */
    carried_in_count: number
    carried_in_amount: number
    /** Unsettled debts born here and now carried to the next cycle. */
    carried_out_count: number
  }
  fines: { due_count: number }
  contract: { signed_count: number, members_count: number }
  draw: { secured_order: boolean, seed_hash: string | null, is_seed_revealed: boolean }
  /** True when the cycle has more rounds than the API returns (cap of 500). */
  rounds_truncated: boolean
}

export interface TruncatedList<T> {
  items: T[]
  /** True when the real number of rows is above the API cap of 500. */
  truncated: boolean
}

export interface MemberDetail {
  member_label: string | null
  user_id: string | null
  tontine_member_status: 'ACTIVE' | 'BANNED' | 'LEFT' | null
  rounds_paid: number
  rounds_total: number
  debts_active_amount: number
  fines_due_count: number
  contract_signed: boolean
  /** The language the contract was read in when accepted; null unsigned. */
  contract_language: 'fr' | 'en' | null
}

const GROUPS_KEY = ['admin', 'groups'] as const

function reasonHeaders(reason: string) {
  return { [ADMIN_REASON_HEADER]: toHeaderValue(reason) }
}

export function useGroupsQuery(params: MaybeRefOrGetter<GroupsQuery>) {
  return useQuery({
    queryKey: computed(() => [...GROUPS_KEY, 'list', toValue(params)]),
    queryFn: async (): Promise<GroupsPage> => {
      const { data, meta } = await http.get<AdminGroupListItem[]>('/admin/groups', toValue(params))
      return { items: data, pagination: meta?.pagination }
    },
    placeholderData: keepPreviousData,
  })
}

export function useGroupQuery(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => [...GROUPS_KEY, 'detail', toValue(id)]),
    queryFn: async () => (await http.get<AdminGroupDetail>(`/admin/groups/${toValue(id)}`)).data,
  })
}

export function useGroupMembersQuery(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => [...GROUPS_KEY, 'members', toValue(id)]),
    queryFn: async () => (await http.get<TruncatedList<GroupMember>>(`/admin/groups/${toValue(id)}/members`)).data,
  })
}

export function useExpensesSummaryQuery(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => [...GROUPS_KEY, 'expenses-summary', toValue(id)]),
    queryFn: async () => (await http.get<ExpensesSummary>(`/admin/groups/${toValue(id)}/expenses-summary`)).data,
  })
}

export function useGroupCyclesQuery(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => [...GROUPS_KEY, 'cycles', toValue(id)]),
    queryFn: async () => (await http.get<{ items: CycleListItem[] }>(`/admin/groups/${toValue(id)}/cycles`)).data.items,
  })
}

export function useCycleQuery(groupId: MaybeRefOrGetter<string>, cycleId: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => [...GROUPS_KEY, 'cycle', toValue(groupId), toValue(cycleId)]),
    queryFn: async () => (await http.get<CycleDetail>(`/admin/groups/${toValue(groupId)}/cycles/${toValue(cycleId)}`)).data,
  })
}

export function useSetFounder(id: MaybeRefOrGetter<string>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ isFounder, reason }: { isFounder: boolean, reason?: string }) =>
      (await http.request<{ id: string, is_founder: boolean }>(`/admin/groups/${toValue(id)}`, {
        method: 'PATCH',
        body: { is_founder: isFounder },
        headers: reason ? reasonHeaders(reason) : undefined,
      })).data,
    onSuccess: () => client.invalidateQueries({ queryKey: GROUPS_KEY }),
  })
}

/** Brings a deleted group back for its members (reason required, audited). */
export function useRestoreGroup(id: MaybeRefOrGetter<string>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ reason }: { reason: string }) =>
      (await http.request<{ id: string, restored: boolean }>(`/admin/groups/${toValue(id)}/restore`, {
        method: 'POST',
        headers: reasonHeaders(reason),
      })).data,
    onSuccess: () => client.invalidateQueries({ queryKey: GROUPS_KEY }),
  })
}

/**
 * Deletes a group created by mistake, archived or not, for everyone (reason required,
 * audited, restorable). 409 once money was recorded in it.
 */
export function useDeleteGroup(id: MaybeRefOrGetter<string>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ reason }: { reason: string }) =>
      (await http.request<{ id: string, deleted: boolean }>(`/admin/groups/${toValue(id)}`, {
        method: 'DELETE',
        headers: reasonHeaders(reason),
      })).data,
    onSuccess: () => client.invalidateQueries({ queryKey: GROUPS_KEY }),
  })
}

/**
 * Sensitive reads (expense rows, per-member cycle detail): the API needs a reason, audits the
 * consultation before answering, and forbids caching. They are mutations here so nothing is
 * fetched or cached until an admin explicitly asks and gives a reason.
 */
export function useGroupExpensesRead(id: MaybeRefOrGetter<string>) {
  return useMutation({
    mutationFn: async ({ reason, page }: { reason: string, page: number }) => {
      const { data, meta } = await http.request<GroupExpense[]>(`/admin/groups/${toValue(id)}/expenses`, {
        method: 'GET',
        query: { page, page_size: 20 },
        headers: reasonHeaders(reason),
      })
      return { items: data, pagination: meta?.pagination }
    },
  })
}

/** Payments declared between members: who paid whom is sensitive, same rules as the expense rows. */
export function useGroupSettlementsRead(id: MaybeRefOrGetter<string>) {
  return useMutation({
    mutationFn: async ({ reason, page }: { reason: string, page: number }) => {
      const { data, meta } = await http.request<{ totals: SettlementTotals, items: GroupSettlement[] }>(`/admin/groups/${toValue(id)}/settlements`, {
        method: 'GET',
        query: { page, page_size: 20 },
        headers: reasonHeaders(reason),
      })
      return { ...data, pagination: meta?.pagination }
    },
  })
}

export function useMembersDetailRead(groupId: MaybeRefOrGetter<string>, cycleId: MaybeRefOrGetter<string>) {
  return useMutation({
    mutationFn: async ({ reason }: { reason: string }) =>
      (await http.request<TruncatedList<MemberDetail>>(
        `/admin/groups/${toValue(groupId)}/cycles/${toValue(cycleId)}/members-detail`,
        { method: 'GET', headers: reasonHeaders(reason) },
      )).data,
  })
}

/** The tontine's journal of decisions: names members and fines, so read behind a reason. */
export function useGroupJournalRead(id: MaybeRefOrGetter<string>) {
  return useMutation({
    mutationFn: async ({ reason, before }: { reason: string, before?: string | null }) =>
      (await http.request<JournalPage>(`/admin/groups/${toValue(id)}/journal`, {
        method: 'GET',
        query: before ? { before } : undefined,
        headers: reasonHeaders(reason),
      })).data,
  })
}

/** The bureau's dashboard of a tontine: rates members by name, so read behind a reason. */
export function useGroupBureauRead(id: MaybeRefOrGetter<string>) {
  return useMutation({
    mutationFn: async ({ reason, cycle }: { reason: string, cycle?: number }) =>
      (await http.request<BureauDashboard>(`/admin/groups/${toValue(id)}/bureau${cycle ? `?cycle=${cycle}` : ''}`, {
        method: 'GET',
        headers: reasonHeaders(reason),
      })).data,
  })
}
