// SPDX-License-Identifier: Apache-2.0

import {
	ErrorNotice,
	ListEmpty,
	ListNoResults,
	Page,
	focusedTrigger,
	openOnTap,
	useBulkRun,
	useDialogRun,
	useFocusBack,
	useListRun,
	viewNarrows,
} from '@gopherium/godmin'
import type { ListView, Trigger } from '@gopherium/godmin'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { UseQueryResult } from '@tanstack/react-query'
import { DataViews, filterSortAndPaginate } from '@wordpress/dataviews'
import type { Action, View } from '@wordpress/dataviews'
import { __, _x } from '@wordpress/i18n'
import { people } from '@wordpress/icons'
import { Button } from '@wordpress/ui'
import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

import type { Account } from '../../account.js'
import { fetchUsers, usersQueryKey } from '../../admin/index.js'
import type { User } from '../../api.js'
import { DOMAIN } from '../../domain.js'
import { useSession } from '../../session.js'
import { mayChangeRole, useUsersActions } from './actions.js'
import { OpenRoleDialog } from './ChangeRoleDialog.js'
import type { RoleDialogTarget } from './ChangeRoleDialog.js'
import { usersFields } from './fields.js'
import type { UsersColumn } from './fields.js'
import { ResendDialog } from './ResendDialog.js'
import type { ResendDialogTarget } from './ResendDialog.js'
import type { ErrorMessages, RoleLabels } from './words.js'

/** What an app hands the users page: the view it holds, its settings and its own words, all as data. */
export interface UsersPageProps {
	/** The view godmin's useListView holds in the address. */
	list: ListView<View>
	/** The page sizes the list offers, none while the settings load. */
	pageSizes?: number[]
	/** Whether the settings naming the page size could not be read, every account then showing on one page. */
	sizesFailed?: boolean
	/** Whether the site shows avatars, true when absent. */
	showAvatars?: boolean
	/** The labels the app gives its own roles. */
	roleLabels?: RoleLabels
	/** The words the app gives the error codes only it answers. */
	errorMessages?: ErrorMessages
	/** Runs when the reader presses Add, no add button when absent. */
	onAdd?: () => void
	/** The tabs drawn under the header. */
	tabs?: ReactNode
	/** The level of the page title, 2 on a screen beside the sidebar. */
	headingLevel?: 1 | 2
	/** The columns the app adds as data, after Role. */
	columns?: readonly UsersColumn[]
}

/** What the list takes beside what the app hands the page. */
interface ListProps extends UsersPageProps {
	/** The account query. */
	users: UseQueryResult<Account[]>
	/** The row and bulk actions. */
	actions: Action<Account>[]
	/** The signed-in account, none while nobody is signed in. */
	reader: User | null
	/** Opens Change role on the accounts, given the trigger it opened from. */
	openRole: (accounts: Account[], trigger: Trigger) => void
	/** Whether a write reloads the list. */
	isRefreshing: boolean
}

/** The accounts the list holds before the first read answers. */
const NO_ACCOUNTS: Account[] = []

/** The columns of a list the app adds none to. */
const NO_COLUMNS: readonly UsersColumn[] = []

/** The labels of a list whose app names no role. */
const NO_LABELS: RoleLabels = {}

/** The words of a list whose app answers no error code of its own. */
const NO_MESSAGES: ErrorMessages = {}

/** The roles a reader may give while the session names none. */
const NO_ROLES: readonly string[] = []

/**
 * Renders Add, an outline neutral button named Add user that runs the app's press handler.
 * @param props - What runs on a press, and the size, compact in the page header.
 * @returns The button.
 */
function AddUserButton({ onAdd, size }: { onAdd: () => void; size?: 'compact' }) {
	return (
		<Button variant="outline" tone="neutral" size={size} aria-label={__('Add user', DOMAIN)} onClick={onAdd}>
			{__('Add', DOMAIN)}
		</Button>
	)
}

/**
 * Renders what the list shows when no account is on it.
 * @param props - Whether a search or a filter narrowed the list, and what runs when the reader presses Add.
 * @returns The empty state, offering Add when nothing narrowed the list.
 */
function UsersEmpty({ isNarrowed, onAdd }: Pick<UsersPageProps, 'onAdd'> & { isNarrowed: boolean }) {
	if (isNarrowed) {
		return <ListNoResults />
	}
	return (
		<ListEmpty
			icon={people}
			title={__('No users yet', DOMAIN)}
			actions={onAdd && <AddUserButton onAdd={onAdd} />}
		/>
	)
}

/**
 * Renders the accounts as a list to search, filter, sort and page, with the actions the reader may take.
 * @param props - The account query, the actions, the reader, what opens Change role and what the app hands the page.
 * @returns The list, opening Change role from a name or a phone tap on an account the reader may change.
 */
