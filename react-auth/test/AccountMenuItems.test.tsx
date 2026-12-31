// SPDX-License-Identifier: Apache-2.0

import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { Toaster } from '@gopherium/godmin'
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button, Menu } from '@wordpress/ui'
import { HttpResponse, http } from 'msw'
import { expect, onTestFinished, test } from 'vitest'

import { sessionQueryKey } from '../src/session'
import { defaultUser, logoutFailure, logoutOk, seedSession, server } from '../src/testing'
import * as wpds from '../src/wpds'
import { AccountMenuItems } from '../src/wpds/account'

const manifest = JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as { exports: Record<string, unknown> }

/**
 * Renders the Log out row in a menu a button named Account opens, as godmin's bar draws it.
 * @returns The query client holding the session.
 */
function renderAccountMenu() {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
	})
	seedSession(client)
	render(
		<QueryClientProvider client={client}>
			<Toaster>
				<Menu.Root>
					<Menu.Trigger render={<Button aria-label="Account" />} />
					<Menu.Popup>
						<AccountMenuItems />
					</Menu.Popup>
				</Menu.Root>
			</Toaster>
		</QueryClientProvider>,
	)
	return client
}

/**
 * Opens the Account menu.
 * @returns The rows of the menu.
 */
async function openAccountMenu() {
	await userEvent.click(screen.getByRole('button', { name: 'Account' }))
	return screen.findAllByRole('menuitem')
}

/** Waits until the Account menu has closed. */
async function waitForMenuClose() {
	await waitFor(() => expect(screen.queryByRole('menuitem')).not.toBeInTheDocument())
}

test('hands the Log out row out on its own entry, so the sign in screens never need godmin', () => {
	const wpdsDirectory = resolve('src/wpds')
	const godminImporters = readdirSync(wpdsDirectory, { withFileTypes: true })
		.filter((entry) => entry.isFile())
		.filter((entry) => readFileSync(join(wpdsDirectory, entry.name), 'utf8').includes('@gopherium/godmin'))
		.map((entry) => entry.name)

	expect(manifest.exports['./wpds/account']).toEqual({
		types: './dist/wpds/account/index.d.ts',
		default: './dist/wpds/account/index.js',
	})
	expect(wpds).not.toHaveProperty('AccountMenuItems')
	expect(godminImporters).toEqual([])
})

test('draws Log out as the one row of the Account menu', async () => {
	renderAccountMenu()

	const rows = await openAccountMenu()
	expect(rows.map((row) => row.textContent)).toEqual(['Log out'])
	expect(rows[0]).not.toHaveAttribute('aria-disabled', 'true')
})

test('signs out at once when Log out is pressed, and closes the menu', async () => {
	server.use(logoutOk())
	const client = renderAccountMenu()

	await userEvent.click((await openAccountMenu())[0])

	await waitFor(() => expect(client.getQueryData(sessionQueryKey)).toBeNull())
	await waitForMenuClose()
})

test('shows a failed log out in a toast once the menu has closed, and keeps the session', async () => {
	server.use(logoutFailure())
	const client = renderAccountMenu()

	await userEvent.click((await openAccountMenu())[0])
	await waitForMenuClose()

	expect(await screen.findByText('Logout failed, please try again.', { selector: '.godmin-toast' })).toBeInTheDocument()
	expect(client.getQueryData(sessionQueryKey)).toEqual(defaultUser)
})

test('shows a log out pressed while the browser is offline in a toast at once, and keeps the session', async () => {
	server.use(http.post('/api/auth/logout', () => HttpResponse.error()))
	onlineManager.setOnline(false)
	onTestFinished(() => onlineManager.setOnline(true))
	const client = renderAccountMenu()

	await userEvent.click((await openAccountMenu())[0])

	expect(await screen.findByText('Logout failed, please try again.', { selector: '.godmin-toast' })).toBeInTheDocument()
	expect(client.getQueryData(sessionQueryKey)).toEqual(defaultUser)
})

test('keeps Log out disabled in a menu opened again while the session is ending', async () => {
	server.use(http.post('/api/auth/logout', () => new Promise(() => {})))
	renderAccountMenu()

	await userEvent.click((await openAccountMenu())[0])
	await waitForMenuClose()

	const rows = await openAccountMenu()
	expect(rows[0]).toHaveAttribute('aria-disabled', 'true')
})
