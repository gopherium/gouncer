// SPDX-License-Identifier: Apache-2.0

import { useToaster } from '@gopherium/godmin'
import { useIsMutating } from '@tanstack/react-query'
import { __ } from '@wordpress/i18n'
import { Menu } from '@wordpress/ui'

import { DOMAIN } from '../../domain.js'
import { logoutMutationKey, useLogout } from '../../session.js'

/**
 * Renders the rows of the Account menu: Edit profile, disabled, then Log out, which signs out at once.
 * @returns The menu rows.
 */
export function AccountMenuItems() {
	const toaster = useToaster()
	const logoutMutation = useLogout(() => toaster.show(__('Logout failed, please try again.', DOMAIN)))
	const isLoggingOut = useIsMutating({ mutationKey: logoutMutationKey }) > 0
	return (
		<>
			<Menu.Item disabled>
				<Menu.ItemLabel>{__('Edit profile', DOMAIN)}</Menu.ItemLabel>
			</Menu.Item>
			<Menu.Item disabled={isLoggingOut} onClick={() => logoutMutation.mutate()}>
				<Menu.ItemLabel>{__('Log out', DOMAIN)}</Menu.ItemLabel>
			</Menu.Item>
		</>
	)
}