function UsersList({ users, actions, reader, openRole, isRefreshing, ...props }: ListProps) {
	const { list } = props
	const accounts = users.data ?? NO_ACCOUNTS
	const showAvatars = props.showAvatars ?? true
	const roleLabels = props.roleLabels ?? NO_LABELS
	const columns = props.columns ?? NO_COLUMNS
	const fields = useMemo(
		() => usersFields(accounts, { roleLabels, showAvatars, columns, phone: list.phone }),
		[accounts, roleLabels, showAvatars, columns, list.phone],
	)
	const accountsPage = filterSortAndPaginate(accounts, list.view, fields)
	const isPageSizeUnknown = list.view.perPage === undefined && props.sizesFailed !== true
	const mayReaderChangeRole = (account: Account) => mayChangeRole(reader, account)
	const openRoleOnTap = (id: string) => {
		const account = accounts.find((candidate) => candidate.id === id) as Account
		if (mayReaderChangeRole(account)) {
			openRole([account], 'row')
		}
	}
	return (
		<DataViews<Account>
			data={accountsPage.data}
			paginationInfo={accountsPage.paginationInfo}
			fields={fields}
			view={list.view}
			onChangeView={list.onChangeView}
			defaultLayouts={list.defaultLayouts}
			selection={list.selection}
			onChangeSelection={openOnTap(list, openRoleOnTap)}
			isItemClickable={mayReaderChangeRole}
			onClickItem={(account) => openRole([account], focusedTrigger())}
			actions={actions}
			isLoading={users.isPending || isPageSizeUnknown || isRefreshing}
			searchLabel={__('Search users…', DOMAIN)}
			config={props.pageSizes === undefined ? undefined : { perPageSizes: props.pageSizes }}
			empty={<UsersEmpty isNarrowed={viewNarrows(list.view)} onAdd={props.onAdd} />}
		/>
	)
}

/**
 * Renders the Users page: the header, the accounts as a list and what a reader may do with them.
 * @param props - The view the app holds, its settings and its own words.
 * @returns The page.
 */
export function UsersPage(props: UsersPageProps) {
	const users = useQuery({ queryKey: usersQueryKey, queryFn: ({ signal }) => fetchUsers(signal) })
	const reader = useSession().data ?? null
	const client = useQueryClient()
	const { run, region: listRef, refreshing: isRefreshing } = useListRun('users', props.list.onChangeSelection)
	const reload = useCallback(() => client.invalidateQueries({ queryKey: usersQueryKey }), [client])
	const bulkRun = useBulkRun<Account>(run, reload)
	const dialogRun = useDialogRun<Account>(run, reload)
	const focusBack = useFocusBack(users.isFetching, listRef)
	const [changeRoleTarget, setChangeRoleTarget] = useState<RoleDialogTarget>()
	const openRole = useCallback((accounts: Account[], trigger: Trigger) => setChangeRoleTarget({ accounts, trigger }), [])
	const [resendTarget, setResendTarget] = useState<ResendDialogTarget>()
	const openResend = useCallback((account: Account, trigger: Trigger) => setResendTarget({ account, trigger }), [])
	const errorMessages = props.errorMessages ?? NO_MESSAGES
	const roleLabels = props.roleLabels ?? NO_LABELS
	const actions = useUsersActions({ reader, bulkRun, errorMessages, openRole, openResend })
	const grantableRoles = reader?.grantable ?? NO_ROLES
	const title = _x('Users', 'admin section', DOMAIN)
	return (
		<Page
			title={title}
			headingLevel={props.headingLevel}
			subtitle={__('Manage who can sign in and what they can do.', DOMAIN)}
			actions={props.onAdd === undefined ? undefined : <AddUserButton onAdd={props.onAdd} size="compact" />}
			tabs={props.tabs}
			isList
			listLabel={title}
			listRef={listRef}
		>
			{users.isError ? (
				<ErrorNotice>{__('Users could not be loaded.', DOMAIN)}</ErrorNotice>
			) : (
				<UsersList
					users={users}
					actions={actions}
					reader={reader}
					openRole={openRole}
					isRefreshing={isRefreshing}
					{...props}
				/>
			)}
			<OpenRoleDialog
				target={changeRoleTarget}
				listedAccounts={users.data ?? NO_ACCOUNTS}
				tools={{ grantableRoles, roleLabels, errorMessages, dialogRun }}
				onClose={() => setChangeRoleTarget(undefined)}
				onClearSelection={() => props.list.onChangeSelection([])}
				onBack={focusBack}
			/>
			{resendTarget === undefined ? null : (
				<ResendDialog
					account={resendTarget.account}
					errorMessages={errorMessages}
					onClose={() => {
						setResendTarget(undefined)
						focusBack(resendTarget.account.id, resendTarget.trigger)
					}}
				/>
			)}
		</Page>
	)
}
