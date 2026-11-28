import { describe, it, expect } from 'vitest'
import { escapeHtml } from './escapeHtml.js'

describe('escapeHtml', () => {
  it('escapes all five markup characters', () => {
    expect(escapeHtml('&')).toBe('&amp;')
    expect(escapeHtml('<')).toBe('&lt;')
    expect(escapeHtml('>')).toBe('&gt;')
    expect(escapeHtml('"')).toBe('&quot;')
    expect(escapeHtml("'")).toBe('&#39;')
  })

  it('escapes every occurrence, not just the first', () => {
    expect(escapeHtml('a&b&c')).toBe('a&amp;b&amp;c')
    expect(escapeHtml('<<>>')).toBe('&lt;&lt;&gt;&gt;')
    expect(escapeHtml('"x" \'y\' "z"')).toBe('&quot;x&quot; &#39;y&#39; &quot;z&quot;')
  })

  it('escapes the ampersand first so entities are not double-encoded', () => {
    expect(escapeHtml('<b>')).toBe('&lt;b&gt;')
    expect(escapeHtml('&lt;')).toBe('&amp;lt;')
  })

  it('neutralises a stored markup payload', () => {
    expect(escapeHtml('<img src=x onerror="window.__xss=1">')).toBe(
      '&lt;img src=x onerror=&quot;window.__xss=1&quot;&gt;'
    )
    expect(escapeHtml('" onfocus="window.__xss=2')).toBe('&quot; onfocus=&quot;window.__xss=2')
    expect(escapeHtml('SW</option><option>böse')).toBe('SW&lt;/option&gt;&lt;option&gt;böse')
  })

  it('leaves plain names untouched', () => {
    expect(escapeHtml('Driver & 3W')).toBe('Driver &amp; 3W')
    expect(escapeHtml('Sandwedge 56°')).toBe('Sandwedge 56°')
  })

  it('maps null and undefined to the empty string', () => {
    expect(escapeHtml(null)).toBe('')
    expect(escapeHtml(undefined)).toBe('')
  })

  it('coerces non-string values', () => {
    expect(escapeHtml(75)).toBe('75')
    expect(escapeHtml(0)).toBe('0')
    expect(escapeHtml(true)).toBe('true')
  })
})