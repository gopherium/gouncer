// SPDX-License-Identifier: Apache-2.0

import { QueryClient, QueryClientProvider, dehydrate, hydrate, useMutation } from '@tanstack/react-query'
import type { DehydratedState } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, test, vi } from 'vitest'

import { UnauthorizedError } from '../src/api'
import type { User } from '../src/api'
import { createAuthQueryClient } from '../src/queryClient'
import { sessionQueryKey, useLogout } from '../src/session'
import { defaultUser, logoutFailure, seedSession, server, userWithRole } from '../src/testing'

/** otherAccount is an account whose id differs from the default one. */
const otherAccount: User = userWithRole('editor')

/** defaultUserWithNewNameAndRole is the default user with its id kept and a new name and role. */
const defaultUserWithNewNameAndRole: User = { ...defaultUser, name: 'Renamed Account', role: 'editor' }

/** sessionWithoutId is the default account with no id. */
const sessionWithoutId = { ...defaultUser, id: undefined }

/** listKey is a read keyed without the account. */
const listKey = ['things'] as const

/** lastAccountRows is what the list read answered for the last account. */
const lastAccountRows = ['row of the last account']

/** otherAccountRows is what the list read answered for the other account. */
const otherAccountRows = ['row of the other account']

/** thirdAccount is an account whose id differs from the default one and the other one. */
const thirdAccount: User = userWithRole('author')

/** thirdAccountRows is what the list read answered for the third account. */
const thirdAccountRows = ['row of the third account']

/**
 * Builds a pending promise of rows with its resolve and reject.
 * @returns The pending promise of rows with its resolve and reject.
 */
function pendingRowsWithResolvers() {
	let resolve: (rows: string[]) => void = () => {}
	let reject: (error: Error) => void = () => {}
	const promise = new Promise<string[]>((resolvePromise, rejectPromise) => {
		resolve = resolvePromise
		reject = rejectPromise
	})
	return { promise, resolve, reject }
}

/**
 * Builds the dehydrated state of a client the test fills.
 * @param fillClient - Writes the queries to dehydrate into the source client.
 * @returns The dehydrated state of the source client.
 */
function dehydratedState(fillClient: (sourceClient: QueryClient) => void): DehydratedState {
	const sourceClient = new QueryClient()
	fillClient(sourceClient)
	return dehydrate(sourceClient)
}

/**
 * Writes the list rows of the last account and then its session.
 * @param sourceClient - The client the dehydrated state comes from.
 */
function seedLastAccountListAndSession(sourceClient: QueryClient) {
	sourceClient.setQueryData(listKey, lastAccountRows)
	seedSession(sourceClient)
}

/**
 * Runs a logout the server fails and waits until it has failed.
 * @param client - The query client the logout runs on.
 * @param onLogoutFailure - The callback useLogout takes.
 */
async function failLogout(client: QueryClient, onLogoutFailure?: () => void) {
	server.use(logoutFailure())
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={client}>{children}</QueryClientProvider>
	)
	const { result } = renderHook(() => useLogout(onLogoutFailure), { wrapper })

	result.current.mutate()

	await waitFor(() => expect(result.current.isError).toBe(true))
}

test('drops the cached session when a query reports it gone', async () => {
	const client = createAuthQueryClient({ queries: { retry: false } })
	seedSession(client)

	await expect(
		client.fetchQuery({
			queryKey: ['things'],
			queryFn: () => Promise.reject(new UnauthorizedError('session expired')),
		}),
	).rejects.toBeInstanceOf(UnauthorizedError)

	expect(client.getQueryData(sessionQueryKey)).toBeNull()
})

test('keeps the cached session on unrelated query failures', async () => {
	const client = createAuthQueryClient({ queries: { retry: false } })
	seedSession(client)

	await expect(
		client.fetchQuery({
			queryKey: ['things'],
			queryFn: () => Promise.reject(new Error('backend down')),
		}),
	).rejects.toThrow('backend down')

	expect(client.getQueryData(sessionQueryKey)).toEqual(defaultUser)
})

test('drops the cached session when a mutation reports it gone', async () => {
	const client = createAuthQueryClient({ mutations: { retry: false } })
	seedSession(client)
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={client}>{children}</QueryClientProvider>
	)
	const { result } = renderHook(
		() =>
			useMutation({
				mutationFn: () => Promise.reject(new UnauthorizedError('session expired')),
			}),
		{ wrapper },
	)

	result.current.mutate()

	await waitFor(() =>
		expect(client.getQueryData(sessionQueryKey)).toBeNull(),
	)
})

