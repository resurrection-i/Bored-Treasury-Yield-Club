import { extractSafePayload, fetchLifiQuote } from '../clients/lifi.js'

async function main() {
  const quote = await fetchLifiQuote()
  const payload = extractSafePayload(quote)

  console.log(JSON.stringify({
    quoteId: quote.id,
    tool: quote.tool,
    approvalAddress: quote.estimate.approvalAddress ?? null,
    safePayload: payload
  }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
