// SPDX-License-Identifier: Apache-2.0

import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'

import { RoleSelect } from '../src/wpds/users'
import { setCustomProperties, withStylesheet, wordpressUiStylesheetText } from './stylesheet'

const phoneFontSize = 'max(var(--wpds-typography-font-size-md), 16px)'

const wideScreenQuery = '(min-width: 600px)'

function wideScreenRules(sheet: CSSStyleSheet): CSSRule[] {
	return [...sheet.cssRules]
		.filter((rule): rule is CSSMediaRule => rule instanceof CSSMediaRule && rule.media.mediaText === wideScreenQuery)
		.flatMap((rule) => [...rule.cssRules])
}

function fontSizesFor(element: Element, rules: Iterable<CSSRule>): string[] {
	return [...rules]
		.filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule && element.matches(rule.selectorText))
		.map((rule) => rule.style.fontSize)
}

test('draws the role menu text at the WPDS input phone size, at least 16px', () => {
	const sheet = withStylesheet()
	render(<RoleSelect grantable={['admin', 'member']} value="member" onChange={() => {}} />)

	expect(fontSizesFor(screen.getByRole('combobox'), sheet.cssRules)).toEqual([phoneFontSize])
})

test('brings the role menu text back to the WPDS body size from 600px wide, as the WPDS inputs do', () => {
	const bodySize = '15px'
	setCustomProperties({ '--wpds-typography-font-size-md': bodySize })
	const sheet = withStylesheet()
	render(<RoleSelect grantable={['admin', 'member']} value="member" onChange={() => {}} />)

	expect(fontSizesFor(screen.getByRole('combobox'), wideScreenRules(sheet))).toEqual([
		'var(--wpds-typography-font-size-md)',
	])
	expect(getComputedStyle(screen.getByRole('combobox')).fontSize).toBe(bodySize)
})

test('follows the size and breakpoint the WPDS input itself uses', () => {
	const inputStyles = wordpressUiStylesheetText('form/primitives/input/style.module.css')

	expect(inputStyles).toContain(`font-size: ${phoneFontSize};`)
	expect(inputStyles).toContain(`@media ${wideScreenQuery}`)
})
