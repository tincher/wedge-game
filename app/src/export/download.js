/**
 * Downloads CSV text as a file via a Blob + anchor click.
 *
 * This is the iOS-Safari-taugliche Weg: no server, no ZIP, a single file.
 * Returns the created blob/url so tests can inspect the MIME type.
 */
export function createCsvBlob(content) {
  return new Blob([content], { type: 'text/csv;charset=utf-8' })
}

export function downloadCsv(content, fileName) {
  const blob = createCsvBlob(content)
  const url = URL.createObjectURL(blob)

  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()

  // Revoke asynchronously so Safari can start the download from the blob URL
  // first; revoking synchronously can cancel it on iOS.
  setTimeout(() => URL.revokeObjectURL(url), 0)

  return { blob, url, fileName }
}
