/**
 * Hands CSV text to the browser as a file download (Blob + anchor click). One
 * file, no server and no ZIP, so it works in iOS Safari.
 */

/** The CSV blob with the MIME type browsers expect. */
export function createCsvBlob(content) {
  return new Blob([content], { type: 'text/csv;charset=utf-8' })
}

/** Downloads `content` as `fileName`; returns the blob and URL for inspection. */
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
