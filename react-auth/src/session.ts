// SPDX-License-Identifier: Apache-2.0

import { hashKey, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { MutationOptions, Query, QueryClient } from '@tanstack/react-query'

import { fetchSession, logout } from './api.js'
import type { User } from './api.js'

/**
 * sessionQueryKey is the react-query key the login session is cached under.
 */
export const sessionQueryKey = ['session'] as const

/** The react-query key every logout runs under. */
export const logoutMutationKey = ['logout'] as const

/** sessionQueryHash is the default hash of the session key. */
const sessionQueryHash = hashKey(sessionQueryKey)

/**
 * Reports whether a cached read is the session.
 * @param query - The cached read.
 * @returns Whether the read is keyed by the session key.
 */
export function isSessionQuery(query: Query): boolean {
	return hashKey(query.queryKey) === sessionQueryHash
}

/**
 * Drops every cached read but the session.
 * @param client - The query client holding the session.
 */
export function dropQueriesExceptSession(client: QueryClient): void {
	client.removeQueries({ predicate: (query) => !isSessionQuery(query) })
}

/**
 * Loads the current session as a react-query result.
 * @returns The session query, whose data is the user or null.
 */
export function useSession() {
	return useQuery({
		queryKey: sessionQueryKey,
		queryFn: ({ signal }) => fetchSession(signal),
	})
}

/**
 * Ends the current session and drops every cached read of the signed-out account.
 * @param onLogoutFailure - Runs when the session fails to end.
 * @returns The logout mutation.
 */
export function useLogout(onLogoutFailure?: () => void) {
	const queryClient = useQueryClient()
	const clientDefaults = queryClient.defaultMutationOptions<MutationOptions>({ mutationKey: logoutMutationKey })
	return useMutation({
		mutationKey: logoutMutationKey,
		networkMode: 'always',
		mutationFn: logout,
		onError: (...args) => {
			onLogoutFailure?.()
			return clientDefaults.onError?.(...args)
		},
		onSuccess: async () => {
			await queryClient.cancelQueries()
			queryClient.setQueryData(sessionQueryKey, null)
			dropQueriesExceptSession(queryClient)
		},
	})
}

/**
 * Installs a freshly authenticated user as the cached session and drops what the last account left cached.
 * @param client - The query client holding the session.
 * @param user - The authenticated user to install.
 */
export async function adoptSession(client: QueryClient, user: User): Promise<void> {
	await client.cancelQueries()
	client.setQueryData(sessionQueryKey, user)
	dropQueriesExceptSession(client)
}
