// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'

import { onTestFinished } from 'vitest'

const require = createRequire(resolve('package.json'))

/** Returns the text of a stylesheet of the installed `@wordpress/ui`, by its path under `src`. */
export function wordpressUiStylesheetText(path: string): string {
	const packageDirectory = dirname(require.resolve('@wordpress/ui/package.json'))
	return readFileSync(join(packageDirectory, 'src', path), 'utf8')
}

/**
 * Loads the package stylesheet into the page until the test ends.
 * @returns The loaded sheet.
 */
export function withStylesheet(): CSSStyleSheet {
	const sheet = document.createElement('style')
	sheet.textContent = readFileSync(resolve('src/wpds/style.css'), 'utf8')
	document.head.append(sheet)
	onTestFinished(() => sheet.remove())
	return sheet.sheet as CSSStyleSheet
}

/** Sets CSS custom properties on the root element until the test ends. */
export function setCustomProperties(properties: Record<string, string>): void {
	const { style } = document.documentElement
	for (const [name, value] of Object.entries(properties)) {
		style.setProperty(name, value)
		onTestFinished(() => void style.removeProperty(name))
	}
}
