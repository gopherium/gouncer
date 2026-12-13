// SPDX-License-Identifier: Apache-2.0

import { FormDialog } from '@gopherium/godmin'
import type { DialogRun, Trigger } from '@gopherium/godmin'
import { __ } from '@wordpress/i18n'
import { useState } from 'react'

import type { Account } from '../../account.js'
import { setUserRole } from '../../admin/index.js'
import { DOMAIN } from '../../domain.js'
import { RoleSelect } from './RoleSelect.js'
import { roleLineOf, roleWords } from './words.js'
import type { ErrorMessages, RoleLabels } from './words.js'

/** What Change role needs from the page. */
export interface RoleTools {
	/** The roles the reader may give, the one carrying most capabilities first. */
	grantableRoles: readonly string[]
	/** The labels the app gives its own roles. */
	roleLabels: RoleLabels
	/** The words the app gives the error codes only it answers. */
	errorMessages: ErrorMessages
	/** Runs the role write over the accounts, reads the list again and answers the dialog. */
	dialogRun: DialogRun<Account>
}

/** The Change role dialog the page holds open, on the accounts it acts on and the trigger it opened from. */
export interface RoleDialogTarget {
	/** The accounts the dialog acts on. */
	accounts: Account[]
	/** The trigger the dialog opened from, which takes the focus back once the dialog is done. */
	trigger: Trigger
}

/** What the dialog takes beside the accounts. */
interface DialogProps {
	/** The accounts the dialog acts on. */
	accounts: Account[]
	/** What the dialog needs from the page. */
	tools: RoleTools
	/** Takes the dialog away, once its card has left. */
	onClose: () => void
	/** Runs once the write ended and the dialog closes. */
	onSent: () => void
}

/**
 * Returns the role the dialog opens on, the one account's role the reader may give.
 * @param accounts - The accounts the dialog acts on.
 * @param grantableRoles - The roles the reader may give.
 * @returns The role, empty for several accounts or for a role the reader may not give.
 */
function startingRole(accounts: readonly Account[], grantableRoles: readonly string[]): string {
	const [firstAccount] = accounts
	return accounts.length === 1 && grantableRoles.includes(firstAccount.role) ? firstAccount.role : ''
}

/**
 * Renders Change role on one account or several, open until its write ends, and open after one account was refused.
 * @param props - The accounts, what the dialog needs from the page and what closes and sends it.
 * @returns The dialog.
 */
function ChangeRoleDialog({ accounts, tools, onClose, onSent }: DialogProps) {
	const [openingRole] = useState(() => startingRole(accounts, tools.grantableRoles))
	const [roleChoice, setRoleChoice] = useState(openingRole)
	const send = (signal: AbortSignal) =>
		tools
			.dialogRun(
				accounts,
				(account) => setUserRole(account.id, roleChoice, signal),
				roleWords(tools.errorMessages, signal),
				signal,
			)
			.then((answer) => {
				if (answer === undefined) {
					onSent()
				}
				return answer
			})
	return (
		<FormDialog
			title={__('Change role', DOMAIN)}
			description={roleLineOf(accounts)}
			submitLabel={__('Change role', DOMAIN)}
			cancelLabel={__('Cancel', DOMAIN)}
			canSubmit={roleChoice !== '' && accounts.some((account) => account.role !== roleChoice)}
			onSubmit={send}
			onClose={onClose}
		>
			<RoleSelect
				grantable={tools.grantableRoles}
				value={roleChoice}
				onChange={setRoleChoice}
				roleLabels={tools.roleLabels}
				placeholder={openingRole === '' ? __('Change role to…', DOMAIN) : undefined}
			/>
		</FormDialog>
	)
}

/**
 * Returns the accounts as the list read them last, one the list no longer holds as the dialog opened on it.
 * @param accounts - The accounts the dialog opened on.
 * @param listedAccounts - The accounts the list read last.
 * @returns The accounts, in the order the dialog opened on them.
 */
function accountsAsListed(accounts: readonly Account[], listedAccounts: readonly Account[]): Account[] {
	return accounts.map((account) => listedAccounts.find((listedAccount) => listedAccount.id === account.id) ?? account)
}

/**
 * Renders the Change role dialog the page holds open, none while it holds none.
 * @param props - The dialog, the accounts the list read last, what it needs and what runs as it closes.
 * @returns The dialog, giving the focus back to its trigger once it closed.
 */
export function OpenRoleDialog({
	target,
	listedAccounts,
	tools,
	onClose,
	onClearSelection,
	onBack,
}: {
	target?: RoleDialogTarget
	listedAccounts: readonly Account[]
	tools: RoleTools
	onClose: () => void
	onClearSelection: () => void
	onBack: (id: string, trigger: Trigger) => void
}) {
	if (target === undefined) {
		return null
	}
	const close = () => {
		onClose()
		onBack(target.accounts[0].id, target.trigger)
	}
	const clearBulkSelection = () => {
		if (target.trigger === 'bulk') {
			onClearSelection()
		}
	}
	return (
		<ChangeRoleDialog
			accounts={accountsAsListed(target.accounts, listedAccounts)}
			tools={tools}
			onClose={close}
			onSent={clearBulkSelection}
		/>
	)
}
