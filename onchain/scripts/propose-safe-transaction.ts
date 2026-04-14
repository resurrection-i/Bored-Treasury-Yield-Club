import { extractSafePayload, fetchLifiQuote } from '../clients/lifi.js'
import { proposeSafeTransaction } from '../clients/safe.js'

async function main() {
  const quote = await fetchLifiQuote()
  const payload = extractSafePayload(quote)
  const result = await proposeSafeTransaction(payload)

  console.log(JSON.stringify({
    quoteId: quote.id,
    safeTxHash: result.safeTxHash,
    transactionData: result.transactionData
  }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
