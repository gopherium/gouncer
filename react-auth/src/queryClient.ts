// SPDX-License-Identifier: Apache-2.0

import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import type { DefaultOptions, QueryCacheNotifyEvent } from '@tanstack/react-query'

import { UnauthorizedError } from './api.js'
import type { User } from './api.js'
import { dropQueriesExceptSession, isSessionQuery, sessionQueryKey } from './session.js'

/** sessionWriteEventTypes are the query cache event types that can write the session data. */
const sessionWriteEventTypes: ReadonlySet<QueryCacheNotifyEvent['type']> = new Set(['added', 'updated'])

/**
 * Reads the id of the account a write to the live session entry holds.
 * @param cache - The query cache the change comes from.
 * @param event - The change the query cache reports.
 * @returns The account id, or undefined when the change writes no account to the live session.
 */
function sessionAccountId(cache: QueryCache, event: QueryCacheNotifyEvent): string | undefined {
	if (!sessionWriteEventTypes.has(event.type) || !isSessionQuery(event.query)) {
		return undefined
	}
	if (cache.get(event.query.queryHash) !== event.query) {
		return undefined
	}
	const account = event.query.state.data as User | null | undefined
	return typeof account?.id === 'string' ? account.id : undefined
}

/**
 * Builds a query client that drops the session on an UnauthorizedError and every other read on an account change.
 * @param defaultOptions - Query and mutation defaults, mainly for tests.
 * @returns The configured query client.
 */
export function createAuthQueryClient(defaultOptions?: DefaultOptions): QueryClient {
	const queryClient: QueryClient = new QueryClient({
		defaultOptions,
		queryCache: new QueryCache({ onError: dropExpiredSession }),
		mutationCache: new MutationCache({ onError: dropExpiredSession }),
	})
	/** lastAccountId is the id of the last account the session answered, kept while it answers nobody. */
	let lastAccountId: string | undefined
	queryClient.getQueryCache().subscribe(dropQueriesOnAccountChange)

	/**
	 * Clears the cached session when the backend reports it gone.
	 * @param error - The failure reported by a query or mutation.
	 */
	function dropExpiredSession(error: unknown) {
		if (error instanceof UnauthorizedError) {
			queryClient.setQueryData(sessionQueryKey, null)
		}
	}

	/**
	 * Drops every other cached read when the session answers a different account than the last one.
	 * @param event - The change the query cache reports.
	 */
	function dropQueriesOnAccountChange(event: QueryCacheNotifyEvent) {
		const accountId = sessionAccountId(queryClient.getQueryCache(), event)
		if (accountId === undefined) {
			return
		}
		const previousAccountId = lastAccountId
		lastAccountId = accountId
		if (previousAccountId !== undefined && accountId !== previousAccountId) {
			dropQueriesExceptSession(queryClient)
		}
	}

	return queryClient
}