test("runs the client's own mutation error handler for a failed logout that got no callback", async () => {
	const onError = vi.fn()

	await failLogout(createAuthQueryClient({ mutations: { onError } }))

	expect(onError).toHaveBeenCalledOnce()
})

test("runs the callback of a failed logout and then the client's own mutation error handler", async () => {
	const onError = vi.fn()
	const onLogoutFailure = vi.fn()

	await failLogout(createAuthQueryClient({ mutations: { onError } }), onLogoutFailure)

	expect(onLogoutFailure).toHaveBeenCalledOnce()
	expect(onError).toHaveBeenCalledOnce()
	expect(onError.mock.calls[0][0]).toBeInstanceOf(Error)
	expect(onLogoutFailure).toHaveBeenCalledBefore(onError)
})

test('drops every other cached read when the session answers a different account', () => {
	const client = createAuthQueryClient()
	seedSession(client)
	client.setQueryData(listKey, lastAccountRows)

	seedSession(client, otherAccount)

	expect(client.getQueryData(listKey)).toBeUndefined()
	expect(client.getQueryData(sessionQueryKey)).toEqual(otherAccount)
})

test('drops every other cached read when a different account answers after the session went null', () => {
	const client = createAuthQueryClient()
	seedSession(client)
	client.setQueryData(listKey, lastAccountRows)
	seedSession(client, null)
	expect(client.getQueryData(listKey)).toEqual(lastAccountRows)

	seedSession(client, otherAccount)

	expect(client.getQueryData(listKey)).toBeUndefined()
})

test('keeps the cached reads when the same account answers after the session went null', () => {
	const client = createAuthQueryClient()
	seedSession(client)
	client.setQueryData(listKey, lastAccountRows)
	seedSession(client, null)

	seedSession(client)

	expect(client.getQueryData(listKey)).toEqual(lastAccountRows)
})

test('keeps the cached reads when the first account answers', () => {
	const client = createAuthQueryClient()
	client.setQueryData(listKey, lastAccountRows)

	seedSession(client)

	expect(client.getQueryData(listKey)).toEqual(lastAccountRows)
})

test('keeps the cached reads when the same account answers with changed fields', () => {
	const client = createAuthQueryClient()
	seedSession(client)
	client.setQueryData(listKey, lastAccountRows)

	seedSession(client, defaultUserWithNewNameAndRole)

	expect(client.getQueryData(listKey)).toEqual(lastAccountRows)
})

test('drops every other cached read when the session answers the first account again after a different one', () => {
	const client = createAuthQueryClient()
	seedSession(client)
	seedSession(client, otherAccount)
	client.setQueryData(listKey, otherAccountRows)

	seedSession(client)

	expect(client.getQueryData(listKey)).toBeUndefined()
})

test('drops every other cached read when a different account follows a session written during the drop', () => {
	const client = createAuthQueryClient()
	seedSession(client)
	client.setQueryData(listKey, lastAccountRows)
	const unsubscribe = client.getQueryCache().subscribe((event) => {
		if (event.type === 'removed') {
			unsubscribe()
			seedSession(client, thirdAccount)
		}
	})
	seedSession(client, otherAccount)
	expect(client.getQueryData(sessionQueryKey)).toEqual(thirdAccount)
	client.setQueryData(listKey, thirdAccountRows)

	seedSession(client, otherAccount)

	expect(client.getQueryData(listKey)).toBeUndefined()
})

test('drops the answer of a read the last account started once a different account answers', async () => {
	const client = createAuthQueryClient({ queries: { retry: false } })
	seedSession(client)
	const pendingRows = pendingRowsWithResolvers()
	const listFetch = client.fetchQuery({ queryKey: listKey, queryFn: () => pendingRows.promise }).catch(() => undefined)
	const lastAccountListQuery = client.getQueryCache().find({ queryKey: listKey })

	seedSession(client, otherAccount)
	pendingRows.resolve(lastAccountRows)
	await listFetch

	expect(lastAccountListQuery?.state.data).toBeUndefined()
	expect(client.getQueryData(listKey)).toBeUndefined()
})

