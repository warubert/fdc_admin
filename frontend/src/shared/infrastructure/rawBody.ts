/** Envio do arquivo cru como corpo, sem multipart; o servidor lê o tipo pela assinatura. */
export const rawBody = (file: Blob) => ({
  body: file as never,
  bodySerializer: (body: unknown) => body as Blob,
  headers: { 'Content-Type': file.type || 'application/octet-stream' },
})
