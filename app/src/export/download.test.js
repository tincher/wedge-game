import { describe, it, expect, vi, afterEach } from 'vitest'
import { createCsvBlob, downloadCsv } from './download.js'

const originalCreateObjectURL = URL.createObjectURL
const originalRevokeObjectURL = URL.revokeObjectURL

afterEach(() => {
  URL.createObjectURL = originalCreateObjectURL
  URL.revokeObjectURL = originalRevokeObjectURL
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('downloadCsv', () => {
  it('creates a UTF-8 text/csv blob with the CSV content', async () => {
    const blob = createCsvBlob('a,b\r\n1,2\r\n')
    expect(blob.type).toBe('text/csv;charset=utf-8')
    expect(await blob.text()).toBe('a,b\r\n1,2\r\n')
  })

  it('clicks a download anchor with the file name and revokes the URL', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:wedge-test')
    URL.revokeObjectURL = vi.fn()
    vi.useFakeTimers()

    let clickedAnchor = null
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
      clickedAnchor = this
    })

    const result = downloadCsv('a,b\r\n1,2\r\n', 'wedge-session-2026-11-27.csv')

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
    const createdBlob = URL.createObjectURL.mock.calls[0][0]
    expect(createdBlob.type).toBe('text/csv;charset=utf-8')
    expect(await createdBlob.text()).toBe('a,b\r\n1,2\r\n')

    expect(clickedAnchor).not.toBeNull()
    expect(clickedAnchor.download).toBe('wedge-session-2026-11-27.csv')
    expect(clickedAnchor.href).toBe('blob:wedge-test')
    expect(result.fileName).toBe('wedge-session-2026-11-27.csv')

    // The anchor is removed again and the blob URL is revoked after the click.
    expect(document.body.querySelector('a')).toBeNull()
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:wedge-test')

    vi.useRealTimers()
  })
})