test('keeps the next account signed in when a read the last account started then fails as unauthorized', async () => {
	const client = createAuthQueryClient({ queries: { retry: false } })
	seedSession(client)
	const pendingRows = pendingRowsWithResolvers()
	const listFetch = client.fetchQuery({ queryKey: listKey, queryFn: () => pendingRows.promise }).catch(() => undefined)

	seedSession(client, otherAccount)
	pendingRows.reject(new UnauthorizedError('session expired'))
	await listFetch

	expect(client.getQueryData(sessionQueryKey)).toEqual(otherAccount)
})

test('keeps the restored reads when the session is restored together with them', () => {
	const client = createAuthQueryClient()

	hydrate(client, dehydratedState(seedLastAccountListAndSession))

	expect(client.getQueryData(sessionQueryKey)).toEqual(defaultUser)
	expect(client.getQueryData(listKey)).toEqual(lastAccountRows)
})

test('drops every other cached read when a different account answers after the session was restored', () => {
	const client = createAuthQueryClient()
	hydrate(client, dehydratedState(seedLastAccountListAndSession))

	seedSession(client, otherAccount)

	expect(client.getQueryData(listKey)).toBeUndefined()
	expect(client.getQueryData(sessionQueryKey)).toEqual(otherAccount)
})

test('drops every other cached read when a newer restored session answers a different account', () => {
	const client = createAuthQueryClient()
	seedSession(client)
	client.setQueryData(listKey, lastAccountRows)
	const sessionEntry = client.getQueryCache().find({ queryKey: sessionQueryKey })
	const newerUpdatedAt = (sessionEntry?.state.dataUpdatedAt ?? 0) + 1
	const updatedEventActionTypes: string[] = []
	client.getQueryCache().subscribe((event) => {
		if (event.type === 'updated') {
			updatedEventActionTypes.push(event.action.type)
		}
	})

	hydrate(
		client,
		dehydratedState((sourceClient) =>
			sourceClient.setQueryData(sessionQueryKey, otherAccount, { updatedAt: newerUpdatedAt }),
		),
	)

	expect(updatedEventActionTypes).toEqual(['setState'])
	expect(client.getQueryCache().find({ queryKey: sessionQueryKey })).toBe(sessionEntry)
	expect(sessionEntry?.state.data).toEqual(otherAccount)
	expect(client.getQueryData(listKey)).toBeUndefined()
})

test('drops every other cached read when a different account follows a session given as initial data', async () => {
	const client = createAuthQueryClient()
	await client.ensureQueryData({
		queryKey: sessionQueryKey,
		queryFn: () => Promise.resolve(defaultUser),
		initialData: defaultUser,
	})
	client.setQueryData(listKey, lastAccountRows)

	seedSession(client, otherAccount)

	expect(client.getQueryData(listKey)).toBeUndefined()
})

test('keeps the cached reads when a session entry the cache replaced is removed later', () => {
	const client = createAuthQueryClient()
	seedSession(client)
	const [firstSessionEntry] = client.getQueryCache().getAll()
	client.removeQueries({ queryKey: sessionQueryKey })
	seedSession(client, otherAccount)
	client.setQueryData(listKey, otherAccountRows)

	client.getQueryCache().remove(firstSessionEntry)

	expect(firstSessionEntry.state.data).toEqual(defaultUser)
	expect(client.getQueryData(listKey)).toEqual(otherAccountRows)
})

test('keeps the cached reads when a session entry the cache no longer holds reports a change', () => {
	const client = createAuthQueryClient()
	seedSession(client)
	const [firstSessionEntry] = client.getQueryCache().getAll()
	client.removeQueries({ queryKey: sessionQueryKey })
	seedSession(client, otherAccount)
	client.setQueryData(listKey, otherAccountRows)

	firstSessionEntry.invalidate()

	expect(client.getQueryData(listKey)).toEqual(otherAccountRows)
	seedSession(client)
	expect(client.getQueryData(listKey)).toBeUndefined()
})

test('drops every other cached read when a different account follows a restored session with no id', () => {
	const client = createAuthQueryClient()
	seedSession(client)
	const newerUpdatedAt = (client.getQueryState(sessionQueryKey)?.dataUpdatedAt ?? 0) + 1
	hydrate(
		client,
		dehydratedState((sourceClient) =>
			sourceClient.setQueryData(sessionQueryKey, sessionWithoutId, { updatedAt: newerUpdatedAt }),
		),
	)
	client.setQueryData(listKey, lastAccountRows)

	seedSession(client, otherAccount)

	expect(client.getQueryData(listKey)).toBeUndefined()
	expect(client.getQueryData(sessionQueryKey)).toEqual(otherAccount)
})
